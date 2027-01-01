import type { MonumentId } from '../../types';
import { BOAT, DOCK, MONUMENT_SLOTS, PLAZA } from '../../game/islandMap';
import { px } from '../island/props';
import { Model, blocks, flat, planks } from './model';
import { Pix, blit, type IsoSprite } from './pix';
import { heightAt } from './isoGrid';
import { worldToIso } from './projection';
import { isoShadow } from './shadow';

type Ctx = CanvasRenderingContext2D;

const PALE = ['#a9a596', '#b7b3a4', '#c5c1b2', '#d2cebf'];
const GREY = ['#7d828c', '#8b909a', '#9a9fa8', '#aaaeb6'];
const NIGHT = ['#2c2f3c', '#363a49', '#414657'];
const OAK = ['#7d5229', '#8f6032', '#a0703c'];

const cache = new Map<string, IsoSprite>();
const keep = (key: string, make: () => IsoSprite) => {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make()));
  return s;
};

/** Pedestal com o monumento em cima. A âncora do modelo é a quina norte; `done` a leva para o centro da base. */
const monument = (id: MonumentId) => keep(id, () => {
  const m = new Model(32, 78, 64, 110);
  const S = 12;
  const stone = blocks(id === 'obelisco' ? NIGHT : PALE, id === 'obelisco' ? '#1d2029' : '#8b8778', 7, 4);
  const p = m.pix;
  if (id === 'arco') {
    m.box(0, 4, 0, 4, 4, 17, stone);
    m.box(9, 4, 0, 4, 4, 17, stone);
    m.box(-1, 3, 17, 15, 6, 5, stone, flat('#e0dccd'));
    m.on(m.left(-1, 9, 17, 15, 5), 8, 3, 8, 4, flat('#fbbf24'));
  } else if (id === 'jardim') {
    m.box(0, 0, 0, S, S, 3, stone, flat('#5b3a20'));
    const [cx, cy] = m.p(6, 6, 3);
    ['#f472b6', '#fde047', '#7dd3fc', '#c4b5fd', '#fb923c', '#fef2f2', '#4ade80', '#f87171'].forEach((c, i) => {
      const x = Math.round(cx + Math.cos(i * 0.785) * 11);
      const y = Math.round(cy + Math.sin(i * 0.785) * 5);
      const h = 5 + (i * 3) % 6;
      p.rect(x, y - h, 1, h, '#3f8f3a');
      p.rect(x - 1, y - h - 2, 3, 3, c);
      p.rect(x, y - h - 1, 1, 1, '#fffbeb');
    });
    p.rect(cx - 1, cy - 16, 2, 16, '#6b4423');
    p.ball(cx, cy - 19, 8, 7, ['#8f3b6f', '#c05a95', '#e48abb', '#fbc4de'], 9);
  } else {
    m.box(0, 0, 0, S, S, 3, stone);
    m.box(2, 2, 3, S - 4, S - 4, 3, stone, flat(id === 'obelisco' ? '#4b5163' : '#dcd8c9'));
    const [cx, cy] = m.p(6, 6, 6).map(Math.round);
    if (id === 'obelisco') {
      m.box(4, 4, 6, 4, 4, 23, blocks(NIGHT, '#232633', 20, 7));
      m.spire(4, 4, 29, 4, 4, 4, 0, flat('#8b93ad'));
      const f = m.right(8, 4, 6, 4, 23);
      for (let v = 6; v < 42; v += 5) m.on(f, 1, v, 4, 1, flat('#93c5fd'), true);
    } else if (id === 'estatua') {
      // manto encapuzado, sem rosto, com a mão estendida
      p.ball(cx, cy - 9, 7, 11, GREY, 2);
      p.rect(cx - 7, cy - 3, 15, 4, '#8b909a');
      p.ball(cx, cy - 23, 5, 6, GREY, 5);
      p.rect(cx - 2, cy - 24, 5, 5, '#1f2430');
      p.rect(cx + 5, cy - 15, 7, 3, '#aaaeb6');
      p.rect(cx + 11, cy - 17, 3, 4, '#c3c7cf');
      p.rect(cx + 12, cy - 21, 2, 2, '#fde68a');
    } else if (id === 'chama') {
      m.box(4, 4, 6, 4, 4, 6, stone);
      p.rect(cx - 7, cy - 16, 15, 3, '#b45309');
      p.rect(cx - 6, cy - 13, 13, 2, '#78350f');
      p.rect(cx - 7, cy - 17, 15, 1, '#fbbf24');
    } else {
      p.rect(cx - 9, cy - 29, 2, 29, '#6b4423');
      p.rect(cx + 8, cy - 29, 2, 29, '#8b5a2b');
      p.rect(cx - 11, cy - 31, 23, 3, '#8f6032');
      p.rect(cx - 11, cy - 32, 23, 1, '#b98a4e');
      p.ball(cx, cy - 18, 5, 8, ['#8a5a12', '#b47a1c', '#dca233', '#fcd34d'], 1);
      p.rect(cx - 7, cy - 13, 15, 3, '#dca233');
      p.rect(cx - 1, cy - 10, 2, 3, '#78350f');
    }
  }
  const s = m.sprite('#1a1d26');
  const [ax, ay] = m.p(6, 6, 0);
  return { canvas: s.canvas, ax, ay };
});

/** Vaga aberta pela patente: só a base, à espera da obra. */
const base = () => keep('base', () => {
  const m = new Model(24, 12, 48, 36);
  m.box(0, 0, 0, 12, 12, 1, blocks(GREY, '#5f646e', 7, 4));
  const s = m.sprite('#3a3f4a');
  const [ax, ay] = m.p(6, 6, 0);
  return { canvas: s.canvas, ax, ay };
});

