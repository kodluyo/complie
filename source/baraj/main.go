//go:build linux

package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"runtime"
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
	spliceChunkSize = 64 * 1024
	maxHeaderBytes  = 32 * 1024
	epollBatchSize  = 256
)

var crlf = []byte("\r\n")
var headerEndSeq = []byte("\r\n\r\n")

var bufferPool = sync.Pool{
	New: func() any {
		return make([]byte, maxHeaderBytes)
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
				if netType == "tcp" && !strings.Contains(netAddr, ":") {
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
	return nil
}

func hasHeaderTokenFold(val, token []byte) bool {
	val = bytes.TrimSpace(val)
	for len(val) > 0 {
		var part []byte
		if idx := bytes.IndexByte(val, ','); idx != -1 {
			part = bytes.TrimSpace(val[:idx])
			val = val[idx+1:]
		} else {
			part = val
			val = nil
		}
		if bytes.EqualFold(part, token) {
			return true
		}
	}
	return false
}

func parseRequestTarget(buf []byte) (host string, path string, isWebSocket bool) {
	idx := bytes.Index(buf, crlf)
	if idx == -1 {
		return "", "", false
	}
	requestLine := buf[:idx]

	firstSpace := bytes.IndexByte(requestLine, ' ')
	if firstSpace != -1 {
		secondSpace := bytes.IndexByte(requestLine[firstSpace+1:], ' ')
		if secondSpace != -1 {
			path = bytesToString(requestLine[firstSpace+1 : firstSpace+1+secondSpace])
		}
	}

	var hasUpgradeWS, hasConnUpgrade bool
	rest := buf[idx+2:]
	for {
		nextLineIdx := bytes.Index(rest, crlf)
		if nextLineIdx <= 0 {
			break
		}
		line := rest[:nextLineIdx]

		if colonIdx := bytes.IndexByte(line, ':'); colonIdx != -1 {
			name := line[:colonIdx]
			val := line[colonIdx+1:]

			if host == "" && len(name) == 4 && bytes.EqualFold(name, []byte("host")) {
				host = bytesToString(bytes.TrimSpace(val))
			} else if !hasUpgradeWS && len(name) == 7 && bytes.EqualFold(name, []byte("upgrade")) {
				hasUpgradeWS = hasHeaderTokenFold(val, []byte("websocket"))
			} else if !hasConnUpgrade && len(name) == 10 && bytes.EqualFold(name, []byte("connection")) {
				hasConnUpgrade = hasHeaderTokenFold(val, []byte("upgrade"))
			}
		}

		if host != "" && hasUpgradeWS && hasConnUpgrade {
			break
		}
		rest = rest[nextLineIdx+2:]
	}

	return host, path, hasUpgradeWS && hasConnUpgrade
}

func bytesToString(b []byte) string {
	if len(b) == 0 {
		return ""
	}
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

// --- Epoll + Splice Sabit Worker Altyapısı ---

type streamDir struct {
	srcFd        int
	dstFd        int
	pipeFd       [2]int // Her yön için ayrı pipe çifti: [0]=read, [1]=write
	pipeBuffered int64
	wantWrite    bool
	eof          bool
	wrShutdown   bool
}

func (d *streamDir) initPipe() error {
	var p [2]int
	if err := unix.Pipe2(p[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		return err
	}
	d.pipeFd = p
	return nil
}

func (d *streamDir) closePipe() {
	if d.pipeFd[0] >= 0 {
		_ = unix.Close(d.pipeFd[0])
		d.pipeFd[0] = -1
	}
	if d.pipeFd[1] >= 0 {
		_ = unix.Close(d.pipeFd[1])
		d.pipeFd[1] = -1
	}
}

func (d *streamDir) shutdownWriteOnce() {
	if !d.wrShutdown && d.dstFd >= 0 {
		d.wrShutdown = true
		_ = unix.Shutdown(d.dstFd, unix.SHUT_WR)
	}
}

type streamBinding struct {
	pair *proxiedPair
	dir  uint8 // 1: client->backend, 2: backend->client
	d    *streamDir
}

type proxiedPair struct {
	id         uint64
	clientFd   int
	backendFd  int
	worker     *epollWorker
	c2b        streamDir // client -> backend
	b2c        streamDir // backend -> client
	closeOnce  sync.Once
	lastActive atomic.Int64
}

func (p *proxiedPair) touch() {
	p.lastActive.Store(time.Now().UnixNano())
}

func (p *proxiedPair) closePair() {
	p.closeOnce.Do(func() {
		if p.worker != nil {
			p.worker.unregisterPair(p)
		}
		if p.clientFd >= 0 {
			_ = unix.Shutdown(p.clientFd, unix.SHUT_RDWR)
		}
		if p.backendFd >= 0 {
			_ = unix.Shutdown(p.backendFd, unix.SHUT_RDWR)
		}
		p.c2b.closePipe()
		p.b2c.closePipe()
		if p.clientFd >= 0 {
			_ = unix.Close(p.clientFd)
			p.clientFd = -1
		}
		if p.backendFd >= 0 {
			_ = unix.Close(p.backendFd)
			p.backendFd = -1
		}
	})
}

type epollWorker struct {
	id       int
	epFd     int
	wakeFd   int
	mu       sync.Mutex
	pairs    map[uint64]*proxiedPair
	fdMap    map[int]streamBinding
	pending  []*proxiedPair
	shutdown atomic.Bool
}

func newEpollWorker(id int) (*epollWorker, error) {
	epFd, err := unix.EpollCreate1(unix.EPOLL_CLOEXEC)
	if err != nil {
		return nil, err
	}

	wakeFd, err := unix.Eventfd(0, unix.EFD_NONBLOCK|unix.EFD_CLOEXEC)
	if err != nil {
		_ = unix.Close(epFd)
		return nil, err
	}

	ev := unix.EpollEvent{
		Events: unix.EPOLLIN,
		Fd:     int32(wakeFd),
	}
	if err := unix.EpollCtl(epFd, unix.EPOLL_CTL_ADD, wakeFd, &ev); err != nil {
		_ = unix.Close(wakeFd)
		_ = unix.Close(epFd)
		return nil, err
	}

	return &epollWorker{
		id:     id,
		epFd:   epFd,
		wakeFd: wakeFd,
		pairs:  make(map[uint64]*proxiedPair, 512),
		fdMap:  make(map[int]streamBinding, 1024),
	}, nil
}

func (w *epollWorker) wakeup() {
	var one [8]byte
	one[0] = 1
	_, _ = unix.Write(w.wakeFd, one[:])
}

func (w *epollWorker) drainWakeup() {
	var buf [8]byte
	for {
		_, err := unix.Read(w.wakeFd, buf[:])
		if err != nil {
			break
		}
	}
}

func (w *epollWorker) enqueue(p *proxiedPair) {
	p.worker = w
	w.mu.Lock()
	w.pending = append(w.pending, p)
	w.mu.Unlock()
	w.wakeup()
}

func (w *epollWorker) unregisterPair(p *proxiedPair) {
	if p.clientFd >= 0 {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, p.clientFd, nil)
	}
	if p.backendFd >= 0 {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, p.backendFd, nil)
	}

	w.mu.Lock()
	delete(w.pairs, p.id)
	if p.clientFd >= 0 {
		delete(w.fdMap, p.clientFd)
	}
	if p.backendFd >= 0 {
		delete(w.fdMap, p.backendFd)
	}
	w.mu.Unlock()
}

func (w *epollWorker) addPairFds(p *proxiedPair) error {
	if err := p.c2b.initPipe(); err != nil {
		return err
	}
	if err := p.b2c.initPipe(); err != nil {
		p.c2b.closePipe()
		return err
	}

	c2bBind := streamBinding{pair: p, dir: 1, d: &p.c2b}
	b2cBind := streamBinding{pair: p, dir: 2, d: &p.b2c}

	evC2B := unix.EpollEvent{
		Events: unix.EPOLLIN | unix.EPOLLERR | unix.EPOLLHUP,
		Fd:     int32(p.clientFd),
	}
	evB2C := unix.EpollEvent{
		Events: unix.EPOLLIN | unix.EPOLLERR | unix.EPOLLHUP,
		Fd:     int32(p.backendFd),
	}

	if err := unix.EpollCtl(w.epFd, unix.EPOLL_CTL_ADD, p.clientFd, &evC2B); err != nil {
		p.c2b.closePipe()
		p.b2c.closePipe()
		return err
	}
	if err := unix.EpollCtl(w.epFd, unix.EPOLL_CTL_ADD, p.backendFd, &evB2C); err != nil {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, p.clientFd, nil)
		p.c2b.closePipe()
		p.b2c.closePipe()
		return err
	}

	w.mu.Lock()
	w.fdMap[p.clientFd] = c2bBind
	w.fdMap[p.backendFd] = b2cBind
	w.pairs[p.id] = p
	w.mu.Unlock()
	return nil
}

func (w *epollWorker) modDstWatch(d *streamDir, wantOut bool) error {
	if d.dstFd < 0 {
		return nil
	}
	var events uint32 = unix.EPOLLERR | unix.EPOLLHUP
	if wantOut {
		events |= unix.EPOLLOUT
	} else {
		events |= unix.EPOLLIN
	}
	ev := unix.EpollEvent{
		Events: events,
		Fd:     int32(d.dstFd),
	}
	return unix.EpollCtl(w.epFd, unix.EPOLL_CTL_MOD, d.dstFd, &ev)
}

func (w *epollWorker) attachPending() {
	w.mu.Lock()
	if len(w.pending) == 0 {
		w.mu.Unlock()
		return
	}
	batch := w.pending
	w.pending = nil
	w.mu.Unlock()

	for _, p := range batch {
		if w.shutdown.Load() {
			p.closePair()
			continue
		}

		_ = unix.SetNonblock(p.clientFd, true)
		_ = unix.SetNonblock(p.backendFd, true)

		if err := w.addPairFds(p); err != nil {
			p.closePair()
			continue
		}

		w.stepDirection(p, 1, &p.c2b)
		w.stepDirection(p, 2, &p.b2c)
	}
}

func (w *epollWorker) flushPipeToDst(p *proxiedPair, d *streamDir) bool {
	for d.pipeBuffered > 0 {
		n, err := unix.Splice(d.pipeFd[0], nil, d.dstFd, nil, int(d.pipeBuffered), unix.SPLICE_F_NONBLOCK)
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			d.wantWrite = true
			_ = w.modDstWatch(d, true)
			return false
		}
		if err != nil {
			p.closePair()
			return false
		}
		if n == 0 {
			d.wantWrite = true
			_ = w.modDstWatch(d, true)
			return false
		}
		d.pipeBuffered -= int64(n)
		p.touch()
	}

	if d.wantWrite {
		d.wantWrite = false
		_ = w.modDstWatch(d, false)
	}

	if d.eof && d.pipeBuffered == 0 {
		d.shutdownWriteOnce()
	}
	return true
}

