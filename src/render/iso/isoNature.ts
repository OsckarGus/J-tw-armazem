import type { IslandTheme } from '../../types';
import type { Weather } from '../weather';
import { isoShadow } from './shadow';
import { SKINS } from './themes';
import { mix } from '../palette';
import { Pix, blit, grain, lit, rgb, type IsoSprite, type Ramp } from './pix';

type Ctx = CanvasRenderingContext2D;

const LEAF: Ramp[] = [
  ['#17452a', '#1f5c33', '#2b763d', '#3d9149', '#5cad57', '#86c966'],
  ['#0f3a2c', '#164a35', '#1f5f40', '#2c774b', '#43925a', '#62ad6c'],
  ['#28502a', '#356b2d', '#478534', '#5f9f3d', '#80b94c', '#a7d164'],
];
const ROCK: Ramp = ['#3d444f', '#4f5763', '#646d7a', '#7f8895', '#a0a8b3', '#c3c9d1'];

// ---------------------------------------------------------------- detalhes pintados no terreno (px = pixels do canvas)

export function boulder(p: Pix, x: number, y: number, r: number, seed: number) {
  p.ball(x, y - r * 0.45, r, r * 0.72, ROCK, seed, 0.3);
  if (r > 7) p.ball(x + r * 0.75, y - 1, r * 0.45, r * 0.38, ROCK, seed + 1, 0.3);
  // musgo no alto
  for (let i = -r; i < r; i++) {
    const c = p.get(Math.round(x + i), Math.round(y - r * 0.95));
    if (c && grain(i, seed, 2) > 0.45) p.set(Math.round(x + i), Math.round(y - r * 0.95), rgb('#5a8a3c'));
  }
  for (let i = -r; i <= r; i++) p.set(Math.round(x + i), Math.round(y + r * 0.28), rgb('#2d5a2c'));
}

export function bush(p: Pix, x: number, y: number, seed: number) {
  const ramp = LEAF[seed % 3];
  p.ball(x - 5, y - 4, 6, 5, ramp, seed);
  p.ball(x + 5, y - 4, 6, 5, ramp, seed + 1);
  p.ball(x, y - 7, 7, 6, ramp, seed + 2);
  if (seed % 2) for (const [dx, dy] of [[-6, -5], [0, -9], [5, -5], [2, -4]]) p.rect(x + dx, y + dy, 2, 2, '#e11d48');
}

export function mushrooms(p: Pix, x: number, y: number) {
  for (const [dx, dy, c] of [[0, 0, '#dc2626'], [8, 2, '#c2681a'], [-6, 4, '#dc2626']] as const) {
    p.rect(x + dx, y + dy - 3, 2, 4, '#efe6cf');
    p.rect(x + dx - 2, y + dy - 6, 6, 3, c);
    p.rect(x + dx - 1, y + dy - 7, 4, 1, c);
    p.rect(x + dx, y + dy - 6, 1, 1, '#ffffff');
    p.rect(x + dx + 2, y + dy - 5, 1, 1, '#ffffff');
  }
}

export function stump(p: Pix, x: number, y: number) {
  p.rect(x - 5, y - 7, 11, 8, '#6b4423');
  p.rect(x - 5, y - 7, 3, 8, '#523319');
  p.rect(x + 2, y - 5, 1, 5, '#523319');
  p.rect(x - 4, y + 1, 9, 1, '#523319');
  p.ball(x + 0.5, y - 8, 5.5, 3, ['#c49a6c', '#d9b384'], 1, 0);
  p.rect(x - 1, y - 9, 3, 2, '#9a6f45');
}

// ---------------------------------------------------------------- árvores (copa em volume, prontas em cache)

const WIND: Record<Weather, number> = { limpo: 0.25, neblina: 0.1, chuva: 0.5, vento: 1 };
let force = WIND.limpo;
/** Vento do clima neste quadro (0 a 1): balança copas e estandartes. */
export const setWind = (w: Weather) => void (force = WIND[w]);
export const windForce = () => force;
/** Quanto a copa pende agora, em pixels (-2 a 2). */
export const swayAt = (t: number, x: number) => Math.round((Math.sin(t * (1.1 + force * 1.6) + x * 0.1) + force * 0.4) * (0.55 + force * 1.1));

/** Folhagem no tom do tema. */
export const leafRamp = (ramp: Ramp, theme: IslandTheme): Ramp => {
  const [hex, k] = SKINS[theme].leaf;
  return k ? ramp.map((c) => mix(c, hex, k)) : ramp;
};

const TW = 40;
const TH = 56;
const trees = new Map<string, IsoSprite>();

