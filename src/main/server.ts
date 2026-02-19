import { BrowserWindow } from 'electron'
import { Server as HTTPServer } from 'node:http'
import { PLCConnection } from './plc/connection.js'
import { PLCPolling } from './plc/polling.js'
import { WSServer } from './websocket/server.js'
import { MessageHandlers } from './websocket/handlers.js'
import { createHTTPServer, getLocalIP } from './http-server.js'
import {
  DEFAULT_PLC_CONFIG,
  DEFAULT_WS_CONFIG,
  DEFAULT_HTTP_CONFIG,
  DEFAULT_POLL_CONFIG,
  DEFAULT_VARIABLES,
  WRITE_VARIABLES
} from './shared/constants.js'
import type { PLCConfig, WSConfig, HTTPConfig, PollConfig, PLCData, ServerStatus } from './shared/types.js'

/**
 * Main Server
 * Orchestrates PLC connection, polling, WebSocket and HTTP servers.
 * Sends status updates to the Electron renderer window via IPC.
 */
export class Server {
  private plcConnection: PLCConnection
  private polling: PLCPolling
  private wsServer: WSServer
  private handlers: MessageHandlers
  private httpServer: HTTPServer | null = null

  private httpConfig: HTTPConfig
  private serveRoot: string

  private mainWindow: BrowserWindow | null = null
  private startTime = Date.now()
  private lastPlcData: PLCData | null = null
  private statusInterval: ReturnType<typeof setInterval> | null = null
  private manuallyDisconnected = false

  constructor(
    plcConfig: PLCConfig = DEFAULT_PLC_CONFIG,
    wsConfig: WSConfig = DEFAULT_WS_CONFIG,
    pollConfig: PollConfig = DEFAULT_POLL_CONFIG,
    httpConfig: HTTPConfig = DEFAULT_HTTP_CONFIG,
    serveRoot: string = process.cwd()
  ) {
    this.httpConfig = httpConfig
    this.serveRoot = serveRoot

    const allVariables = { ...DEFAULT_VARIABLES, ...WRITE_VARIABLES }

    this.plcConnection = new PLCConnection(plcConfig)
    this.polling = new PLCPolling(this.plcConnection, pollConfig)
    this.wsServer = new WSServer(wsConfig)
    this.handlers = new MessageHandlers(this.plcConnection, this.polling)

    this.plcConnection.setVariables(allVariables)
    this.setupEventHandlers()
  }

  /**
   * Attach the Electron window to receive IPC status updates
   */
  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  /**
   * Wire up all event handlers between subsystems
   */
  private setupEventHandlers(): void {
    this.plcConnection.onConnect(() => {
      console.log('✅ Connected to PLC')
      this.polling.start()
      this.sendStatusToWindow()
    })

    this.plcConnection.onDisconnect(() => {
      console.log('🔌 Disconnected from PLC')
      this.polling.stop()
      this.sendStatusToWindow()
    })

    this.plcConnection.onError((err) => {
      console.error('❌ PLC error:', err.message)
      this.scheduleReconnect()
    })

    this.polling.onData((data: PLCData) => {
      this.lastPlcData = data

      // Broadcast to all WebSocket clients (browser tabs)
      this.wsServer.broadcast({ timestamp: Date.now(), data })
    })

    this.polling.onError((err) => {
      console.error('❌ Polling error:', err.message)
      this.scheduleReconnect()
    })

    this.wsServer.onMessage((ws, message) => {
      this.handlers.handle(ws, this.wsServer, message)
    })
  }

  /**
   * Start all services
   */
  async start(): Promise<void> {
    console.log('\n🏭 S7 PLC Monitor — Starting')
    console.log('==============================')
    console.log(`PLC:       ${this.plcConnection.config.host}:${this.plcConnection.config.port}`)
    console.log(`WebSocket: ws://0.0.0.0:${this.wsServer.config.port}`)
    console.log(`HTTP:      http://0.0.0.0:${this.httpConfig.port}/public/`)
    console.log(`LAN URL:   http://${getLocalIP()}:${this.httpConfig.port}/public/`)
    console.log('==============================\n')

    // Start HTTP server for browser clients
    this.httpServer = createHTTPServer(
      this.httpConfig.port,
      this.httpConfig.host,
      this.serveRoot
    )

    // Connect to PLC (non-blocking — retries on failure)
    this.connectPLC()

    // Periodically push status to the Electron window
    this.statusInterval = setInterval(() => this.sendStatusToWindow(), 1000)
  }

  private connectPLC(): void {
    console.log(`🔌 Connecting to PLC ${this.plcConnection.config.host}...`)
    this.plcConnection.connect().catch((err) => {
      console.error('Failed to connect to PLC:', err.message)
      this.scheduleReconnect()
    })
  }

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.manuallyDisconnected) return
    console.log('⏳ Reconnecting to PLC in 5 seconds...')
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connectPLC()
    }, 5000)
  }

  /**
   * Reconnect to a different PLC host (called from IPC)
   */
  async reconnectToHost(host: string, port = 102): Promise<void> {
    this.manuallyDisconnected = false

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    this.polling.stop()
    await this.plcConnection.disconnect()

    this.plcConnection.updateConfig(host, port)
    console.log(`🔄 Switching PLC target to ${host}:${port}`)
    this.connectPLC()
    this.sendStatusToWindow()
  }

  /**
   * Manually disconnect from PLC and suppress auto-reconnect
   */
  async disconnectFromPLC(): Promise<void> {
    this.manuallyDisconnected = true

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    this.polling.stop()
    await this.plcConnection.disconnect()
    console.log('🔌 Manually disconnected from PLC')
    this.sendStatusToWindow()
  }

  /** Current PLC host (for UI pre-fill) */
  get plcHost(): string {
    return this.plcConnection.config.host
  }

  /** Current HTTP port (for opening viz windows) */
  get httpPort(): number {
    return this.httpConfig.port
  }

  /**
   * Send live status to the Electron operator window via IPC
   */
  private sendStatusToWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    const status: ServerStatus = {
      plcConnected: this.plcConnection.isConnected,
      plcHost: this.plcConnection.config.host,
      wsPort: this.wsServer.config.port!,
      httpPort: this.httpConfig.port,
      connectedBrowserClients: this.wsServer.clientCount,
      plcData: this.lastPlcData,
      serverUrl: `http://${getLocalIP()}:${this.httpConfig.port}/public/`,
      uptime: Math.floor((Date.now() - this.startTime) / 1000)
    }

    this.mainWindow.webContents.send('server:status', status)
  }

  /**
   * Current status snapshot (for IPC invoke)
   */
  getStatus(): ServerStatus {
    return {
      plcConnected: this.plcConnection.isConnected,
      plcHost: this.plcConnection.config.host,
      wsPort: this.wsServer.config.port!,
      httpPort: this.httpConfig.port,
      connectedBrowserClients: this.wsServer.clientCount,
      plcData: this.lastPlcData,
      serverUrl: `http://${getLocalIP()}:${this.httpConfig.port}/public/`,
      uptime: Math.floor((Date.now() - this.startTime) / 1000)
    }
  }

  /**
   * Graceful shutdown
   */
  async stop(): Promise<void> {
    console.log('\n🛑 Stopping server...')

    if (this.statusInterval) clearInterval(this.statusInterval)
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)

    this.polling.stop()
    await this.plcConnection.disconnect()
    await this.wsServer.close()

    if (this.httpServer) {
      await new Promise<void>((resolve) => this.httpServer!.close(() => resolve()))
    }

    console.log('✅ Server stopped')
  }
}
