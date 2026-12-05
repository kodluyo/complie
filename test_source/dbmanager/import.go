package main

import (
	"bytes"
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"time"
)

const maxImportSize = 128 << 20

var (
	createTableStatement = regexp.MustCompile("(?is)^\\s*CREATE\\s+TABLE\\s+(`(?:``|[^`])+`|[A-Za-z0-9_$]+)\\s*\\(")
	insertStatement      = regexp.MustCompile("(?is)^\\s*INSERT\\s+INTO\\s+(`(?:``|[^`])+`|[A-Za-z0-9_$]+)\\s*\\(.+\\)\\s*VALUES\\s*\\(.+\\)\\s*$")
	useStatement         = regexp.MustCompile("(?is)^\\s*USE\\s+(`(?:``|[^`])+`|[A-Za-z0-9_$]+)\\s*$")
	foreignKeySetting    = regexp.MustCompile(`(?is)^\s*SET\s+FOREIGN_KEY_CHECKS\s*=\s*[01]\s*$`)
)

type importStatement struct {
	table string
	sql   string
}

type importPlan struct {
	tableNames  []string
	creates     []importStatement
	inserts     []importStatement
	tables      []ExportTable
	includeData bool
}

func (h *DBEditor) ImportTables(w http.ResponseWriter, r *http.Request) {
	database := r.URL.Query().Get("db")
	format := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("format")))
	if !isSafeIdent(database) {
		http.Error(w, "invalid database name", http.StatusBadRequest)
		return
	}
	if format != "json" && format != "sql" {
		http.Error(w, "format must be json or sql", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxImportSize))
	if err != nil {
		http.Error(w, "could not read import file: "+err.Error(), http.StatusBadRequest)
		return
	}
	if len(body) == 0 {
		http.Error(w, "import file is empty", http.StatusBadRequest)
		return
	}

	var plan importPlan
	if format == "json" {
		plan, err = planJSONImport(body)
	} else {
		plan, err = planSQLImport(string(body))
	}
	if err != nil {
		http.Error(w, "invalid import file: "+err.Error(), http.StatusBadRequest)
		return
	}

	conn, err := h.DB.Conn(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer conn.Close()
	if _, err := conn.ExecContext(r.Context(), "USE "+quoteMySQLIdentifier(database)); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	result, err := applyImportPlan(r.Context(), conn, plan)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, map[string]any{
		"message":         "Import completed",
		"tables_imported": len(plan.tableNames),
		"rows_imported":   result.rows,
	})
}

type importResult struct {
	rows int64
}

func planJSONImport(data []byte) (importPlan, error) {
	var document ExportDocument
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.UseNumber()
	if err := decoder.Decode(&document); err != nil {
		return importPlan{}, err
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		return importPlan{}, fmt.Errorf("unexpected data after JSON document")
	}
	if len(document.Tables) == 0 {
		return importPlan{}, fmt.Errorf("JSON export contains no tables")
	}

	plan := importPlan{
		tableNames:  make([]string, 0, len(document.Tables)),
		tables:      document.Tables,
		includeData: document.IncludeData,
	}
	seen := make(map[string]bool, len(document.Tables))
	for _, table := range document.Tables {
		createStatements, err := splitSQLStatements(table.CreateSQL)
		if err != nil || len(createStatements) != 1 {
			return importPlan{}, fmt.Errorf("table %q must have exactly one CREATE TABLE statement", table.Name)
		}
		createSQL := createStatements[0]
		name, err := createTableName(createSQL)
		if err != nil {
			return importPlan{}, fmt.Errorf("table %q has invalid createSql: %w", table.Name, err)
		}
		if table.Name == "" || name != table.Name {
			return importPlan{}, fmt.Errorf("table name does not match createSql")
		}
		if seen[name] {
			return importPlan{}, fmt.Errorf("duplicate table %q", name)
		}
		seen[name] = true
		if _, err := validateImportColumns(table); err != nil {
			return importPlan{}, fmt.Errorf("table %q: %w", name, err)
		}
		plan.tableNames = append(plan.tableNames, name)
		plan.creates = append(plan.creates, importStatement{table: name, sql: createSQL})
	}
	return plan, nil
}