function tree(kind: number, seed: number, sway: number, theme: IslandTheme): IsoSprite {
  const key = `${theme}|${kind}|${seed}|${sway}`;
  let s = trees.get(key);
  if (s) return s;
  const p = new Pix(TW, TH);
  const cx = TW / 2;
  const foot = TH - 4;
  const trunk = kind === 1 ? 8 : 16;
  for (let j = 0; j < trunk; j++) {
    const w = j < 2 ? 4 : 2.5;
    for (let i = -Math.ceil(w); i <= w; i++) p.set(Math.round(cx + i), foot - j, lit(rgb('#7a4d28'), i < -1 ? 1.2 : i > 1 ? 0.62 : 0.9));
  }
  const ramp = leafRamp(LEAF[kind], theme);
  if (kind === 1) {
    // pinheiro: saias sobrepostas, de baixo para cima
    for (let k = 0; k < 5; k++) {
      const ry = foot - 8 - k * 8;
      const w = 15 - k * 2.7;
      const dx = k > 2 ? sway : 0;
      for (let j = 0; j < 12; j++) {
        const half = (w * (j + 1)) / 12;
        for (let i = -Math.round(half); i <= half; i++) {
          const jag = j > 9 && grain(i, k, seed) < 0.4;
          if (jag) continue;
          const l = 0.55 - (i / w) * 0.4 - (j / 12) * 0.25 + (grain(i, j + k * 20, seed) - 0.5) * 0.25;
          p.set(Math.round(cx + i + dx), ry - 11 + j, rgb(ramp[Math.max(0, Math.min(5, Math.floor(l * 6)))]));
        }
      }
    }
  } else {
    const puffs = [[-8, 17, 9, 8], [8, 18, 9, 8], [0, 15, 10, 7], [-5, 27, 10, 9], [6, 28, 9, 9], [0, 36, 9, 8]];
    puffs.forEach(([dx, dy, rx, ry], i) => {
      const j = (grain(i, seed, 1) - 0.5) * 3;
      p.ball(cx + dx + j + (dy > 24 ? sway : 0), foot - dy, rx + (grain(i, seed, 2) - 0.5) * 2, ry, ramp, seed * 10 + i);
    });
    if (kind === 2) for (let i = 0; i < 6; i++) {
      const x = Math.round(cx - 11 + grain(i, seed, 5) * 22) + sway;
      const y = Math.round(foot - 14 - grain(i, seed, 6) * 22);
      if (p.get(x, y)) {
        p.rect(x, y, 2, 2, '#e11d48');
        p.set(x, y, rgb('#fda4af'));
      }
    }
  }
  s = { canvas: p.outline('#10261a').canvas(), ax: cx, ay: foot };
  trees.set(key, s);
  return s;
}

/** Variante fixa de cada árvore, pela posição no mapa. */
const seedOf = (x: number, y: number) => (Math.round(x) * 7 + Math.round(y) * 13) % 4;

export const treeSprite = (x: number, y: number, kind: number, sway = 0, theme: IslandTheme = 'livre') => tree(kind, seedOf(x, y), sway, theme);

export function drawTree(ctx: Ctx, sx: number, sy: number, x: number, y: number, kind: number, t: number, theme: IslandTheme = 'livre') {
  isoShadow(ctx, sx, sy, 15, 24);
  blit(ctx, treeSprite(x, y, kind, swayAt(t, x), theme), sx, sy);
}

// ---------------------------------------------------------------- lampião

const lamps = new Map<string, IsoSprite>();
export function lampSprite(on: boolean, theme: IslandTheme = 'livre'): IsoSprite {
  const key = `${theme}|${on}`;
  const [core, flame] = SKINS[theme].torch;
  let s = lamps.get(key);
  if (s) return s;
  const p = new Pix(18, 48);
  p.ball(9, 43, 5, 2.6, ROCK, 1, 0);
  p.rect(8, 16, 2, 27, '#3b3f4a');
  p.rect(8, 16, 1, 27, '#5b6170');
  p.rect(6, 15, 6, 1, '#3b3f4a');
  // cabeça de vidro com chapéu
  p.rect(5, 6, 8, 9, on ? flame : '#8fa3b8');
  p.rect(6, 8, 6, 5, on ? core : '#b3c2d1');
  p.rect(5, 6, 1, 9, '#3b3f4a');
  p.rect(12, 6, 1, 9, '#22252d');
  p.rect(9, 6, 1, 9, on ? '#b45309' : '#5b6170');
  p.rect(3, 5, 12, 1, '#22252d');
  p.rect(5, 3, 8, 2, '#3b3f4a');
  p.rect(8, 1, 2, 2, '#5b6170');
  s = { canvas: p.outline('#14161c').canvas(), ax: 9, ay: 44 };
  lamps.set(key, s);
  return s;
}

/** Altura (px lógicos) da chama do lampião sobre o chão. */
export const LAMP_H = 17;

export function drawLamp(ctx: Ctx, sx: number, sy: number, on: boolean, t: number, theme: IslandTheme = 'livre') {
  isoShadow(ctx, sx, sy, 5, 16);
  blit(ctx, lampSprite(on, theme), sx, sy);
  if (on) {
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(sx - 0.5, sy - LAMP_H + (Math.sin(t * 9 + sx) > 0.3 ? 0.5 : 0), 1, 1.5);
  }
}

