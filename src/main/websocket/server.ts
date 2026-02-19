import { WebSocketServer, WebSocket } from 'ws'
import { DEFAULT_WS_CONFIG } from '../shared/constants.js'
import { MessageTypes } from '../shared/types.js'
import type { WSConfig, WSMessage } from '../shared/types.js'

interface WSStats {
  messagesSent: number
  messagesReceived: number
  errors: number
}

/**
 * WebSocket Server
 * Broadcasts PLC data to all connected browser clients
 */
export class WSServer {
  public config: WSConfig
  private wss: WebSocketServer
  private clients = new Set<WebSocket>()
  private onMessageCallback: ((ws: WebSocket, data: WSMessage) => void) | null = null
  private stats: WSStats = { messagesSent: 0, messagesReceived: 0, errors: 0 }

  constructor(config: WSConfig = DEFAULT_WS_CONFIG) {
    this.config = config
    this.wss = new WebSocketServer({
      host: config.host ?? '0.0.0.0',
      port: config.port,
      maxPayload: config.maxPayload,
      clientTracking: config.clientTracking
    })
    this.setupEventHandlers()
  }

  private setupEventHandlers(): void {
    this.wss.on('connection', (ws: WebSocket, request) => {
      const clientIP = request.socket.remoteAddress
      console.log(`🌐 Browser client connected: ${clientIP}`)
      console.log(`   Total clients: ${this.wss.clients.size}`)
      this.clients.add(ws)

      ws.on('message', (raw) => this.handleMessage(ws, raw))

      ws.on('close', () => {
        this.clients.delete(ws)
        console.log(`👋 Client disconnected: ${clientIP} (remaining: ${this.wss.clients.size})`)
      })

      ws.on('error', (err) => {
        console.error('❌ WebSocket client error:', err)
        this.stats.errors++
      })

      // Send current status immediately on connect
      ws.send(
        JSON.stringify({
          type: MessageTypes.STATUS,
          timestamp: Date.now()
        })
      )
    })

    this.wss.on('listening', () => {
      const address = this.wss.address() as { address: string; port: number }
      console.log(`🔌 WebSocket server listening on ${address.address}:${address.port}`)
    })

    this.wss.on('error', (err) => {
      console.error('❌ WebSocket server error:', err)
      this.stats.errors++
    })
  }

  private handleMessage(ws: WebSocket, raw: Buffer | string): void {
    try {
      const data: WSMessage = JSON.parse(raw.toString())
      this.stats.messagesReceived++
      this.onMessageCallback?.(ws, data)
    } catch (err) {
      console.error('⚠️ Error parsing WebSocket message:', err)
      this.stats.errors++
    }
  }

  /**
   * Broadcast data to all connected clients
   */
  broadcast(data: unknown): number {
    const payload = JSON.stringify(data)
    let sent = 0
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(payload)
          sent++
          this.stats.messagesSent++
        } catch (err) {
          console.error('Error sending to client:', err)
          this.stats.errors++
        }
      }
    })
    return sent
  }

  /**
   * Send to a specific client
   */
  send(ws: WebSocket, data: unknown): boolean {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(data))
        this.stats.messagesSent++
        return true
      } catch (err) {
        console.error('Error sending to client:', err)
        this.stats.errors++
      }
    }
    return false
  }

  get clientCount(): number {
    return this.wss.clients.size
  }

  getStats() {
    return { ...this.stats, connectedClients: this.clientCount }
  }

  onMessage(cb: (ws: WebSocket, data: WSMessage) => void): void {
    this.onMessageCallback = cb
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.wss.close(() => {
        console.log('✅ WebSocket server closed')
        resolve()
      })
    })
  }
}
