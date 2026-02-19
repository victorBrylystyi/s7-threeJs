import { ConnectionState, } from '../../shared/types.js';
export class WSClient {
    constructor(url, reconnectInterval = 3000) {
        this.socket = null;
        this.state = ConnectionState.DISCONNECTED;
        this.reconnectTimer = null;
        this.onDataCallback = null;
        this.onStatusCallback = null;
        this.onConnectCallback = null;
        this.onDisconnectCallback = null;
        this.onErrorCallback = null;
        if (!url) {
            const hostname = window.location.hostname || 'localhost';
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            url = `${protocol}//${hostname}:8080`;
        }
        this.url = url;
        this.reconnectInterval = reconnectInterval;
        console.log(`🌐 WebSocket will connect to: ${this.url}`);
    }
    connect() {
        if (this.socket?.readyState === WebSocket.OPEN) {
            console.warn('Already connected');
            return;
        }
        this.state = ConnectionState.CONNECTING;
        this.socket = new WebSocket(this.url);
        this.socket.onopen = () => {
            console.log('✅ WebSocket connected');
            this.state = ConnectionState.CONNECTED;
            if (this.reconnectTimer !== null) {
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = null;
            }
            this.onConnectCallback?.();
        };
        this.socket.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                this.handleMessage(message);
            }
            catch (error) {
                console.error('Error parsing message:', error);
            }
        };
        this.socket.onerror = (error) => {
            console.error('WebSocket error:', error);
            this.state = ConnectionState.ERROR;
            this.onErrorCallback?.(error);
        };
        this.socket.onclose = () => {
            console.log('🔌 WebSocket disconnected');
            this.state = ConnectionState.DISCONNECTED;
            this.onDisconnectCallback?.();
            this.scheduleReconnect();
        };
    }
    handleMessage(message) {
        if (message.type === 'status') {
            this.onStatusCallback?.(message);
        }
        else if (message.data) {
            this.onDataCallback?.(message.data, message.timestamp ?? Date.now());
        }
    }
    scheduleReconnect() {
        if (this.reconnectTimer !== null)
            return;
        this.state = ConnectionState.RECONNECTING;
        console.log(`⏳ Reconnecting in ${this.reconnectInterval / 1000}s...`);
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
        }, this.reconnectInterval);
    }
    send(message) {
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(message));
            return true;
        }
        return false;
    }
    ping() {
        return this.send({ type: 'ping' });
    }
    getStats() {
        return this.send({ type: 'getStats' });
    }
    write(variable, value) {
        return this.send({ type: 'write', variable, value });
    }
    disconnect() {
        if (this.reconnectTimer !== null) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        this.socket?.close();
        this.socket = null;
        this.state = ConnectionState.DISCONNECTED;
    }
    onData(callback) {
        this.onDataCallback = callback;
    }
    onStatus(callback) {
        this.onStatusCallback = callback;
    }
    onConnect(callback) {
        this.onConnectCallback = callback;
    }
    onDisconnect(callback) {
        this.onDisconnectCallback = callback;
    }
    onError(callback) {
        this.onErrorCallback = callback;
    }
    get currentState() {
        return this.state;
    }
}
