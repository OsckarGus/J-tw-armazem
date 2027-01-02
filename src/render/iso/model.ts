import { currentTone } from './themes';
import { Pix, grain, lit, rgb, type IsoSprite, type Shader } from './pix';

/** Face plana de um volume, medida em texels (1 texel ≈ 1 pixel do canvas). */
export interface Face {
  ox: number;
  oy: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  nu: number;
  nv: number;
  /** Brilho da face: a esquerda é mais escura que a direita. */
  f: number;
}

const LEFT = 0.78;
const RIGHT = 1;

/** Volume isométrico montado face a face. (x, y) em px de mundo a partir da quina norte da base; z em px lógicos. */
export class Model {
  readonly pix: Pix;
  private tone = currentTone();
  constructor(readonly ax: number, readonly ay: number, w: number, h: number) {
    this.pix = new Pix(w, h);
  }

  p(x: number, y: number, z: number): [number, number] {
    return [this.ax + 1.6 * (x - y), this.ay + 0.8 * (x + y) - 2 * z];
  }

  face(a: [number, number], b: [number, number], c: [number, number], nu: number, nv: number, f: number): Face {
    return { ox: a[0], oy: a[1], ux: (b[0] - a[0]) / nu, uy: (b[1] - a[1]) / nu, vx: (c[0] - a[0]) / nv, vy: (c[1] - a[1]) / nv, nu, nv, f };
  }

  /** Parede que olha para o sul (à esquerda na tela). */
  left(x: number, y: number, z: number, w: number, h: number): Face {
    return this.face(this.p(x, y, z + h), this.p(x + w, y, z + h), this.p(x, y, z), Math.round(w * 1.6), Math.round(h * 2), LEFT);
  }
  /** Parede que olha para o leste (à direita na tela); u corre do sul para o norte. */
  right(x: number, y: number, z: number, d: number, h: number): Face {
    return this.face(this.p(x, y + d, z + h), this.p(x, y, z + h), this.p(x, y + d, z), Math.round(d * 1.6), Math.round(h * 2), RIGHT);
  }
  top(x: number, y: number, z: number, w: number, d: number): Face {
    return this.face(this.p(x, y, z), this.p(x + w, y, z), this.p(x, y + d, z), Math.round(w * 1.6), Math.round(d * 1.6), 1.12);
  }

  fill(f: Face, s: Shader) {
    const tone = s.raw ? null : this.tone;
    this.pix.quad(f.ox, f.oy, f.ux * f.nu, f.uy * f.nu, f.vx * f.nv, f.vy * f.nv, f.nu, f.nv, (u, v) => {
      const c = s(u, v);
      return c ? lit(tone ? tone(c) : c, f.f) : 0;
    });
  }

  /** Retângulo colado numa face, em texels a partir do canto de cima. */
  on(f: Face, u: number, v: number, w: number, h: number, s: Shader, raw = false) {
    this.pix.quad(f.ox + f.ux * u + f.vx * v, f.oy + f.uy * u + f.vy * v, f.ux * w, f.uy * w, f.vx * h, f.vy * h, w, h, (a, b) => {
      const c = s(a, b);
      return c ? (raw ? c : lit(s.raw ? c : this.tone(c), f.f)) : 0;
    });
  }

  box(x: number, y: number, z: number, w: number, d: number, h: number, side: Shader, cap: Shader = side) {
    this.fill(this.top(x, y, z + h, w, d), cap);
    this.fill(this.left(x, y + d, z, w, h), side);
    this.fill(this.right(x + w, y, z, d, h), side);
  }

  /** Telhado de duas águas com a cumeeira no eixo x: água para o sul, empena para o leste. */
  roofX(x: number, y: number, z: number, w: number, d: number, rise: number, over: number, tile: Shader, gable: Shader, trim: string) {
    const drop = (rise / (d / 2)) * over;
    this.gable(this.right(x + w, y, z, d, rise), gable);
    const back = this.p(x + w + over, y - over, z - drop);
    const ridge = this.p(x + w + over, y + d / 2, z + rise);
    const eave = this.p(x + w + over, y + d + over, z - drop);
    this.edge(ridge, back, trim, 0.8);
    const a = this.p(x - over, y + d / 2, z + rise);
    const c = this.p(x - over, y + d + over, z - drop);
    this.fill(this.face(a, ridge, c, Math.round((w + over * 2) * 1.6), Math.round((d / 2 + over) * 0.8 + (rise + drop) * 2), 0.95), tile);
    this.edge(ridge, eave, trim, 1);
    this.edge(c, eave, trim, 0.62);
    this.edge(a, ridge, trim, 1.25);
  }

  /** Cumeeira no eixo y: água para o leste, empena para o sul. */
  roofY(x: number, y: number, z: number, w: number, d: number, rise: number, over: number, tile: Shader, gable: Shader, trim: string) {
    const drop = (rise / (w / 2)) * over;
    this.gable(this.left(x, y + d, z, w, rise), gable);
    const west = this.p(x - over, y + d + over, z - drop);
    const ridge = this.p(x + w / 2, y + d + over, z + rise);
    const eave = this.p(x + w + over, y + d + over, z - drop);
    this.edge(west, ridge, trim, 0.7);
    const far = this.p(x + w / 2, y - over, z + rise);
    this.fill(this.face(ridge, far, eave, Math.round((d + over * 2) * 1.6), Math.round((w / 2 + over) * 0.8 + (rise + drop) * 2), 1.08), tile);
    this.edge(ridge, eave, trim, 0.8);
    this.edge(eave, this.p(x + w + over, y - over, z - drop), trim, 0.7);
    this.edge(ridge, far, trim, 1.3);
  }