func (w *epollWorker) stepDirection(p *proxiedPair, dir uint8, d *streamDir) {
	_ = dir
	if w.shutdown.Load() {
		p.closePair()
		return
	}

	if !w.flushPipeToDst(p, d) {
		return
	}

	if d.eof {
		return
	}

	for d.pipeBuffered < spliceChunkSize {
		n, err := unix.Splice(d.srcFd, nil, d.pipeFd[1], nil, spliceChunkSize-int(d.pipeBuffered), unix.SPLICE_F_NONBLOCK)
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			return
		}
		if err != nil {
			p.closePair()
			return
		}
		if n == 0 {
			d.eof = true
			if d.pipeBuffered == 0 {
				d.shutdownWriteOnce()
			}
			return
		}
		d.pipeBuffered += int64(n)
		p.touch()

		if !w.flushPipeToDst(p, d) {
			return
		}
	}
}

func (w *epollWorker) run(wg *sync.WaitGroup) {
	defer wg.Done()
	defer func() {
		_ = unix.Close(w.wakeFd)
		_ = unix.Close(w.epFd)
	}()

	events := make([]unix.EpollEvent, epollBatchSize)

	for {
		if w.shutdown.Load() {
			w.mu.Lock()
			activePairs := make([]*proxiedPair, 0, len(w.pairs))
			for _, p := range w.pairs {
				activePairs = append(activePairs, p)
			}
			w.mu.Unlock()

			for _, p := range activePairs {
				p.closePair()
			}
			return
		}

		n, err := unix.EpollWait(w.epFd, events, 250)
		if err != nil {
			if errors.Is(err, syscall.EINTR) {
				continue
			}
			log.Printf("worker %d epoll_wait hatası: %v", w.id, err)
			return
		}

		for i := 0; i < n; i++ {
			ev := events[i]
			fd := int(ev.Fd)
			if fd == w.wakeFd {
				w.drainWakeup()
				w.attachPending()
				continue
			}

			w.mu.Lock()
			bind, ok := w.fdMap[fd]
			w.mu.Unlock()
			if !ok || bind.pair == nil || bind.d == nil {
				continue
			}

			if ev.Events&unix.EPOLLERR != 0 {
				bind.pair.closePair()
				continue
			}

			if ev.Events&unix.EPOLLHUP != 0 && ev.Events&unix.EPOLLIN == 0 && ev.Events&unix.EPOLLOUT == 0 {
				bind.pair.closePair()
				continue
			}

			w.stepDirection(bind.pair, bind.dir, bind.d)
		}
	}
}

