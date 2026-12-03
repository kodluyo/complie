package main

import (
	"log"
	"os"
	"strings"
)

type DF struct {
	data []map[string]string
}

func (df *DF) Scan(raw string) []map[string]string {
	return DFScan(raw)
}

func (df *DF) Get(key string, val string) map[string]string {
	for _, row := range df.data {
		if row[key] == val {
			return row
		}
	}
	return nil
}

func NewDF(path string) *DF {
	raw, err := os.ReadFile(path)
	if err != nil {
		log.Fatal(err)
	}
	df := &DF{
		data: DFScan(string(raw)),
	}
	return df
}

func DFScan(raw string) []map[string]string {
	lines := strings.Split(strings.ReplaceAll(raw, "\r\n", "\n"), "\n")
	var headers []string
	var out []map[string]string

	for _, line := range lines {
		line = strings.TrimSuffix(line, "\r")
		if strings.TrimSpace(line) == "" {
			continue
		}

		var fields []string
		var b strings.Builder
		b.Grow(len(line))

		for i := 0; i < len(line); i++ {
			c := line[i]
			if c == ',' {
				fields = append(fields, b.String())
				b.Reset()
				continue
			}
			if c != '\\' {
				b.WriteByte(c)
				continue
			}
			if i+1 >= len(line) {
				b.WriteByte('\\')
				break
			}
			i++
			switch line[i] {
			case ',':
				b.WriteByte(',')
			case '\\':
				b.WriteByte('\\')
			case '/':
				b.WriteByte('/')
			case 'n':
				b.WriteByte('\n')
			case 't':
				b.WriteByte('\t')
			default:
				b.WriteByte('\\')
				b.WriteByte(line[i])
			}
		}
		fields = append(fields, b.String())

		if headers == nil {
			headers = fields
			continue
		}

		row := make(map[string]string, len(headers))
		for i, h := range headers {
			if i < len(fields) {
				row[h] = fields[i]
			} else {
				row[h] = ""
			}
		}
		out = append(out, row)
	}

	return out
}

func main() {
	df := NewDF("/app/.df/data.dfv")

	write("dataframe loaded: ", len(df.data), " rows")
	for i, r := range df.data {
		write(i, r)
	}

	write("get row by key: df.Get(\"name\", \"Alice\") ", df.Get("name", "Alice"))
	write("get row by key: df.Get(\"id\", \"ID00001\") ", df.Get("id", "ID00001"))

}

func write(values ...interface{}) {
	originalFlags := log.Flags()
	log.SetFlags(0)
	log.Println(values...)
	log.SetFlags(originalFlags)
}
