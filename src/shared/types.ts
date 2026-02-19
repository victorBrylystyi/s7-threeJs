// Shared types used by browser client modules

export const ConnectionState = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error',
} as const;

export type ConnectionStateValue = typeof ConnectionState[keyof typeof ConnectionState];

export const MessageTypes = {
  DATA: 'data',
  STATUS: 'status',
  WRITE: 'write',
  WRITE_RESPONSE: 'writeResponse',
  PING: 'ping',
  PONG: 'pong',
  GET_STATS: 'getStats',
  STATS: 'stats',
  ERROR: 'error',
} as const;

export type MessageType = typeof MessageTypes[keyof typeof MessageTypes];

export interface PLCData {
  status?: number;
  clock?: number;
  pos?: number;
  // Legacy fields kept for backward compatibility
  byte1?: number;
  byte2?: number;
  position?: number;
  speed?: number;
  temperature?: number;
  [key: string]: number | undefined;
}

export interface WSMessage {
  type: string;
  variable?: string;
  value?: number;
  timestamp?: number;
  data?: PLCData;
  [key: string]: unknown;
}

export interface StatusMessage {
  type: 'status';
  plcConnected: boolean;
  variables: string[];
}