func (w *epollWorker) stop() {
	w.shutdown.Store(true)
	w.wakeup()
}

// --- ProxyServer ---

type ProxyServer struct {
	listener net.Listener
	limiter  chan struct{}
	workers  []*epollWorker
	workerRR atomic.Uint64
	pairSeq  atomic.Uint64
	wg       sync.WaitGroup
	shutdown atomic.Bool
}

func NewProxyServer(listenAddr string, maxConns int, numWorkers int) (*ProxyServer, error) {
	if !strings.HasPrefix(listenAddr, ":") {
		listenAddr = ":" + listenAddr
	}

	lc := net.ListenConfig{
		Control: func(network, address string, c syscall.RawConn) error {
			var sockErr error
			_ = c.Control(func(fd uintptr) {
				sockErr = unix.SetsockoptInt(int(fd), unix.SOL_SOCKET, unix.SO_REUSEADDR, 1)
			})
			return sockErr
		},
	}

	listener, err := lc.Listen(nil, "tcp", listenAddr)
	if err != nil {
		return nil, err
	}

	if numWorkers <= 0 {
		numWorkers = runtime.NumCPU()
		if numWorkers < 1 {
			numWorkers = 1
		}
	}

	workers := make([]*epollWorker, 0, numWorkers)
	for i := 0; i < numWorkers; i++ {
		w, err := newEpollWorker(i)
		if err != nil {
			for _, prev := range workers {
				prev.stop()
			}
			_ = listener.Close()
			return nil, fmt.Errorf("epoll worker %d oluşturulamadı: %w", i, err)
		}
		workers = append(workers, w)
	}

	return &ProxyServer{
		listener: listener,
		limiter:  make(chan struct{}, maxConns),
		workers:  workers,
	}, nil
}

