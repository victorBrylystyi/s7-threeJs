import { WSClient } from '../shared/websocket.js';
import { UIManager } from '../shared/ui.js';
import { SceneWebGPU } from './scene.js';
import { PLCData } from '../../shared/types.js';

class ClientWebGPU {
  private readonly wsClient = new WSClient();
  private readonly uiManager = new UIManager();
  private scene: SceneWebGPU | null = null;
  private frameCount = 0;
  private lastTime = performance.now();

  async init(): Promise<void> {
    if (!navigator.gpu) {
      console.error('WebGPU not supported');
      alert('WebGPU is not supported. Use Chrome 113+ or Edge 113+');
      return;
    }

    this.uiManager.init({
      statusDot: 'statusDot',
      statusText: 'statusText',
      status: 'status',
      clock: 'clock',
      pos: 'pos',
      fps: 'fps',
      latency: 'latency',
      writeInput: 'writeInput',
      writeButton: 'writeButton',
    });

    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    this.scene = new SceneWebGPU(canvas);

    try {
      await this.scene.init();
    } catch (error) {
      console.error('Failed to initialize WebGPU:', error);
      alert('Failed to initialize WebGPU. Check the console for details.');
      return;
    }

    this.setupWebSocket();
    this.uiManager.setupWriteInput(this.wsClient, 'read');
    this.wsClient.connect();
    this.animate();
  }

  private setupWebSocket(): void {
    this.wsClient.onConnect(() => this.uiManager.updateConnectionStatus(true));
    this.wsClient.onDisconnect(() => this.uiManager.updateConnectionStatus(false));

    this.wsClient.onData((data: PLCData, timestamp: number) => {
      this.uiManager.updateData(data);
      this.uiManager.updateLatency(Date.now() - timestamp);
      this.scene?.updateData(data);
    });

    this.wsClient.onStatus((status) => {
      console.log('Status:', status);
    });
  }

  private animate(): void {
    const now = performance.now();
    const delta = now - this.lastTime;
    this.lastTime = now;

    this.frameCount++;
    if (this.frameCount % 60 === 0) {
      this.uiManager.updateFPS(1000 / delta);
    }

    this.scene?.render();
    requestAnimationFrame(() => this.animate());
  }
}

const startApp = async () => {
  const app = new ClientWebGPU();
  await app.init();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { void startApp(); });
} else {
  void startApp();
}
