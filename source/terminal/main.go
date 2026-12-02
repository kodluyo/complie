package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/creack/pty"
	"github.com/gorilla/websocket"
)

type ResizeMessage struct {
	Type string `json:"type"`
	Cols uint16 `json:"cols"`
	Rows uint16 `json:"rows"`
}

var upgrader = websocket.Upgrader{}

func printUsage() {
	fmt.Println("USAGE:")
	fmt.Println("port=(listener port or unixsocket) [pass=PAROLA] [path=/!terminal] [name=root]")
}

func isUnixSocketAddr(target string) bool {
	return strings.HasPrefix(target, "/") || strings.HasPrefix(target, "./") || strings.HasSuffix(target, ".sock")
}

func normalizeAddr(target string) (network string, addr string) {
	if isUnixSocketAddr(target) {
		return "unix", target
	}
	if !strings.Contains(target, ":") {
		return "tcp", ":" + target
	}
	return "tcp", target
}

const terminalHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>ⵌ Terminal</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/xterm/css/xterm.css" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background: black;
      overflow: hidden;
    }
    #terminal {
      height: 100vh;
      width: 100vw;
    }
  </style>
</head>
<body>
  <div id="terminal"></div>
  <script src="https://cdn.jsdelivr.net/npm/xterm/lib/xterm.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/xterm-addon-fit/lib/xterm-addon-fit.js"></script>
  <script>
    const term = new Terminal({
      cursorBlink: true,
      macOptionIsMeta: true,
      scrollback: 1000
    });

    const fitAddon = new FitAddon.FitAddon();
    term.loadAddon(fitAddon);
    term.open(document.getElementById('terminal'));
    fitAddon.fit();

    let socket;
    let start = new URLSearchParams(window.location.search).get('run');

    function sendResize() {
      if (socket && socket.readyState === WebSocket.OPEN) {
        fitAddon.fit();
        socket.send(JSON.stringify({
          type: "resize",
          cols: term.cols,
          rows: term.rows
        }));
      }
    }

    function init() {
      const protocol = location.protocol === "http:" ? "ws" : "wss";
      const basePath = location.pathname.replace(/\/+$/, "");
      const wsUrl = protocol + "://" + location.host + basePath + "/ws";

      socket = new WebSocket(wsUrl);
      socket.binaryType = "arraybuffer";

      socket.onopen = () => {
        term.write("┌────────────────────────────────────────────────┐\r\n");
        term.write("│          Connected to terminal.                │\r\n");
        term.write("└────────────────────────────────────────────────┘\r\n");
        sendResize();
        if (start) {
          socket.send(start + "\n");
          start = "";
        }
      };

      socket.onmessage = (event) => {
        const data = new Uint8Array(event.data);
        term.write(new TextDecoder("utf-8", { fatal: false }).decode(data));
      };

      socket.onclose = () => {
        term.write("┌────────────────────────────────────────────────┐\r\n");
        term.write("│ !!!     Disconnected from terminal. Retry   !!! │\r\n");
        term.write("└────────────────────────────────────────────────┘\r\n");
        setTimeout(init, 2000);
      };
    }

    init();

    term.onData(data => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(data);
      }
    });

    let resizeTimeout;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        sendResize();
      }, 100);
    });

    window.addEventListener("keydown", async (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyC") {
        e.preventDefault();
        const selected = term.getSelection();
        if (selected) {
          await CopyText(selected);
        }
      }
    });

    async function CopyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
      }
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
  </script>
