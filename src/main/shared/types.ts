// ============================================
// TypeScript interfaces for the main process
// ============================================

export interface PLCConfig {
  host: string;
  port: number;
  rack: number;
  slot: number;
  timeout: number;
}

export interface WSConfig {
  port: number;
  host?: string;
  maxPayload?: number;
  clientTracking?: boolean;
}

export interface HTTPConfig {
  port: number;
  host: string;
}

export interface PollConfig {
  interval: number;
  readTimeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export interface PLCData {
  status?: number;
  clock?: number;
  pos?: number;
  [key: string]: number | undefined;
}

export interface ServerStatus {
  plcConnected: boolean;
  plcHost: string;
  wsPort: number;
  httpPort: number;
  connectedBrowserClients: number;
  plcData: PLCData | null;
  serverUrl: string;
  uptime: number;
}

export interface WSMessage {
  type: string;
  variable?: string;
  value?: number;
  timestamp?: number;
  data?: PLCData;
  [key: string]: unknown;
}

export const MessageTypes = {
  DATA: 'data',
  STATUS: 'status',
  WRITE: 'write',
  WRITE_RESPONSE: 'writeResponse',
  PING: 'ping',
  PONG: 'pong',
  GET_STATS: 'getStats',
  STATS: 'stats',
  ERROR: 'error'
} as const;
