package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http"
	"os"
	"strconv"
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

type CreateTableRequest struct {
	Name    string        `json:"name"`
	Columns []TableColumn `json:"columns"`
}

type TableColumn struct {
	Name           string `json:"name"`
	Type           string `json:"type"`
	Length         int    `json:"length"`
	Nullable       bool   `json:"nullable"`
	IndexType      string `json:"index_type"`
	DefaultEnabled bool   `json:"default_enabled"`
	DefaultValue   string `json:"default_value"`
}

func (h *DBEditor) UI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	w.Header().Set("Pragma", "no-cache")
	w.Header().Set("Expires", "0")

	data, err := os.ReadFile("index.html")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write(data)
}

func (h *DBEditor) Databases(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query("SHOW DATABASES")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var dbs []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err == nil {
			dbs = append(dbs, name)
		}
	}
	writeJSON(w, dbs)
}

func (h *DBEditor) Tables(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	var (
		rows *sql.Rows
		err  error
	)
	if dbName != "" {
		if !isSafeIdent(dbName) {
			http.Error(w, "invalid database name", http.StatusBadRequest)
			return
		}
		rows, err = h.DB.Query(fmt.Sprintf("SHOW TABLES FROM `%s`", dbName))
	} else {
		rows, err = h.DB.Query("SHOW TABLES")
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var tables []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err == nil {
			tables = append(tables, name)
		}
	}
	writeJSON(w, tables)
}

func (h *DBEditor) CreateTable(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	var req CreateTableRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}

	query, err := buildCreateTableSQL(dbName, req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if _, err := h.DB.ExecContext(r.Context(), query); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, map[string]string{"table": req.Name})
}

func buildCreateTableSQL(dbName string, req CreateTableRequest) (string, error) {
	if !isSafeIdent(dbName) || !isSafeIdent(req.Name) {
		return "", fmt.Errorf("invalid database or table name")
	}
	if len(req.Columns) == 0 {
		return "", fmt.Errorf("at least one column is required")
	}

	seen := make(map[string]struct{}, len(req.Columns))
	definitions := make([]string, 0, len(req.Columns)+1)
	var primaryColumn string
	for i, column := range req.Columns {
		if !isSafeIdent(column.Name) {
			return "", fmt.Errorf("invalid column name")
		}
		key := strings.ToLower(column.Name)
		if _, exists := seen[key]; exists {
			return "", fmt.Errorf("duplicate column name: %s", column.Name)
		}
		seen[key] = struct{}{}
		rawType := strings.ToUpper(column.Type)
		columnType := rawType
		switch columnType {
		case "INT", "BIGINT", "TEXT", "DATE", "TIME", "DATETIME", "TIMESTAMP", "BOOLEAN":
		case "VARCHAR":
			if column.Length < 1 || column.Length > 65535 {
				return "", fmt.Errorf("VARCHAR length must be between 1 and 65535")
			}
			columnType = fmt.Sprintf("VARCHAR(%d)", column.Length)
		case "DECIMAL":
			columnType = "DECIMAL(10,2)"
		default:
			return "", fmt.Errorf("unsupported column type: %s", column.Type)
		}

		indexType := strings.ToUpper(column.IndexType)
		switch indexType {
		case "", "NONE":
			indexType = "NONE"
		case "PRIMARY", "INDEX", "UNIQ":
		default:
			return "", fmt.Errorf("unsupported index type: %s", column.IndexType)
		}
		if indexType == "PRIMARY" {
			if rawType != "INT" && rawType != "BIGINT" {
				return "", fmt.Errorf("PRIMARY columns must use INT or BIGINT")
			}
			if primaryColumn != "" {
				return "", fmt.Errorf("only one PRIMARY column is supported")
			}
			if column.DefaultEnabled {
				return "", fmt.Errorf("PRIMARY auto increment columns cannot have a default")
			}
			primaryColumn = fmt.Sprintf("`%s`", column.Name)
		}

		definition := fmt.Sprintf("`%s` %s", column.Name, columnType)
		if indexType == "PRIMARY" || !column.Nullable {
			definition += " NOT NULL"
		} else {
			definition += " NULL"
		}
		if indexType == "PRIMARY" {
			definition += " AUTO_INCREMENT"
		}
		if column.DefaultEnabled {
			defaultSQL, err := columnDefaultSQL(rawType, column.DefaultValue)
			if err != nil {
				return "", fmt.Errorf("invalid default for column %s: %w", column.Name, err)
			}
			definition += " DEFAULT " + defaultSQL
		}
		definitions = append(definitions, definition)
		if indexType == "UNIQ" {
			definitions = append(definitions, fmt.Sprintf("UNIQUE KEY `uq_%d` (`%s`)", i+1, column.Name))
		}
		if indexType == "INDEX" {
			definitions = append(definitions, fmt.Sprintf("KEY `idx_%d` (`%s`)", i+1, column.Name))
		}
	}
	if primaryColumn != "" {
		definitions = append(definitions, "PRIMARY KEY ("+primaryColumn+")")
	}

	return fmt.Sprintf(
		"CREATE TABLE `%s`.`%s` (%s)",
		dbName,
		req.Name,
		strings.Join(definitions, ", "),
	), nil
}