export const MONUMENT_H = 30;

export function drawMonument(ctx: Ctx, slot: number, id: MonumentId | null, t: number) {
  const o = MONUMENT_SLOTS[slot];
  const { sx, sy } = worldToIso(o.x, o.y, heightAt(o.x, o.y));
  if (!id) return blit(ctx, base(), sx, sy);
  isoShadow(ctx, sx, sy, 16, 24);
  blit(ctx, monument(id), sx, sy);
  if (id === 'chama') for (let i = -4; i <= 4; i++) {
    const k = 1 - Math.abs(i) / 5;
    const h = k * 9 + Math.sin(t * 8 + i) * 1.5 * k + 0.5;
    for (const [f, c] of [[1, '#2563eb'], [0.7, '#60a5fa'], [0.35, '#e0f2fe']] as const) {
      ctx.fillStyle = c;
      ctx.fillRect(sx + i / 2, sy - 15 - h * f, 0.5, h * f);
    }
  }
}

const ring = () => keep('praca', () => {
  const p = new Pix(104, 54);
  for (let y = 0; y < 54; y++) for (let x = 0; x < 104; x++) {
    const d = Math.hypot((x - 52) / 50, (y - 27) / 25);
    if (d > 1) continue;
    if (d > 0.9) p.rect(x, y, 1, 1, (Math.floor(Math.atan2(y - 27, x - 52) * 7) & 1) ? '#a9a596' : '#c5c1b2');
    else if (d > 0.84) p.rect(x, y, 1, 1, '#6f5a3e');
    else p.rect(x, y, 1, 1, (x * 7 + y * 13) % 23 === 0 ? '#b99868' : (x * 5 + y * 11) % 17 === 0 ? '#957748' : '#a68656');
  }
  return { canvas: p.canvas(), ax: 52, ay: 27 };
});

/** Piso da arena de duelos, rente ao chão. */
export function drawPlazaFloor(ctx: Ctx) {
  const p = worldToIso(PLAZA.x, PLAZA.y, heightAt(PLAZA.x, PLAZA.y));
  blit(ctx, ring(), p.sx, p.sy);
}

const dock = () => keep('cais', () => {
  const m = new Model(70, 20, 130, 90);
  for (const [x, y] of [[0, 8], [0, 24], [8, 24], [8, 8]]) m.box(x, y, -4, 2, 2, 8, flat('#5c3a1e'));
  m.box(0, 0, 0, DOCK.w, DOCK.h, 2, planks(OAK, '#5c3a1e', 4));
  for (const [x, y] of [[0, 26], [8, 26]]) m.box(x, y, 2, 2, 2, 5, flat('#7d5229'), flat('#c9a268'));
  m.box(3, 5, 2, 5, 5, 4, planks(OAK, '#4a2f1b', 3));
  return m.sprite('#2a1a0c');
});

const boat = () => keep('barco', () => {
  const p = new Pix(74, 78);
  // casco largo, com a proa para o leste
  for (let y = 0; y < 15; y++) {
    const inset = Math.round(y * 0.9);
    p.rect(6 + inset, 56 + y, 62 - inset * 2, 1, y < 3 ? '#b98a4e' : y % 4 === 3 ? '#5c3a1e' : '#8f6032');
  }
  p.rect(2, 53, 10, 4, '#a0703c');
  p.rect(62, 51, 10, 6, '#a0703c');
  p.rect(67, 49, 3, 3, '#fbbf24');
  // caixas e barris no convés
  p.rect(14, 48, 9, 8, '#a0703c');
  p.rect(14, 48, 9, 1, '#d2a566');
  p.rect(18, 48, 1, 8, '#6b4423');
  p.ball(54, 52, 4, 5, ['#6b4423', '#8f6032', '#b07c42'], 2);
  // toldo listrado do mercador
  for (let i = 0; i < 9; i++) p.rect(26 + i * 2, 40, 2, 5, i % 2 ? '#fef2f2' : '#dc2626');
  p.rect(26, 45, 1, 11, '#5c3a1e');
  p.rect(43, 45, 1, 11, '#5c3a1e');
  // mastro e vela
  p.rect(47, 6, 2, 50, '#6b4423');
  for (let y = 0; y < 26; y++) p.rect(49, 9 + y, Math.round(4 + Math.sin((y / 26) * Math.PI) * 13), 1, y > 9 && y < 15 ? '#f59e0b' : y % 8 === 7 ? '#d9ceb4' : '#f5edda');
  p.rect(40, 5, 7, 4, '#dc2626');
  return { canvas: p.outline('#24160a').canvas(), ax: 37, ay: 69 };
});

export function drawDock(ctx: Ctx) {
  const p = worldToIso(DOCK.x, DOCK.y, 0);
  blit(ctx, dock(), p.sx, p.sy - 2);
}

/** Barco ancorado, balançando na maré. */
export function drawBoat(ctx: Ctx, t: number) {
  const p = worldToIso(BOAT.x, BOAT.y, 0);
  const bob = Math.sin(t * 1.3);
  for (const [r, a] of [[21, 0.35], [26, 0.18]]) {
    const w = r + Math.sin(t * 1.3 + r) * 1.5;
    px(ctx, p.sx - w, p.sy + 1, 7, 1, `rgba(224,242,254,${a})`);
    px(ctx, p.sx + w - 7, p.sy + 1, 7, 1, `rgba(224,242,254,${a})`);
  }
  ctx.save();
  ctx.translate(p.sx, p.sy + bob);
  ctx.rotate(Math.sin(t * 0.9) * 0.025);
  blit(ctx, boat(), 0, 0);
  ctx.restore();
}
