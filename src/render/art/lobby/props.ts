import { mix, rgba, shade } from '../../palette';
import { cel, flat, inside, line, outline, oval, round, shape, type Ctx } from '../brush';
import type { HallTheme } from './theme';

/** Mobília das salas, em unidades da planta. Tudo nasce apoiado em `y`; o traço é fino porque a sala é vista de longe. */
const INK = { ink: 1.3, shade: 2.4, rim: 0.9 };
export const block = (c: Ctx, x: number, y: number, w: number, h: number, color: string, r = 1.5) => cel(c, round(x, y, w, h, r), color, INK);
export const blob = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string) => cel(c, oval(x, y, rx, ry), color, INK);
export const poly = (c: Ctx, color: string, ...p: [number, number][]) => cel(c, shape(...p), color, INK);
const wire = (c: Ctx, color: string, w: number, ...p: ([number, number] | [number, number, number, number])[]) => outline(c, line(...p), color, w);

/** Sorteio de desenho: o mesmo ponto sai sempre igual. */
export const dice = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function bricks(c: Ctx, x: number, y: number, w: number, h: number, t: HallTheme, seed: number) {
  flat(c, round(x, y, w, h, 0), t.wall);
  inside(c, round(x, y, w, h, 0), () => {
    for (let r = 0; r * 13 < h; r++) for (let i = -1; i * 27 < w; i++) {
      const n = dice(seed + r * 31 + i * 7);
      if (n < 0.45) continue;
      c.fillStyle = rgba(n > 0.8 ? shade(t.brick, 0.08) : n > 0.62 ? t.brick : t.mortar, 0.55);
      c.beginPath();
      c.roundRect(x + i * 27 + (r % 2) * 13, y + r * 13, 25, 11, 2);
      c.fill();
    }
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(14,10,30,.42)');
    g.addColorStop(0.35, 'rgba(14,10,30,0)');
    g.addColorStop(1, 'rgba(14,10,30,.18)');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  });
}

/** Janela: um vão de verdade na parede, por onde se vê o céu, a chuva e a Torre. */
export function windowHole(c: Ctx, x: number, y: number, w: number, h: number, t: HallTheme, arch = true) {
  const p = round(x - w / 2, y, w, h, arch ? [w / 2, w / 2, 2, 2] : 3);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fill(p);
  c.restore();
  c.save();
  c.fillStyle = 'rgba(190,220,255,.08)';
  c.fill(p);
  c.restore();
  outline(c, p, shade(t.trim, -0.55), 5.5);
  outline(c, p, t.trim, 3);
  wire(c, shade(t.trim, -0.3), 1.4, [x, y + 1], [x, y + h]);
  for (let i = 1; i < Math.round(h / 20); i++) wire(c, shade(t.trim, -0.3), 1.4, [x - w / 2, y + i * 20], [x + w / 2, y + i * 20]);
  block(c, x - w / 2 - 4, y + h - 1, w + 8, 4, t.trim);
}

