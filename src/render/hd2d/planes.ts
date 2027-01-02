import { mulberry32 } from '../../game/rng';
import type { BiomeId } from '../../game/towerLore';
import { GROUND_TOP } from '../../game/battle/engine';
import { BIOMES, makeFloor, makeWall } from '../biomes';
import { mix, rgba, shade } from '../palette';

type Ctx = CanvasRenderingContext2D;
/** Largura de um vão da parede, com um arco ou uma alcova no meio. */
export const ROOM_W = 192;
export const FAR_W = 256;
const FLOOR_PERIOD = 256;
const FLOOR_W = FLOOR_PERIOD * 3;
const H = GROUND_TOP;

const cache = new Map<string, HTMLCanvasElement>();
/** Cada peça é pintada uma vez. A chave leva tudo que muda o desenho. */
export const planeKey = (piece: string, biome: BiomeId, variant = 0) => `${piece}|${biome}|${variant}`;
function keep(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  cache.set(key, c);
  return c;
}
const px = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Cor da neblina: a escuridão do bioma com um pouco da luz dele. */
export const fogOf = (id: BiomeId) => mix(BIOMES[id].light.ambient, BIOMES[id].light.torch, 0.16);

/** Coluna cilíndrica: luz à esquerda, sombra à direita, capitel e base. */
function column(c: Ctx, x: number, top: number, bottom: number, w: number, color: string, trim: string) {
  for (let i = 0; i < w; i++) {
    const k = i / (w - 1);
    px(c, x + i, top, 1, bottom - top, shade(color, k < 0.15 ? 0.05 : k < 0.4 ? 0.24 : k < 0.65 ? 0 : k < 0.85 ? -0.25 : -0.48));
  }
  // caneluras
  for (let i = 3; i < w - 2; i += 4) px(c, x + i, top + 7, 1, bottom - top - 15, 'rgba(0,0,0,0.22)');
  for (const [y, grow, h] of [[top, 3, 3], [top + 3, 2, 2], [bottom - 8, 2, 3], [bottom - 5, 4, 5]] as const) {
    px(c, x - grow, y, w + grow * 2, h, shade(color, -0.12));
    px(c, x - grow, y, w + grow * 2, 1, shade(color, 0.3));
    px(c, x + w + grow - 3, y, 3, h, shade(color, -0.45));
  }
  px(c, x - 2, top + 5, w + 4, 1, trim);
}

/** Meia largura de um arco ogival na altura `y`. */
const archHalf = (y: number, top: number, half: number, rise: number) => (y >= top + rise ? half : half * Math.sqrt(Math.max(0, 1 - Math.pow(1 - (y - top) / rise, 2))));

/**
 * Vão da parede do fundo. Variante 0: arco aberto para os salões de trás; 1: alcova fechada com estátua;
 * 2: parede cheia com contrafortes.
 */
export const roomStrip = (id: BiomeId, variant: 0 | 1 | 2) => keep(planeKey('vao', id, variant), ROOM_W, H, (c) => {
  const b = BIOMES[id];
  const wall = makeWall(id);
  for (let x = 0; x < ROOM_W; x += 64) c.drawImage(wall, x, 0);
  const rim = shade(b.pillar, 0.12);
  const mid = 96;
  const top = 22;
  if (variant === 2) {
    for (const x of [58, 120]) column(c, x, 6, H, 13, b.pillar, rgba(b.accent, 0.5));
  } else {
    for (let y = top - 4; y < H; y++) {
      const o = archHalf(y, top - 4, 30, 30);
      px(c, mid - o, y, o * 2, 1, y % 7 ? rim : shade(rim, -0.35));
      px(c, mid - o, y, 1, 1, shade(rim, 0.3));
      px(c, mid + o - 1, y, 1, 1, shade(rim, -0.5));
    }
    for (let y = top; y < H; y++) {
      const i = archHalf(y, top, 24, 26);
      if (variant === 0) c.clearRect(Math.round(mid - i), y, Math.round(i * 2), 1);
      else px(c, mid - i, y, i * 2, 1, shade(b.wall, -0.72));
    }
    if (variant === 1) {
      // guardião de pedra dentro da alcova
      const s = shade(b.pillar, -0.3);
      px(c, mid - 13, H - 12, 26, 12, s);
      px(c, mid - 13, H - 12, 26, 1, shade(s, 0.35));
      px(c, mid - 8, H - 50, 16, 38, s);
      px(c, mid - 8, H - 50, 3, 38, shade(s, 0.28));
      px(c, mid - 11, H - 47, 22, 8, s);
      px(c, mid - 5, H - 60, 10, 10, s);
      px(c, mid - 5, H - 60, 3, 10, shade(s, 0.3));
      px(c, mid - 1, H - 46, 2, 34, shade(s, 0.45));
      px(c, mid - 5, H - 42, 10, 2, shade(s, 0.45));
      px(c, mid - 3, H - 56, 2, 1, b.accent);
      px(c, mid + 1, H - 56, 2, 1, b.accent);
    }
    for (const x of [mid - 42, mid + 30]) column(c, x, 4, H, 12, b.pillar, rgba(b.accent, 0.5));
  }
  // rodapé
  px(c, 0, H - 5, ROOM_W, 5, 'rgba(0,0,0,0.35)');
  if (variant === 0) for (let y = H - 6; y < H; y++) c.clearRect(mid - 24, y, 48, 1);
});

