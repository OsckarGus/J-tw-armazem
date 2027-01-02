import { rgba } from './palette';

export interface Light {
  x: number;
  y: number;
  r: number;
  color: string;
  /** 0 a 1: quanto da escuridão a luz remove. */
  intensity: number;
  /** Tremulação (0 = estável; 0,15 = tocha). */
  flicker?: number;
}

export type GraphicsQuality = 'ultra' | 'alto' | 'baixo';

/** O sistema pede menos movimento: sem tremor de tela. */
export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const STAMP = 64;
const stamps = new Map<string, HTMLCanvasElement>();

/** Mancha radial em degraus (combina com pixel art), feita uma vez por cor e depois só escalada. */
function stamp(color: string): HTMLCanvasElement {
  let c = stamps.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = STAMP;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(STAMP / 2, STAMP / 2, 0, STAMP / 2, STAMP / 2, STAMP / 2);
  const bands = [1, 0.78, 0.52, 0.28, 0.12];
  bands.forEach((a, i) => {
    g.addColorStop(i / bands.length, rgba(color, a));
    g.addColorStop((i + 0.8) / bands.length, rgba(color, a));
  });
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAMP, STAMP);
  stamps.set(color, c);
  return c;
}

const CONE = 64;
const cones = new Map<string, HTMLCanvasElement>();

/** Cone apontando para +x, com o vértice no meio da borda esquerda e a luz sumindo na ponta. */
function coneStamp(color: string): HTMLCanvasElement {
  let c = cones.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = CONE;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, CONE, 0);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.5, rgba(color, 0.55));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  // miolo mais forte que as bordas
  for (const [k, a] of [[1, 0.45], [0.72, 0.5], [0.4, 0.6]]) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(0, CONE / 2 - 1.5);
    ctx.lineTo(CONE, CONE / 2 - (CONE / 2) * k);
    ctx.lineTo(CONE, CONE / 2 + (CONE / 2) * k);
    ctx.lineTo(0, CONE / 2 + 1.5);
    ctx.fill();
  }
  cones.set(color, c);
  return c;
}

const wobble = (l: Light, t: number) => (l.flicker ? 1 + l.flicker * (Math.sin(t * 11 + l.x * 0.7) * 0.6 + Math.sin(t * 23 + l.y) * 0.4) : 1);

/** Camada de escuridão furada por luzes. Uma por cena: o canvas é reaproveitado a cada quadro. */
export class LightLayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  /** Halos coloridos somados em baixa resolução: uma só mistura aditiva na tela por quadro. */
  private halo: HTMLCanvasElement;
  private haloCtx: CanvasRenderingContext2D;

  constructor(private w: number, private h: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.halo = document.createElement('canvas');
    this.halo.width = Math.ceil(w / 2);
    this.halo.height = Math.ceil(h / 2);
    this.haloCtx = this.halo.getContext('2d')!;
  }

  begin(ambient: string, darkness: number) {
    const c = this.ctx;
    const g = this.haloCtx;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#000000';
    g.fillRect(0, 0, this.halo.width, this.halo.height);
    g.globalCompositeOperation = 'lighter';
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, this.w, this.h);
    c.fillStyle = rgba(ambient, darkness);
    c.fillRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = 'destination-out';
  }

  add(l: Light, t: number) {
    const r = l.r * wobble(l, t);
    if (r < 1 || l.x + r < 0 || l.x - r > this.w || l.y + r < 0 || l.y - r > this.h) return;
    const a = Math.max(0, Math.min(1, l.intensity));
    this.ctx.globalAlpha = a;
    this.ctx.drawImage(stamp('#ffffff'), l.x - r, l.y - r, r * 2, r * 2);
    // preto = luz neutra: só tira a escuridão
    if (l.color === '#000000') return;
    this.haloCtx.globalAlpha = a * 0.22;
    this.haloCtx.drawImage(stamp(l.color), (l.x - r) / 2, (l.y - r) / 2, r, r);
  }

  /** Poeira flutuando dentro dos cones, desenhada por cima da escuridão. */
  private dust: { x: number; y: number; color: string; a: number }[] = [];

  /** Luz volumétrica: cone de `length` px abrindo `spread` rad em torno de `angle`, com poeira dentro. */
  addCone(x: number, y: number, angle: number, spread: number, length: number, color: string, intensity: number, t: number) {
    const a = Math.max(0, Math.min(1, intensity));
    if (a <= 0) return;
    const half = Math.tan(spread / 2) * length;
    for (const [c, k, img, al] of [[this.ctx, 1, coneStamp('#ffffff'), a * 0.8], [this.haloCtx, 0.5, coneStamp(color), a * 0.4]] as const) {
      c.save();
      c.globalAlpha = al;
      c.translate(x * k, y * k);
      c.rotate(angle);
      c.drawImage(img, 0, -half * k, length * k, half * 2 * k);
      c.restore();
    }
    const n = 3 + (Math.abs(Math.round(x * 7 + y)) % 4);
    for (let i = 0; i < n; i++) {
      const d = (((i * 0.37 + t * 0.09 * (1 + (i % 3) * 0.4) + x * 0.013) % 1) + 1) % 1;
      const off = Math.sin(t * 0.8 + i * 2.4 + x) * half * d * 0.7;
      this.dust.push({
        x: x + Math.cos(angle) * d * length - Math.sin(angle) * off,
        y: y + Math.sin(angle) * d * length + Math.cos(angle) * off,
        color, a: a * 0.8 * Math.sin(d * Math.PI),
      });
    }
  }

  composite(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.drawImage(this.canvas, 0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.halo, 0, 0, this.w, this.h);
    for (const d of this.dust) {
      ctx.globalAlpha = d.a;
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
    }
    this.dust.length = 0;
    ctx.restore();
  }
}