export function banner(c: Ctx, x: number, y: number, w: number, h: number, color: string, mark = true) {
  wire(c, '#3a2a1c', 2.2, [x - w / 2 - 3, y], [x + w / 2 + 3, y]);
  poly(c, color, [x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x, y + h - w * 0.35], [x - w / 2, y + h]);
  if (mark) flat(c, shape([x, y + h * 0.22], [x + w * 0.24, y + h * 0.42], [x, y + h * 0.62], [x - w * 0.24, y + h * 0.42]), rgba(shade(color, 0.6), 0.9));
}
export function torch(c: Ctx, x: number, y: number, t: HallTheme) {
  poly(c, t.woodDark, [x - 2, y], [x + 2, y], [x + 1, y + 13], [x - 1, y + 13]);
  block(c, x - 4, y - 3, 8, 4, t.metal);
}
export function shelf(c: Ctx, x: number, y: number, w: number, h: number, rows: number, t: HallTheme, fill: (c: Ctx, x: number, y: number, w: number, h: number, n: number) => void, seed = 0) {
  block(c, x, y - h, w, h, t.woodDark, 2);
  flat(c, round(x + 3, y - h + 3, w - 6, h - 6, 1), shade(t.woodDark, -0.35));
  const rh = (h - 4) / rows;
  for (let r = 0; r < rows; r++) {
    const base = y - h + 2 + rh * (r + 1);
    fill(c, x + 4, base, w - 8, rh - 5, seed + r);
    block(c, x + 1, base - 1, w - 2, 3, t.wood, 0.5);
  }
}
const SPINES = ['#9c3d3d', '#3d5f9c', '#3f7d55', '#b08a3a', '#6b4a8f', '#8c5a3a', '#42738a', '#a8a29e'];
export function books(c: Ctx, x: number, y: number, w: number, h: number, n: number) {
  for (let at = x, i = 0; at < x + w - 2; i++) {
    const d = dice(n * 53 + i * 3.7);
    const bw = 2.4 + d * 2.6;
    const bh = h * (0.66 + dice(n * 17 + i) * 0.34);
    if (d > 0.1) {
      c.fillStyle = SPINES[Math.floor(dice(n * 7 + i * 1.9) * SPINES.length)];
      c.fillRect(at, y - bh, bw - 0.5, bh);
      c.fillStyle = 'rgba(255,240,200,.5)';
      c.fillRect(at, y - bh * 0.75, bw - 0.5, 0.9);
      c.fillStyle = 'rgba(10,6,20,.35)';
      c.fillRect(at, y - bh, 0.7, bh);
    }
    at += bw;
  }
}
const GLASS = ['#a78bfa', '#4ade80', '#f472b6', '#38bdf8', '#fbbf24', '#f87171'];
export function jars(c: Ctx, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i * 9 < w - 6; i++) {
    const d = dice(n * 29 + i * 5.1);
    if (d < 0.18) continue;
    const col = GLASS[Math.floor(dice(n * 11 + i) * GLASS.length)];
    const jh = h * (0.55 + d * 0.35);
    cel(c, shape([x + i * 9 + 1, y], [x + i * 9, y - jh * 0.6, x + i * 9 + 2.4, y - jh * 0.72], [x + i * 9 + 2.4, y - jh], [x + i * 9 + 5, y - jh], [x + i * 9 + 5, y - jh * 0.72], [x + i * 9 + 7.4, y - jh * 0.6, x + i * 9 + 6.4, y]), col, { ink: 0.9, shade: 1.6, rim: 0.7 });
  }
}
export function goods(c: Ctx, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i * 14 < w - 10; i++) {
    const d = dice(n * 41 + i * 3.3);
    const gx = x + i * 14;
    if (d < 0.14) continue;
    if (d < 0.42) block(c, gx, y - h * 0.7, 11, h * 0.7, '#a9794a');
    else if (d < 0.62) blob(c, gx + 5.5, y - h * 0.32, 5.5, h * 0.34, '#cbb68c');
    else if (d < 0.8) { poly(c, '#8fa0b5', [gx, y], [gx + 2, y - h * 0.5], [gx + 9, y - h * 0.5], [gx + 11, y]); }
    else jars(c, gx, y, 12, h * 0.9, n + i);
  }
}
export function table(c: Ctx, x: number, y: number, w: number, h: number, t: HallTheme) {
  for (const k of [x + 4, x + w - 8]) block(c, k, y - h + 3, 4, h - 3, t.woodDark);
  block(c, x, y - h, w, 5, t.wood);
}
export function bench(c: Ctx, x: number, y: number, w: number, t: HallTheme, h = 15) {
  for (const k of [x - w / 2 + 3, x + w / 2 - 6]) block(c, k, y - h + 2, 3.5, h - 2, t.woodDark);
  block(c, x - w / 2, y - h, w, 4, t.wood);
}
export function barrel(c: Ctx, x: number, y: number, r: number, t: HallTheme) {
  cel(c, shape([x - r * 0.8, y], [x - r * 1.15, y - r * 1.2, x - r * 0.8, y - r * 2.4], [x + r * 0.8, y - r * 2.4], [x + r * 1.15, y - r * 1.2, x + r * 0.8, y]), t.wood, INK);
  for (const k of [0.5, 1.9]) wire(c, shade(t.metal, -0.35), 1.8, [x - r * 0.95, y - r * k], [x, y - r * k + 1.6, x + r * 0.95, y - r * k]);
}
export function crate(c: Ctx, x: number, y: number, s: number, t: HallTheme) {
  block(c, x, y - s, s, s, t.wood);
  wire(c, t.woodDark, 1.6, [x + 2, y - 2], [x + s - 2, y - s + 2]);
  outline(c, round(x + 2, y - s + 2, s - 4, s - 4, 0.5), t.woodDark, 1.4);
}
export function sword(c: Ctx, x: number, y: number, h: number, t: HallTheme) {
  poly(c, t.metal, [x - 1.8, y - h * 0.3], [x - 1.8, y - h * 0.9], [x, y - h], [x + 1.8, y - h * 0.9], [x + 1.8, y - h * 0.3]);
  block(c, x - 5, y - h * 0.32, 10, 2.6, t.trim);
  block(c, x - 1.3, y - h * 0.3, 2.6, h * 0.28, t.woodDark);
}
export function shield(c: Ctx, x: number, y: number, r: number, color: string, t: HallTheme) {
  blob(c, x, y, r, r, color);
  outline(c, oval(x, y, r * 0.78), t.metal, 1.6);
  blob(c, x, y, r * 0.26, r * 0.26, t.metal);
}
export function candle(c: Ctx, x: number, y: number, h: number) {
  block(c, x - 1.7, y - h, 3.4, h, '#f3e9cf', 1);
  flat(c, shape([x, y - h - 6], [x + 2.4, y - h - 2.4, x, y - h], [x - 2.4, y - h - 2.4, x, y - h - 6]), '#ffd27a');
}
export function rug(c: Ctx, x: number, y: number, w: number, color: string) {
  const p = shape([x - w / 2, y], [x - w / 2 + 9, y - 9], [x + w / 2 - 9, y - 9], [x + w / 2, y]);
  cel(c, p, color, { ink: 1, shade: 1.6, rim: 0 });
  inside(c, p, () => { c.fillStyle = rgba(shade(color, 0.5), 0.5); c.fillRect(x - w / 2, y - 3, w, 1.3); c.fillRect(x - w / 2, y - 7.4, w, 1); });
}
export function plant(c: Ctx, x: number, y: number, s: number) {
  for (let i = -2; i <= 2; i++) poly(c, i % 2 ? '#4d7c4a' : '#5f9a55', [x, y - 7 * s], [x + i * 7 * s - 2, y - (22 - Math.abs(i) * 4) * s], [x + i * 3 * s + 2, y - 8 * s]);
  poly(c, '#a8623e', [x - 6 * s, y - 9 * s], [x + 6 * s, y - 9 * s], [x + 4 * s, y], [x - 4 * s, y]);
}
export function skull(c: Ctx, x: number, y: number, s: number, kind: number) {
  const bone = mix('#e9dfc8', '#b9a98c', dice(kind));
  for (const k of [-1, 1]) poly(c, shade(bone, -0.25), [x + k * s * 0.5, y - s * 0.4], [x + k * s * (1.2 + dice(kind + 3) * 0.5), y - s * (0.8 + dice(kind + 5) * 0.9)], [x + k * s * 0.8, y - s * 0.05]);
  blob(c, x, y, s * 0.8, s * 0.72, bone);
  block(c, x - s * 0.4, y + s * 0.4, s * 0.8, s * 0.5, bone);
  for (const k of [-1, 1]) flat(c, oval(x + k * s * 0.34, y + s * 0.05, s * 0.2, s * 0.24), '#2a1a24');
}