  /** Telhado de quatro águas em ponta (torres). */
  spire(x: number, y: number, z: number, w: number, d: number, rise: number, over: number, tile: Shader) {
    const tri = (f: Face) => this.fill(f, Object.assign((u: number, v: number) => (Math.abs(u / f.nu - 0.5) * 2 <= v / f.nv ? tile(u, v) : 0), { raw: tile.raw }));
    const tip = this.p(x + w / 2, y + d / 2, z + rise);
    const s = this.p(x + w + over, y + d + over, z);
    const l = this.p(x - over, y + d + over, z);
    const r = this.p(x + w + over, y - over, z);
    // cada água é o triângulo ponta-base: um paralelogramo recortado
    const water = (a: [number, number], b: [number, number], f: number) => {
      const half: [number, number] = [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2];
      tri(this.face([tip[0] - half[0], tip[1] - half[1]], [tip[0] + half[0], tip[1] + half[1]], a, Math.round(Math.abs(half[0]) * 2), Math.round((a[1] + b[1]) / 2 - tip[1]), f));
    };
    water(l, s, 0.8);
    water(s, r, 1.05);
  }

  private gable(f: Face, s: Shader) {
    this.fill(f, (u, v) => ((f.nv - v) / f.nv <= 1 - Math.abs((2 * (u + 0.5)) / f.nu - 1) ? s(u, v) : 0));
  }

  /** Aresta de 2 px entre dois pontos. */
  edge(a: [number, number], b: [number, number], hex: string, f = 1) {
    const c = lit(this.tone(rgb(hex)), f);
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.floor(a[0] + ((b[0] - a[0]) * i) / n);
      const y = Math.floor(a[1] + ((b[1] - a[1]) * i) / n);
      this.pix.set(x, y, c);
      this.pix.set(x, y + 1, c);
    }
  }

  sprite(outline?: string): IsoSprite {
    if (outline) this.pix.outline(outline);
    return { canvas: this.pix.canvas(), ax: this.ax, ay: this.ay };
  }
}

// ---------------------------------------------------------------- materiais

const pick = (pal: readonly string[], k: number) => rgb(pal[Math.max(0, Math.min(pal.length - 1, Math.floor(k * pal.length)))]);

export const flat = (hex: string): Shader => () => rgb(hex);

/** Blocos de pedra desencontrados. */
export const blocks = (pal: readonly string[], joint: string, bw = 9, bh = 5, seed = 1): Shader => (u, v) => {
  const row = Math.floor(v / bh);
  const k = u + (row & 1) * (bw >> 1);
  if (v % bh === bh - 1 || k % bw === 0) return rgb(joint);
  const c = pick(pal, grain(Math.floor(k / bw), row, seed) * 0.8 + grain(u, v, seed) * 0.2);
  return v % bh === 0 ? lit(c, 1.12) : c;
};

/** Tábuas em pé. */
export const planks = (pal: readonly string[], joint: string, w = 5): Shader => (u, v) =>
  u % w === 0 ? rgb(joint) : pick(pal, grain(Math.floor(u / w), 3, 2) * 0.6 + grain(u, v >> 2, 3) * 0.4);

/** Telhas em escama. */
export const tiles = (pal: readonly string[], shadow: string): Shader => (u, v) => {
  const row = Math.floor(v / 4);
  const k = (u + (row & 1) * 3) % 6;
  if (v % 4 === 3 || (k === 0 && v % 4 > 0)) return rgb(shadow);
  const c = pick(pal, grain(Math.floor((u + (row & 1) * 3) / 6), row, 4) * 0.7 + 0.15);
  return v % 4 === 0 ? lit(c, 1.16) : c;
};

/** Palha em camadas. */
export const thatch: Shader = (u, v) => (v % 7 === 6 ? rgb('#8a6a28') : pick(['#b08d3c', '#c4a04a', '#d6b45c', '#e6c874'], grain(u, v >> 2, 5) * 0.8 + (v % 7 === 0 ? 0.2 : 0)));

export const door = (wood: readonly string[]): Shader => (u, v) => {
  if (u < 1 || v < 1 || u > 10) return rgb('#33200f');
  if (v % 7 === 3) return rgb('#4b5563');
  if (u === 9 && v === 10) return rgb('#fbbf24');
  return u % 3 === 0 ? rgb('#4a2f1b') : pick(wood, grain(u, v >> 2, 6));
};

/** Janela com moldura em cruz; acesa à noite ou com gente trabalhando. */
export const glass = (w: number, h: number, on: boolean, frame = '#4b3a2a'): Shader => (u, v) => {
  if (u === 0 || v === 0 || u === w - 1 || v === h - 1 || u === w >> 1 || v === h >> 1) return rgb(frame);
  if (on) return rgb((u + v) % 5 < 2 ? '#fde68a' : '#fbbf24');
  return rgb(u + v < w * 0.7 ? '#7ea6c4' : '#41637f');
};