func validateImportColumns(table ExportTable) (map[string]bool, error) {
	columns := make(map[string]bool, len(table.Columns))
	for _, column := range table.Columns {
		if column == "" || strings.ContainsRune(column, 0) || columns[column] {
			return nil, fmt.Errorf("invalid or duplicate column name")
		}
		columns[column] = true
	}
	for _, column := range table.BinaryColumns {
		if !columns[column] {
			return nil, fmt.Errorf("binary column %q is not in columns", column)
		}
	}
	if len(table.Rows) > 0 && len(table.Columns) == 0 {
		return nil, fmt.Errorf("rows have no columns")
	}
	for _, row := range table.Rows {
		if len(row) != len(columns) {
			return nil, fmt.Errorf("row does not contain exactly the listed columns")
		}
		for column := range row {
			if !columns[column] {
				return nil, fmt.Errorf("row contains unknown column %q", column)
			}
		}
	}
	return columns, nil
}

func planSQLImport(script string) (importPlan, error) {
	statements, err := splitSQLStatements(script)
	if err != nil {
		return importPlan{}, err
	}
	plan := importPlan{}
	seen := make(map[string]bool)
	for _, statement := range statements {
		switch {
		case useStatement.MatchString(statement), foreignKeySetting.MatchString(statement):
			continue
		case createTableStatement.MatchString(statement):
			name, err := createTableName(statement)
			if err != nil {
				return importPlan{}, err
			}
			if seen[name] {
				return importPlan{}, fmt.Errorf("duplicate CREATE TABLE for %q", name)
			}
			plan.creates = append(plan.creates, importStatement{table: name, sql: statement})
			seen[name] = true
			plan.tableNames = append(plan.tableNames, name)
		case insertStatement.MatchString(statement):
			match := insertStatement.FindStringSubmatch(statement)
			name, err := parseSQLIdentifier(match[1])
			if err != nil {
				return importPlan{}, err
			}
			plan.inserts = append(plan.inserts, importStatement{table: name, sql: statement})
		default:
			return importPlan{}, fmt.Errorf("unsupported SQL statement")
		}
	}
	if len(plan.creates) == 0 {
		return importPlan{}, fmt.Errorf("SQL export contains no CREATE TABLE statements")
	}
	for _, insert := range plan.inserts {
		if !seen[insert.table] {
			return importPlan{}, fmt.Errorf("INSERT references table %q without a CREATE TABLE", insert.table)
		}
		plan.includeData = true
	}
	return plan, nil
}

func createTableName(statement string) (string, error) {
	match := createTableStatement.FindStringSubmatch(statement)
	if len(match) != 2 {
		return "", fmt.Errorf("expected a CREATE TABLE statement")
	}
	return parseSQLIdentifier(match[1])
}

func parseSQLIdentifier(value string) (string, error) {
	if !strings.HasPrefix(value, "`") {
		if !isSafeIdent(value) {
			return "", fmt.Errorf("invalid table identifier")
		}
		return value, nil
	}
	if len(value) < 2 || value[len(value)-1] != '`' {
		return "", fmt.Errorf("invalid quoted identifier")
	}
	identifier := strings.ReplaceAll(value[1:len(value)-1], "``", "`")
	if identifier == "" || strings.ContainsRune(identifier, 0) {
		return "", fmt.Errorf("invalid quoted identifier")
	}
	return identifier, nil
}

