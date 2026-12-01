//go:build linux

package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"os/signal"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/unix"
)

const (
	workerCount = 16
	maxEpEvents = 256
	spliceChunk = 64 * 1024
)

var bufferPool = sync.Pool{
	New: func() any {
		return make([]byte, 32*1024)
	},
}

type RouteEntry struct {
	Pattern    string
	Host       string
	PathPrefix string
	Target     string
	NetType    string
	NetAddr    string
}

type RouterTable struct {
	routes atomic.Value
}

var router = &RouterTable{}

func loadRoutes(filename string) error {
	file, err := os.Open(filename)
	if err != nil {
		return err
	}
	defer file.Close()

	rawMap := make(map[string]string)
	if err := json.NewDecoder(file).Decode(&rawMap); err != nil {
		return err
	}

	var newRoutes []RouteEntry

	for domains, target := range rawMap {
		for _, domain := range strings.Split(domains, ",") {
			cleaned := strings.TrimSpace(domain)
			if cleaned == "" {
				continue
			}

			host := cleaned
			pathPrefix := "/"

			if idx := strings.IndexByte(cleaned, '/'); idx != -1 {
				host = cleaned[:idx]
				pathPrefix = cleaned[idx:]
			}

			netType, netAddr := "", ""
			if idx := strings.IndexByte(target, ':'); idx != -1 {
				netType = target[:idx]
				netAddr = target[idx+1:]
				if netType == "tcp" {
					netAddr = "127.0.0.1:" + netAddr
				}
			}

			newRoutes = append(newRoutes, RouteEntry{
				Pattern:    cleaned,
				Host:       host,
				PathPrefix: pathPrefix,
				Target:     target,
				NetType:    netType,
				NetAddr:    netAddr,
			})
		}
	}

	sort.Slice(newRoutes, func(i, j int) bool {
		if len(newRoutes[i].Pattern) != len(newRoutes[j].Pattern) {
			return len(newRoutes[i].Pattern) > len(newRoutes[j].Pattern)
		}
		return newRoutes[i].Pattern > newRoutes[j].Pattern
	})

	router.routes.Store(newRoutes)
	log.Printf("🔄 Rotalar yüklendi. Toplam rota sayısı: %d", len(newRoutes))
	logRoutesTable(newRoutes)
	return nil
}

func logRoutesTable(routes []RouteEntry) {
	if len(routes) == 0 {
		log.Println("⚠️  Yüklü rota bulunamadı.")
		return
	}

	var b strings.Builder
	b.WriteString("\n")
	b.WriteString("┌──────────────────────────────┬──────────────────────┬────────────────┬───────────────────────────┐\n")
	b.WriteString("│ PATTERN                      │ HOST                 │ PATH PREFIX    │ TARGET                    │\n")
	b.WriteString("├──────────────────────────────┼──────────────────────┼────────────────┼───────────────────────────┤\n")

	for _, r := range routes {
		hostDisp := r.Host
		if hostDisp == "" {
			hostDisp = "*"
		}

		targetDisp := r.Target
		if r.NetAddr != "" && r.NetType == "tcp" {
			targetDisp = r.NetAddr
		}

		fmt.Fprintf(
			&b,
			"│ %-28s │ %-20s │ %-14s │ %-25s │\n",
			truncateCell(r.Pattern, 28),
			truncateCell(hostDisp, 20),
			truncateCell(r.PathPrefix, 14),
			truncateCell(targetDisp, 25),
		)
	}

	b.WriteString("└──────────────────────────────┴──────────────────────┴────────────────┴───────────────────────────┘")
	log.Print(b.String())
}

func truncateCell(s string, maxLen int) string {
	runes := []rune(s)
	if len(runes) <= maxLen {
		return s
	}
	if maxLen <= 1 {
		return "…"
	}
	return string(runes[:maxLen-1]) + "…"
}

