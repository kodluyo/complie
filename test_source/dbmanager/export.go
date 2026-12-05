package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"
)

type ExportRequest struct {
	DB          string   `json:"db"`
	Tables      []string `json:"tables"`
	IncludeData bool     `json:"includeData"`
	Format      string   `json:"format"`
}

type ExportTable struct {
	Name          string           `json:"name"`
	CreateSQL     string           `json:"createSql"`
	Columns       []string         `json:"columns,omitempty"`
	Rows          []map[string]any `json:"rows,omitempty"`
	BinaryColumns []string         `json:"binaryColumns,omitempty"`
	columnTypes   []string
}

type ExportDocument struct {
	Database    string        `json:"database"`
	IncludeData bool          `json:"includeData"`
	Tables      []ExportTable `json:"tables"`
}

func (h *DBEditor) ExportTables(w http.ResponseWriter, r *http.Request) {
	var request ExportRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	if err := decoder.Decode(&request); err != nil {
		http.Error(w, "invalid export request", http.StatusBadRequest)
		return
	}

	request.Format = strings.ToLower(strings.TrimSpace(request.Format))
	if !isSafeIdent(request.DB) || len(request.Tables) == 0 {
		http.Error(w, "database and at least one table are required", http.StatusBadRequest)
		return
	}
	if request.Format != "sql" && request.Format != "json" {
		http.Error(w, "format must be sql or json", http.StatusBadRequest)
		return
	}

	conn, err := h.DB.Conn(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer conn.Close()
	if _, err := conn.ExecContext(r.Context(), "USE "+quoteMySQLIdentifier(request.DB)); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	tables := make([]ExportTable, 0, len(request.Tables))
	seenTables := make(map[string]bool, len(request.Tables))
	for _, tableName := range request.Tables {
		if tableName == "" || strings.ContainsRune(tableName, 0) || seenTables[tableName] {
			http.Error(w, "invalid or duplicate table name", http.StatusBadRequest)
			return
		}
		seenTables[tableName] = true

		var tableType string
		err := conn.QueryRowContext(
			r.Context(),
			"SELECT TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
			request.DB,
			tableName,
		).Scan(&tableType)
		if err != nil {
			http.Error(w, "could not read table "+tableName+": "+err.Error(), http.StatusBadRequest)
			return
		}
		if tableType != "BASE TABLE" {
			http.Error(w, "only base tables can be exported: "+tableName, http.StatusBadRequest)
			return
		}

		table, err := readExportTable(r.Context(), conn, tableName, request.IncludeData)
		if err != nil {
			http.Error(w, "could not export table "+tableName+": "+err.Error(), http.StatusBadRequest)
			return
		}
		tables = append(tables, table)
	}

	var body []byte
	contentType := "application/sql; charset=utf-8"
	extension := "sql"
	if request.Format == "json" {
		contentType = "application/json; charset=utf-8"
		extension = "json"
		body, err = json.MarshalIndent(ExportDocument{
			Database:    request.DB,
			IncludeData: request.IncludeData,
			Tables:      tables,
		}, "", "  ")
		if err != nil {
			http.Error(w, "could not encode export: "+err.Error(), http.StatusInternalServerError)
			return
		}
		body = append(body, '\n')
	} else {
		body = buildSQLExport(request.DB, tables, request.IncludeData)
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s-export.%s"`, request.DB, extension))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(body)
}

func readExportTable(ctx context.Context, conn *sql.Conn, name string, includeData bool) (ExportTable, error) {
	var tableName, createSQL string
	if err := conn.QueryRowContext(ctx, "SHOW CREATE TABLE "+quoteMySQLIdentifier(name)).Scan(&tableName, &createSQL); err != nil {
		return ExportTable{}, err
	}

	table := ExportTable{Name: name, CreateSQL: createSQL}
	if !includeData {
		return table, nil
	}
	table.Rows = make([]map[string]any, 0)

	rows, err := conn.QueryContext(ctx, "SELECT * FROM "+quoteMySQLIdentifier(name))
	if err != nil {
		return ExportTable{}, err
	}
	defer rows.Close()

	table.Columns, err = rows.Columns()
	if err != nil {
		return ExportTable{}, err
	}
	columnTypes, err := rows.ColumnTypes()
	if err != nil {
		return ExportTable{}, err
	}
	table.columnTypes = make([]string, len(columnTypes))
	for index, columnType := range columnTypes {
		table.columnTypes[index] = columnType.DatabaseTypeName()
		if isBinaryExportType(table.columnTypes[index]) {
			table.BinaryColumns = append(table.BinaryColumns, table.Columns[index])
		}
	}

	for rows.Next() {
		values := make([]any, len(table.Columns))
		destinations := make([]any, len(values))
		for index := range values {
			destinations[index] = &values[index]
		}
		if err := rows.Scan(destinations...); err != nil {
			return ExportTable{}, err
		}

		row := make(map[string]any, len(values))
		for index, column := range table.Columns {
			typeName := ""
			if index < len(table.columnTypes) {
				typeName = table.columnTypes[index]
			}
			row[column] = exportJSONValue(values[index], typeName)
		}
		table.Rows = append(table.Rows, row)
	}
	if err := rows.Err(); err != nil {
		return ExportTable{}, err
	}
	return table, nil
}

func buildSQLExport(database string, tables []ExportTable, includeData bool) []byte {
	var output bytes.Buffer
	fmt.Fprintf(&output, "-- Export from %s\nUSE %s;\nSET FOREIGN_KEY_CHECKS=0;\n\n", database, quoteMySQLIdentifier(database))

	for _, table := range tables {
		createSQL := strings.TrimSpace(table.CreateSQL)
		fmt.Fprintf(&output, "%s;\n\n", strings.TrimSuffix(createSQL, ";"))
		if !includeData || len(table.Columns) == 0 {
			continue
		}

		quotedColumns := make([]string, len(table.Columns))
		for index, column := range table.Columns {
			quotedColumns[index] = quoteMySQLIdentifier(column)
		}
		for _, row := range table.Rows {
			values := make([]string, len(table.Columns))
			for index, column := range table.Columns {
				values[index] = sqlExportValue(row[column])
			}
			fmt.Fprintf(
				&output,
				"INSERT INTO %s (%s) VALUES (%s);\n",
				quoteMySQLIdentifier(table.Name),
				strings.Join(quotedColumns, ", "),
				strings.Join(values, ", "),
			)
		}
		output.WriteByte('\n')
	}
	output.WriteString("SET FOREIGN_KEY_CHECKS=1;\n")
	return output.Bytes()
}

func exportJSONValue(value any, typeName string) any {
	switch typed := value.(type) {
	case []byte:
		if strings.EqualFold(strings.TrimSpace(typeName), "BIT") || strings.HasPrefix(strings.ToUpper(typeName), "BIT(") {
			return json.Number(new(big.Int).SetBytes(typed).String())
		}
		if isBinaryExportType(typeName) {
			return typed
		}
		text := string(typed)
		if isNumericExportType(typeName) {
			var number json.Number
			if err := json.Unmarshal([]byte(strings.TrimSpace(text)), &number); err == nil {
				return number
			}
		}
		if strings.EqualFold(typeName, "JSON") {
			var decoded any
			decoder := json.NewDecoder(bytes.NewReader(typed))
			decoder.UseNumber()
			if err := decoder.Decode(&decoded); err == nil {
				return decoded
			}
		}
		return text
	case time.Time:
		return typed.Format("2006-01-02 15:04:05.999999")
	default:
		return value
	}
}

func sqlExportValue(value any) string {
	switch typed := value.(type) {
	case nil:
		return "NULL"
	case json.Number:
		return typed.String()
	case bool:
		if typed {
			return "1"
		}
		return "0"
	case int, int8, int16, int32, int64, uint, uint8, uint16, uint32, uint64, float32, float64:
		return fmt.Sprint(typed)
	case []byte:
		return "X'" + fmt.Sprintf("%X", typed) + "'"
	default:
		return quoteMySQLString(fmt.Sprint(typed))
	}
}

func isBinaryExportType(typeName string) bool {
	typeName = strings.ToUpper(strings.TrimSpace(typeName))
	for _, binaryType := range []string{"BINARY", "VARBINARY", "TINYBLOB", "BLOB", "MEDIUMBLOB", "LONGBLOB"} {
		if typeName == binaryType || strings.HasPrefix(typeName, binaryType+"(") || strings.HasPrefix(typeName, binaryType+" ") {
			return true
		}
	}
	return false
}

func isNumericExportType(typeName string) bool {
	typeName = strings.ToUpper(strings.TrimSpace(typeName))
	for _, numericType := range []string{"TINYINT", "SMALLINT", "MEDIUMINT", "INT", "BIGINT", "DECIMAL", "NUMERIC", "FLOAT", "DOUBLE", "REAL", "BIT", "YEAR"} {
		if typeName == numericType || strings.HasPrefix(typeName, numericType+"(") || strings.HasPrefix(typeName, numericType+" ") {
			return true
		}
	}
	return typeName == "BOOL" || typeName == "BOOLEAN"
}

func quoteMySQLIdentifier(value string) string {
	return "`" + strings.ReplaceAll(value, "`", "``") + "`"
}

func quoteMySQLString(value string) string {
	value = strings.ReplaceAll(value, "\\", "\\\\")
	value = strings.ReplaceAll(value, "\x00", "\\0")
	value = strings.ReplaceAll(value, "\n", "\\n")
	value = strings.ReplaceAll(value, "\r", "\\r")
	value = strings.ReplaceAll(value, "\x1a", "\\Z")
	value = strings.ReplaceAll(value, "'", "''")
	return "'" + value + "'"
}