func (s *ProxyServer) Start() {
	for _, w := range s.workers {
		s.wg.Add(1)
		go w.run(&s.wg)
	}

	log.Printf("🚀 Epoll+Splice Proxy Başlatıldı | Adres: %s | Workers: %d | Max Bağlantı: %d",
		s.listener.Addr().String(), len(s.workers), cap(s.limiter))

	for {
		clientConn, err := s.listener.Accept()
		if err != nil {
			if s.shutdown.Load() {
				return
			}
			log.Printf("Bağlantı kabul hatası: %v", err)
			continue
		}

		if tcpConn, ok := clientConn.(*net.TCPConn); ok {
			_ = tcpConn.SetNoDelay(true)
		}

		select {
		case s.limiter <- struct{}{}:
			s.wg.Add(1)
			go func(conn net.Conn) {
				defer func() {
					<-s.limiter
					s.wg.Done()
				}()
				s.handleHandshakeAndRoute(conn)
			}(clientConn)
		default:
			_ = clientConn.Close()
		}
	}
}

func (s *ProxyServer) Stop() {
	s.shutdown.Store(true)
	_ = s.listener.Close()
	for _, w := range s.workers {
		w.stop()
	}
	log.Println("🛑 Sunucu durduruluyor, worker'ların kapanması bekleniyor...")
	s.wg.Wait()
	log.Println("👋 Sunucu güvenli bir şekilde kapatıldı.")
}