</body>
</html>`

func handleWS(w http.ResponseWriter, r *http.Request) {
	log.Printf("%s REQUEST> WS Connection -> %s", r.RemoteAddr, r.URL.Path)

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("WebSocket upgrade error:", err)
		return
	}
	defer conn.Close()

	var writeMu sync.Mutex
	writeWS := func(messageType int, data []byte) error {
		writeMu.Lock()
		defer writeMu.Unlock()
		return conn.WriteMessage(messageType, data)
	}

	conn.SetReadLimit(4096)
	conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			if err := writeWS(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}()

	cmd := exec.Command("bash", "--noprofile", "--norc")
	rootname := argument("name", "root")
	customPrompt := "PS1=\\[\\e[1;92m\\]" + rootname + "\\[\\e[0m\\]:\\w\\$ "
	cmd.Env = append(os.Environ(), "TERM=xterm-256color", customPrompt)
	cmd.Dir = "/"

	ptmx, err := pty.Start(cmd)
	if err != nil {
		log.Println("PTY start error:", err)
		return
	}
	defer func() {
		_ = ptmx.Close()
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
	}()

	go func() {
		buf := make([]byte, 4096)
		for {
			n, err := ptmx.Read(buf)
			if err != nil {
				return
			}
			if err := writeWS(websocket.BinaryMessage, buf[:n]); err != nil {
				return
			}
		}
	}()

	var cmdBuffer []byte

	for {
		mt, msg, err := conn.ReadMessage()
		if err != nil {
			return
		}

		if mt != websocket.TextMessage && mt != websocket.BinaryMessage {
			continue
		}

		var resizeMsg ResizeMessage
		if json.Unmarshal(msg, &resizeMsg) == nil && resizeMsg.Type == "resize" {
			if resizeMsg.Cols > 0 && resizeMsg.Rows > 0 {
				_ = pty.Setsize(ptmx, &pty.Winsize{
					Cols: resizeMsg.Cols,
					Rows: resizeMsg.Rows,
				})
			}
			continue
		}

		for _, b := range msg {
			switch b {
			case '\r', '\n':
				if len(cmdBuffer) > 0 {
					log.Printf("%s COMMAND> %s", r.RemoteAddr, string(cmdBuffer))
					cmdBuffer = nil
				}
			case 127, '\b':
				if len(cmdBuffer) > 0 {
					cmdBuffer = cmdBuffer[:len(cmdBuffer)-1]
				}
			default:
				if b >= 32 && b < 127 {
					cmdBuffer = append(cmdBuffer, b)
				}
			}
		}

		_, err = ptmx.Write(msg)
		if err != nil {
			return
		}
	}
}

func createListener(target string) (net.Listener, string, error) {
	network, addr := normalizeAddr(target)
	if network == "unix" {
		dir := filepath.Dir(addr)
		if dir != "." && dir != "" {
			if err := os.MkdirAll(dir, 0755); err != nil {
				return nil, "", fmt.Errorf("socket dizini olusturulamadi: %w", err)
			}
		}
		if err := os.Remove(addr); err != nil && !os.IsNotExist(err) {
			return nil, "", fmt.Errorf("eski socket dosyasi silinemedi: %w", err)
		}
		ln, err := net.Listen("unix", addr)
		if err != nil {
			return nil, "", err
		}
		_ = os.Chmod(addr, 0666)
		return ln, "unix", nil
	}

	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return nil, "", err
	}
	return ln, "tcp", nil
}

func argument(key string, defaults ...string) string {
	prefix := key + "="
	for _, arg := range os.Args[1:] {
		if strings.HasPrefix(arg, prefix) {
			val := strings.TrimPrefix(arg, prefix)
			val = strings.Trim(val, `"'`)
			return val
		}
	}
	if len(defaults) > 0 {
		return defaults[0]
	}
	return ""
}

func main() {
	port := argument("port")
	mountPath := argument("path", "/!terminal")
	mountPath = "/" + strings.Trim(mountPath, "/")
	pass := argument("pass")

	if port == "" {
		printUsage()
		return
	}

	if pass == "" {
		pass = randomHex(8) // 16 hex karakter
	}
	security := NewSecurity(mountPath, pass)
	pass = security.pass

	listener, mode, err := createListener(port)
	if err != nil {
		log.Fatalf("[X] listener error (%s): %v", port, err)
	}

	if mode == "unix" {
		sigChan := make(chan os.Signal, 1)
		signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
		go func() {
			<-sigChan
			_ = listener.Close()
			_ = os.Remove(port)
			os.Exit(0)
		}()
	}

	fmt.Printf("[*] Listener aktif (%s): %s\n", mode, listener.Addr().String())
	if pass == "" {
		fmt.Println("    Login disabled: password must be at least 8 characters")
	} else {
		fmt.Printf("    Pass: %s\n", pass)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if security.handle(w, r) {
			return
		}

		switch r.URL.Path {
		case mountPath + "/root", mountPath + "/root/":
			log.Printf("%s REQUEST> HTTP GET %s", r.RemoteAddr, r.URL.Path)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, private")
			w.Header().Set("Pragma", "no-cache")
			_, _ = w.Write([]byte(terminalHTML))
		case mountPath + "/root/ws":
			handleWS(w, r)
		default:
			http.NotFound(w, r)
		}
	})

	log.Fatal(http.Serve(listener, mux))
}
