package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/signal"
	"sort"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

const (
	defaultPort       = 8080
	maxRouterFileSize = 4 << 20
)

type options struct {
	port       int
	routerFile string
}

type routeTable struct {
	hostDefaults map[string]*httputil.ReverseProxy
	hostPrefixes map[string][]pathRoute
	pathPrefixes []pathRoute
}

type pathRoute struct {
	prefix string
	proxy  *httputil.ReverseProxy
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	opts, err := parseOptions(os.Args[1:])
	if err != nil {
		return err
	}

	initial, err := loadRoutes(opts.routerFile)
	if err != nil {
		return fmt.Errorf("load router file: %w", err)
	}

	var routes atomic.Value
	routes.Store(initial)

	listener, err := net.Listen("tcp", net.JoinHostPort("", strconv.Itoa(opts.port)))
	if err != nil {
		return fmt.Errorf("listen on port %d: %w", opts.port, err)
	}
	defer listener.Close()

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		table := routes.Load().(*routeTable)
		proxy := table.match(r.Host, r.URL.Path)
		if proxy == nil {
			http.NotFound(w, r)
			return
		}
		proxy.ServeHTTP(w, r)
	})

	server := &http.Server{
		Handler: handler,
	}

	serveErr := make(chan error, 1)
	go func() {
		serveErr <- server.Serve(listener)
	}()

	log.Printf("proxy listening on :%d (router: %s)", opts.port, opts.routerFile)

	signals := make(chan os.Signal, 1)
	signal.Notify(signals)
	defer signal.Stop(signals)

	for {
		select {
		case sig := <-signals:
			if isReloadSignal(sig) {
				reloaded, loadErr := loadRoutes(opts.routerFile)
				if loadErr != nil {
					log.Printf("router reload failed; keeping previous routes: %v", loadErr)
					continue
				}
				previous := routes.Load().(*routeTable)
				routes.Store(reloaded)
				previous.closeIdleConnections()
				log.Printf("router configuration reloaded from %s", opts.routerFile)
				continue
			}
			if !isShutdownSignal(sig) {
				log.Printf("ignoring signal %s", sig)
				continue
			}

			log.Printf("received %s; shutting down", sig)
			shutdownErr := server.Shutdown(context.Background())
			if shutdownErr != nil {
				_ = server.Close()
				return fmt.Errorf("graceful shutdown: %w", shutdownErr)
			}
			err := <-serveErr
			if err != nil && !errors.Is(err, http.ErrServerClosed) {
				return fmt.Errorf("serve: %w", err)
			}
			return nil
		case err := <-serveErr:
			if err != nil && !errors.Is(err, http.ErrServerClosed) {
				return fmt.Errorf("serve: %w", err)
			}
			return nil
		}
	}
}

func parseOptions(args []string) (options, error) {
	opts := options{
		port:       defaultPort,
		routerFile: "router.json",
	}
	seen := make(map[string]bool, len(args))
	for _, arg := range args {
		key, value, ok := strings.Cut(arg, "=")
		if !ok || key == "" || value == "" {
			return options{}, fmt.Errorf("invalid argument %q; expected key=value", arg)
		}
		if seen[key] {
			return options{}, fmt.Errorf("duplicate argument %q", key)
		}
		seen[key] = true
		switch key {
		case "port":
			port, err := strconv.Atoi(value)
			if err != nil || port < 1 || port > 65535 {
				return options{}, fmt.Errorf("invalid port %q; expected a number from 1 to 65535", value)
			}
			opts.port = port
		case "router":
			opts.routerFile = value
		default:
			return options{}, fmt.Errorf("unknown argument %q", key)
		}
	}
	return opts, nil
}