func parseRequestTarget(buf []byte) (host string, path string) {
	idx := bytes.Index(buf, []byte("\r\n"))
	if idx == -1 {
		return "", ""
	}
	requestLine := buf[:idx]

	firstSpace := bytes.IndexByte(requestLine, ' ')
	if firstSpace != -1 {
		secondSpace := bytes.IndexByte(requestLine[firstSpace+1:], ' ')
		if secondSpace != -1 {
			path = bytesToString(requestLine[firstSpace+1 : firstSpace+1+secondSpace])
		}
	}

	rest := buf[idx+2:]
	for {
		nextLineIdx := bytes.Index(rest, []byte("\r\n"))
		if nextLineIdx <= 0 {
			break
		}
		line := rest[:nextLineIdx]
		if len(line) > 5 && bytes.EqualFold(line[:5], []byte("host:")) {
			host = bytesToString(bytes.TrimSpace(line[5:]))
			break
		}
		rest = rest[nextLineIdx+2:]
	}
	return host, path
}

func bytesToString(b []byte) string {
	return unsafe.String(unsafe.SliceData(b), len(b))
}

func resolveRoute(host, path string) *RouteEntry {
	val := router.routes.Load()
	if val == nil {
		return nil
	}
	routes := val.([]RouteEntry)
	var fallback *RouteEntry

	for i := range routes {
		entry := &routes[i]
		if entry.Host == "" {
			if fallback == nil && strings.HasPrefix(path, entry.PathPrefix) {
				fallback = entry
			}
			continue
		}

		if entry.Host == host {
			if entry.PathPrefix == "/" || strings.HasPrefix(path, entry.PathPrefix) {
				return entry
			}
		}
	}
	return fallback
}

// Yeni HTTP isteğinin başlangıcını (request line) yakalayıp hedefi çözen yardımcı
func isHTTPRequestStart(buf []byte) bool {
	return bytes.HasPrefix(buf, []byte("GET ")) ||
		bytes.HasPrefix(buf, []byte("POST ")) ||
		bytes.HasPrefix(buf, []byte("PUT ")) ||
		bytes.HasPrefix(buf, []byte("DELETE ")) ||
		bytes.HasPrefix(buf, []byte("HEAD ")) ||
		bytes.HasPrefix(buf, []byte("OPTIONS ")) ||
		bytes.HasPrefix(buf, []byte("PATCH "))
}

type epollWorker struct {
	id      int
	epfd    int
	wakeR   int
	wakeW   int
	mu      sync.Mutex
	conns   map[int]*relayConn
	active  atomic.Int64
	maxLoad int64
}

type relayConn struct {
	clientFd    int
	backFd      int
	activeRoute *RouteEntry
	worker      *epollWorker
	pipeC2B     [2]int
	pipeB2C     [2]int
	bufC2B      int64
	bufB2C      int64
	closed      atomic.Bool
}

