package main

import (
	"log"
	"strings"
)

var dataMutationKeywords = map[string]bool{
	"INSERT":   true,
	"UPDATE":   true,
	"DELETE":   true,
	"REPLACE":  true,
	"TRUNCATE": true,
	"LOAD":     true,
	"CALL":     true,
	"EXECUTE":  true,
}

func isDataMutationSQL(query string) bool {
	tokens := topLevelSQLTokens(query)
	if len(tokens) == 0 {
		return false
	}
	if dataMutationKeywords[tokens[0]] {
		return true
	}
	if tokens[0] != "WITH" {
		return false
	}
	for index := 1; index < len(tokens); index++ {
		if dataMutationKeywords[tokens[index]] && tokens[index-1] == ")" {
			return true
		}
	}
	return false
}

func topLevelSQLTokens(query string) []string {
	tokens := make([]string, 0)
	depth := 0
	for index := 0; index < len(query); {
		character := query[index]
		if character == ' ' || character == '\t' || character == '\r' || character == '\n' {
			index++
			continue
		}
		if character == '#' || (character == '-' && hasSQLCommentPrefix(query, index)) {
			for index < len(query) && query[index] != '\n' {
				index++
			}
			continue
		}
		if character == '/' && index+1 < len(query) && query[index+1] == '*' {
			index += 2
			for index+1 < len(query) && !(query[index] == '*' && query[index+1] == '/') {
				index++
			}
			if index+1 < len(query) {
				index += 2
			}
			continue
		}
		if character == '\'' || character == '"' || character == '`' {
			index = skipSQLQuotedValue(query, index, character)
			continue
		}
		if character == '(' {
			depth++
			index++
			continue
		}
		if character == ')' {
			if depth > 0 {
				depth--
				if depth == 0 {
					tokens = append(tokens, ")")
				}
			}
			index++
			continue
		}
		if depth > 0 {
			index++
			continue
		}
		if isSQLWordByte(character) {
			start := index
			for index < len(query) && isSQLWordByte(query[index]) {
				index++
			}
			tokens = append(tokens, strings.ToUpper(query[start:index]))
			continue
		}
		if character == ',' {
			tokens = append(tokens, ",")
		}
		index++
	}
	return tokens
}

func hasSQLCommentPrefix(query string, index int) bool {
	return index+1 < len(query) &&
		query[index] == '-' &&
		query[index+1] == '-' &&
		(index+2 == len(query) || query[index+2] <= ' ')
}

func skipSQLQuotedValue(query string, start int, quote byte) int {
	for index := start + 1; index < len(query); index++ {
		if query[index] == '\\' && quote != '`' {
			index++
			continue
		}
		if query[index] == quote {
			if index+1 < len(query) && query[index+1] == quote {
				index++
				continue
			}
			return index + 1
		}
	}
	return len(query)
}

func isSQLWordByte(character byte) bool {
	return character >= 'a' && character <= 'z' ||
		character >= 'A' && character <= 'Z' ||
		character >= '0' && character <= '9' ||
		character == '_' ||
		character == '$'
}

func logDataMutation(database, query string) {
	log.Printf("SQL_MUTATION status=attempt db=%q query=%q", database, query)
}
