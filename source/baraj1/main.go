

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
	spliceChunkSize       = 64 * 1024
	maxHeaderBytes        = 32 * 1024
	epollBatchSize        = 256
	defaultIdleTTL        = 5 * time.Minute
	sweepInterval         = 10 * time.Second
	maxSpliceStepsPerTurn  = 4
	maxPipePoolPerWorker  = 2048
	defaultHandshakeWkr   = 64
	defaultHandshakeQueue = 512
	backendDialTimeout    = 2 * time.Second
	handshakeReadTimeout  = 10 * time.Second
	handshakeWriteTimeout = 5 * time.Second
)

var (
	crlf         = []byte("\r\n")
	headerEndSeq = []byte("\r\n\r\n")
)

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
	byHost   atomic.Value // map[string][]RouteEntry
	fallback atomic.Value // []RouteEntry
}

var router = &RouterTable{}

func normalizeHost(h string) string {
	h = strings.TrimSpace(strings.ToLower(h))
	if h == "" {
		return ""
	}
	if strings.HasPrefix(h, "[") {
		if host, _, err := net.SplitHostPort(h); err == nil {
			return strings.ToLower(host)
		}
		return strings.Trim(h, "[]")
	}
	if idx := strings.LastIndexByte(h, ':'); idx != -1 {
		if _, err := strconv.Atoi(h[idx+1:]); err == nil {
			return h[:idx]
		}
	}
	return h
}