func newEpollWorker(id int, maxLoad int64) (*epollWorker, error) {
	epfd, err := unix.EpollCreate1(unix.EPOLL_CLOEXEC)
	if err != nil {
		return nil, err
	}

	var wakePipe [2]int
	if err := unix.Pipe2(wakePipe[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		unix.Close(epfd)
		return nil, err
	}

	if err := unix.EpollCtl(epfd, unix.EPOLL_CTL_ADD, wakePipe[0], &unix.EpollEvent{
		Events: unix.EPOLLIN,
		Fd:     int32(wakePipe[0]),
	}); err != nil {
		unix.Close(wakePipe[0])
		unix.Close(wakePipe[1])
		unix.Close(epfd)
		return nil, err
	}

	return &epollWorker{
		id:      id,
		epfd:    epfd,
		wakeR:   wakePipe[0],
		wakeW:   wakePipe[1],
		conns:   make(map[int]*relayConn),
		maxLoad: maxLoad,
	}, nil
}

func (w *epollWorker) setWriteInterest(fd int, wantWrite bool) {
	events := uint32(unix.EPOLLIN | unix.EPOLLRDHUP)
	if wantWrite {
		events |= unix.EPOLLOUT
	}
	_ = unix.EpollCtl(w.epfd, unix.EPOLL_CTL_MOD, fd, &unix.EpollEvent{
		Events: events,
		Fd:     int32(fd),
	})
}

// Mevcut bağlantıda farklı bir rotaya geçen HTTP isteğini hedef sokete yönlendirir
func (w *epollWorker) rerouteIfNeeded(rc *relayConn) bool {
	probe := bufferPool.Get().([]byte)
	defer bufferPool.Put(probe)

	// Soketten veriyi tüketmeden (MSG_PEEK) yeni HTTP isteğini önizlemek için Recvfrom kullanılır
	n, _, err := unix.Recvfrom(rc.clientFd, probe, unix.MSG_PEEK)
	if err != nil {
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			return true
		}
		return false
	}
	if n == 0 {
		return false
	}

	if !isHTTPRequestStart(probe[:n]) {
		return true
	}

	host, path := parseRequestTarget(probe[:n])
	if path == "" {
		return true
	}

	nextRoute := resolveRoute(host, path)
	if nextRoute == nil || nextRoute.NetAddr == "" {
		log.Printf("[!] Keep-alive rota bulunamadı: clientFd=%d host=%q path=%q", rc.clientFd, host, path)
		return false
	}

	if rc.activeRoute != nil && rc.activeRoute.Target == nextRoute.Target {
		return true
	}

	var newBackFd int
	var dialErr error
	switch nextRoute.NetType {
	case "tcp":
		newBackFd, dialErr = dialTCPv4(nextRoute.NetAddr)
	case "unix":
		newBackFd, dialErr = dialUnixSocket(nextRoute.NetAddr)
	default:
		return false
	}
	if dialErr != nil {
		log.Printf("[!] Keep-alive backend geçiş hatası (%s): %v", nextRoute.Target, dialErr)
		return false
	}

	// Eski backend fd'sini epoll'dan çıkarıp kapatarak yeni hedefe geç
	_ = unix.EpollCtl(w.epfd, unix.EPOLL_CTL_DEL, rc.backFd, nil)
	w.mu.Lock()
	delete(w.conns, rc.backFd)
	w.mu.Unlock()
	_ = unix.Close(rc.backFd)

	rc.backFd = newBackFd
	rc.activeRoute = nextRoute
	rc.bufC2B = 0
	rc.bufB2C = 0

	evBack := &unix.EpollEvent{
		Events: unix.EPOLLIN | unix.EPOLLRDHUP,
		Fd:     int32(rc.backFd),
	}
	if err := unix.EpollCtl(w.epfd, unix.EPOLL_CTL_ADD, rc.backFd, evBack); err != nil {
		return false
	}

	w.mu.Lock()
	w.conns[rc.backFd] = rc
	w.mu.Unlock()

	log.Printf("[REROUTE] clientFd=%d -> backFd=%d | host=%q path=%q | pattern=%q -> %s",
		rc.clientFd, rc.backFd, host, path, nextRoute.Pattern, nextRoute.Target)
	return true
}

