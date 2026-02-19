import { PLCData, WSMessage } from '../../shared/types.js';

type ElementMap = Record<string, HTMLElement | null>;

export class UIManager {
  private elements: ElementMap = {};

  init(elementIds: Record<string, string>): void {
    for (const [key, id] of Object.entries(elementIds)) {
      this.elements[key] = document.getElementById(id);
      if (!this.elements[key]) {
        console.warn(`Element with id '${id}' not found`);
      }
    }
  }

  updateConnectionStatus(connected: boolean): void {
    const dot = this.elements['statusDot'];
    if (dot) {
      dot.classList.toggle('connected', connected);
    }

    const text = this.elements['statusText'];
    if (text) {
      text.textContent = connected ? 'Connected to PLC' : 'Reconnecting...';
    }
  }

  updateData(data: PLCData): void {
    const numericFields = ['status', 'clock', 'pos', 'byte1', 'byte2'] as const;
    for (const key of numericFields) {
      const el = this.elements[key];
      if (el && data[key] !== undefined) {
        el.textContent = String(data[key]);
      }
    }

    if (this.elements['position'] && data.position !== undefined) {
      this.elements['position'].textContent = data.position.toFixed(3);
    }

    if (this.elements['speed'] && data.speed !== undefined) {
      this.elements['speed'].textContent = data.speed.toFixed(3);
    }

    if (this.elements['temperature'] && data.temperature !== undefined) {
      this.elements['temperature'].textContent = data.temperature.toFixed(2);
    }
  }

  setupWriteInput(
    wsClient: { write: (variable: string, value: number) => boolean },
    variableName = 'write1',
  ): void {
    const input = this.elements['writeInput'] as HTMLInputElement | null;
    const button = this.elements['writeButton'];

    if (!input || !button) {
      console.warn('Write input elements not found');
      return;
    }

    const sendValue = () => {
      const value = parseInt(input.value, 10);

      if (isNaN(value) || value < 0 || value > 255) {
        alert('Enter a value from 0 to 255');
        return;
      }

      if (wsClient.write(variableName, value)) {
        console.log(`✅ Sent to PLC: ${variableName} = ${value}`);
        button.textContent = '✓ Sent';
        setTimeout(() => {
          button.textContent = 'Write';
        }, 1000);
      } else {
        alert('No connection to server');
      }
    };

    button.addEventListener('click', sendValue);
    input.addEventListener('keypress', (e: KeyboardEvent) => {
      if (e.key === 'Enter') sendValue();
    });
  }

  updateFPS(fps: number): void {
    if (this.elements['fps']) {
      this.elements['fps'].textContent = String(Math.round(fps));
    }
  }

  updateLatency(latency: number): void {
    if (this.elements['latency']) {
      this.elements['latency'].textContent = `${latency}ms`;
    }
  }

  onStatus(_message: WSMessage): void {
    // Override in subclass or use onStatusUpdate callback if needed
  }

  update(key: string, value: string | number): void {
    if (this.elements[key]) {
      this.elements[key]!.textContent = String(value);
    }
  }

  get(key: string): HTMLElement | null {
    return this.elements[key] ?? null;
  }
}
