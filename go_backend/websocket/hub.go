// Filename: pc_side/go_backend/websocket/hub.go
package websocket

// Hub maintains the set of active clients and broadcasts messages to the
// clients.
type Hub struct {
	// Registered clients.
	clients map[*Client]bool

	// Inbound messages from the clients.
	broadcast chan []byte

	// Register requests from the clients.
	register chan *Client

	// Unregister requests from clients.
	unregister chan *Client
}

// NewHub creates a new Hub instance.
func NewHub() *Hub {
	return &Hub{
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		clients:    make(map[*Client]bool),
	}
}

// Run starts the hub's event loop. It must be run in a separate goroutine.
func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			// Register a new client
			h.clients[client] = true
		case client := <-h.unregister:
			// Unregister a client and close their send channel
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}
		case message := <-h.broadcast:
			// Broadcast a message to all connected clients
			for client := range h.clients {
				select {
				case client.send <- message:
					// Message sent successfully
				default:
					// If the send channel is blocked, assume the client is dead
					// or lagging. Close the connection and unregister the client.
					close(client.send)
					delete(h.clients, client)
				}
			}
		}
	}
}
