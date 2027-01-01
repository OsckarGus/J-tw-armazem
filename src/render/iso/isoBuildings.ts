import type { BuildingId } from '../../types';
import { ANVIL, type Point, BONFIRE, BUILDINGS, CAULDRON, PORTAL } from '../../game/islandMap';
import { px } from '../island/props';
import { Model, blocks, door, flat, glass, planks, thatch, tiles } from './model';
import { Pix, blit, grain, lit, rgb, type IsoSprite } from './pix';
import { worldToIso } from './projection';
import { hull, isoShadow } from './shadow';
import { heightAt, type WallPiece } from './isoGrid';

type Ctx = CanvasRenderingContext2D;

const GREY = ['#7d828c', '#8b909a', '#9a9fa8', '#aaaeb6'];
const PALE = ['#a9a596', '#b7b3a4', '#c5c1b2', '#d2cebf'];
const DARK = ['#4a4644', '#57534e', '#656059', '#746e66'];
const LILAC = ['#85799c', '#9386ab', '#a295b9', '#b2a6c7'];
const OAK = ['#7d5229', '#8f6032', '#a0703c'];
const WHITE = ['#d9ceb4', '#e4dac2', '#eee6d2'];
const RED = ['#8e2f2f', '#a33a3a', '#b84a42'];
const BLUE = ['#1f3f9c', '#2a52b8', '#3b6bd6'];
const SLATE = ['#3a3d47', '#474b56', '#565b67'];
const TERRA = ['#a8512a', '#bd6233', '#d0773f'];
const GOLD = '#fbbf24';

/** Ponto do prédio em px de mundo (a partir da quina norte da base) e altura em px. */
interface Spot {
  x: number;
  y: number;
  z: number;
}

export interface BuildingArt {
  sprite: IsoSprite;
  /** Altura do volume, para sombra, contorno e toque. */
  height: number;
  windows: Spot[];
  flags: (Spot & { color: string })[];
  chimney: Spot | null;
}

const cache = new Map<string, BuildingArt>();

/** Prédio pronto em volume. Só é redesenhado quando muda o nível, a luz das janelas ou a Forja abre. */
export function buildingArt(id: Exclude<BuildingId, 'training'>, level: number, on: boolean, open = true): BuildingArt {
  const key = `${id}|${level}|${on}|${open}`;
  let art = cache.get(key);
  if (!art) {
    art = id === 'library' ? library(level, on) : id === 'kitchen' ? kitchen(level, on) : id === 'alchemy' ? alchemy(level, on) : forge(on, open);
    cache.set(key, art);
  }
  return art;
}

function library(level: number, on: boolean): BuildingArt {
  const { w, h: d } = BUILDINGS.library.rect;
  const m = new Model(78, 104, 170, 180);
  const wall = level >= 4 ? 28 : level >= 2 ? 21 : 18;
  const roof = tiles(level >= 4 ? BLUE : RED, level >= 4 ? '#152b6e' : '#641f1f');
  const stone = blocks(level >= 4 ? PALE : GREY, level >= 4 ? '#8b8778' : '#5f646e');
  const trim = level >= 5 ? GOLD : level >= 4 ? '#1a357f' : '#5e2020';
  const windows: Spot[] = [];
  const bw = level >= 3 ? w - 6 : w;
  m.box(0, 6, 0, bw, d - 6, wall, stone);
  // embasamento e cunhais
  m.on(m.left(0, d, 0, bw, 3), 0, 0, Math.round(bw * 1.6), 6, blocks(DARK, '#3a3633', 11, 6));
  m.on(m.right(bw, 6, 0, d - 6, 3), 0, 0, Math.round((d - 6) * 1.6), 6, blocks(DARK, '#3a3633', 11, 6));
  const L = m.left(0, d, 0, bw, wall);
  const R = m.right(bw, 6, 0, d - 6, wall);
  const doorU = Math.round((bw / 2) * 1.6) - 6;
  // porta com arco de pedra
  m.on(L, doorU - 2, L.nv - 25, 16, 25, (u, v) => (v < 3 && (u < 3 - v || u > 12 + v) ? 0 : rgb('#d2cebf')));
  m.on(L, doorU, L.nv - 22, 12, 22, door(OAK));
  for (const u of [7, L.nu - 18]) {
    m.on(L, u, L.nv - 27, 11, 14, glass(11, 14, on), on);
    windows.push({ x: (u + 5) / 1.6, y: d, z: 10 });
    if (level >= 2) m.on(L, u - 1, L.nv - 13, 13, 4, (a, b) => rgb(b < 2 ? ['#f472b6', '#fde047', '#4ade80'][a % 3] : '#7a4b25'));
  }
  if (level >= 4) for (const u of [7, doorU, L.nu - 18]) m.on(L, u, 5, 11, 12, glass(11, 12, on), on);
  for (const u of level >= 4 ? [8, 28] : [18]) {
    m.on(R, u, R.nv - 27, 11, 14, glass(11, 14, on), on);
    windows.push({ x: bw, y: d - (u + 5) / 1.6, z: 10 });
  }
  m.roofX(0, 6, wall, bw, d - 6, 15, 3, roof, stone, trim);
  // rosácea na empena e placa com o livro
  const G = m.right(bw, 6, wall, d - 6, 15);
  m.on(G, (G.nu >> 1) - 4, 13, 9, 9, (u, v) => (Math.hypot(u - 4, v - 4) > 4.4 ? 0 : Math.hypot(u - 4, v - 4) > 3.2 ? rgb('#d2cebf') : rgb(on ? '#fde68a' : (u + v) % 2 ? '#7c3aed' : '#38bdf8')));
  m.on(L, doorU, L.nv - 36, 12, 8, (u, v) => (u === 0 || v === 0 || u === 11 || v === 7 ? rgb('#5c3a1e') : rgb(u === 5 || u === 6 ? '#7c3aed' : '#f5f0e0')));
  if (level >= 3) {
    // torre encostada na parede leste, à frente dela
    const th = level >= 4 ? 50 : 40;
    m.box(bw, 4, 0, 13, 13, th, stone);
    for (const f of [m.left(bw, 17, 0, 13, th), m.right(bw + 13, 4, 0, 13, th)]) {
      m.on(f, 7, 6, 7, 11, glass(7, 11, on), on);
      m.on(f, 0, 21, f.nu, 2, flat('#6d6a5e'));
    }
    m.spire(bw, 4, th, 13, 13, 17, 2, roof);
    const tip = m.p(bw + 6.5, 10.5, th + 17);
    m.pix.rect(tip[0] - 1, tip[1] - 4, 3, 5, level >= 5 ? GOLD : '#c3c9d1');
    windows.push({ x: bw + 13, y: 10, z: th - 6 });
  }
  return {
    sprite: m.sprite('#1a1d26'), height: wall + 12, windows, chimney: null,
    flags: level >= 5 ? [{ x: 3, y: d / 2 + 3, z: wall + 14, color: GOLD }] : [],
  };
}

