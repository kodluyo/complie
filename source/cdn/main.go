package main

import (
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/kodluyo/sec"
	"github.com/kodluyo/sec/ser"
)

var (
	port      string
	cdnPath   string
	basePath  string
	cacheSecs int
)

var extraMimeTypes = map[string]string{
	".webp":  "image/webp",
	".avif":  "image/avif",
	".svg":   "image/svg+xml",
	".woff":  "font/woff",
	".woff2": "font/woff2",
	".ttf":   "font/ttf",
	".eot":   "application/vnd.ms-fontobject",
	".js":    "application/javascript; charset=utf-8",
	".mjs":   "application/javascript; charset=utf-8",
	".css":   "text/css; charset=utf-8",
	".json":  "application/json; charset=utf-8",
	".wasm":  "application/wasm",
}

func printUsage() {
	fmt.Fprintln(os.Stderr, "USAGE:")
	fmt.Fprintln(os.Stderr, "  cdn -port=<ip:port|unix_socket> -path=<cdn_dir> [-base=<url_base>] [-time=<seconds>]")
	fmt.Fprintln(os.Stderr, "")
	fmt.Fprintln(os.Stderr, "Parametreler:")
	fmt.Fprintln(os.Stderr, "  port   Zorunlu. Dinlenecek TCP ip:port (örn: 0.0.0.0:80) veya Unix socket yolu")
	fmt.Fprintln(os.Stderr, "  path   Zorunlu. Dosya sistemindeki CDN kök dizini (örn: /web/sites/cdn)")
	fmt.Fprintln(os.Stderr, "  base   İsteğe bağlı. URL başından kırpılacak temel yol (varsayılan: /)")
	fmt.Fprintln(os.Stderr, "  time   İsteğe bağlı. Saniye cinsinden cache süresi (varsayılan: 31536000)")
}

func main() {

	sec.Write("HELLO: cdn server starting...")

	port = strings.TrimSpace(sec.Argument("port", ""))
	cdnPath = strings.TrimSpace(sec.Argument("path", ""))
	basePath = strings.TrimSpace(sec.Argument("base", "/"))
	timeArg := strings.TrimSpace(sec.Argument("time", "31536000"))

	sec.Write("HELLO: cdn server starting...")
	if port == "" || cdnPath == "" {
		printUsage()
		fmt.Fprintln(os.Stderr, "\nHata: 'port' ve 'path' parametreleri zorunludur.")
		os.Exit(1)
	}

	var err error
	cacheSecs, err = strconv.Atoi(timeArg)
	if err != nil || cacheSecs < 0 {
		printUsage()
		fmt.Fprintf(os.Stderr, "\nHata: geçersiz 'time' değeri: %q\n", timeArg)
		os.Exit(1)
	}

	cdnPath = filepath.Clean(cdnPath)
	if info, statErr := os.Stat(cdnPath); statErr != nil || !info.IsDir() {
		fmt.Fprintf(os.Stderr, "Hata: CDN dizini bulunamadı veya geçerli bir dizin değil: %s\n", cdnPath)
		os.Exit(1)
	}

	basePath = normalizeBasePath(basePath)

	srv, mux, err := ser.Listen(port)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Hata: dinleyici başlatılamadı (%s): %v\n", port, err)
		os.Exit(1)
	}
	_ = srv // Gerekirse srv üzerinde ek Timeout ayarları yapılabilir.

	mux.HandleFunc("/", cdnHandler)

	fmt.Println("TIME,METHOD,IP,REQUEST,FILE")
	srv.Start()
}

func normalizeBasePath(b string) string {
	if b == "" || b == "/" {
		return "/"
	}
	if !strings.HasPrefix(b, "/") {
		b = "/" + b
	}
	return strings.TrimRight(b, "/")
}

func cdnHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		setCORSHeaders(w)
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}

	relPath, ok := resolveRelativePath(r.URL.Path, basePath)
	if !ok {
		http.NotFound(w, r)
		return
	}

	// Path traversal saldırılarını engellemek için temizleme ve kök dizin kontrolü
	cleanRel := filepath.Clean("/" + relPath)
	fullPath := filepath.Join(cdnPath, cleanRel)
	if !isSubPath(cdnPath, fullPath) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	clientIP := getClientIP(r)
	fmt.Printf("%s,%8s,[%s],%s, %s\n",
		time.Now().Format("2006-01-02 15:04:05"),
		r.Method,
		clientIP,
		r.URL.Path,
		fullPath,
	)

	info, err := os.Stat(fullPath)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}

	file, err := os.Open(fullPath)
	if err != nil {
		http.Error(w, "Internal Server Error", http.StatusInternalServerError)
		return
	}
	defer file.Close()

	contentType := detectMimeType(fullPath, file)
	w.Header().Set("Content-Type", contentType)

	setCacheHeaders(w, cacheSecs)
	setCloudflareHeaders(w, cacheSecs)
	setCORSHeaders(w)

	// http.ServeContent; Range, HEAD, Last-Modified ve If-Modified-Since (304) desteklerini otomatik yönetir.
	http.ServeContent(w, r, info.Name(), info.ModTime(), file)
}

func resolveRelativePath(reqPath, base string) (string, bool) {
	if base == "/" {
		return reqPath, true
	}
	if reqPath == base {
		return "", false
	}
	if !strings.HasPrefix(reqPath, base+"/") {
		return "", false
	}
	return strings.TrimPrefix(reqPath, base), true
}

func isSubPath(root, target string) bool {
	rel, err := filepath.Rel(root, target)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

func getClientIP(r *http.Request) string {
	// Cloudflare gerçek ziyaretçi IP'si
	if cfIP := strings.TrimSpace(r.Header.Get("CF-Connecting-IP")); cfIP != "" {
		return cfIP
	}
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		parts := strings.Split(xff, ",")
		if len(parts) > 0 {
			return strings.TrimSpace(parts[0])
		}
	}
	if xRealIP := strings.TrimSpace(r.Header.Get("X-Real-IP")); xRealIP != "" {
		return xRealIP
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil && host != "" {
		return host
	}
	return r.RemoteAddr
}

func detectMimeType(filePath string, file *os.File) string {
	ext := strings.ToLower(filepath.Ext(filePath))
	if m := mime.TypeByExtension(ext); m != "" {
		return m
	}
	if m, ok := extraMimeTypes[ext]; ok {
		return m
	}

	buf := make([]byte, 512)
	n, err := file.Read(buf)
	_, _ = file.Seek(0, io.SeekStart)
	if err == nil && n > 0 {
		return http.DetectContentType(buf[:n])
	}
	return "application/octet-stream"
}

func setCacheHeaders(w http.ResponseWriter, seconds int) {
	if seconds <= 0 {
		w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
		w.Header().Set("Pragma", "no-cache")
		w.Header().Set("Expires", "0")
		return
	}

	w.Header().Set("Cache-Control", fmt.Sprintf("public, max-age=%d, s-maxage=%d", seconds, seconds))
	w.Header().Set("Pragma", "public")
	w.Header().Set("Expires", time.Now().UTC().Add(time.Duration(seconds)*time.Second).Format(http.TimeFormat))
}

func setCloudflareHeaders(w http.ResponseWriter, seconds int) {
	if seconds > 0 {
		w.Header().Set("CDN-Cache-Control", fmt.Sprintf("max-age=%d", seconds))
		w.Header().Set("Cloudflare-CDN-Cache-Control", fmt.Sprintf("max-age=%d", seconds))
	} else {
		w.Header().Set("CDN-Cache-Control", "no-store")
	}
	w.Header().Set("Vary", "Accept-Encoding")
}

func setCORSHeaders(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
}