func loadRoutes(filename string) (*routeTable, error) {
	file, err := os.Open(filename)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxRouterFileSize+1))
	if err != nil {
		return nil, fmt.Errorf("read router file: %w", err)
	}
	if len(data) > maxRouterFileSize {
		return nil, fmt.Errorf("router file exceeds %d bytes", maxRouterFileSize)
	}

	var config map[string]string
	if err := json.Unmarshal(data, &config); err != nil {
		return nil, fmt.Errorf("decode JSON: %w", err)
	}
	if config == nil {
		return nil, errors.New("router configuration must be a JSON object")
	}

	table := &routeTable{
		hostDefaults: make(map[string]*httputil.ReverseProxy),
		hostPrefixes: make(map[string][]pathRoute),
	}
	for rawKey, rawTarget := range config {
		key := strings.TrimSpace(rawKey)
		if key == "" {
			return nil, errors.New("router keys cannot be empty")
		}
		proxy, err := newProxy(rawTarget)
		if err != nil {
			return nil, fmt.Errorf("route %q: %w", rawKey, err)
		}

		if strings.HasPrefix(key, "/") {
			if err := validateRoutePath(key); err != nil {
				return nil, fmt.Errorf("route %q: %w", rawKey, err)
			}
			if hasPathRoute(table.pathPrefixes, key) {
				return nil, fmt.Errorf("duplicate path route %q", key)
			}
			table.pathPrefixes = append(table.pathPrefixes, pathRoute{prefix: key, proxy: proxy})
			continue
		}

		hostPattern, routePath, hasPath := strings.Cut(key, "/")
		hostnames := strings.Split(hostPattern, ",")
		if hostPattern == "" || (hasPath && routePath == "") {
			return nil, fmt.Errorf("invalid host route %q", rawKey)
		}
		if hasPath {
			routePath = "/" + routePath
			if err := validateRoutePath(routePath); err != nil {
				return nil, fmt.Errorf("route %q: %w", rawKey, err)
			}
		}
		for _, hostname := range hostnames {
			hostname = normalizeHost(hostname)
			if hostname == "" || strings.ContainsAny(hostname, " /\\?#") {
				return nil, fmt.Errorf("invalid hostname in route %q", rawKey)
			}
			if hasPath {
				routes := table.hostPrefixes[hostname]
				if hasPathRoute(routes, routePath) {
					return nil, fmt.Errorf("duplicate route for host %q and path %q", hostname, routePath)
				}
				table.hostPrefixes[hostname] = append(routes, pathRoute{prefix: routePath, proxy: proxy})
			} else {
				if _, exists := table.hostDefaults[hostname]; exists {
					return nil, fmt.Errorf("duplicate default route for host %q", hostname)
				}
				table.hostDefaults[hostname] = proxy
			}
		}
	}

	sort.Slice(table.pathPrefixes, func(i, j int) bool {
		return len(table.pathPrefixes[i].prefix) > len(table.pathPrefixes[j].prefix)
	})
	for host := range table.hostPrefixes {
		sort.Slice(table.hostPrefixes[host], func(i, j int) bool {
			return len(table.hostPrefixes[host][i].prefix) > len(table.hostPrefixes[host][j].prefix)
		})
	}
	return table, nil
}

func newProxy(target string) (*httputil.ReverseProxy, error) {
	var network, address, urlHost string
	switch {
	case strings.HasPrefix(target, "tcp:"):
		address = strings.TrimPrefix(target, "tcp:")
		if address == "" {
			return nil, errors.New("TCP target is empty")
		}
		if _, err := strconv.Atoi(address); err == nil {
			port, _ := strconv.Atoi(address)
			if port < 1 || port > 65535 {
				return nil, fmt.Errorf("invalid TCP port %q", address)
			}
			address = net.JoinHostPort("127.0.0.1", address)
		}
		host, portText, err := net.SplitHostPort(address)
		if err != nil {
			return nil, fmt.Errorf("invalid TCP target %q: %w", address, err)
		}
		port, err := strconv.Atoi(portText)
		if err != nil || port < 1 || port > 65535 || host == "" {
			return nil, fmt.Errorf("invalid TCP target %q", address)
		}
		network = "tcp"
		urlHost = address
	case strings.HasPrefix(target, "unix:"):
		address = strings.TrimPrefix(target, "unix:")
		if address == "" {
			return nil, errors.New("Unix socket target is empty")
		}
		network = "unix"
		urlHost = "unix-backend"
	default:
		return nil, fmt.Errorf("unsupported target %q; expected tcp:host:port, tcp:port, or unix:path", target)
	}

	targetURL := &url.URL{Scheme: "http", Host: urlHost}
	dialer := &net.Dialer{KeepAlive: 30 * time.Second}
	transport := &http.Transport{
		Proxy: nil,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, address)
		},
		MaxIdleConns:        256,
		MaxIdleConnsPerHost: 64,
		IdleConnTimeout:     90 * time.Second,
	}
	proxy := &httputil.ReverseProxy{
		Transport: transport,
		Rewrite: func(request *httputil.ProxyRequest) {
			request.SetURL(targetURL)
			for _, header := range []string{
				"Forwarded",
				"X-Forwarded-For",
				"X-Forwarded-Host",
				"X-Forwarded-Proto",
			} {
				request.Out.Header.Del(header)
			}
			request.SetXForwarded()
		},
		FlushInterval: -1,
		ErrorLog:      log.New(os.Stderr, "proxy: ", log.LstdFlags),
		ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
			log.Printf(
				"upstream request failed: method=%q host=%q path=%q backend=%q error=%q",
				r.Method,
				r.Host,
				r.URL.Path,
				target,
				proxyErrorDetail(err),
			)
			http.Error(w, "upstream unavailable", http.StatusBadGateway)
		},
	}
	return proxy, nil
}