function kitchen(level: number, on: boolean): BuildingArt {
  const { w, h: d } = BUILDINGS.kitchen.rect;
  const m = new Model(64, 76, 150, 140);
  const wall = level >= 4 ? 17 : 13;
  const side = level >= 4 ? planks(WHITE, '#a08f6c', 7) : planks(OAK, '#5c3a1e');
  const roof = level >= 4 ? tiles(TERRA, '#6e3018') : thatch;
  m.box(0, 0, 0, w, d, wall, side);
  const L = m.left(0, d, 0, w, wall);
  const R = m.right(w, 0, 0, d, wall);
  if (level >= 4) {
    // enxaimel e base de pedra
    for (const f of [L, R]) {
      m.on(f, 0, f.nv - 8, f.nu, 8, blocks(GREY, '#5f646e', 9, 4));
      for (const u of [0, f.nu - 3]) m.on(f, u, 0, 3, f.nv - 8, flat('#5c3a1e'));
      m.on(f, 0, 0, f.nu, 3, flat('#5c3a1e'));
    }
  } else for (const f of [L, R]) m.on(f, 0, f.nv - 4, f.nu, 4, blocks(GREY, '#5f646e', 9, 4));
  // porta para o leste, onde fica o fogão
  const du = Math.round(R.nu / 2) - 6;
  m.on(R, du - 1, R.nv - 23, 14, 23, flat('#5c3a1e'));
  m.on(R, du, R.nv - 22, 12, 22, door(OAK));
  const windows: Spot[] = [];
  for (const u of [10, L.nu - 21]) {
    m.on(L, u, L.nv - 21, 11, 11, glass(11, 11, on), on);
    m.on(L, u - 1, L.nv - 10, 13, 2, flat('#5c3a1e'));
    windows.push({ x: (u + 5) / 1.6, y: d, z: 8 });
  }
  const rise = 12;
  if (level >= 3) {
    // chaminé de tijolos saindo da água de trás
    m.box(7, 6, wall, 7, 6, rise + 10, blocks(['#93402a', '#a84e33', '#b95e3e'], '#5e2618', 7, 4), flat('#2b2220'));
    m.box(6, 5, wall + rise + 9, 9, 8, 2, flat('#6b6f78'));
    m.fill(m.top(8, 7, wall + rise + 11.2, 5, 4), flat('#1c1917'));
  }
  m.roofX(0, 0, wall, w, d, rise, 3, roof, side, level >= 5 ? GOLD : level >= 4 ? '#6e3018' : '#8a6a28');
  if (level >= 2) {
    // barrica e réstia de alhos na parede da frente
    m.box(3, d + 2, 0, 6, 5, 7, (u, v) => rgb(v === 3 || v === 10 ? '#4b5563' : u % 3 ? '#8f6032' : '#6b4423'), flat('#a0703c'));
    m.on(L, L.nu - 6, L.nv - 22, 3, 10, (u, v) => rgb((u + v) % 2 ? '#f5f0e0' : '#d9ceb4'));
  }
  const flags = level >= 5 ? [{ x: w - 2, y: d / 2, z: wall + rise, color: GOLD }] : [];
  return { sprite: m.sprite('#20170f'), height: wall + 8, windows, flags, chimney: level >= 3 ? { x: 10.5, y: 9, z: wall + rise + 12 } : null };
}

