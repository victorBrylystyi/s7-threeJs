import { WSClient } from '../shared/websocket.js';
import { UIManager } from '../shared/ui.js';
import { Renderer2D } from './renderer.js';
class Client2D {
    constructor() {
        this.wsClient = new WSClient();
        this.uiManager = new UIManager();
        this.renderer = null;
        this.frameCount = 0;
        this.lastTime = performance.now();
    }
    init() {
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
        const canvas = document.getElementById('canvas');
        this.renderer = new Renderer2D(canvas);
        this.setupWebSocket();
        this.uiManager.setupWriteInput(this.wsClient, 'read');
        this.wsClient.connect();
        this.animate();
    }
    setupWebSocket() {
        this.wsClient.onConnect(() => this.uiManager.updateConnectionStatus(true));
        this.wsClient.onDisconnect(() => this.uiManager.updateConnectionStatus(false));
        this.wsClient.onData((data, timestamp) => {
            this.uiManager.updateData(data);
            this.uiManager.updateLatency(Date.now() - timestamp);
            this.renderer?.updateData(data);
        });
        this.wsClient.onStatus((status) => {
            console.log('Status:', status);
        });
    }
    animate() {
        const now = performance.now();
        const delta = now - this.lastTime;
        this.lastTime = now;
        this.frameCount++;
        if (this.frameCount % 60 === 0) {
            this.uiManager.updateFPS(1000 / delta);
        }
        this.renderer?.render();
        requestAnimationFrame(() => this.animate());
    }
}
const startApp = () => {
    const app = new Client2D();
    app.init();
};
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
}
else {
    startApp();
}
