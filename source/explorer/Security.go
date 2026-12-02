package main

import (
	"crypto/rand"
	"encoding/hex"
	"html"
	"log"
	"net/http"
	"strings"
	"unicode/utf8"
)

type Security struct {
	path     string
	pass     string
	gate     string
	disabled bool
}

func NewSecurity(path, pass string) *Security {
	disabled := utf8.RuneCountInString(pass) < 8
	if disabled {
		pass = ""
	}
	return &Security{
		path:     path,
		pass:     pass,
		gate:     randomHex(64),
		disabled: disabled,
	}
}

func (s *Security) handle(w http.ResponseWriter, r *http.Request) bool {
	requestPath := r.URL.Path
	loginRoute := s.path + "/login"
	if requestPath == loginRoute {
		s.handleLogin(w, r)
		return true
	}

	rootRoute := s.path + "/root"
	isRootRoute := requestPath == rootRoute || strings.HasPrefix(requestPath, rootRoute+"/")
	isMountRoute := requestPath == s.path || requestPath == s.path+"/"
	isScript := requestPath == s.path+"/script.js"
	isStyle := requestPath == s.path+"/style.css"
	if !isRootRoute && !isMountRoute && !isScript && !isStyle {
		return false
	}

	if s.disabled {
		writeSecurityError(w, http.StatusForbidden, "Login disabled: password must be at least 8 characters")
		return true
	}
	if !s.isAuthenticated(r) {
		if isRootRoute || isMountRoute {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, private")
			_, _ = w.Write([]byte(renderLoginHTML(s.path)))
		} else {
			writeSecurityError(w, http.StatusUnauthorized, "Unauthorized")
		}
		return true
	}

	if isMountRoute && requestPath == s.path+"/" && r.URL.RawQuery == "" {
		http.Redirect(w, r, rootRoute, http.StatusFound)
		return true
	}
	return false
}

func (s *Security) isAuthenticated(r *http.Request) bool {
	if s.disabled {
		return false
	}
	cAuth, err1 := r.Cookie("explorer_auth")
	cForw, err2 := r.Cookie("explorer_forw")
	if err1 != nil || err2 != nil {
		return false
	}
	return cAuth.Value == s.pass && cForw.Value == s.gate
}

func (s *Security) handleLogin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if s.disabled {
		writeSecurityError(w, http.StatusForbidden, "Login disabled: password must be at least 8 characters")
		return
	}
	if r.Method != http.MethodPost {
		writeSecurityError(w, http.StatusMethodNotAllowed, "Method Not Allowed")
		return
	}
	if err := r.ParseForm(); err != nil {
		writeSecurityError(w, http.StatusBadRequest, "Bad Request")
		return
	}

	if strings.TrimSpace(r.FormValue("password")) != s.pass {
		log.Printf("%s AUTH> Failed login attempt", r.RemoteAddr)
		writeSecurityError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	const oneYearSeconds = 365 * 24 * 60 * 60
	http.SetCookie(w, &http.Cookie{
		Name:     "explorer_auth",
		Value:    s.pass,
		Path:     "/",
		MaxAge:   oneYearSeconds,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(w, &http.Cookie{
		Name:     "explorer_forw",
		Value:    s.gate,
		Path:     "/",
		MaxAge:   oneYearSeconds,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	log.Printf("%s AUTH> Authenticated successfully", r.RemoteAddr)
	http.Redirect(w, r, s.path+"/", http.StatusFound)
}

func writeSecurityError(w http.ResponseWriter, status int, message string) {
	http.Error(w, message+"\nExplorer", status)
}

func randomHex(byteLen int) string {
	if byteLen < 1 {
		byteLen = 1
	}
	b := make([]byte, byteLen)
	if _, err := rand.Read(b); err != nil {
		log.Fatalf("[X] rastgele deger uretilemedi: %v", err)
	}
	return strings.ToUpper(hex.EncodeToString(b))
}

func renderLoginHTML(path string) string {
	loginAction := strings.TrimRight(path, "/") + "/login"
	return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Auth Required</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background: #0d0d0d;
      color: #eee;
      font-family: monospace;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .box {
      width: 340px;
      padding: 24px;
      border: 1px solid #2b2b2b;
      background: #151515;
      border-radius: 6px;
    }
    input {
      width: 100%;
      padding: 10px;
      margin: 8px 0;
      border: 1px solid #333;
      background: #222;
      color: #fff;
      border-radius: 5px;
      text-align: center;
      font-family: monospace;
      box-sizing: border-box;
    }
    button {
      width: 100%;
      padding: 10px;
      margin-top: 10px;
      background: #2b2b2b;
      color: white;
      border: none;
      border-radius: 5px;
      font-family: monospace;
      text-align: center;
      cursor: pointer;
    }
    button:hover {
      background: #3d3d3d;
    }
  </style>
</head>
<body>
  <form class="box" method="POST" action="` + html.EscapeString(loginAction) + `">
    <input type="password" name="password" placeholder="Password" autocomplete="off" required autofocus />
    <button type="submit">ENTER</button>
  </form>
</body>
</html>`
}