function forge(on: boolean, open: boolean): BuildingArt {
  const { w, h: d } = BUILDINGS.forge.rect;
  const m = new Model(62, 84, 150, 150);
  const stone = blocks(DARK, '#33302d');
  if (!open) {
    // fundação em ruínas: paredes quebradas e mato
    const broken = (f: { nu: number; nv: number }, seed: number) => (u: number, v: number) => (v < 5 + grain(u >> 2, 0, seed) * (f.nv - 8) ? 0 : stone(u, v));
    m.fill(m.top(0, 0, 0, w, d), (u, v) => (grain(u >> 1, v >> 1, 30) > 0.7 ? rgb('#4a7a35') : blocks(GREY, '#4f535c', 11, 8)(u, v)));
    for (const [f, s] of [[m.left(0, 3, 0, w, 12), 31], [m.right(3, 0, 0, d, 12), 32]] as const) m.fill(f, broken(f, s));
    for (const [f, s] of [[m.left(0, d, 0, w, 7), 33], [m.right(w, 0, 0, d, 9), 34]] as const) m.fill(f, broken(f, s));
    return { sprite: m.sprite('#1b1917'), height: 12, windows: [], flags: [], chimney: null };
  }
  const wall = 17;
  // chaminé larga da fornalha, ao fundo
  m.box(w - 15, 1, 0, 11, 9, wall + 22, blocks(DARK, '#2a2725', 8, 5), flat('#1c1917'));
  m.box(w - 16, 0, wall + 21, 13, 11, 2, flat('#7a746c'));
  m.fill(m.top(w - 13, 3, wall + 23.2, 7, 5), flat(on ? '#c2410c' : '#1c1917'));
  m.box(0, 0, 0, w, d, wall, stone);
  const L = m.left(0, d, 0, w, wall);
  const R = m.right(w, 0, 0, d, wall);
  // boca da fornalha, com arco
  m.on(L, L.nu - 25, L.nv - 24, 19, 24, (u, v) => (Math.hypot(u - 9, Math.min(0, v - 9)) > 9.6 ? 0 : rgb('#8b8778')));
  m.on(L, L.nu - 22, L.nv - 21, 13, 21, (u, v) => {
    if (Math.hypot(u - 6, Math.min(0, v - 6)) > 6.6) return 0;
    if (!on) return rgb(v > 15 ? '#7c2d12' : '#1c1917');
    return rgb(v > 14 ? '#fde047' : v > 9 ? '#fb923c' : v > 5 ? '#c2410c' : '#431407');
  }, true);
  m.on(L, 7, L.nv - 25, 14, 25, flat('#7a746c'));
  m.on(L, 8, L.nv - 23, 12, 23, door(OAK));
  // placa com martelo
  m.on(L, 24, L.nv - 27, 11, 11, (u, v) => (u === 0 || v === 0 || u === 10 || v === 10 ? rgb('#5c3a1e') : v > 1 && v < 5 && u > 1 && u < 9 ? rgb('#c3c9d1') : u > 3 && u < 7 && v > 4 ? rgb('#8f6032') : rgb('#33302d')));
  m.on(R, (R.nu >> 1) - 5, R.nv - 25, 11, 11, glass(11, 11, on, '#2a2725'), on);
  m.roofX(0, 0, wall, w - 0, d, 11, 3, tiles(SLATE, '#22242b'), stone, '#2a2c34');
  return {
    sprite: m.sprite('#14120f'), height: wall + 9, windows: [{ x: w, y: d / 2, z: 11 }], flags: [],
    chimney: { x: w - 9.5, y: 5.5, z: wall + 24 },
  };
}

const VIOLET = ['#4c2a85', '#5b34a0', '#6d43bb'];
const ALE = ['#a3e635', '#e879f9', '#22d3ee', '#fbbf24'];

