package hub

import (
	"encoding/json"
	"sync"

	"github.com/gorilla/websocket"
)

type Client struct {
	conn   *websocket.Conn
	send   chan []byte
	roomID string
}

type Hub struct {
	mu    sync.RWMutex
	rooms map[string]map[*Client]bool
}

var Global = &Hub{rooms: make(map[string]map[*Client]bool)}

func (h *Hub) Register(roomID string, c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.rooms[roomID] == nil {
		h.rooms[roomID] = make(map[*Client]bool)
	}
	h.rooms[roomID][c] = true
}

func (h *Hub) Unregister(roomID string, c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if clients, ok := h.rooms[roomID]; ok {
		delete(clients, c)
		if len(clients) == 0 {
			delete(h.rooms, roomID)
		}
	}
	close(c.send)
}

func (h *Hub) Broadcast(roomID string, payload any) {
	data, err := json.Marshal(payload)
	if err != nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.rooms[roomID] {
		select {
		case c.send <- data:
		default:
		}
	}
}

func ServeClient(roomID string, conn *websocket.Conn) {
	c := &Client{conn: conn, send: make(chan []byte, 64), roomID: roomID}
	Global.Register(roomID, c)
	defer Global.Unregister(roomID, c)

	// write pump
	go func() {
		for msg := range c.send {
			if err := conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		}
	}()

	// read pump — just drain pings/close frames
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			return
		}
	}
}