func normalizePathPrefix(p string) string {
	if p == "" || p == "/" {
		return "/"
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	if len(p) > 1 {
		p = strings.TrimRight(p, "/")
	}
	return p
}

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

	var allRoutes []RouteEntry

	for domains, target := range rawMap {
		for _, domain := range strings.Split(domains, ",") {
			cleaned := strings.TrimSpace(domain)
			if cleaned == "" {
				continue
			}

			rawHost := cleaned
			rawPath := "/"
			if idx := strings.IndexByte(cleaned, '/'); idx != -1 {
				rawHost = cleaned[:idx]
				rawPath = cleaned[idx:]
			}

			host := normalizeHost(rawHost)
			pathPrefix := normalizePathPrefix(rawPath)

			netType, netAddr := "", ""
			if idx := strings.IndexByte(target, ':'); idx != -1 {
				netType = strings.TrimSpace(target[:idx])
				netAddr = strings.TrimSpace(target[idx+1:])
				if netType == "tcp" && !strings.Contains(netAddr, ":") {
					netAddr = "127.0.0.1:" + netAddr
				}
			}

			canonicalPattern := host + pathPrefix
			if pathPrefix == "/" && !strings.Contains(cleaned, "/") {
				canonicalPattern = host + "/"
			}

			allRoutes = append(allRoutes, RouteEntry{
				Pattern:    canonicalPattern,
				Host:       host,
				PathPrefix: pathPrefix,
				Target:     target,
				NetType:    netType,
				NetAddr:    netAddr,
			})
		}
	}

	sort.Slice(allRoutes, func(i, j int) bool {
		if len(allRoutes[i].PathPrefix) != len(allRoutes[j].PathPrefix) {
			return len(allRoutes[i].PathPrefix) > len(allRoutes[j].PathPrefix)
		}
		if len(allRoutes[i].Pattern) != len(allRoutes[j].Pattern) {
			return len(allRoutes[i].Pattern) > len(allRoutes[j].Pattern)
		}
		return allRoutes[i].Pattern < allRoutes[j].Pattern
	})

	hostMap := make(map[string][]RouteEntry)
	var fallbackRoutes []RouteEntry

	for _, entry := range allRoutes {
		if entry.Host == "" {
			fallbackRoutes = append(fallbackRoutes, entry)
		} else {
			hostMap[entry.Host] = append(hostMap[entry.Host], entry)
		}
	}

	router.byHost.Store(hostMap)
	router.fallback.Store(fallbackRoutes)
	log.Printf("🔄 Rotalar yüklendi. Toplam rota sayısı: %d", len(allRoutes))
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

func parseRequestTarget(buf []byte) (method string, host string, path string, isWebSocket bool) {
	idx := bytes.Index(buf, crlf)
	if idx == -1 {
		return "", "", "", false
	}
	requestLine := buf[:idx]

	firstSpace := bytes.IndexByte(requestLine, ' ')
	if firstSpace != -1 {
		method = bytesToString(requestLine[:firstSpace])
		restLine := requestLine[firstSpace+1:]
		secondSpace := bytes.IndexByte(restLine, ' ')
		if secondSpace != -1 {
			path = bytesToString(restLine[:secondSpace])
		} else {
			path = bytesToString(restLine)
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

	return method, host, path, hasUpgradeWS && hasConnUpgrade
}

func bytesToString(b []byte) string {
	if len(b) == 0 {
		return ""
	}
	return unsafe.String(unsafe.SliceData(b), len(b))
}

func pathMatchesPrefix(path, prefix string) bool {
	if prefix == "/" {
		return true
	}
	if path == prefix {
		return true
	}
	return strings.HasPrefix(path, prefix+"/")
}

func matchPrefix(routes []RouteEntry, path string) *RouteEntry {
	cleanPath := path
	if qIdx := strings.IndexByte(cleanPath, '?'); qIdx != -1 {
		cleanPath = cleanPath[:qIdx]
	}
	if cleanPath == "" {
		cleanPath = "/"
	}

	for i := range routes {
		entry := &routes[i]
		if entry.PathPrefix != "/" && pathMatchesPrefix(cleanPath, entry.PathPrefix) {
			return entry
		}
	}
	for i := range routes {
		entry := &routes[i]
		if entry.PathPrefix == "/" {
			return entry
		}
	}
	return nil
}

func resolveRoute(host, path string) *RouteEntry {
	normHost := normalizeHost(host)
	if normHost != "" {
		if val := router.byHost.Load(); val != nil {
			hostMap := val.(map[string][]RouteEntry)
			if matched := matchPrefix(hostMap[normHost], path); matched != nil {
				return matched
			}
		}
	}

	if val := router.fallback.Load(); val != nil {
		fallbackRoutes := val.([]RouteEntry)
		return matchPrefix(fallbackRoutes, path)
	}

	return nil
}

func logRequest(ip, method, host, path string, route *RouteEntry) {
	if len(method) > 8 {
		method = method[:8]
	}
	reqDesc := path
	if host != "" {
		reqDesc = host + path
	}
	matchedTarget := "<NONE>"
	if route != nil && route.Target != "" {
		matchedTarget = fmt.Sprintf("%s (%s)", route.Pattern, route.Target)
	}
	log.Printf("%-15s | %-8s | %s -> %s", ip, method, reqDesc, matchedTarget)
}

// --- Epoll + Splice Sabit Worker Altyapısı ---

type pipePair struct {
	r int
	w int
}

type fdWatchState struct {
	readOn  bool
	writeOn bool
}

func (s fdWatchState) events() uint32 {
	var ev uint32 = unix.EPOLLERR | unix.EPOLLHUP
	if s.readOn {
		ev |= unix.EPOLLIN
	}
	if s.writeOn {
		ev |= unix.EPOLLOUT
	}
	return ev
}

type streamDir struct {
	srcFd        int
	dstFd        int
	pipe         pipePair
	pipeBuffered int64
	wantWrite    bool
	eof          bool
	wrShutdown   bool
}

func allocPipePair() (pipePair, error) {
	var p [2]int
	if err := unix.Pipe2(p[:], unix.O_CLOEXEC|unix.O_NONBLOCK); err != nil {
		return pipePair{r: -1, w: -1}, err
	}
	if _, err := unix.FcntlInt(uintptr(p[1]), unix.F_SETPIPE_SZ, spliceChunkSize); err != nil && !errors.Is(err, unix.EPERM) {
		_ = unix.Close(p[0])
		_ = unix.Close(p[1])
		return pipePair{r: -1, w: -1}, err
	}
	return pipePair{r: p[0], w: p[1]}, nil
}

func closePipePairNow(p pipePair) {
	if p.r >= 0 {
		_ = unix.Close(p.r)
	}
	if p.w >= 0 {
		_ = unix.Close(p.w)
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
	clientIP   string
	target     string
	startedAt  time.Time
	clientFd   int
	backendFd  int
	server     *ProxyServer
	worker     *epollWorker
	c2b        streamDir
	b2c        streamDir
	lastActive atomic.Int64
	closing    atomic.Bool
	slotOnce   sync.Once
}

func (p *proxiedPair) touch() {
	p.lastActive.Store(time.Now().UnixNano())
}

func (p *proxiedPair) releaseSlot() {
	p.slotOnce.Do(func() {
		if p.server != nil {
			p.server.releaseConnSlot()
		}
	})
}

type epollWorker struct {
	id          int
	epFd        int
	wakeFd      int
	idleTimeout time.Duration

	pendingMu sync.Mutex
	pending   []*proxiedPair

	closeCh chan *proxiedPair

	pairs    map[uint64]*proxiedPair
	fdMap    map[int]streamBinding
	fdStates map[int]fdWatchState
	pipePool []pipePair
	shutdown atomic.Bool
}

func newEpollWorker(id int, idleTimeout time.Duration, queueCap int) (*epollWorker, error) {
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

	if queueCap < 1024 {
		queueCap = 1024
	}

	return &epollWorker{
		id:          id,
		epFd:        epFd,
		wakeFd:      wakeFd,
		idleTimeout: idleTimeout,
		closeCh:     make(chan *proxiedPair, queueCap),
		pairs:       make(map[uint64]*proxiedPair, 512),
		fdMap:       make(map[int]streamBinding, 1024),
		fdStates:    make(map[int]fdWatchState, 1024),
		pipePool:    make([]pipePair, 0, 256),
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
	w.pendingMu.Lock()
	w.pending = append(w.pending, p)
	w.pendingMu.Unlock()
	w.wakeup()
}

func (w *epollWorker) getPipe() (pipePair, error) {
	if n := len(w.pipePool); n > 0 {
		p := w.pipePool[n-1]
		w.pipePool[n-1] = pipePair{r: -1, w: -1}
		w.pipePool = w.pipePool[:n-1]
		return p, nil
	}
	return allocPipePair()
}

func (w *epollWorker) recyclePipe(p pipePair, buffered int64) {
	if p.r < 0 || p.w < 0 {
		return
	}
	if buffered == 0 && len(w.pipePool) < maxPipePoolPerWorker {
		w.pipePool = append(w.pipePool, p)
		return
	}
	closePipePairNow(p)
}

func (w *epollWorker) drainPipePool() {
	for _, p := range w.pipePool {
		closePipePairNow(p)
	}
	w.pipePool = nil
}

func (w *epollWorker) applyFdWatch(fd int, next fdWatchState) {
	if fd < 0 {
		return
	}
	prev, exists := w.fdStates[fd]
	if !exists {
		if !next.readOn && !next.writeOn {
			return
		}
		ev := unix.EpollEvent{
			Events: next.events(),
			Fd:     int32(fd),
		}
		if err := unix.EpollCtl(w.epFd, unix.EPOLL_CTL_ADD, fd, &ev); err == nil {
			w.fdStates[fd] = next
		}
		return
	}

	if prev == next {
		return
	}

	if !next.readOn && !next.writeOn {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, fd, nil)
		delete(w.fdStates, fd)
		return
	}

	ev := unix.EpollEvent{
		Events: next.events(),
		Fd:     int32(fd),
	}
	if err := unix.EpollCtl(w.epFd, unix.EPOLL_CTL_MOD, fd, &ev); err == nil {
		w.fdStates[fd] = next
	}
}

func (w *epollWorker) setReadWatch(fd int, enabled bool) {
	st := w.fdStates[fd]
	st.readOn = enabled
	w.applyFdWatch(fd, st)
}

func (w *epollWorker) setWriteWatch(fd int, enabled bool) {
	st := w.fdStates[fd]
	st.writeOn = enabled
	w.applyFdWatch(fd, st)
}

func (w *epollWorker) finalizeClosePair(p *proxiedPair) {
	if p.closing.Swap(true) {
		p.releaseSlot()
		return
	}
	p.releaseSlot()

	delete(w.pairs, p.id)

	if p.clientFd >= 0 {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, p.clientFd, nil)
		delete(w.fdMap, p.clientFd)
		delete(w.fdStates, p.clientFd)
		_ = unix.Shutdown(p.clientFd, unix.SHUT_RDWR)
		_ = unix.Close(p.clientFd)
		p.clientFd = -1
	}

	if p.backendFd >= 0 {
		_ = unix.EpollCtl(w.epFd, unix.EPOLL_CTL_DEL, p.backendFd, nil)
		delete(w.fdMap, p.backendFd)
		delete(w.fdStates, p.backendFd)
		_ = unix.Shutdown(p.backendFd, unix.SHUT_RDWR)
		_ = unix.Close(p.backendFd)
		p.backendFd = -1
	}

	w.recyclePipe(p.c2b.pipe, p.c2b.pipeBuffered)
	p.c2b.pipe = pipePair{r: -1, w: -1}
	p.c2b.pipeBuffered = 0

	w.recyclePipe(p.b2c.pipe, p.b2c.pipeBuffered)
	p.b2c.pipe = pipePair{r: -1, w: -1}
	p.b2c.pipeBuffered = 0
}

func (w *epollWorker) drainCloseQueue() {
	for {
		select {
		case p := <-w.closeCh:
			w.finalizeClosePair(p)
		default:
			return
		}
	}
}

func (w *epollWorker) attachPending() {
	w.pendingMu.Lock()
	if len(w.pending) == 0 {
		w.pendingMu.Unlock()
		return
	}
	batch := w.pending
	w.pending = nil
	w.pendingMu.Unlock()

	for _, p := range batch {
		if w.shutdown.Load() || p.closing.Load() {
			w.finalizeClosePair(p)
			continue
		}

		_ = unix.SetNonblock(p.clientFd, true)
		_ = unix.SetNonblock(p.backendFd, true)

		c2bPipe, err := w.getPipe()
		if err != nil {
			w.finalizeClosePair(p)
			continue
		}
		b2cPipe, err := w.getPipe()
		if err != nil {
			w.recyclePipe(c2bPipe, 0)
			w.finalizeClosePair(p)
			continue
		}

		p.c2b.pipe = c2bPipe
		p.b2c.pipe = b2cPipe

		w.pairs[p.id] = p
		w.fdMap[p.clientFd] = streamBinding{pair: p, dir: 1, d: &p.c2b}
		w.fdMap[p.backendFd] = streamBinding{pair: p, dir: 2, d: &p.b2c}

		w.setReadWatch(p.clientFd, true)
		w.setReadWatch(p.backendFd, true)

		w.stepDirection(p, 1, &p.c2b)
		if !p.closing.Load() {
			w.stepDirection(p, 2, &p.b2c)
		}
	}
}

func (w *epollWorker) flushPipeToDst(p *proxiedPair, d *streamDir) bool {
	for d.pipeBuffered > 0 {
		n, err := unix.Splice(d.pipe.r, nil, d.dstFd, nil, int(d.pipeBuffered), unix.SPLICE_F_NONBLOCK)
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			d.wantWrite = true
			w.setWriteWatch(d.dstFd, true)
			return false
		}
		if err != nil {
			w.finalizeClosePair(p)
			return false
		}
		if n == 0 {
			d.wantWrite = true
			w.setWriteWatch(d.dstFd, true)
			return false
		}
		d.pipeBuffered -= int64(n)
		p.touch()
	}

	if d.wantWrite {
		d.wantWrite = false
		w.setWriteWatch(d.dstFd, false)
	}

	if !d.eof && d.pipeBuffered < spliceChunkSize {
		w.setReadWatch(d.srcFd, true)
	}

	if d.eof && d.pipeBuffered == 0 {
		d.shutdownWriteOnce()
	}
	return true
}

func (w *epollWorker) stepDirection(p *proxiedPair, dir uint8, d *streamDir) {
	_ = dir
	if w.shutdown.Load() || p.closing.Load() {
		w.finalizeClosePair(p)
		return
	}

	if !w.flushPipeToDst(p, d) {
		return
	}

	if d.eof {
		w.setReadWatch(d.srcFd, false)
		return
	}

	steps := 0
	for d.pipeBuffered < spliceChunkSize && steps < maxSpliceStepsPerTurn {
		steps++
		n, err := unix.Splice(d.srcFd, nil, d.pipe.w, nil, spliceChunkSize-int(d.pipeBuffered), unix.SPLICE_F_NONBLOCK)
		if err == unix.EAGAIN || err == unix.EWOULDBLOCK {
			return
		}
		if err != nil {
			w.finalizeClosePair(p)
			return
		}
		if n == 0 {
			d.eof = true
			w.setReadWatch(d.srcFd, false)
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

	if d.pipeBuffered >= spliceChunkSize {
		w.setReadWatch(d.srcFd, false)
	}
}

func (w *epollWorker) sweepIdle() {
	if w.idleTimeout <= 0 {
		return
	}
	cutoff := time.Now().Add(-w.idleTimeout).UnixNano()

	var stale []*proxiedPair
	for _, p := range w.pairs {
		if p.lastActive.Load() < cutoff {
			stale = append(stale, p)
		}
	}

	for _, p := range stale {
		w.finalizeClosePair(p)
	}
}

func (w *epollWorker) closeAllActive() {
	active := make([]*proxiedPair, 0, len(w.pairs))
	for _, p := range w.pairs {
		active = append(active, p)
	}
	for _, p := range active {
		w.finalizeClosePair(p)
	}
	w.drainCloseQueue()
	w.drainPipePool()
}

func (w *epollWorker) run(wg *sync.WaitGroup) {
	defer wg.Done()
	defer func() {
		_ = unix.Close(w.wakeFd)
		_ = unix.Close(w.epFd)
	}()

	events := make([]unix.EpollEvent, epollBatchSize)
	lastSweep := time.Now()

	for {
		w.drainCloseQueue()

		if w.shutdown.Load() {
			w.closeAllActive()
			return
		}

		n, err := unix.EpollWait(w.epFd, events, 250)
		if err != nil {
			if errors.Is(err, syscall.EINTR) {
				continue
			}
			log.Printf("worker %d epoll_wait hatası: %v", w.id, err)
			w.closeAllActive()
			return
		}

		for i := 0; i < n; i++ {
			ev := events[i]
			fd := int(ev.Fd)
			if fd == w.wakeFd {
				w.drainWakeup()
				w.attachPending()
				w.drainCloseQueue()
				continue
			}

			bind, ok := w.fdMap[fd]
			if !ok || bind.pair == nil || bind.d == nil || bind.pair.closing.Load() {
				continue
			}

			if ev.Events&unix.EPOLLERR != 0 {
				w.finalizeClosePair(bind.pair)
				continue
			}

			if ev.Events&unix.EPOLLHUP != 0 && ev.Events&unix.EPOLLIN == 0 && ev.Events&unix.EPOLLOUT == 0 {
				w.finalizeClosePair(bind.pair)
				continue
			}

			if ev.Events&unix.EPOLLOUT != 0 {
				if fd == bind.pair.c2b.dstFd {
					w.stepDirection(bind.pair, 1, &bind.pair.c2b)
				}
				if !bind.pair.closing.Load() && fd == bind.pair.b2c.dstFd {
					w.stepDirection(bind.pair, 2, &bind.pair.b2c)
				}
			}

			if !bind.pair.closing.Load() && (ev.Events&unix.EPOLLIN != 0 || ev.Events&unix.EPOLLHUP != 0) {
				if fd == bind.pair.c2b.srcFd {
					w.stepDirection(bind.pair, 1, &bind.pair.c2b)
				}
				if !bind.pair.closing.Load() && fd == bind.pair.b2c.srcFd {
					w.stepDirection(bind.pair, 2, &bind.pair.b2c)
				}
			}
		}

		if time.Since(lastSweep) >= sweepInterval {
			lastSweep = time.Now()
			w.sweepIdle()
		}
	}
}

func (w *epollWorker) stop() {
	w.shutdown.Store(true)
	w.wakeup()
}

// --- ProxyServer ---

type handshakeJob struct {
	conn net.Conn
	ip   string
}

type ProxyServer struct {
	listener     net.Listener
	limiter      chan struct{}
	handshakeCh  chan handshakeJob
	numHSWorkers int
	workers      []*epollWorker
	workerRR     atomic.Uint64
	pairSeq      atomic.Uint64
	wg           sync.WaitGroup
	shutdown     atomic.Bool
}

func NewProxyServer(
	listenAddr string,
	maxConns int,
	numWorkers int,
	numHSWorkers int,
	hsQueueSize int,
	idleTimeout time.Duration,
) (*ProxyServer, error) {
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

	if numHSWorkers <= 0 {
		numHSWorkers = defaultHandshakeWkr
	}
	if hsQueueSize <= 0 {
		hsQueueSize = defaultHandshakeQueue
	}

	queueCap := maxConns
	if queueCap < 1024 {
		queueCap = 1024
	}

	workers := make([]*epollWorker, 0, numWorkers)
	for i := 0; i < numWorkers; i++ {
		w, err := newEpollWorker(i, idleTimeout, queueCap)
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
		listener:     listener,
		limiter:      make(chan struct{}, maxConns),
		handshakeCh:  make(chan handshakeJob, hsQueueSize),
		numHSWorkers: numHSWorkers,
		workers:      workers,
	}, nil
}

func extractClientIP(conn net.Conn) string {
	if conn == nil || conn.RemoteAddr() == nil {
		return ""
	}
	host, _, err := net.SplitHostPort(conn.RemoteAddr().String())
	if err != nil {
		return conn.RemoteAddr().String()
	}
	return host
}

func (s *ProxyServer) acquireConnSlot() bool {
	select {
	case s.limiter <- struct{}{}:
		return true
	default:
		return false
	}
}

func (s *ProxyServer) releaseConnSlot() {
	select {
	case <-s.limiter:
	default:
	}
}

func (s *ProxyServer) handshakeWorkerLoop() {
	defer s.wg.Done()
	for job := range s.handshakeCh {
		if s.shutdown.Load() {
			_ = job.conn.Close()
			s.releaseConnSlot()
			continue
		}
		s.handleHandshakeAndRoute(job.conn, job.ip)
	}
}

func (s *ProxyServer) Start() {
	for _, w := range s.workers {
		s.wg.Add(1)
		go w.run(&s.wg)
	}

	for i := 0; i < s.numHSWorkers; i++ {
		s.wg.Add(1)
		go s.handshakeWorkerLoop()
	}

	log.Printf("🚀 Epoll+Splice Proxy Başlatıldı | Adres: %s | EpollWorkers: %d | HSWorkers: %d | Max Bağlantı: %d",
		s.listener.Addr().String(), len(s.workers), s.numHSWorkers, cap(s.limiter))

	for {
		clientConn, err := s.listener.Accept()
		if err != nil {
			if s.shutdown.Load() {
				return
			}
			var ne net.Error
			if errors.As(err, &ne) && ne.Timeout() {
				time.Sleep(10 * time.Millisecond)
			} else if errors.Is(err, syscall.EMFILE) || errors.Is(err, syscall.ENFILE) {
				time.Sleep(25 * time.Millisecond)
			}
			log.Printf("Bağlantı kabul hatası: %v", err)
			continue
		}

		if tcpConn, ok := clientConn.(*net.TCPConn); ok {
			_ = tcpConn.SetNoDelay(true)
			_ = tcpConn.SetKeepAlive(true)
			_ = tcpConn.SetKeepAlivePeriod(30 * time.Second)
		}

		ip := extractClientIP(clientConn)
		if !s.acquireConnSlot() {
			_ = clientConn.Close()
			continue
		}

		select {
		case s.handshakeCh <- handshakeJob{conn: clientConn, ip: ip}:
		default:
			_ = clientConn.Close()
			s.releaseConnSlot()
		}
	}
}

func (s *ProxyServer) Stop() {
	s.shutdown.Store(true)
	_ = s.listener.Close()
	close(s.handshakeCh)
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
			if total > 0 && bytes.Contains(buf[:total], headerEndSeq) {
				return total, nil
			}
			return total, err
		}
	}
	return total, errors.New("header exceeds maxHeaderBytes")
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

func (s *ProxyServer) handleHandshakeAndRoute(clientConn net.Conn, clientIP string) {
	handedOff := false
	defer func() {
		if !handedOff {
			s.releaseConnSlot()
		}
	}()

	_ = clientConn.SetReadDeadline(time.Now().Add(handshakeReadTimeout))

	buf := bufferPool.Get().([]byte)
	defer bufferPool.Put(buf)

	n, err := readInitialRequest(clientConn, buf)
	if err != nil || n == 0 {
		_ = clientConn.Close()
		return
	}

	method, host, path, isWS := parseRequestTarget(buf[:n])
	methodCopy := strings.Clone(method)
	hostCopy := strings.Clone(host)
	pathCopy := strings.Clone(path)

	route := resolveRoute(hostCopy, pathCopy)
	logRequest(clientIP, methodCopy, hostCopy, pathCopy, route)

	if route == nil || route.NetType == "" {
		_ = clientConn.Close()
		return
	}

	_ = clientConn.SetReadDeadline(time.Time{})

	backendConn, err := net.DialTimeout(route.NetType, route.NetAddr, backendDialTimeout)
	if err != nil {
		log.Printf("⚠️ Backend bağlantı hatası (%s -> %s): %v", route.Pattern, route.Target, err)
		_ = clientConn.Close()
		return
	}

	if tcpBackend, ok := backendConn.(*net.TCPConn); ok {
		_ = tcpBackend.SetNoDelay(true)
		_ = tcpBackend.SetKeepAlive(true)
		_ = tcpBackend.SetKeepAlivePeriod(30 * time.Second)
	}

	if !isWS {
		_ = backendConn.SetWriteDeadline(time.Now().Add(handshakeWriteTimeout))
	}
	if _, err := backendConn.Write(buf[:n]); err != nil {
		log.Printf("⚠️ Backend yazma hatası (%s -> %s): %v", route.Pattern, route.Target, err)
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
		clientIP:  clientIP,
		target:    route.Target,
		startedAt: time.Now(),
		clientFd:  clientFd,
		backendFd: backendFd,
		server:    s,
		worker:    worker,
		c2b: streamDir{
			srcFd: clientFd,
			dstFd: backendFd,
			pipe:  pipePair{r: -1, w: -1},
		},
		b2c: streamDir{
			srcFd: backendFd,
			dstFd: clientFd,
			pipe:  pipePair{r: -1, w: -1},
		},
	}
	pair.touch()

	handedOff = true
	worker.enqueue(pair)
}

func printUsage() {
	log.Println("USAGE:")
	log.Println("  port=[1881] router=[router.json] max=[4000] workers=[CPU] hsw=[64] hsq=[512] idle=[5m]")
}

func main() {
	port := argument("port", "1881")
	routerFile := argument("router", "router.json")
	maxConnsStr := argument("max", "4000")
	workersStr := argument("workers", "0")
	hswStr := argument("hsw", strconv.Itoa(defaultHandshakeWkr))
	hsqStr := argument("hsq", strconv.Itoa(defaultHandshakeQueue))
	idleStr := argument("idle", defaultIdleTTL.String())

	maxConns, err := strconv.Atoi(maxConnsStr)
	if err != nil || maxConns <= 0 {
		maxConns = 4000
	}

	numWorkers, err := strconv.Atoi(workersStr)
	if err != nil || numWorkers < 0 {
		numWorkers = 0
	}

	numHSWorkers, err := strconv.Atoi(hswStr)
	if err != nil || numHSWorkers <= 0 {
		numHSWorkers = defaultHandshakeWkr
	}

	hsQueueSize, err := strconv.Atoi(hsqStr)
	if err != nil || hsQueueSize <= 0 {
		hsQueueSize = defaultHandshakeQueue
	}

	idleTimeout, err := time.ParseDuration(idleStr)
	if err != nil || idleTimeout < 0 {
		idleTimeout = defaultIdleTTL
	}

	if err := loadRoutes(routerFile); err != nil {
		printUsage()
		log.Fatalf("[X] router dosyası yüklenemedi: %v", err)
	}

	server, err := NewProxyServer(port, maxConns, numWorkers, numHSWorkers, hsQueueSize, idleTimeout)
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