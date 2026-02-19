import { DEFAULT_PLC_CONFIG } from '../shared/constants.js'
import type { PLCConfig, PLCData } from '../shared/types.js'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const NodeS7 = require('nodes7')

/**
 * PLC Connection Manager
 * Wraps nodes7 library for Siemens S7 communication
 */
export class PLCConnection {
  public config: PLCConfig
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private conn: any
  public isConnected = false
  public variables: Record<string, string> = {}

  private onConnectCallback: (() => void) | null = null
  private onDisconnectCallback: (() => void) | null = null
  private onErrorCallback: ((err: Error) => void) | null = null

  constructor(config: PLCConfig = DEFAULT_PLC_CONFIG) {
    this.config = config
    this.conn = new NodeS7()
  }

  /**
   * Register PLC variable addresses
   */
  setVariables(variables: Record<string, string>): void {
    this.variables = variables
    this.conn.setTranslationCB((name: string) => this.variables[name])
    this.conn.addItems(Object.keys(this.variables))
  }

  /**
   * Establish connection to PLC
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.conn.initiateConnection(this.config, (err: Error | null) => {
        if (err) {
          this.isConnected = false
          this.onErrorCallback?.(err)
          reject(err)
          return
        }
        this.isConnected = true
        this.onConnectCallback?.()
        resolve()
      })
    })
  }

  /**
   * Read all registered variables from PLC
   */
  readAll(): Promise<PLCData> {
    return new Promise((resolve, reject) => {
      if (!this.isConnected) {
        reject(new Error('PLC not connected'))
        return
      }
      this.conn.readAllItems((err: Error | null, values: PLCData) => {
        if (err) {
          this.isConnected = false
          this.onErrorCallback?.(err)
          reject(err)
          return
        }
        resolve(values)
      })
    })
  }

  read(): Promise<PLCData> {
    return this.readAll()
  }

  /**
   * Write a single value to PLC
   * nodes7 API: writeItems(itemName, value, callback)
   */
  write(variable: string, value: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.isConnected) {
        reject(new Error('PLC not connected'))
        return
      }
      const address = this.variables[variable]
      if (!address) {
        reject(
          new Error(
            `Variable "${variable}" not found. Available: ${Object.keys(this.variables).join(', ')}`
          )
        )
        return
      }
      this.conn.writeItems(variable, value, (err: Error | null) => {
        if (err) {
          this.onErrorCallback?.(err)
          reject(err)
          return
        }
        resolve()
      })
    })
  }

  /**
   * Update host/port and reinitialise the underlying nodes7 instance.
   * Must be called before connect() when switching to a different PLC.
   */
  updateConfig(host: string, port = 102): void {
    this.config = { ...this.config, host, port }
    // Fresh nodes7 instance — the old one retains internal state after dropConnection
    this.conn = new NodeS7()
    this.conn.setTranslationCB((name: string) => this.variables[name])
    if (Object.keys(this.variables).length > 0) {
      this.conn.addItems(Object.keys(this.variables))
    }
  }

  /**
   * Close connection
   */
  disconnect(): Promise<void> {
    return new Promise((resolve) => {
      this.conn.dropConnection(() => {
        this.isConnected = false
        this.onDisconnectCallback?.()
        resolve()
      })
    })
  }

  onConnect(cb: () => void): void {
    this.onConnectCallback = cb
  }
  onDisconnect(cb: () => void): void {
    this.onDisconnectCallback = cb
  }
  onError(cb: (err: Error) => void): void {
    this.onErrorCallback = cb
  }
}
