// Filename: pc_side/go_backend/main.go
package main

import (
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"stylussync/websocket" // 确保你的模块名正确
	"syscall"

	"github.com/grandcat/zeroconf"
)

// var addr = flag.String("addr", ":18085", "http service address")
var addr = flag.String("addr", ":18085", "http service address")

func main() {
	flag.Parse()

	// --- 新增：注册并广播网络服务 ---
	// 端口号为 8085
	// 安卓应用会搜索 "_stylussync._tcp" 类型的服务
	server, err := zeroconf.Register("StylusSync", "_stylussync._tcp", "local.", 18085, []string{"version=1.0"}, nil)
	if err != nil {
		log.Fatal("Failed to register zeroconf service: ", err)
	}
	defer server.Shutdown()
	log.Println("Zeroconf service registered, broadcasting on the network...")
	// --- 新增内容结束 ---

	// 创建并运行 hub
	hub := websocket.NewHub()
	go hub.Run()

	// 定义 /ws 路由
	http.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		websocket.ServeWs(hub, w, r)
	})

	// 启动 HTTP 服务器
	log.Printf("StylusSync Server 'Synapse' starting on %s", *addr)
	go func() {
		if err := http.ListenAndServe(*addr, nil); err != nil {
			log.Fatal("ListenAndServe: ", err)
		}
	}()

	// --- 新增：优雅地关闭服务 ---
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig

	log.Println("Server shutting down...")
}