/** Laboratório: pedra clara, telhado roxo, vitrais de frascos e, mais tarde, o observatório de vidro. */
function alchemy(level: number, on: boolean): BuildingArt {
  const { w, h: d } = BUILDINGS.alchemy.rect;
  const m = new Model(62, 92, 160, 156);
  const wall = level >= 4 ? 22 : 17;
  const stone = blocks(level >= 4 ? PALE : GREY, level >= 4 ? '#8b8778' : '#5f646e');
  const trim = level >= 5 ? GOLD : '#2e1a57';
  const windows: Spot[] = [];
  // chaminé torta do destilador, ao fundo
  m.box(5, 2, wall, 7, 7, 18, blocks(DARK, '#33302d', 7, 4), flat('#1c1917'));
  m.box(4, 1, wall + 17, 9, 9, 2, flat('#8a5cd6'));
  m.fill(m.top(6, 3, wall + 19.2, 5, 5), flat(on ? '#c084fc' : '#1c1917'));
  m.box(0, 0, 0, w, d, wall, stone);
  const L = m.left(0, d, 0, w, wall);
  const R = m.right(w, 0, 0, d, wall);
  for (const f of [L, R]) m.on(f, 0, f.nv - 6, f.nu, 6, blocks(DARK, '#3a3633', 11, 6));
  // porta em arco com olho de vidro
  m.on(L, 10, L.nv - 27, 16, 27, (u, v) => (v < 4 && (u < 4 - v || u > 11 + v) ? 0 : rgb('#d2cebf')));
  m.on(L, 12, L.nv - 24, 12, 24, door(['#3b2a5e', '#4b3578', '#5d4391']));
  m.on(L, 16, L.nv - 19, 4, 4, flat(on ? '#a3e635' : '#3f6212'), on);
  // vitrine com frascos coloridos
  const flasks = (f: ReturnType<Model['left']>, u0: number, cols: number) => {
    const fw = cols * 6 + 3;
    m.on(f, u0 - 1, f.nv - 27, fw + 2, 17, flat('#5c3a1e'));
    m.on(f, u0, f.nv - 26, fw, 15, (u, v) => {
      const row = v < 7 ? 0 : 1;
      if (v === 7 || v === 14) return rgb('#8b5a2b');
      const k = (u - 2) % 6;
      const i = Math.floor((u - 2) / 6);
      const vy = v - row * 8;
      if (u >= 2 && k >= 0 && k < 4 && i < cols && vy > 1) return vy < 3 ? (k === 1 || k === 2 ? rgb('#e0f2fe') : rgb(on ? '#3b2a5e' : '#1e1633')) : rgb(ALE[(i + row * 2) % 4]);
      return rgb(on ? '#3b2a5e' : '#1e1633');
    }, on);
  };
  flasks(L, L.nu - 23, 3);
  windows.push({ x: w - 7, y: d, z: 9 });
  flasks(R, (R.nu >> 1) - 9, level >= 2 ? 3 : 2);
  windows.push({ x: w, y: d / 2, z: 9 });
  m.roofX(0, 0, wall, w, d, 14, 3, tiles(VIOLET, '#2e1a57'), stone, trim);
  // símbolo de frasco na empena
  const G = m.right(w, 0, wall, d, 14);
  m.on(G, (G.nu >> 1) - 5, 11, 10, 10, (u, v) => {
    const r = Math.hypot(u - 4.5, v - 5.5);
    if (v < 3) return u === 4 || u === 5 ? rgb('#e0f2fe') : 0;
    return r > 4.6 ? 0 : r > 3.5 ? rgb('#e0f2fe') : rgb(v > 5 ? '#a3e635' : '#4c2a85');
  });
  if (level >= 2) m.box(3, d + 2, 0, 7, 5, 6, (u, v) => rgb(v === 2 || v === 9 ? '#4b5563' : u % 3 ? '#6d4ba0' : '#4c2a85'), flat('#a3e635'));
  if (level >= 3) {
    // observatório: torre baixa com cúpula de vidro
    const th = level >= 4 ? 30 : 24;
    m.box(w - 1, d - 13, 0, 12, 12, th, stone);
    for (const f of [m.left(w - 1, d - 1, 0, 12, th), m.right(w + 11, d - 13, 0, 12, th)]) {
      m.on(f, 5, 8, 9, 13, glass(9, 13, on), on);
      m.on(f, 0, f.nv - 18, f.nu, 2, flat(trim));
    }
    m.spire(w - 1, d - 13, th, 12, 12, 12, 1.5, (u, v) => (u % 6 === 0 ? rgb('#e0f2fe') : rgb(['#67e8f9', '#38bdf8', '#7dd3fc'][(u + v) % 3])));
    windows.push({ x: w + 11, y: d - 7, z: th - 8 });
  }
  return {
    sprite: m.sprite('#170f26'), height: wall + 12, windows,
    flags: level >= 5 ? [{ x: 3, y: d / 2, z: wall + 14, color: '#a855f7' }] : [],
    chimney: { x: 8.5, y: 5.5, z: wall + 20 },
  };
}

const alembic = (i: number) => prop(`alambique${i}`, () => {
  const p = new Pix(32, 38);
  for (let k = 0; k < 4; k++) p.ball(7 + k * 6, 33, 3, 2.4, ['#4b525d', '#68717d', '#8a94a1'], k, 0);
  p.ball(16, 23, 9, 9, i ? ['#3b1d4a', '#552a69', '#743c8c', '#9a5cb4'] : ['#1f2d1f', '#2e4330', '#466347', '#658a64'], 1, 0.06);
  p.rect(6, 14, 21, 3, '#a16207');
  p.rect(6, 14, 21, 1, '#fbbf24');
  p.rect(25, 20, 5, 2, '#a16207');
  p.rect(28, 20, 2, 9, '#a16207');
  return { canvas: p.outline('#0e0a14').canvas(), ax: 16, ay: 34 };
});