func (w *epollWorker) register(rc *relayConn) error {
	if w.active.Load() >= w.maxLoad {
		return errors.New("worker capacity full")
	}

	if err := unix.Pipe2(rc.pipeC2B[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		return err
	}
	if err := unix.Pipe2(rc.pipeB2C[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		unix.Close(rc.pipeC2B[0])
		unix.Close(rc.pipeC2B[1])
		return err
	}

	evClient := &unix.EpollEvent{
		Events: unix.EPOLLIN | unix.EPOLLRDHUP,
		Fd:     int32(rc.clientFd),
	}
	evBack := &unix.EpollEvent{
		Events: unix.EPOLLIN | unix.EPOLLRDHUP,
		Fd:     int32(rc.backFd),
	}

	if err := unix.EpollCtl(w.epfd, unix.EPOLL_CTL_ADD, rc.clientFd, evClient); err != nil {
		rc.close()
		return err
	}
	if err := unix.EpollCtl(w.epfd, unix.EPOLL_CTL_ADD, rc.backFd, evBack); err != nil {
		rc.close()
		return err
	}

	w.mu.Lock()
	w.conns[rc.clientFd] = rc
	w.conns[rc.backFd] = rc
	w.active.Add(1)
	w.mu.Unlock()

	_, _ = unix.Write(w.wakeW, []byte{1})
	return nil
}

func (w *epollWorker) loop(wg *sync.WaitGroup, stopCh <-chan struct{}) {
	defer wg.Done()
	events := make([]unix.EpollEvent, maxEpEvents)
	drainBuf := make([]byte, 64)

	for {
		select {
		case <-stopCh:
			w.closeAll()
			return
		default:
		}

		n, err := unix.EpollWait(w.epfd, events, 50)
		if err != nil {
			if err == unix.EINTR {
				continue
			}
			return
		}

		for i := 0; i < n; i++ {
			fd := int(events[i].Fd)
			if fd == w.wakeR {
				for {
					_, rErr := unix.Read(w.wakeR, drainBuf)
					if rErr != nil {
						break
					}
				}
				continue
			}

			w.mu.Lock()
			rc := w.conns[fd]
			w.mu.Unlock()
			if rc == nil || rc.closed.Load() {
				continue
			}

			ev := events[i].Events
			if ev&(unix.EPOLLERR|unix.EPOLLHUP) != 0 {
				w.remove(rc)
				continue
			}

			if fd == rc.clientFd {
				if ev&(unix.EPOLLIN|unix.EPOLLRDHUP) != 0 {
					// İstemciden gelen her okuma öncesinde yeni HTTP isteği varsa rotayı doğrula
					if !w.rerouteIfNeeded(rc) {
						w.remove(rc)
						continue
					}
					if !w.pump(rc.clientFd, rc.backFd, &rc.pipeC2B, &rc.bufC2B) {
						w.remove(rc)
						continue
					}
					w.setWriteInterest(rc.backFd, rc.bufC2B > 0)
				}
				if ev&unix.EPOLLOUT != 0 && rc.bufB2C > 0 {
					if !w.flush(rc.clientFd, &rc.pipeB2C, &rc.bufB2C) {
						w.remove(rc)
						continue
					}
					w.setWriteInterest(rc.clientFd, rc.bufB2C > 0)
				}
			} else if fd == rc.backFd {
				if ev&(unix.EPOLLIN|unix.EPOLLRDHUP) != 0 {
					if !w.pump(rc.backFd, rc.clientFd, &rc.pipeB2C, &rc.bufB2C) {
						w.remove(rc)
						continue
					}
					w.setWriteInterest(rc.clientFd, rc.bufB2C > 0)
				}
				if ev&unix.EPOLLOUT != 0 && rc.bufC2B > 0 {
					if !w.flush(rc.backFd, &rc.pipeC2B, &rc.bufC2B) {
						w.remove(rc)
						continue
					}
					w.setWriteInterest(rc.backFd, rc.bufC2B > 0)
				}
			}
		}
	}
}

func (w *epollWorker) pump(srcFd, dstFd int, pipeFd *[2]int, buffered *int64) bool {
	if *buffered == 0 {
		n, err := unix.Splice(srcFd, nil, pipeFd[1], nil, spliceChunk, unix.SPLICE_F_MORE|unix.SPLICE_F_NONBLOCK)
		if err != nil {
			if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
				return true
			}
			return false
		}
		if n == 0 {
			return false
		}
		*buffered = n
	}
	return w.flush(dstFd, pipeFd, buffered)
}

func (w *epollWorker) flush(dstFd int, pipeFd *[2]int, buffered *int64) bool {
	for *buffered > 0 {
		n, err := unix.Splice(pipeFd[0], nil, dstFd, nil, int(*buffered), unix.SPLICE_F_MORE|unix.SPLICE_F_NONBLOCK)
		if err != nil {
			if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
				return true
			}
			return false
		}
		if n == 0 {
			return false
		}
		*buffered -= n
	}
	return true
}

func (w *epollWorker) remove(rc *relayConn) {
	if !rc.closed.CompareAndSwap(false, true) {
		return
	}
	_ = unix.EpollCtl(w.epfd, unix.EPOLL_CTL_DEL, rc.clientFd, nil)
	_ = unix.EpollCtl(w.epfd, unix.EPOLL_CTL_DEL, rc.backFd, nil)

	w.mu.Lock()
	delete(w.conns, rc.clientFd)
	delete(w.conns, rc.backFd)
	w.active.Add(-1)
	w.mu.Unlock()

	rc.close()
}