func splitSQLStatements(script string) ([]string, error) {
	statements := make([]string, 0)
	var current strings.Builder
	var quote byte
	inLineComment := false
	inBlockComment := false

	for index := 0; index < len(script); index++ {
		character := script[index]
		next := byte(0)
		if index+1 < len(script) {
			next = script[index+1]
		}
		if inLineComment {
			if character == '\n' {
				inLineComment = false
				current.WriteByte('\n')
			}
			continue
		}
		if inBlockComment {
			current.WriteByte(character)
			if character == '*' && next == '/' {
				current.WriteByte(next)
				inBlockComment = false
				index++
			}
			continue
		}
		if quote != 0 {
			current.WriteByte(character)
			if character == '\\' && quote != '`' && next != 0 {
				index++
				current.WriteByte(next)
			} else if character == quote {
				if next == quote {
					index++
					current.WriteByte(next)
				} else {
					quote = 0
				}
			}
			continue
		}
		if character == '\'' || character == '"' || character == '`' {
			quote = character
			current.WriteByte(character)
			continue
		}
		if character == '#' || (character == '-' && next == '-' && (index+2 == len(script) || script[index+2] <= ' ')) {
			inLineComment = true
			if character == '-' {
				index++
			}
			continue
		}
		if character == '/' && next == '*' {
			inBlockComment = true
			current.WriteByte(character)
			current.WriteByte(next)
			index++
			continue
		}
		if character == ';' {
			if statement := strings.TrimSpace(current.String()); statement != "" {
				statements = append(statements, statement)
			}
			current.Reset()
			continue
		}
		current.WriteByte(character)
	}
	if quote != 0 || inBlockComment {
		return nil, fmt.Errorf("unterminated quoted value or comment")
	}
	if statement := strings.TrimSpace(current.String()); statement != "" {
		statements = append(statements, statement)
	}
	return statements, nil
}

func applyImportPlan(ctx context.Context, conn *sql.Conn, plan importPlan) (importResult, error) {
	for _, name := range plan.tableNames {
		var exists int
		err := conn.QueryRowContext(
			ctx,
			"SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?",
			name,
		).Scan(&exists)
		if err != nil {
			return importResult{}, err
		}
		if exists > 0 {
			return importResult{}, fmt.Errorf("table %q already exists; existing tables are not overwritten", name)
		}
	}

	result := importResult{}
	err := withForeignKeyChecksDisabled(ctx, conn, func() error {
		for _, create := range plan.creates {
			if _, err := conn.ExecContext(ctx, create.sql); err != nil {
				return fmt.Errorf("could not create table %q; tables created earlier in this import may remain: %w", create.table, err)
			}
		}

		if len(plan.inserts) == 0 && (!plan.includeData || noJSONRows(plan.tables)) {
			return nil
		}
		rowsImported, err := importRows(ctx, conn, plan)
		if err != nil {
			return fmt.Errorf("table structures were created, but row import failed: %w", err)
		}
		result.rows = rowsImported
		return nil
	})
	if err != nil {
		return importResult{}, err
	}
	return result, nil
}

func noJSONRows(tables []ExportTable) bool {
	for _, table := range tables {
		if len(table.Rows) > 0 {
			return false
		}
	}
	return true
}

func importRows(ctx context.Context, conn *sql.Conn, plan importPlan) (rowCount int64, resultErr error) {
	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	committed := false
	defer func() {
		if !committed {
			if err := tx.Rollback(); err != nil && err != sql.ErrTxDone {
				if resultErr != nil {
					resultErr = fmt.Errorf("%v; rollback failed: %w", resultErr, err)
				} else {
					resultErr = fmt.Errorf("rollback failed: %w", err)
				}
			}
		}
	}()

	for _, insert := range plan.inserts {
		execResult, err := tx.ExecContext(ctx, insert.sql)
		if err != nil {
			return 0, fmt.Errorf("could not import rows into %q: %w", insert.table, err)
		}
		affected, err := execResult.RowsAffected()
		if err != nil {
			return 0, fmt.Errorf("could not count imported rows: %w", err)
		}
		rowCount += affected
	}
	if plan.includeData {
		for _, table := range plan.tables {
			imported, err := insertJSONRows(ctx, tx, table)
			if err != nil {
				return 0, fmt.Errorf("could not import rows into %q: %w", table.Name, err)
			}
			rowCount += imported
		}
	}
	if err := tx.Commit(); err != nil {
		return 0, fmt.Errorf("could not commit imported rows: %w", err)
	}
	committed = true
	return rowCount, nil
}

