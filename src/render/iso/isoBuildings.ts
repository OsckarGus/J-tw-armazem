import { windForce } from './isoNature';
import type { IslandTheme } from '../../types';
import { inTheme } from './themes';
import { type Point, type Rect, BONFIRE, BUILDINGS, PORTAL } from '../../game/islandMap';
import { px } from '../island/props';
import { stageOf } from './architecture';
import { Model, blocks, flat } from './model';
import { Pix, blit, grain, lit, rgb, type IsoSprite } from './pix';
import { worldToIso } from './projection';
import { hull, isoShadow } from './shadow';
import { heightAt, type WallPiece } from './isoGrid';

type Ctx = CanvasRenderingContext2D;

const GREY = ['#7d828c', '#8b909a', '#9a9fa8', '#aaaeb6'];
const PALE = ['#a9a596', '#b7b3a4', '#c5c1b2', '#d2cebf'];
const DARK = ['#4a4644', '#57534e', '#656059', '#746e66'];
const LILAC = ['#85799c', '#9386ab', '#a295b9', '#b2a6c7'];

const ALE = ['#a3e635', '#e879f9'];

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

const floors = new Map<string, IsoSprite>();

/** Piso do Campo de Treino: terra batida, pedra na oficina e pedra clara com círculo de runas na fortaleza. */
export function trainingFloor(level: number, theme: IslandTheme = 'livre'): IsoSprite {
  const key = `${theme}|${level}`;
  let s = floors.get(key);
  if (s) return s;
  const { w, h: d } = BUILDINGS.training.rect;
  const m = inTheme(theme, () => new Model(68, 4, 164, 86));
  const f = m.top(0, 0, 0, w, d);
  const stage = stageOf(level);
  const stone = blocks(stage === 3 ? PALE : GREY, '#6d6a5e', 13, 9, 8);
  m.fill({ ...f, f: 1 }, (u, v) => {
    const border = Math.min(u, v, f.nu - 1 - u, f.nv - 1 - v);
    if (border < 4 && grain(u >> 1, v >> 1, 12) > border / 4) return 0;
    // círculo de duelo riscado no chão
    const r = Math.hypot(u - f.nu / 2, v - f.nv / 2);
    if (stage === 3 && (Math.abs(r - 22) < 1.2 || (Math.abs(r - 26) < 2 && (u * 3 + v * 5) % 11 < 3))) return rgb('#f87171');
    if (stage > 1) return stone(u, v);
    const c = rgb(['#a07c4e', '#ac8858', '#b89563'][Math.floor(grain(u >> 1, v >> 1, 11) * 3)]);
    return Math.abs(r - 22) < 1 ? lit(c, 1.25) : c;
  });
  s = m.sprite();
  floors.set(key, s);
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
export function drawFlag(ctx: Ctx, sx: number, sy: number, color: string, t: number, k = 15, sun = false) {
  const x = Math.round(sx);
  const y = Math.round(sy);
  px(ctx, x, y - k, 1, k, '#6b4423');
  px(ctx, x, y - k - 1, 1, 1, '#fde68a');
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    const w = Math.round(Math.sin(t * (3 + windForce() * 3) - i * 0.7) * (i / 7) * (2 + windForce() * 2)) / 2;
    ctx.fillRect(x + 1 + i, y - k + w, 1, 6 - (i > 5 ? (i - 5) * 1.5 : 0));
  }
  // sol bordado dos estandartes do El Dorado
  if (sun) {
    px(ctx, x + 3, y - k + 2, 3, 2, '#fffbeb');
    px(ctx, x + 4, y - k + 1, 1, 4, '#b45309');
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

export function drawCauldron(ctx: Ctx, o: Point, t: number, busy: boolean) {
  const { sx, sy } = worldToIso(o.x, o.y, 1);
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

export function drawAnvil(ctx: Ctx, o: Point, open: boolean) {
  const { sx, sy } = worldToIso(o.x, o.y, 1);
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
export function wallSprite(w: WallPiece, theme: IslandTheme = 'livre'): IsoSprite {
  return prop(`${theme}|${w.kind}|${w.axis}|${w.len}|${w.post}`, () => inTheme(theme, () => {
    const m = new Model(26, 34, 60, 62);
    const along = w.axis === 'x';
    // caixa no sistema do trecho: a = ao longo, b = espessura centrada
    const box = (a: number, len: number, thick: number, z: number, h: number, side: Parameters<Model['box']>[6], cap = side) =>
      along ? m.box(a, -thick / 2, z, len, thick, h, side, cap) : m.box(-thick / 2, a, z, thick, len, h, side, cap);
    const wood = { cerca: { tall: 9, rail: '#a9753d', post: '#7a4b25', cap: '#c08a4e', bars: [3, 6.5], n: 1 }, cerquinha: { tall: 6, rail: '#d9ceb4', post: '#efe6d0', cap: '#ffffff', bars: [2.5], n: 3 }, toras: { tall: 5, rail: '#8f6032', post: '#6b4423', cap: '#dcb88a', bars: [1, 3], n: 2 } }[w.kind as string];
    if (wood) {
      const { tall, n } = wood;
      const rail = flat(wood.rail);
      const post = flat(wood.post);
      for (const z of wood.bars) box(0, w.len, 1, z, 1.2, rail);
      const posts = Array.from({ length: n }, (_, i) => (i * w.len) / n);
      if (w.post & 2) posts.push(w.len - 1.5);
      for (const a of posts) box(a, 1.6, 1.6, 0, tall, post, flat(wood.cap));
    } else {
      const dark = w.kind === 'muro' || w.kind === 'escura';
      const h = w.kind === 'muro' ? 10 : w.kind === 'escura' ? 5 : 6;
      const side = blocks(dark ? DARK : w.kind === 'vila' ? GREY : w.kind === 'roxa' ? LILAC : PALE, dark ? '#33302d' : '#6a6d74', 7, 4, 18);
      const cap = (u: number, v: number) => (w.kind === 'vila' && grain(u, v, 19) > 0.62 ? rgb('#6fa04a') : rgb(dark ? '#8a837a' : w.kind === 'nobre' ? '#f1ead2' : '#cfd2d6'));
      const pillar = (a: number) => {
        box(a, 5, 5, 0, h + 4, side, flat('#d8dade'));
        box(a + 1, 3, 3, h + 4, 2, flat(dark ? '#a8a29e' : w.kind === 'nobre' ? '#fbbf24' : '#e6e2d4'));
      };
      if (w.post & 1) pillar(-1);
      box(w.post & 1 ? 3 : 0, w.len - (w.post & 1 ? 3 : 0) - (w.post & 2 ? 3 : 0), 3.4, 0, h, side, cap);
      if (w.post & 2) pillar(w.len - 4);
    }
    return m.sprite();
  }));
}

export function drawWall(ctx: Ctx, w: WallPiece, theme: IslandTheme) {
  const p = worldToIso(w.x, w.y, 1);
  blit(ctx, wallSprite(w, theme), p.sx, p.sy);
}

// ---------------------------------------------------------------- volumes na tela

/** Contorno de um prédio na tela: base mais topo do volume (o Campo de Treino é quase plano). */
export function volumeHull(r: Rect, height: number) {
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