func (w *epollWorker) closeAll() {
	w.mu.Lock()
	list := make([]*relayConn, 0, len(w.conns)/2)
	seen := make(map[*relayConn]struct{})
	for _, rc := range w.conns {
		if _, ok := seen[rc]; !ok {
			seen[rc] = struct{}{}
			list = append(list, rc)
		}
	}
	w.mu.Unlock()

	for _, rc := range list {
		w.remove(rc)
	}
	_ = unix.Close(w.wakeR)
	_ = unix.Close(w.wakeW)
	_ = unix.Close(w.epfd)
}

func (rc *relayConn) close() {
	_ = unix.Close(rc.clientFd)
	_ = unix.Close(rc.backFd)
	if rc.pipeC2B[0] > 0 {
		_ = unix.Close(rc.pipeC2B[0])
	}
	if rc.pipeC2B[1] > 0 {
		_ = unix.Close(rc.pipeC2B[1])
	}
	if rc.pipeB2C[0] > 0 {
		_ = unix.Close(rc.pipeB2C[0])
	}
	if rc.pipeB2C[1] > 0 {
		_ = unix.Close(rc.pipeB2C[1])
	}
}

type ProxyServer struct {
	listenFd int
	workers  [workerCount]*epollWorker
	wg       sync.WaitGroup
	stopCh   chan struct{}
	shutdown atomic.Bool
}

func NewProxyServer(listenAddr string, maxConns int) (*ProxyServer, error) {
	if !strings.HasPrefix(listenAddr, ":") {
		listenAddr = ":" + listenAddr
	}
	portNum, err := strconv.Atoi(strings.TrimPrefix(listenAddr, ":"))
	if err != nil || portNum <= 0 || portNum > 65535 {
		return nil, fmt.Errorf("geçersiz port: %s", listenAddr)
	}

	fd, err := unix.Socket(unix.AF_INET, unix.SOCK_STREAM|unix.SOCK_NONBLOCK|unix.SOCK_CLOEXEC, unix.IPPROTO_TCP)
	if err != nil {
		return nil, err
	}

	_ = unix.SetsockoptInt(fd, unix.SOL_SOCKET, unix.SO_REUSEADDR, 1)
	_ = unix.SetsockoptInt(fd, unix.SOL_SOCKET, unix.SO_REUSEPORT, 1)

	sa := &unix.SockaddrInet4{Port: portNum}
	if err := unix.Bind(fd, sa); err != nil {
		unix.Close(fd)
		return nil, err
	}
	if err := unix.Listen(fd, 4096); err != nil {
		unix.Close(fd)
		return nil, err
	}

	perWorker := int64(maxConns / workerCount)
	if perWorker < 1 {
		perWorker = 1
	}

	srv := &ProxyServer{
		listenFd: fd,
		stopCh:   make(chan struct{}),
	}

	for i := 0; i < workerCount; i++ {
		w, wErr := newEpollWorker(i, perWorker)
		if wErr != nil {
			for j := 0; j < i; j++ {
				srv.workers[j].closeAll()
			}
			unix.Close(fd)
			return nil, wErr
		}
		srv.workers[i] = w
	}

	return srv, nil
}

func (s *ProxyServer) pickWorker() *epollWorker {
	best := s.workers[0]
	bestLoad := best.active.Load()
	for i := 1; i < workerCount; i++ {
		load := s.workers[i].active.Load()
		if load < bestLoad {
			best = s.workers[i]
			bestLoad = load
		}
	}
	return best
}