func insertJSONRows(ctx context.Context, tx *sql.Tx, table ExportTable) (rowCount int64, resultErr error) {
	if len(table.Rows) == 0 {
		return 0, nil
	}
	columns, err := validateImportColumns(table)
	if err != nil {
		return 0, err
	}
	quotedColumns := make([]string, len(table.Columns))
	placeholders := make([]string, len(table.Columns))
	for index, column := range table.Columns {
		quotedColumns[index] = quoteMySQLIdentifier(column)
		placeholders[index] = "?"
	}
	query := fmt.Sprintf(
		"INSERT INTO %s (%s) VALUES (%s)",
		quoteMySQLIdentifier(table.Name),
		strings.Join(quotedColumns, ", "),
		strings.Join(placeholders, ", "),
	)
	statement, err := tx.PrepareContext(ctx, query)
	if err != nil {
		return 0, err
	}
	defer func() {
		if err := statement.Close(); err != nil {
			if resultErr != nil {
				resultErr = fmt.Errorf("%v; could not close insert statement: %w", resultErr, err)
			} else {
				resultErr = fmt.Errorf("could not close insert statement: %w", err)
			}
		}
	}()

	binaryColumns := make(map[string]bool, len(table.BinaryColumns))
	for _, column := range table.BinaryColumns {
		binaryColumns[column] = true
	}
	for _, row := range table.Rows {
		values := make([]any, len(table.Columns))
		for index, column := range table.Columns {
			value, ok := row[column]
			if !ok || !columns[column] {
				return 0, fmt.Errorf("row is missing column %q", column)
			}
			values[index], err = importValue(value, binaryColumns[column])
			if err != nil {
				return 0, fmt.Errorf("invalid value for column %q: %w", column, err)
			}
		}
		execResult, err := statement.ExecContext(ctx, values...)
		if err != nil {
			return 0, err
		}
		affected, err := execResult.RowsAffected()
		if err != nil {
			return 0, fmt.Errorf("could not count imported rows: %w", err)
		}
		rowCount += affected
	}
	return rowCount, nil
}

func importValue(value any, binary bool) (any, error) {
	if value == nil {
		return nil, nil
	}
	if binary {
		text, ok := value.(string)
		if !ok {
			return nil, fmt.Errorf("binary value must be base64 text")
		}
		decoded, err := base64.StdEncoding.DecodeString(text)
		if err != nil {
			return nil, err
		}
		return decoded, nil
	}
	switch typed := value.(type) {
	case json.Number:
		return string(typed), nil
	case map[string]any, []any:
		encoded, err := json.Marshal(typed)
		if err != nil {
			return nil, err
		}
		return string(encoded), nil
	default:
		return value, nil
	}
}

func withForeignKeyChecksDisabled(ctx context.Context, conn *sql.Conn, operation func() error) (resultErr error) {
	if _, err := conn.ExecContext(ctx, "SET FOREIGN_KEY_CHECKS=0"); err != nil {
		return err
	}
	defer func() {
		resetCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if _, err := conn.ExecContext(resetCtx, "SET FOREIGN_KEY_CHECKS=1"); err != nil {
			_ = conn.Raw(func(any) error { return driver.ErrBadConn })
			if resultErr != nil {
				resultErr = fmt.Errorf("%v; could not restore foreign key checks: %w", resultErr, err)
			} else {
				resultErr = fmt.Errorf("could not restore foreign key checks: %w", err)
			}
			log.Printf("discarding database connection after import cleanup failure: %v", err)
		}
	}()
	return operation()
}
