package main

import (
	"database/sql"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net/http"
	"strconv"
	"strings"

	_ "github.com/go-sql-driver/mysql"

	. "github.com/kodluyo/sec"
	"github.com/kodluyo/sec/gate"
	"github.com/kodluyo/sec/ser"
)

//go:embed public
var publicFiles embed.FS

type DBEditor struct {
	DB       *sql.DB
	RootPath string
}

type QueryRequest struct {
	DB  string `json:"db"`
	SQL string `json:"sql"`
}

func (h *DBEditor) UI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	w.Header().Set("Pragma", "no-cache")
	w.Header().Set("Expires", "0")

	switch r.URL.Path {
	case h.RootPath, h.RootPath + "/", h.RootPath + "/index.html":
		data, err := fs.ReadFile(publicFiles, "public/index.html")
		if err != nil {
			writeHTTPError(w, http.StatusInternalServerError, err.Error())
			return
		}
		data = []byte(strings.ReplaceAll(string(data), "{{ROOT_PATH}}", h.RootPath))
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(data)
	default:
		publicFS, err := fs.Sub(publicFiles, "public")
		if err != nil {
			writeHTTPError(w, http.StatusInternalServerError, err.Error())
			return
		}
		staticHandler := http.StripPrefix(h.RootPath+"/", http.FileServer(http.FS(publicFS)))
		staticHandler.ServeHTTP(w, r)
	}
}

func (h *DBEditor) RunSQL(w http.ResponseWriter, r *http.Request) {
	var req QueryRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.SQL) == "" {
		writeHTTPError(w, http.StatusBadRequest, "sql query is required")
		return
	}

	conn, err := h.DB.Conn(r.Context())
	if err != nil {
		writeHTTPError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer conn.Close()

	if req.DB != "" {
		if !isSafeIdent(req.DB) {
			writeHTTPError(w, http.StatusBadRequest, "invalid database name")
			return
		}
		if _, err := conn.ExecContext(r.Context(), fmt.Sprintf("USE `%s`", req.DB)); err != nil {
			writeHTTPError(w, http.StatusBadRequest, err.Error())
			return
		}
	}

	sqlText := strings.TrimSpace(req.SQL)
	fields := strings.Fields(sqlText)
	firstWord := strings.ToUpper(fields[0])
	isReadQuery := firstWord == "SELECT" || firstWord == "SHOW" || firstWord == "WITH" || firstWord == "DESCRIBE" || firstWord == "EXPLAIN" || firstWord == "PRAGMA"
	if isDataMutationSQL(sqlText) {
		logDataMutation(req.DB, sqlText)
	}

	if isReadQuery {
		rows, err := conn.QueryContext(r.Context(), sqlText)
		if err != nil {
			writeHTTPError(w, http.StatusBadRequest, err.Error())
			return
		}
		defer rows.Close()

		cols, err := rows.Columns()
		if err != nil {
			writeHTTPError(w, http.StatusInternalServerError, err.Error())
			return
		}

		result, err := scanRowsToMaps(rows, cols)
		if err != nil {
			writeHTTPError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, map[string]any{
			"type":          "rows",
			"columns":       cols,
			"rows":          result,
			"rows_returned": len(result),
		})
		return
	}

	res, err := conn.ExecContext(r.Context(), sqlText)
	if err != nil {
		writeHTTPError(w, http.StatusBadRequest, err.Error())
		return
	}
	affected, _ := res.RowsAffected()
	lastID, _ := res.LastInsertId()
	writeJSON(w, map[string]any{
		"type":           "exec",
		"rows_affected":  affected,
		"last_insert_id": lastID,
	})
}

func scanRowsToMaps(rows *sql.Rows, cols []string) ([]map[string]any, error) {
	result := make([]map[string]any, 0)
	for rows.Next() {
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, err
		}
		rowMap := make(map[string]any, len(cols))
		for i, col := range cols {
			if b, ok := vals[i].([]byte); ok {
				rowMap[col] = string(b)
			} else {
				rowMap[col] = vals[i]
			}
		}
		result = append(result, rowMap)
	}
	return result, rows.Err()
}

func isSafeIdent(s string) bool {
	if s == "" {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-'
		if !ok {
			return false
		}
	}
	return true
}

func normalizeMountPath(value string) (string, error) {
	value = strings.TrimSpace(value)
	if value == "" || value == "/" {
		return "", nil
	}
	if !strings.HasPrefix(value, "/") {
		value = "/" + value
	}
	value = strings.TrimSuffix(value, "/")
	for _, segment := range strings.Split(value[1:], "/") {
		if !isSafeMountSegment(segment) {
			return "", fmt.Errorf("path must contain valid URL path segments")
		}
	}
	return value, nil
}

func isSafeMountSegment(segment string) bool {
	Write("Mount segment:", segment)
	if segment == "" || segment == "." || segment == ".." {
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, data any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(data)
}

func writeHTTPError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	Write("HTTP Error:", status, message)
	_, _ = io.WriteString(w, ser.ErrorPage(strconv.Itoa(status), message, "[k_] DB Manager"))
}

func newMux(editor *DBEditor) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET "+editor.RootPath, editor.UI)
	mux.HandleFunc("GET "+editor.RootPath+"/", editor.UI)
	mux.HandleFunc("POST "+editor.RootPath+"/api/db/query", editor.RunSQL)
	mux.HandleFunc("POST "+editor.RootPath+"/api/db/export", editor.ExportTables)
	mux.HandleFunc("POST "+editor.RootPath+"/api/db/import", editor.ImportTables)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeHTTPError(w, http.StatusNotFound, "404 page not found")
	})
	return mux
}

func main() {
	db, err := sql.Open("mysql", "master:master@unix(/var/run/mysqld/mysqld.sock)/")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("DB baglanti hatasi: %v", err)
	}

	mountPath, err := normalizeMountPath(Argument("path", "/!dbmanager"))
	if err != nil {
		log.Fatalf("Gecersiz path parametresi: %v", err)
	}
	rootPath := mountPath + "/root"
	editor := &DBEditor{DB: db, RootPath: rootPath}
	pass := Argument("pass", "PAROLA_SECRET")
	port := Argument("port", "/app/.socket/dbmanager.sock")
	srv, mux, err := ser.Listen(port)
	if err != nil {
		log.Fatalf("Dinleyici baslatilamadi (%s): %v", port, err)
	}

	routes := newMux(editor)
	securityGate := gate.NewGate(mountPath, pass)
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if securityGate.Check(w, r) {
			return
		}
		routes.ServeHTTP(w, r)
	})
	mux.Handle("/", handler)

	Write("DB editor listening on", port)
	if err := srv.Start(); err != nil {
		log.Fatalf("Sunucu hatasi: %v", err)
	}
}
