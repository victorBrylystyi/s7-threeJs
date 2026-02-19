import { WebSocket } from 'ws'
import { MessageTypes } from '../shared/types.js'
import type { WSMessage } from '../shared/types.js'
import type { PLCConnection } from '../plc/connection.js'
import type { PLCPolling } from '../plc/polling.js'
import type { WSServer } from './server.js'

/**
 * WebSocket Message Handlers
 * Processes messages received from browser clients
 */
export class MessageHandlers {
  private plcConnection: PLCConnection
  private polling: PLCPolling

  constructor(plcConnection: PLCConnection, polling: PLCPolling) {
    this.plcConnection = plcConnection
    this.polling = polling
  }

  async handle(ws: WebSocket, wsServer: WSServer, message: WSMessage): Promise<void> {
    switch (message.type) {
      case MessageTypes.PING:
        this.handlePing(ws, wsServer)
        break
      case MessageTypes.GET_STATS:
        this.handleGetStats(ws, wsServer)
        break
      case MessageTypes.WRITE:
        await this.handleWrite(ws, wsServer, message)
        break
      default:
        console.warn('Unknown message type:', message.type)
    }
  }

  private handlePing(ws: WebSocket, wsServer: WSServer): void {
    wsServer.send(ws, { type: MessageTypes.PONG, timestamp: Date.now() })
  }

  private handleGetStats(ws: WebSocket, wsServer: WSServer): void {
    wsServer.send(ws, {
      type: MessageTypes.STATS,
      data: {
        plc: { connected: this.plcConnection.isConnected, config: this.plcConnection.config },
        polling: this.polling.getStats(),
        websocket: wsServer.getStats()
      },
      timestamp: Date.now()
    })
  }

  private async handleWrite(ws: WebSocket, wsServer: WSServer, message: WSMessage): Promise<void> {
    if (message.variable === undefined || message.value === undefined) {
      wsServer.send(ws, {
        type: MessageTypes.WRITE_RESPONSE,
        success: false,
        error: 'Missing variable or value'
      })
      return
    }

    try {
      await this.plcConnection.write(message.variable, message.value)
      wsServer.send(ws, {
        type: MessageTypes.WRITE_RESPONSE,
        success: true,
        variable: message.variable,
        value: message.value
      })
      console.log(`✅ Written ${message.variable} = ${message.value}`)
    } catch (error) {
      wsServer.send(ws, {
        type: MessageTypes.WRITE_RESPONSE,
        success: false,
        error: (error as Error).message
      })
      console.error('❌ Write error:', error)
    }
  }

  /**
   * Build a status message for broadcasting
   */
  createStatusMessage() {
    return {
      type: MessageTypes.STATUS,
      plcConnected: this.plcConnection.isConnected,
      variables: Object.keys(this.plcConnection.variables),
      config: {
        pollInterval: this.polling.config.interval,
        plcHost: this.plcConnection.config.host
      }
    }
  }
}