func (s *ProxyServer) Start() {
	log.Printf("🚀 Epoll Proxy Başlatıldı | Worker: %d | Max Bağlantı: %d", workerCount, int(s.workers[0].maxLoad)*workerCount)

	for i := 0; i < workerCount; i++ {
		s.wg.Add(1)
		go s.workers[i].loop(&s.wg, s.stopCh)
	}

	epfd, err := unix.EpollCreate1(unix.EPOLL_CLOEXEC)
	if err != nil {
		log.Printf("Accept epoll hatası: %v", err)
		return
	}
	defer unix.Close(epfd)

	if err := unix.EpollCtl(epfd, unix.EPOLL_CTL_ADD, s.listenFd, &unix.EpollEvent{
		Events: unix.EPOLLIN,
		Fd:     int32(s.listenFd),
	}); err != nil {
		log.Printf("Listen fd epoll ekleme hatası: %v", err)
		return
	}

	events := make([]unix.EpollEvent, 64)
	for {
		if s.shutdown.Load() {
			return
		}
		n, err := unix.EpollWait(epfd, events, 100)
		if err != nil {
			if err == unix.EINTR {
				continue
			}
			return
		}

		for i := 0; i < n; i++ {
			if int(events[i].Fd) != s.listenFd {
				continue
			}
			for {
				clientFd, _, aErr := unix.Accept4(s.listenFd, unix.SOCK_NONBLOCK|unix.SOCK_CLOEXEC)
				if aErr != nil {
					if aErr == unix.EAGAIN || aErr == unix.EWOULDBLOCK {
						break
					}
					break
				}
				_ = unix.SetsockoptInt(clientFd, unix.IPPROTO_TCP, unix.TCP_NODELAY, 1)
				go s.bootstrapConnection(clientFd)
			}
		}
	}
}

func (s *ProxyServer) bootstrapConnection(clientFd int) {
	buf := bufferPool.Get().([]byte)
	defer bufferPool.Put(buf)

	deadline := time.Now().Add(3 * time.Second)
	var total int
	for total < len(buf) {
		if time.Now().After(deadline) {
			_ = unix.Close(clientFd)
			return
		}
		n, err := unix.Read(clientFd, buf[total:])
		if n > 0 {
			total += n
			if bytes.Contains(buf[:total], []byte("\r\n\r\n")) {
				break
			}
			continue
		}
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			time.Sleep(1 * time.Millisecond)
			continue
		}
		_ = unix.Close(clientFd)
		return
	}

	host, path := parseRequestTarget(buf[:total])
	route := resolveRoute(host, path)
	if route == nil || route.NetAddr == "" {
		log.Printf("[!] Rota bulunamadı: fd=%d host=%q path=%q", clientFd, host, path)
		_ = unix.Close(clientFd)
		return
	}

	var backFd int
	var err error
	switch route.NetType {
	case "tcp":
		backFd, err = dialTCPv4(route.NetAddr)
	case "unix":
		backFd, err = dialUnixSocket(route.NetAddr)
	default:
		log.Printf("[!] Desteklenmeyen NetType: %q (target=%q)", route.NetType, route.Target)
		_ = unix.Close(clientFd)
		return
	}

	if err != nil {
		log.Printf("[!] Backend bağlantı hatası (%s://%s): %v", route.NetType, route.NetAddr, err)
		_ = unix.Close(clientFd)
		return
	}

	written := 0
	for written < total {
		if time.Now().After(deadline) {
			log.Printf("[!] Backend yazma zaman aşımı (%s://%s)", route.NetType, route.NetAddr)
			_ = unix.Close(clientFd)
			_ = unix.Close(backFd)
			return
		}
		nw, wErr := unix.Write(backFd, buf[written:total])
		if nw > 0 {
			written += nw
			continue
		}
		if wErr == unix.EAGAIN || wErr == unix.EWOULDBLOCK || wErr == unix.ENOTCONN {
			time.Sleep(1 * time.Millisecond)
			continue
		}
		log.Printf("[!] Backend yazma hatası (%s://%s): %v", route.NetType, route.NetAddr, wErr)
		_ = unix.Close(clientFd)
		_ = unix.Close(backFd)
		return
	}

	rc := &relayConn{
		clientFd:    clientFd,
		backFd:      backFd,
		// Aktif rotayı bağlantıda saklayarak sonraki keep-alive isteklerinde hedef değişimini denetler
		activeRoute: route,
	}
	w := s.pickWorker()
	rc.worker = w
	if err := w.register(rc); err != nil {
		log.Printf("[!] Worker kayıt hatası: %v", err)
		_ = unix.Close(clientFd)
		_ = unix.Close(backFd)
		return
	}

	log.Printf("[ROUTE] clientFd=%d -> backFd=%d | host=%q path=%q | pattern=%q -> %s",
		clientFd, backFd, host, path, route.Pattern, route.Target)
}

