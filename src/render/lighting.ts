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

export type GraphicsQuality = 'alto' | 'baixo';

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

  composite(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.drawImage(this.canvas, 0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.halo, 0, 0, this.w, this.h);
    ctx.restore();
  }
}