func columnDefaultSQL(columnType, value string) (string, error) {
	value = strings.TrimSpace(value)
	upperValue := strings.ToUpper(value)
	switch columnType {
	case "DATE":
		if upperValue == "CURRENT_DATE" || upperValue == "NOW()" {
			return upperValue, nil
		}
	case "TIME":
		if upperValue == "CURRENT_TIME" || upperValue == "NOW()" {
			return upperValue, nil
		}
	case "DATETIME", "TIMESTAMP":
		if upperValue == "CURRENT_TIMESTAMP" || upperValue == "NOW()" {
			return upperValue, nil
		}
	case "INT", "BIGINT":
		if _, err := strconv.ParseInt(value, 10, 64); err != nil {
			return "", fmt.Errorf("expected an integer")
		}
		return value, nil
	case "DECIMAL":
		number, err := strconv.ParseFloat(value, 64)
		if err != nil || math.IsInf(number, 0) || math.IsNaN(number) {
			return "", fmt.Errorf("expected a number")
		}
		return value, nil
	case "BOOLEAN":
		switch upperValue {
		case "TRUE", "FALSE", "0", "1":
			return upperValue, nil
		default:
			return "", fmt.Errorf("expected TRUE, FALSE, 0, or 1")
		}
	}
	return "'" + strings.ReplaceAll(value, "'", "''") + "'", nil
}

func qualifiedTable(dbName, table string) (string, error) {
	if !isSafeIdent(table) {
		return "", fmt.Errorf("invalid table name")
	}
	if dbName != "" {
		if !isSafeIdent(dbName) {
			return "", fmt.Errorf("invalid database name")
		}
		return fmt.Sprintf("`%s`.`%s`", dbName, table), nil
	}
	return fmt.Sprintf("`%s`", table), nil
}

func (h *DBEditor) Rows(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	table := r.URL.Query().Get("table")
	qtbl, err := qualifiedTable(dbName, table)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	rows, err := h.DB.Query(fmt.Sprintf("SELECT * FROM %s LIMIT 100", qtbl))
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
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
		"columns": cols,
		"rows":    result,
	})
}

func (h *DBEditor) Insert(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	table := r.URL.Query().Get("table")
	qtbl, err := qualifiedTable(dbName, table)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	var payload map[string]any
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil || len(payload) == 0 {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}

	var cols []string
	var placeholders []string
	var args []any
	for k, v := range payload {
		if !isSafeIdent(k) {
			http.Error(w, "invalid column name", http.StatusBadRequest)
			return
		}
		cols = append(cols, "`"+k+"`")
		placeholders = append(placeholders, "?")
		args = append(args, v)
	}

	query := fmt.Sprintf(
		"INSERT INTO %s (%s) VALUES (%s)",
		qtbl,
		strings.Join(cols, ", "),
		strings.Join(placeholders, ", "),
	)
	res, err := h.DB.Exec(query, args...)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	id, _ := res.LastInsertId()
	writeJSON(w, map[string]any{"inserted_id": id})
}

func (h *DBEditor) UpdateByID(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	table := r.URL.Query().Get("table")
	id := r.URL.Query().Get("id")
	qtbl, err := qualifiedTable(dbName, table)
	if err != nil || id == "" {
		http.Error(w, "invalid parameters", http.StatusBadRequest)
		return
	}

	var payload map[string]any
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil || len(payload) == 0 {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}

	var sets []string
	var args []any
	for k, v := range payload {
		if !isSafeIdent(k) {
			http.Error(w, "invalid column name", http.StatusBadRequest)
			return
		}
		sets = append(sets, fmt.Sprintf("`%s` = ?", k))
		args = append(args, v)
	}
	args = append(args, id)

	query := fmt.Sprintf("UPDATE %s SET %s WHERE id = ?", qtbl, strings.Join(sets, ", "))
	res, err := h.DB.Exec(query, args...)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	affected, _ := res.RowsAffected()
	writeJSON(w, map[string]any{"rows_affected": affected})
}

func (h *DBEditor) DeleteByID(w http.ResponseWriter, r *http.Request) {
	dbName := r.URL.Query().Get("db")
	table := r.URL.Query().Get("table")
	id := r.URL.Query().Get("id")
	qtbl, err := qualifiedTable(dbName, table)
	if err != nil || id == "" {
		http.Error(w, "invalid parameters", http.StatusBadRequest)
		return
	}

	res, err := h.DB.Exec(fmt.Sprintf("DELETE FROM %s WHERE id = ?", qtbl), id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	affected, _ := res.RowsAffected()
	writeJSON(w, map[string]any{"rows_affected": affected})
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
	mux.HandleFunc("GET /root/api/db/databases", editor.Databases)
	mux.HandleFunc("GET /root/api/db/tables", editor.Tables)
	mux.HandleFunc("POST /root/api/db/tables", editor.CreateTable)
	mux.HandleFunc("GET /root/api/db/rows", editor.Rows)
	mux.HandleFunc("POST /root/api/db/rows", editor.Insert)
	mux.HandleFunc("PATCH /root/api/db/rows", editor.UpdateByID)
	mux.HandleFunc("DELETE /root/api/db/rows", editor.DeleteByID)
	mux.HandleFunc("POST /root/api/db/query", editor.RunSQL)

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