/** Caldeirões do Laboratório: um verde e um magenta, que fervem quando há alquimista. */
export function drawAlembic(ctx: Ctx, o: Point, i: number, t: number, busy: boolean) {
  const { sx, sy } = worldToIso(o.x, o.y, 1);
  isoShadow(ctx, sx, sy, 13, 9);
  if (busy) for (let k = -4; k <= 4; k++) {
    const h = 2 + Math.abs(Math.sin(t * 9 + k * 1.3 + i)) * 3;
    ctx.fillStyle = k % 2 ? '#a855f7' : '#f0abfc';
    ctx.fillRect(sx + k, sy - h, 1, h + 1);
  }
  blit(ctx, alembic(i), sx, sy);
  ctx.fillStyle = ALE[i];
  ctx.globalAlpha = busy ? 1 : 0.55;
  ctx.fillRect(Math.round(sx) - 4, Math.round(sy) - 10, 9, 1);
  ctx.globalAlpha = 1;
  if (busy) for (let k = 0; k < 3; k++) if (Math.sin(t * 6 + k * 2 + i) > 0) px(ctx, sx - 3 + k * 3, sy - 11, 1, 1, '#ffffff');
}

// ---------------------------------------------------------------- Campo de Treino

const floors = new Map<number, IsoSprite>();

/** Piso do Campo de Treino: terra batida, pedra a partir do nível 4. */
export function trainingFloor(level: number): IsoSprite {
  let s = floors.get(level);
  if (s) return s;
  const { w, h: d } = BUILDINGS.training.rect;
  const m = new Model(68, 4, 164, 86);
  const f = m.top(0, 0, 0, w, d);
  const stone = blocks(level >= 5 ? PALE : GREY, '#6d6a5e', 13, 9, 8);
  m.fill({ ...f, f: 1 }, (u, v) => {
    const border = Math.min(u, v, f.nu - 1 - u, f.nv - 1 - v);
    if (border < 4 && grain(u >> 1, v >> 1, 12) > border / 4) return 0;
    if (level >= 4) return stone(u, v);
    const c = rgb(['#a07c4e', '#ac8858', '#b89563'][Math.floor(grain(u >> 1, v >> 1, 11) * 3)]);
    // círculo de duelo riscado no chão
    const r = Math.hypot(u - f.nu / 2, v - f.nv / 2);
    return Math.abs(r - 22) < 1 ? lit(c, 1.25) : c;
  });
  s = m.sprite();
  floors.set(level, s);
  return s;
}

const props = new Map<string, IsoSprite>();
const prop = (key: string, make: () => IsoSprite) => {
  let s = props.get(key);
  if (!s) props.set(key, (s = make()));
  return s;
};

const dummy = () => prop('boneco', () => {
  const p = new Pix(26, 34);
  p.rect(12, 14, 3, 18, '#6b4423');
  p.rect(12, 14, 1, 18, '#8b5a2b');
  p.rect(9, 30, 9, 2, '#523319');
  p.rect(3, 13, 21, 3, '#8b5a2b');
  p.rect(3, 13, 21, 1, '#a9753d');
  p.ball(13, 17, 6, 7, ['#8f6a28', '#b08836', '#d0a64a', '#e8c670'], 3);
  p.ball(13, 6, 5, 5, ['#a37a30', '#c49a44', '#dcb45c', '#f0d488'], 4);
  p.rect(11, 16, 4, 4, '#b91c1c');
  p.rect(12, 17, 2, 2, '#fef2f2');
  p.rect(8, 21, 11, 1, '#6b4423');
  return { canvas: p.outline('#2a1a0c').canvas(), ax: 13, ay: 31 };
});

export function drawDummy(ctx: Ctx, x: number, y: number, hit: number) {
  const p = worldToIso(x, y, 1);
  isoShadow(ctx, p.sx, p.sy, 9, 12);
  blit(ctx, dummy(), p.sx + (hit > 0 ? Math.sin(hit * 40) : 0), p.sy);
}

/** Suporte de armas (nível 2) e alvo de arco (nível 3). */
export const rack = () => prop('suporte', () => {
  const m = new Model(12, 30, 48, 50);
  m.box(0, 0, 0, 2, 2, 11, flat('#6b4423'));
  m.box(16, 0, 0, 2, 2, 11, flat('#6b4423'));
  m.on(m.left(0, 2, 7, 18, 2), 0, 0, 29, 4, flat('#8b5a2b'));
  const f = m.left(1, 3, 0, 16, 14);
  [['#c3c9d1', 22], ['#8f6032', 26], ['#e5e9ef', 20], ['#9aa3b0', 24]].forEach(([c, h], i) => {
    m.on(f, 3 + i * 6, 28 - (h as number), 2, h as number, (u) => lit(rgb(c as string), u ? 0.9 : 1.2));
    m.on(f, 1 + i * 6, 20, 5, 2, flat('#b45309'));
  });
  return m.sprite('#1f140a');
});

