package main

import (
	"io"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"

	"github.com/kodluyo/sec"
	"github.com/kodluyo/sec/ser"
)

type cachedAsset struct {
	data        []byte
	contentType string
}

var (
	rawFiles    = make(map[string][]byte)
	renderCache = make(map[string]cachedAsset)
)

func main() {
	sitePath := sec.Argument("path", "/web/sites/app")
	basePath := normalizeBase(sec.Argument("base", ""))
	port := sec.Argument("port", "0.0.0.0:80")

	info, err := os.Stat(sitePath)
	if err != nil || !info.IsDir() {
		sec.Write("Geçerli bir klasör bulunamadı:", sitePath, err)
		os.Exit(1)
	}

	// 1. Verilen path altındaki tüm dosyaları dinamik olarak belleğe al
	if err := loadAllToMemory(os.DirFS(sitePath)); err != nil {
		sec.Write("Dosyalar belleğe alınamadı:", err)
		os.Exit(1)
	}

	// 2. {{(( ... ))}} ifadelerini strings.Builder ile birleştirip renderCache'e yaz
	compileAll()
	logCachedURLs(basePath)

	sec.Write("Renderer hazır -> path:", sitePath, "base:", basePath, "port:", port, "dosya:", len(renderCache))

	// HTTP sunucusunu başlat
	srv, mux, err := ser.Listen(port)
	if err != nil {
		sec.Write("Dinleme hatası:", err)
		os.Exit(1)
	}

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		log.Printf("%s %s %s", r.RemoteAddr, r.Method, r.URL.Path)
		serveCached(w, r, basePath)
	})

	sec.Write("Dinleniyor:", srv.Addr())
	if err := srv.Start(); err != nil {
		sec.Write("Sunucu durdu:", err)
		os.Exit(1)
	}
}

func loadAllToMemory(fsys fs.FS) error {
	return fs.WalkDir(fsys, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			return nil
		}
		data, err := fs.ReadFile(fsys, p)
		if err != nil {
			return err
		}
		clean := strings.TrimPrefix(path.Clean(p), "/")
		rawFiles[clean] = data
		return nil
	})
}

func compileAll() {
	for filePath, content := range rawFiles {
		ext := strings.ToLower(filepath.Ext(filePath))
		var finalBytes []byte

		if isRenderable(ext) {
			visited := map[string]bool{filePath: true}
			finalBytes = []byte(renderText(filePath, string(content), visited))
		} else {
			finalBytes = content
		}

		ctype := mime.TypeByExtension(ext)
		if ctype == "" {
			ctype = http.DetectContentType(finalBytes)
		}

		renderCache[filePath] = cachedAsset{
			data:        finalBytes,
			contentType: ctype,
		}
	}
}

func logCachedURLs(basePath string) {
	files := make([]string, 0, len(renderCache))
	for filePath := range renderCache {
		files = append(files, filePath)
	}
	sort.Strings(files)

	log.Println("Bellekteki dosyalar ve URL yolları:")
	for _, filePath := range files {
		routePath := filePath
		if path.Base(filePath) == "index.html" {
			routePath = path.Dir(filePath)
			if routePath == "." {
				routePath = ""
			}
		}

		urlPath := path.Join("/", strings.Trim(basePath, "/"), routePath)
		log.Printf("Dosya: %s -> URL: %s", filePath, (&url.URL{Path: urlPath}).EscapedPath())
	}
}

func renderText(currentFile, content string, visited map[string]bool) string {
	const openTag = "{{(("
	const closeTag = "))}}"

	if !strings.Contains(content, openTag) {
		return content
	}

	var sb strings.Builder
	sb.Grow(len(content))

	pos := 0
	for {
		start := strings.Index(content[pos:], openTag)
		if start == -1 {
			sb.WriteString(content[pos:])
			break
		}
		start += pos
		sb.WriteString(content[pos:start])

		afterOpen := start + len(openTag)
		end := strings.Index(content[afterOpen:], closeTag)
		if end == -1 {
			sb.WriteString(content[start:])
			break
		}
		end += afterOpen

		targetRaw := strings.TrimSpace(content[afterOpen:end])
		targetPath, ok := resolveImportPath(currentFile, targetRaw)

		if !ok {
			sec.Write("Uyarı: dosya bulunamadı:", targetRaw, "kaynak:", currentFile)
		} else if visited[targetPath] {
			sec.Write("Uyarı: döngüsel import atlandı:", targetPath, "kaynak:", currentFile)
		} else {
			visited[targetPath] = true
			sb.WriteString(renderText(targetPath, string(rawFiles[targetPath]), visited))
			delete(visited, targetPath)
		}

		pos = end + len(closeTag)
	}

	return sb.String()
}

func resolveImportPath(currentFile, target string) (string, bool) {
	if target == "" {
		return "", false
	}

	if strings.HasPrefix(target, "/") {
		clean := strings.TrimPrefix(path.Clean(target), "/")
		_, ok := rawFiles[clean]
		return clean, ok
	}

	dir := path.Dir(currentFile)
	if dir != "." {
		rel := strings.TrimPrefix(path.Clean(path.Join(dir, target)), "/")
		if _, ok := rawFiles[rel]; ok {
			return rel, true
		}
	}

	rootRel := strings.TrimPrefix(path.Clean("/"+target), "/")
	if _, ok := rawFiles[rootRel]; ok {
		return rootRel, true
	}

	return "", false
}

func serveCached(w http.ResponseWriter, r *http.Request, basePath string) {
	reqPath := r.URL.Path

	if basePath != "" {
		if reqPath != basePath && !strings.HasPrefix(reqPath, basePath+"/") {
			writeHTTPError(w, http.StatusNotFound, "404 page not found")
			return
		}
		reqPath = strings.TrimPrefix(reqPath, basePath)
	}

	clean := strings.TrimPrefix(path.Clean("/"+reqPath), "/")
	if clean == "" || clean == "." {
		clean = "index.html"
	}

	asset, ok := renderCache[clean]
	if !ok {
		indexCandidate := path.Join(clean, "index.html")
		if a, exists := renderCache[indexCandidate]; exists {
			asset = a
			ok = true
		}
	}

	if !ok {
		writeHTTPError(w, http.StatusNotFound, "404 page not found")
		return
	}

	w.Header().Set("Content-Type", asset.contentType)
	_, _ = w.Write(asset.data)
}

func writeHTTPError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	_, _ = io.WriteString(w, ser.ErrorPage(strconv.Itoa(status), message, "[k_] Static"))
}

func normalizeBase(base string) string {
	if base == "" || base == "/" {
		return ""
	}
	return "/" + strings.Trim(base, "/")
}

func isRenderable(ext string) bool {
	switch ext {
	case ".html", ".htm", ".js", ".css", ".svg", ".txt", ".xml", ".json":
		return true
	default:
		return false
	}
}
