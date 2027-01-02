/** Pincel de pixels da ilha isométrica: tudo é pintado ponto a ponto na resolução final, sem suavização. */

/** Pixels do canvas por px lógico da tela isométrica. */
export const RES = 2;

const packed = new Map<string, number>();

/** '#rrggbb' → pixel ABGR opaco. */
export function rgb(hex: string): number {
  let v = packed.get(hex);
  if (v === undefined) {
    const n = parseInt(hex.slice(1), 16);
    v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    packed.set(hex, v);
  }
  return v;
}

/** Multiplica o brilho (1 = igual). */
export function lit(c: number, f: number): number {
  const r = Math.min(255, (c & 255) * f);
  const g = Math.min(255, ((c >> 8) & 255) * f);
  const b = Math.min(255, ((c >> 16) & 255) * f);
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

/** Ruído fixo de 0 a 1 por posição inteira. */
export function grain(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Cor do texel (u, v), ou 0 para transparente. */
export interface Shader {
  (u: number, v: number): number;
  /** Cor já pronta: o material do tema não mexe nela. */
  raw?: boolean;
}

/** Tons do escuro ao claro, para volumes arredondados. */
export type Ramp = readonly string[];

export class Pix {
  readonly data: Uint32Array;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  set(x: number, y: number, c: number) {
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }
  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : 0;
  }
  rect(x: number, y: number, w: number, h: number, hex: string) {
    const c = rgb(hex);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(Math.round(x) + i, Math.round(y) + j, c);
  }

  /** Paralelogramo com origem em (ox, oy) e lados (ux, uy) e (vx, vy), dividido em nu × nv texels. */
  quad(ox: number, oy: number, ux: number, uy: number, vx: number, vy: number, nu: number, nv: number, shader: Shader) {
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-6) return;
    const xs = [ox, ox + ux, ox + vx, ox + ux + vx];
    const ys = [oy, oy + uy, oy + vy, oy + uy + vy];
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        const dx = x + 0.5 - ox;
        const dy = y + 0.5 - oy;
        const u = (dx * vy - dy * vx) / det;
        const v = (dy * ux - dx * uy) / det;
        if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
        this.set(x, y, shader(Math.floor(u * nu), Math.floor(v * nv)));
      }
    }
  }

  /** Esfera achatada com luz vinda do alto à esquerda, em degraus e com pontilhado. */
  ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, seed = 0, rough = 0.18) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const d = nx * nx + ny * ny;
        if (d > 1 - (grain(x, y, seed + 7) < 0.3 ? 0.12 : 0)) continue;
        const l = 0.5 - nx * 0.32 - ny * 0.48 + (1 - d) * 0.12 + (grain(x >> 1, y >> 1, seed) - 0.5) * rough + (((x + y) & 1) - 0.5) * 0.06;
        this.set(x, y, rgb(ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(l * ramp.length)))]));
      }
    }
  }

  /** Contorno escuro de 1 px em volta do desenho. */
  outline(hex: string) {
    const c = rgb(hex);
    const src = this.data.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x;
      if (src[i]) continue;
      if ((x > 0 && src[i - 1]) || (x < this.w - 1 && src[i + 1]) || (y > 0 && src[i - this.w]) || (y < this.h - 1 && src[i + this.w])) this.data[i] = c;
    }
    return this;
  }

  canvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.data);
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

/** Sprite pronto com o ponto que toca o chão (em pixels do sprite). */
export interface IsoSprite {
  canvas: HTMLCanvasElement;
  ax: number;
  ay: number;
}

/** Desenha um sprite de resolução RES com a âncora em (sx, sy) da tela lógica. */
export function blit(ctx: CanvasRenderingContext2D, s: IsoSprite, sx: number, sy: number) {
  const x = Math.round(sx * RES) / RES;
  const y = Math.round(sy * RES) / RES;
  ctx.drawImage(s.canvas, x - s.ax / RES, y - s.ay / RES, s.canvas.width / RES, s.canvas.height / RES);
}