export const target = () => prop('alvo', () => {
  const m = new Model(14, 30, 40, 50);
  const f = m.left(0, 3, 2, 12, 13);
  m.box(1, 1, 0, 2, 2, 6, flat('#6b4423'));
  m.box(9, 1, 0, 2, 2, 6, flat('#6b4423'));
  m.on(f, 0, 0, f.nu, f.nv, (u, v) => {
    const r = Math.hypot((u - f.nu / 2 + 0.5) / (f.nu / 2), (v - f.nv / 2 + 0.5) / (f.nv / 2));
    return r > 1 ? 0 : rgb(r > 0.78 ? '#f5f0e0' : r > 0.52 ? '#dc2626' : r > 0.26 ? '#f5f0e0' : '#fbbf24');
  });
  return m.sprite('#1f140a');
});

/** Estandarte que balança; `k` = altura do mastro em px. */
export function drawFlag(ctx: Ctx, sx: number, sy: number, color: string, t: number, k = 15) {
  const x = Math.round(sx);
  const y = Math.round(sy);
  px(ctx, x, y - k, 1, k, '#6b4423');
  px(ctx, x, y - k - 1, 1, 1, '#fde68a');
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    const w = Math.round(Math.sin(t * 4 - i * 0.7) * (i / 7) * 3) / 2;
    ctx.fillRect(x + 1 + i, y - k + w, 1, 6 - (i > 5 ? (i - 5) * 1.5 : 0));
  }
}

// ---------------------------------------------------------------- Cozinha e Forja: fogão e bigorna

const pot = () => prop('panela', () => {
  const p = new Pix(30, 34);
  for (let i = 0; i < 5; i++) p.ball(5 + i * 5, 28 + (i % 2 ? 1 : -1), 3, 2.4, ['#4b525d', '#68717d', '#8a94a1'], i, 0);
  p.ball(15, 18, 9, 9, ['#17171a', '#222226', '#303036', '#45454d'], 1, 0.08);
  p.rect(5, 9, 21, 3, '#52525b');
  p.rect(5, 9, 21, 1, '#7a7a85');
  p.rect(4, 12, 2, 4, '#52525b');
  p.rect(25, 12, 2, 4, '#3a3a41');
  return { canvas: p.outline('#0b0b0e').canvas(), ax: 15, ay: 29 };
});

export function drawCauldron(ctx: Ctx, t: number, busy: boolean) {
  const { sx, sy } = worldToIso(CAULDRON.x, CAULDRON.y, 1);
  isoShadow(ctx, sx, sy, 13, 8);
  if (busy) for (let i = -4; i <= 4; i++) {
    const h = 2 + Math.abs(Math.sin(t * 10 + i * 1.3)) * 3;
    ctx.fillStyle = i % 2 ? '#f97316' : '#fbbf24';
    ctx.fillRect(sx + i, sy - h, 1, h + 1);
  }
  blit(ctx, pot(), sx, sy);
  ctx.fillStyle = busy ? '#84cc16' : '#3f3f46';
  ctx.fillRect(Math.round(sx) - 4, Math.round(sy) - 9.5, 9, 1);
  if (busy) for (let i = 0; i < 3; i++) if (Math.sin(t * 6 + i * 2) > 0) px(ctx, sx - 3 + i * 3, sy - 10.5, 1, 1, '#bef264');
}

const anvil = () => prop('bigorna', () => {
  const p = new Pix(28, 26);
  p.rect(8, 16, 13, 8, '#6b4423');
  p.rect(8, 16, 13, 2, '#8b5a2b');
  p.rect(9, 19, 11, 1, '#374151');
  p.rect(11, 11, 7, 5, '#4b5563');
  p.rect(5, 6, 17, 5, '#6b7280');
  p.rect(2, 6, 4, 3, '#6b7280');
  p.rect(2, 6, 20, 1, '#b6bfca');
  p.rect(5, 10, 17, 1, '#4b5563');
  return { canvas: p.outline('#111317').canvas(), ax: 14, ay: 23 };
});

export function drawAnvil(ctx: Ctx, open: boolean) {
  const { sx, sy } = worldToIso(ANVIL.x, ANVIL.y, 1);
  isoShadow(ctx, sx, sy, 9, 6);
  if (open) return blit(ctx, anvil(), sx, sy);
  px(ctx, sx, sy - 12, 1, 12, '#6b4423');
  px(ctx, sx - 7, sy - 17, 15, 8, '#5c3a1e');
  px(ctx, sx - 6, sy - 16, 13, 6, '#8b5a2b');
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('A5', sx + 0.5, sy - 11);
}

// ---------------------------------------------------------------- Portal da Torre