/** Salão de trás: arcada inteira, já tomada pela neblina. */
export const colonnadeStrip = (id: BiomeId) => keep(planeKey('arcada', id), FAR_W, H, (c) => {
  const b = BIOMES[id];
  const fog = fogOf(id);
  const stone = mix(shade(b.pillar, 0.1), fog, 0.34);
  const back = mix(shade(b.wall, -0.2), fog, 0.5);
  if (!b.sky) {
    px(c, 0, 0, FAR_W, H, back);
    for (let y = 0; y < H; y += 7) for (let x = (y / 7) % 2 ? 6 : 0; x < FAR_W; x += 12) px(c, x, y, 11, 1, shade(back, 0.12));
  }
  for (let x = 0; x < FAR_W; x += 32) {
    if (!b.sky) for (let y = 24; y < H - 8; y++) {
      const o = archHalf(y, 24, 9, 12);
      c.clearRect(Math.round(x + 18 - o), y, Math.round(o * 2), 1);
    }
    column(c, x - 1, 0, H - 4, 7, stone, rgba(b.accent, 0.3));
    px(c, x + 6, 14, 26, 2, shade(stone, -0.2));
    if (x % 64) continue;
    // lamparina distante
    px(c, x + 18, 0, 1, 34, shade(stone, -0.4));
    px(c, x + 16, 33, 5, 5, mix(b.light.torch, fog, 0.15));
    px(c, x + 17, 34, 2, 2, mix(b.light.torch, '#ffffff', 0.55));
  }
  // degraus que sobem até a arcada
  for (let k = 0; k < 3; k++) px(c, 0, H - 9 + k * 3, FAR_W, 3, shade(stone, -0.1 - k * 0.14));
  const g = c.createLinearGradient(0, H * 0.35, 0, H);
  g.addColorStop(0, rgba(fog, 0));
  g.addColorStop(1, rgba(fog, 0.55));
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = g;
  c.fillRect(0, 0, FAR_W, H);
});

/** O mais distante: torres e escadarias em silhueta. */
export const deepStrip = (id: BiomeId) => keep(planeKey('fundo', id), FAR_W, H, (c) => {
  const b = BIOMES[id];
  const fog = fogOf(id);
  const rng = mulberry32(id.length * 61 + id.charCodeAt(0));
  const tone = mix(fog, b.pillar, 0.34);
  for (let x = 0; x < FAR_W; x += 24 + Math.floor(rng() * 20)) {
    const h = 34 + rng() * 52;
    const w = 12 + rng() * 14;
    px(c, x, H - h, w, h, tone);
    px(c, x, H - h, 2, h, shade(tone, 0.16));
    for (let k = 0; k < w; k += 5) px(c, x + k, H - h - 3, 3, 3, tone);
    for (let y = H - h + 8; y < H - 10; y += 11) if (rng() < 0.55) px(c, x + 4 + rng() * (w - 8), y, 2, 3, mix(b.light.torch, fog, 0.35));
  }
});

/** Coluna do primeiro plano, quase uma silhueta. */
export const frontColumn = (id: BiomeId) => keep(planeKey('frente', id), 46, 190, (c) => {
  const b = BIOMES[id];
  column(c, 8, 0, 190, 30, shade(mix(b.pillar, b.light.ambient, 0.65), -0.25), rgba(b.accent, 0.35));
});

/**
 * Chão repetido em x. Cada linha da textura é uma linha da tela: a cena estica a linha conforme a profundidade,
 * e as juntas das lajotas convergem para o ponto de fuga.
 */
export const floorTexture = (id: BiomeId) => keep(planeKey('chao', id), FLOOR_W, 180 - H, (c) => {
  const b = BIOMES[id];
  const base = makeFloor(id);
  for (let x = 0; x < FLOOR_W; x += 32) c.drawImage(base, x, 0);
  // desgaste com período de 256 px, para as lajotas não parecerem carimbo
  const rng = mulberry32(id.length * 7 + 11);
  for (let i = 0; i < 54; i++) {
    const x = rng() * 236;
    const y = 3 + rng() * 68;
    const w = 3 + rng() * 11;
    const dark = rng() < 0.6;
    for (let k = 0; k < FLOOR_W; k += FLOOR_PERIOD) {
      px(c, k + x, y, w, 1 + y / 40, dark ? 'rgba(0,0,0,0.2)' : rgba(shade(b.floor, 0.4), 0.16));
      if (i % 4 === 0) for (let j = 0; j < 6; j++) px(c, k + x + j * 2, y + Math.abs((j % 4) - 2), 2, 1, 'rgba(0,0,0,0.4)');
    }
  }
});
export const FLOOR_TILE = FLOOR_PERIOD;
