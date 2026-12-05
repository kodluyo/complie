package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"

	_ "github.com/go-sql-driver/mysql"

	. "github.com/kodluyo/sec"
	"github.com/kodluyo/sec/gate"
)

type DBEditor struct {
	DB *sql.DB
}

type QueryRequest struct {
	DB  string `json:"db"`
	SQL string `json:"sql"`
}

func (h *DBEditor) UI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	w.Header().Set("Pragma", "no-cache")
	w.Header().Set("Expires", "0")

	path := r.URL.Path

	var filePath, contentType string

	switch {
	case strings.HasSuffix(path, "/"), strings.HasSuffix(path, "/index.html"):
		filePath = "index.html"
		contentType = "text/html; charset=utf-8"
	case strings.HasSuffix(path, "/index.js"):
		filePath = "index.js"
		contentType = "application/javascript; charset=utf-8"
	default:
		http.NotFound(w, r)
		return
	}

	data, err := os.ReadFile(filePath)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", contentType)
	_, _ = w.Write(data)
}

func (h *DBEditor) RunSQL(w http.ResponseWriter, r *http.Request) {
	var req QueryRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.SQL) == "" {
		http.Error(w, "sql query is required", http.StatusBadRequest)
		return
	}

	conn, err := h.DB.Conn(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer conn.Close()

	if req.DB != "" {
		if !isSafeIdent(req.DB) {
			http.Error(w, "invalid database name", http.StatusBadRequest)
			return
		}
		if _, err := conn.ExecContext(r.Context(), fmt.Sprintf("USE `%s`", req.DB)); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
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
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		defer rows.Close()

		cols, err := rows.Columns()
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		result, err := scanRowsToMaps(rows, cols)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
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
		http.Error(w, err.Error(), http.StatusBadRequest)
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

func writeJSON(w http.ResponseWriter, data any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(data)
}

func main() {
	db, err := sql.Open("mysql", "master:master@tcp(127.0.0.1:3306)/")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("DB baglanti hatasi: %v", err)
	}

	editor := &DBEditor{DB: db}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /root", editor.UI)
	mux.HandleFunc("GET /root/", editor.UI)
	mux.HandleFunc("POST /root/api/db/query", editor.RunSQL)
	mux.HandleFunc("POST /root/api/db/export", editor.ExportTables)
	mux.HandleFunc("POST /root/api/db/import", editor.ImportTables)

	pass := Argument("pass", "PAROLA_SECRET")
	port := Argument("port", "0.0.0.0:80")
	listener, err := Listen(port)
	if err != nil {
		log.Fatalf("Dinleyici baslatilamadi (%s): %v", port, err)
	}

	securityGate := gate.NewGate("/", pass)
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if securityGate.Check(w, r) {
			return
		}
		mux.ServeHTTP(w, r)
	})

	Write("DB editor listening on", port)
	log.Fatal(http.Serve(listener, handler))
}