const gate = () => prop('portal', () => {
  const m = new Model(66, 104, 134, 150);
  const stone = blocks(GREY, '#565b66', 9, 6, 15);
  // estrado de dois degraus
  m.box(0, 0, 0, 40, 24, 2, stone);
  m.box(3, 3, 2, 34, 17, 2, stone);
  // fundo escuro do vórtice
  const v = m.left(11, 12, 4, 18, 27);
  m.on(v, 0, 0, v.nu, v.nv, (a, b) => rgb(grain(a >> 1, b >> 1, 16) > 0.6 ? '#3b1780' : '#2a1060'), true);
  for (const x of [5, 29]) {
    m.box(x, 8, 4, 6, 7, 29, stone);
    m.box(x - 1, 7, 4, 8, 9, 3, blocks(PALE, '#8b8778', 9, 6));
  }
  m.box(3, 7, 33, 34, 9, 6, blocks(PALE, '#8b8778', 11, 7));
  m.box(8, 8, 39, 24, 7, 3, stone);
  const L = m.left(3, 16, 33, 34, 6);
  m.on(L, (L.nu >> 1) - 5, 0, 10, 12, (a, b) => (Math.abs(a - 4.5) + Math.abs(b - 5.5) > 6 ? 0 : rgb(a + b < 8 ? '#f0abfc' : '#a855f7')), true);
  return m.sprite('#1a1826');
});

/** Quina norte do estrado: o meio do vão fica em PORTAL. */
const GATE = { x: PORTAL.x - 20, y: PORTAL.y - 12 };
export const PORTAL_BASE = { x: PORTAL.x - 15, y: PORTAL.y - 4, w: 30, h: 7 };

export function drawPortal(ctx: Ctx, t: number, active: boolean, red = 0) {
  const o = worldToIso(GATE.x, GATE.y, 1);
  const c = worldToIso(PORTAL.x, PORTAL.y, 1);
  const cy = c.sy - 17;
  const r = active ? 46 : 32;
  const g = ctx.createRadialGradient(c.sx, cy, 2, c.sx, cy, r);
  const hot = red > 0.5;
  g.addColorStop(0, hot ? 'rgba(239,68,68,0.6)' : active ? 'rgba(192,132,252,0.55)' : 'rgba(168,85,247,0.32)');
  g.addColorStop(1, hot ? 'rgba(185,28,28,0)' : 'rgba(168,85,247,0)');
  blit(ctx, gate(), o.sx, o.sy);
  // espiral no plano do vão, que olha para o sul
  for (let i = 0; i < 70; i++) {
    const a = t * (active ? 4 : 2) + i * 0.6;
    const k = ((i % 14) + 1) / 14;
    const dx = Math.cos(a) * k * 8.6;
    const up = 17.5 + Math.sin(a) * k * 12.6;
    // o vermelho entra do centro para a borda
    ctx.fillStyle = (k < red ? ['#fee2e2', '#f87171', '#dc2626', '#7f1d1d'] : ['#fae8ff', '#e879f9', '#a855f7', '#7c3aed'])[i % 4];
    ctx.fillRect(Math.round((c.sx + dx * 0.8) * 2) / 2, Math.round((c.sy + dx * 0.4 - up) * 2) / 2, k > 0.6 ? 1 : 1.5, 1);
  }
  // runas nos pilares
  for (const x of [-12, 12]) for (const up of [12, 20, 28]) {
    ctx.fillStyle = Math.sin(t * 3 + x + up) > 0 ? (hot ? '#fca5a5' : '#f0abfc') : hot ? '#991b1b' : '#7e22ce';
    ctx.fillRect(c.sx + x * 0.8 - 1.5, c.sy + x * 0.4 - up + 1.5, 1, 2);
  }
  ctx.fillStyle = g;
  ctx.fillRect(c.sx - r, cy - r, r * 2, r * 2);
}

/** Altura do letreiro do Portal sobre o chão. */
export const PORTAL_H = 50;

// ---------------------------------------------------------------- fogueira

const pit = () => prop('fogueira', () => {
  const p = new Pix(100, 60);
  // troncos de sentar, dois em cada diagonal
  const log = (x: number, y: number, s: 1 | -1) => {
    for (let i = 0; i < 18; i++) for (let j = 0; j < 7; j++) p.set(x + i, y + s * (i >> 1) + j, rgb(j < 2 ? '#a9753d' : j < 5 ? '#855228' : '#5c3a1e'));
    const ex = s > 0 ? x + 16 : x;
    const ey = s > 0 ? y + 8 : y;
    p.ball(ex + 1, ey + 3, 3, 3.6, ['#a97c4c', '#c49a6c', '#dcb88a'], 1, 0);
  };
  log(12, 34, 1);
  log(70, 42, -1);
  log(14, 18, -1);
  log(68, 10, 1);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    p.ball(50 + Math.cos(a) * 13, 31 + Math.sin(a) * 7, 3.2, 2.6, ['#4b525d', '#68717d', '#8a94a1', '#a8b1bc'], i, 0);
  }
  p.ball(50, 31, 10, 5, ['#1c1310', '#2b1c14', '#3a2418'], 2);
  for (let i = 0; i < 16; i++) {
    p.rect(42 + i, 27 + (i >> 1), 1, 3, '#6b4423');
    p.rect(42 + i, 35 - (i >> 1), 1, 3, '#7a4b25');
  }
  return { canvas: p.outline('#1a120c').canvas(), ax: 50, ay: 31 };
});

