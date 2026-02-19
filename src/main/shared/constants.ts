import type { PLCConfig, WSConfig, HTTPConfig, PollConfig } from './types.js'

// ============================================
// Server Configuration Defaults
// ============================================

export const DEFAULT_PLC_CONFIG: PLCConfig = {
  host: '192.168.0.10',
  port: 102,
  rack: 0,
  slot: 1,
  timeout: 5000
}

export const DEFAULT_WS_CONFIG: WSConfig = {
  port: 8080,
  host: '0.0.0.0', // Listen on all network interfaces
  maxPayload: 100 * 1024,
  clientTracking: true
}

export const DEFAULT_HTTP_CONFIG: HTTPConfig = {
  port: 3000,
  host: '0.0.0.0' // Listen on all network interfaces
}

export const DEFAULT_POLL_CONFIG: PollConfig = {
  interval: 50,     // ms between PLC reads
  readTimeout: 1000,
  retryAttempts: 3,
  retryDelay: 2000
}

// PLC variables to read from DB1001
export const DEFAULT_VARIABLES: Record<string, string> = {
  status: 'DB1001,BYTE0', // System byte
  clock: 'DB1001,BYTE1',  // Clock byte
  pos: 'DB1001,BYTE2'     // Position byte (drives animations)
}

// PLC variables to write to DB1002
export const WRITE_VARIABLES: Record<string, string> = {
  read: 'DB1002,BYTE0' // Named "read" in TIA Portal
}
