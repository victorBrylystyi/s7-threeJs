import { PLCData } from '../../shared/types.js';

interface Renderer2DState {
  position: number;
  speed: number;
}

export class Renderer2D {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private plcData: Renderer2DState = { position: 0, speed: 0 };

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D context from canvas');

    this.canvas = canvas;
    this.ctx = ctx;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    this.width = this.canvas.offsetWidth;
    this.height = this.canvas.offsetHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  updateData(data: PLCData): void {
    // position = status (DB1001.BYTE0), speed = pos (DB1001.BYTE2)
    this.plcData = {
      position: data.status ?? data.byte1 ?? data.position ?? 0,
      speed: data.pos ?? data.byte2 ?? data.speed ?? 0,
    };
  }

  render(): void {
    const { ctx, width, height, plcData } = this;

    // Trail effect
    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
    ctx.fillRect(0, 0, width, height);

    // Position bar
    const x = (plcData.position * 50 + width / 2) % width;
    ctx.fillStyle = '#667eea';
    ctx.fillRect(x - 2, height / 2 - 20, 4, 40);

    // Speed circle
    const radius = Math.abs(plcData.speed * 10) + 5;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(118, 75, 162, 0.6)';
    ctx.fill();

    // Text overlay
    ctx.fillStyle = 'white';
    ctx.font = '14px monospace';
    ctx.fillText(`Position: ${plcData.position.toFixed(2)}`, 20, 30);
    ctx.fillText(`Speed: ${plcData.speed.toFixed(2)}`, 20, 50);
  }
}