export function drawBonfire(ctx: Ctx, t: number) {
  const { sx, sy } = worldToIso(BONFIRE.x, BONFIRE.y, 1);
  const g = ctx.createRadialGradient(sx, sy - 4, 2, sx, sy - 4, 40);
  g.addColorStop(0, 'rgba(255,170,60,0.34)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - 40, sy - 44, 80, 80);
  blit(ctx, pit(), sx, sy);
  for (let i = -8; i <= 8; i++) {
    const k = 1 - Math.abs(i) / 9;
    const h = k * 15 + (Math.sin(t * 9 + i * 0.9) + Math.sin(t * 14 + i * 1.7)) * 2.2 * k + 1;
    const x = sx + i / 2 + Math.sin(t * 5 + i) * 0.3;
    for (const [f, c] of [[1, '#ea580c'], [0.72, '#f97316'], [0.5, '#fbbf24'], [0.28, '#fef3c7']] as const) {
      if (f < 0.72 && Math.abs(i) > 5) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, sy - h * f, 0.5, h * f + 0.5);
    }
  }
}

// ---------------------------------------------------------------- cercas e muretas

/** Trecho de cerca ou mureta, ancorado no começo. */
export function wallSprite(w: WallPiece): IsoSprite {
  return prop(`${w.kind}|${w.axis}|${w.len}|${w.post}`, () => {
    const m = new Model(26, 34, 60, 62);
    const along = w.axis === 'x';
    // caixa no sistema do trecho: a = ao longo, b = espessura centrada
    const box = (a: number, len: number, thick: number, z: number, h: number, side: Parameters<Model['box']>[6], cap = side) =>
      along ? m.box(a, -thick / 2, z, len, thick, h, side, cap) : m.box(-thick / 2, a, z, thick, len, h, side, cap);
    if (w.kind === 'cerca' || w.kind === 'cerquinha') {
      const tall = w.kind === 'cerca' ? 9 : 6;
      const rail = flat(w.kind === 'cerca' ? '#a9753d' : '#d9ceb4');
      const post = flat(w.kind === 'cerca' ? '#7a4b25' : '#efe6d0');
      for (const z of w.kind === 'cerca' ? [3, 6.5] : [2.5]) box(0, w.len, 1, z, 1.2, rail);
      const n = w.kind === 'cerca' ? 1 : 3;
      const posts = Array.from({ length: n }, (_, i) => (i * w.len) / n);
      if (w.post & 2) posts.push(w.len - 1.5);
      for (const a of posts) box(a, 1.6, 1.6, 0, tall, post, flat(w.kind === 'cerca' ? '#c08a4e' : '#ffffff'));
    } else {
      const h = w.kind === 'muro' ? 10 : 6;
      const side = blocks(w.kind === 'muro' ? DARK : w.kind === 'vila' ? GREY : w.kind === 'roxa' ? LILAC : PALE, w.kind === 'muro' ? '#33302d' : '#6a6d74', 7, 4, 18);
      const cap = (u: number, v: number) => (w.kind === 'vila' && grain(u, v, 19) > 0.62 ? rgb('#6fa04a') : rgb(w.kind === 'muro' ? '#8a837a' : '#cfd2d6'));
      const pillar = (a: number) => {
        box(a, 5, 5, 0, h + 4, side, flat('#d8dade'));
        box(a + 1, 3, 3, h + 4, 2, flat(w.kind === 'muro' ? '#a8a29e' : '#e6e2d4'));
      };
      if (w.post & 1) pillar(-1);
      box(w.post & 1 ? 3 : 0, w.len - (w.post & 1 ? 3 : 0) - (w.post & 2 ? 3 : 0), 3.4, 0, h, side, cap);
      if (w.post & 2) pillar(w.len - 4);
    }
    return m.sprite();
  });
}

export function drawWall(ctx: Ctx, w: WallPiece) {
  const p = worldToIso(w.x, w.y, 1);
  blit(ctx, wallSprite(w), p.sx, p.sy);
}

// ---------------------------------------------------------------- volumes na tela

/** Contorno de um prédio na tela: base mais topo do volume (o Campo de Treino é quase plano). */
export function volumeHull(id: BuildingId, height: number) {
  const r = BUILDINGS[id].rect;
  const z = heightAt(r.x + 1, r.y + 1);
  const pts = [];
  for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]) {
    const p = worldToIso(x, y, z);
    pts.push(p, { sx: p.sx, sy: p.sy - height });
  }
  return hull(pts);
}

/** Ponto dentro de um polígono convexo, com folga de `pad` px. */
export function inHull(poly: { sx: number; sy: number }[], x: number, y: number, pad = 0): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1;
    const c = ((b.sx - a.sx) * (y - a.sy) - (b.sy - a.sy) * (x - a.sx)) / len;
    if (Math.abs(c) <= pad) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
}