func proxyErrorDetail(err error) string {
	var urlErr *url.Error
	if errors.As(err, &urlErr) && urlErr.Err != nil {
		return fmt.Sprintf("%s: %v", urlErr.Op, urlErr.Err)
	}
	return err.Error()
}

func (table *routeTable) match(host, requestPath string) *httputil.ReverseProxy {
	host = normalizeRequestHost(host)
	if routes := table.hostPrefixes[host]; routes != nil {
		if proxy := matchPath(routes, requestPath); proxy != nil {
			return proxy
		}
	}
	if proxy := table.hostDefaults[host]; proxy != nil {
		return proxy
	}
	return matchPath(table.pathPrefixes, requestPath)
}

func (table *routeTable) closeIdleConnections() {
	seen := make(map[*httputil.ReverseProxy]struct{})
	closeProxy := func(proxy *httputil.ReverseProxy) {
		if _, exists := seen[proxy]; exists {
			return
		}
		seen[proxy] = struct{}{}
		if transport, ok := proxy.Transport.(interface{ CloseIdleConnections() }); ok {
			transport.CloseIdleConnections()
		}
	}
	for _, proxy := range table.hostDefaults {
		closeProxy(proxy)
	}
	for _, routes := range table.hostPrefixes {
		for _, route := range routes {
			closeProxy(route.proxy)
		}
	}
	for _, route := range table.pathPrefixes {
		closeProxy(route.proxy)
	}
}

func matchPath(routes []pathRoute, requestPath string) *httputil.ReverseProxy {
	for _, route := range routes {
		if pathHasPrefix(requestPath, route.prefix) {
			return route.proxy
		}
	}
	return nil
}

func pathHasPrefix(requestPath, prefix string) bool {
	return strings.HasPrefix(requestPath, prefix)
}

func validateRoutePath(path string) error {
	if path == "" || path[0] != '/' || strings.ContainsAny(path, "?#\\") {
		return errors.New("path route must be an absolute URL path without query, fragment, or backslash")
	}
	return nil
}

func hasPathRoute(routes []pathRoute, prefix string) bool {
	for _, route := range routes {
		if route.prefix == prefix {
			return true
		}
	}
	return false
}

func normalizeRequestHost(host string) string {
	if parsedHost, _, err := net.SplitHostPort(host); err == nil {
		host = parsedHost
	} else if strings.HasPrefix(host, "[") && strings.HasSuffix(host, "]") {
		host = strings.TrimSuffix(strings.TrimPrefix(host, "["), "]")
	}
	return normalizeHost(host)
}

func normalizeHost(host string) string {
	return strings.TrimSuffix(strings.ToLower(strings.TrimSpace(host)), ".")
}

func isReloadSignal(sig os.Signal) bool {
	name := strings.ToLower(sig.String())
	return name == "hangup" || name == "sighup"
}

func isShutdownSignal(sig os.Signal) bool {
	name := strings.ToLower(sig.String())
	return name == "interrupt" || name == "terminated"
}
