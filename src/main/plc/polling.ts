import { DEFAULT_POLL_CONFIG } from '../shared/constants.js'
import type { PollConfig, PLCData } from '../shared/types.js'
import type { PLCConnection } from './connection.js'

interface PollingStats {
  totalReads: number
  successfulReads: number
  failedReads: number
  lastReadTime: number | null
}

/**
 * PLC Polling Manager
 * Periodically reads all PLC variables and emits data events
 */
export class PLCPolling {
  private plcConnection: PLCConnection
  public config: PollConfig
  private pollTimer: ReturnType<typeof setInterval> | null = null
  public isPolling = false

  private onDataCallback: ((data: PLCData) => void) | null = null
  private onErrorCallback: ((err: Error) => void) | null = null

  private stats: PollingStats = {
    totalReads: 0,
    successfulReads: 0,
    failedReads: 0,
    lastReadTime: null
  }

  constructor(plcConnection: PLCConnection, config: PollConfig = DEFAULT_POLL_CONFIG) {
    this.plcConnection = plcConnection
    this.config = config
  }

  start(): void {
    if (this.isPolling) {
      console.warn('Polling already started')
      return
    }
    this.isPolling = true
    this.pollTimer = setInterval(() => this.poll(), this.config.interval)
    console.log(`🔄 Polling started (interval: ${this.config.interval}ms)`)
  }

  stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
    this.isPolling = false
    console.log('🛑 Polling stopped')
  }

  private async poll(): Promise<void> {
    if (!this.plcConnection.isConnected) return

    this.stats.totalReads++
    try {
      const data = await this.plcConnection.readAll()
      this.stats.successfulReads++
      this.stats.lastReadTime = Date.now()
      this.onDataCallback?.(data)
    } catch (error) {
      this.stats.failedReads++
      this.onErrorCallback?.(error as Error)
      this.stop()
    }
  }

  getStats() {
    return { ...this.stats, isPolling: this.isPolling, interval: this.config.interval }
  }

  onData(cb: (data: PLCData) => void): void {
    this.onDataCallback = cb
  }
  onError(cb: (err: Error) => void): void {
    this.onErrorCallback = cb
  }
}