func dialUnixSocket(socketPath string) (int, error) {
	if len(socketPath) >= len(unix.RawSockaddrUnix{}.Path) {
		return -1, errors.New("unix socket yolu çok uzun")
	}
	fd, err := unix.Socket(unix.AF_UNIX, unix.SOCK_STREAM|unix.SOCK_NONBLOCK|unix.SOCK_CLOEXEC, 0)
	if err != nil {
		return -1, err
	}
	sa := &unix.SockaddrUnix{Name: socketPath}
	if err := unix.Connect(fd, sa); err != nil && err != unix.EINPROGRESS {
		unix.Close(fd)
		return -1, err
	}
	return fd, nil
}

func dialTCPv4(addr string) (int, error) {
	host, portStr, ok := strings.Cut(addr, ":")
	if !ok {
		return -1, errors.New("geçersiz adres")
	}
	port, err := strconv.Atoi(portStr)
	if err != nil {
		return -1, err
	}
	ip4 := strings.Split(host, ".")
	if len(ip4) != 4 {
		host = "127.0.0.1"
		ip4 = []string{"127", "0", "0", "1"}
	}
	var b0, b1, b2, b3 int
	if _, err := fmt.Sscanf(strings.Join(ip4, "."), "%d.%d.%d.%d", &b0, &b1, &b2, &b3); err != nil {
		return -1, err
	}

	fd, err := unix.Socket(unix.AF_INET, unix.SOCK_STREAM|unix.SOCK_NONBLOCK|unix.SOCK_CLOEXEC, unix.IPPROTO_TCP)
	if err != nil {
		return -1, err
	}
	_ = unix.SetsockoptInt(fd, unix.IPPROTO_TCP, unix.TCP_NODELAY, 1)

	sa := &unix.SockaddrInet4{
		Port: port,
		Addr: [4]byte{byte(b0), byte(b1), byte(b2), byte(b3)},
	}
	if err := unix.Connect(fd, sa); err != nil && err != unix.EINPROGRESS {
		unix.Close(fd)
		return -1, err
	}
	return fd, nil
}

func (s *ProxyServer) Stop() {
	if !s.shutdown.CompareAndSwap(false, true) {
		return
	}
	close(s.stopCh)
	_ = unix.Close(s.listenFd)
	log.Println("🛑 Sunucu durduruluyor, 16 epoll worker kapatılıyor...")
	s.wg.Wait()
	log.Println("👋 Sunucu güvenli bir şekilde kapatıldı.")
}

func printUsage() {
	log.Println("USAGE:")
	log.Println("  port=[1881] router=[router.json] max=[4000]")
}

func main() {
	port := argument("port", "1881")
	routerFile := argument("router", "router.json")

	maxConnsStr := argument("max", "4000")
	maxConns, err := strconv.Atoi(maxConnsStr)
	if err != nil || maxConns <= 0 {
		maxConns = 4000
	}

	if err := loadRoutes(routerFile); err != nil {
		printUsage()
		log.Fatalf("[X] router dosyası yüklenemedi: %v", err)
	}

	server, err := NewProxyServer(port, maxConns)
	if err != nil {
		printUsage()
		log.Fatalf("[X] sunucu başlatılamadı: %v", err)
	}

	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGHUP, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		for sig := range sigChan {
			switch sig {
			case syscall.SIGHUP:
				log.Println("[.] SIGHUP sinyali alındı, router.json yenileniyor...")
				_ = loadRoutes(routerFile)
			case syscall.SIGINT, syscall.SIGTERM:
				log.Println("[.] Kapatma sinyali alındı...")
				server.Stop()
				os.Exit(0)
			}
		}
	}()

	server.Start()
}

func argument(key string, defaults ...string) string {
	response := ""
	for _, arg := range os.Args {
		if strings.HasPrefix(arg, key+"=") {
			response = strings.SplitN(arg, "=", 2)[1]
			response = strings.Trim(response, "\"")
			return response
		}
	}
	if len(defaults) > 0 {
		return defaults[0]
	}
	return ""
}

func write(values ...interface{}) {
	originalFlags := log.Flags()
	log.SetFlags(0)
	log.Println(values...)
	log.SetFlags(originalFlags)
}