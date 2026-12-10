package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNewMuxUsesErrorPageForUnknownPath(t *testing.T) {
	mux := newMux(&DBEditor{RootPath: "/db/root"})
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/missing", nil)

	mux.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusNotFound)
	}
	if got := recorder.Header().Get("Content-Type"); got != "text/html; charset=utf-8" {
		t.Fatalf("Content-Type = %q, want text/html; charset=utf-8", got)
	}
	if !strings.Contains(recorder.Body.String(), "[k_] DB Manager") {
		t.Fatal("404 response does not contain the DB Manager ErrorPage")
	}
}