func readInitialRequest(conn net.Conn, buf []byte) (int, error) {
	total := 0
	for total < len(buf) {
		n, err := conn.Read(buf[total:])
		if n > 0 {
			total += n
			if bytes.Contains(buf[:total], headerEndSeq) {
				return total, nil
			}
		}
		if err != nil {
			if total > 0 {
				return total, nil
			}
			return total, err
		}
	}
	return total, nil
}

func extractRawFd(conn net.Conn) (int, error) {
	sc, ok := conn.(interface {
		SyscallConn() (syscall.RawConn, error)
	})
	if !ok {
		return -1, errors.New("connection does not implement SyscallConn")
	}
	rawConn, err := sc.SyscallConn()
	if err != nil {
		return -1, err
	}

	var dupFd int = -1
	var ctrlErr error
	err = rawConn.Control(func(fd uintptr) {
		dupFd, ctrlErr = unix.FcntlInt(fd, unix.F_DUPFD_CLOEXEC, 0)
	})
	if err != nil {
		return -1, err
	}
	if ctrlErr != nil {
		return -1, ctrlErr
	}
	return dupFd, nil
}

func (s *ProxyServer) handleHandshakeAndRoute(clientConn net.Conn) {
	_ = clientConn.SetReadDeadline(time.Now().Add(5 * time.Second))

	buf := bufferPool.Get().([]byte)
	defer bufferPool.Put(buf)

	n, err := readInitialRequest(clientConn, buf)
	if err != nil || n == 0 {
		_ = clientConn.Close()
		return
	}

	host, path, isWS := parseRequestTarget(buf[:n])
	hostCopy := strings.Clone(host)
	pathCopy := strings.Clone(path)

	route := resolveRoute(hostCopy, pathCopy)
	if route == nil || route.NetType == "" {
		_ = clientConn.Close()
		return
	}

	_ = clientConn.SetReadDeadline(time.Time{})

	backendConn, err := net.DialTimeout(route.NetType, route.NetAddr, 2*time.Second)
	if err != nil {
		_ = clientConn.Close()
		return
	}

	if tcpBackend, ok := backendConn.(*net.TCPConn); ok {
		_ = tcpBackend.SetNoDelay(true)
	}

	if !isWS {
		_ = backendConn.SetWriteDeadline(time.Now().Add(10 * time.Second))
	}
	if _, err := backendConn.Write(buf[:n]); err != nil {
		_ = backendConn.Close()
		_ = clientConn.Close()
		return
	}
	_ = backendConn.SetWriteDeadline(time.Time{})

	clientFd, err := extractRawFd(clientConn)
	if err != nil {
		_ = backendConn.Close()
		_ = clientConn.Close()
		return
	}
	_ = clientConn.Close()

	backendFd, err := extractRawFd(backendConn)
	if err != nil {
		_ = unix.Close(clientFd)
		_ = backendConn.Close()
		return
	}
	_ = backendConn.Close()

	idx := s.workerRR.Add(1) % uint64(len(s.workers))
	worker := s.workers[idx]

	pair := &proxiedPair{
		id:        s.pairSeq.Add(1),
		clientFd:  clientFd,
		backendFd: backendFd,
		worker:    worker,
		c2b: streamDir{
			srcFd:  clientFd,
			dstFd:  backendFd,
			pipeFd: [2]int{-1, -1},
		},
		b2c: streamDir{
			srcFd:  backendFd,
			dstFd:  clientFd,
			pipeFd: [2]int{-1, -1},
		},
	}
	pair.touch()

	worker.enqueue(pair)
}

func printUsage() {
	log.Println("USAGE:")
	log.Println("  port=[1881] router=[router.json] max=[4000] workers=[CPU]")
}

func main() {
	port := argument("port", "1881")
	routerFile := argument("router", "router.json")
	maxConnsStr := argument("max", "4000")
	workersStr := argument("workers", "0")

	maxConns, err := strconv.Atoi(maxConnsStr)
	if err != nil || maxConns <= 0 {
		maxConns = 4000
	}

	numWorkers, err := strconv.Atoi(workersStr)
	if err != nil || numWorkers < 0 {
		numWorkers = 0
	}

	if err := loadRoutes(routerFile); err != nil {
		printUsage()
		log.Fatalf("[X] router dosyası yüklenemedi: %v", err)
	}

	server, err := NewProxyServer(port, maxConns, numWorkers)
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