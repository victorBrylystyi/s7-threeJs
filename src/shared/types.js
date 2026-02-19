// Shared types used by browser client modules
export const ConnectionState = {
    CONNECTING: 'connecting',
    CONNECTED: 'connected',
    DISCONNECTED: 'disconnected',
    RECONNECTING: 'reconnecting',
    ERROR: 'error',
};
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
};
