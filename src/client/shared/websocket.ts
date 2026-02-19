import {
  ConnectionState,
  ConnectionStateValue,
  PLCData,
  WSMessage,
} from '../../shared/types.js';

export class WSClient {
  private url: string;
  private socket: WebSocket | null = null;
  private state: ConnectionStateValue = ConnectionState.DISCONNECTED;
  private readonly reconnectInterval: number;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private onDataCallback: ((data: PLCData, timestamp: number) => void) | null = null;
  private onStatusCallback: ((message: WSMessage) => void) | null = null;
  private onConnectCallback: (() => void) | null = null;
  private onDisconnectCallback: (() => void) | null = null;
  private onErrorCallback: ((error: Event) => void) | null = null;

  constructor(url?: string | null, reconnectInterval = 3000) {
    if (!url) {
      const hostname = window.location.hostname || 'localhost';
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      url = `${protocol}//${hostname}:8080`;
    }
    this.url = url;
    this.reconnectInterval = reconnectInterval;
    console.log(`🌐 WebSocket will connect to: ${this.url}`);
  }

  connect(): void {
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

    this.socket.onmessage = (event: MessageEvent<string>) => {
      try {
        const message = JSON.parse(event.data) as WSMessage;
        this.handleMessage(message);
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };

    this.socket.onerror = (error: Event) => {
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

  private handleMessage(message: WSMessage): void {
    if (message.type === 'status') {
      this.onStatusCallback?.(message);
    } else if (message.data) {
      this.onDataCallback?.(message.data, (message.timestamp as number | undefined) ?? Date.now());
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.state = ConnectionState.RECONNECTING;
    console.log(`⏳ Reconnecting in ${this.reconnectInterval / 1000}s...`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, this.reconnectInterval);
  }

  send(message: Record<string, unknown>): boolean {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
      return true;
    }
    return false;
  }

  ping(): boolean {
    return this.send({ type: 'ping' });
  }

  getStats(): boolean {
    return this.send({ type: 'getStats' });
  }

  write(variable: string, value: number): boolean {
    return this.send({ type: 'write', variable, value });
  }

  disconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
    this.state = ConnectionState.DISCONNECTED;
  }

  onData(callback: (data: PLCData, timestamp: number) => void): void {
    this.onDataCallback = callback;
  }

  onStatus(callback: (message: WSMessage) => void): void {
    this.onStatusCallback = callback;
  }

  onConnect(callback: () => void): void {
    this.onConnectCallback = callback;
  }

  onDisconnect(callback: () => void): void {
    this.onDisconnectCallback = callback;
  }

  onError(callback: (error: Event) => void): void {
    this.onErrorCallback = callback;
  }

  get currentState(): ConnectionStateValue {
    return this.state;
  }
}
