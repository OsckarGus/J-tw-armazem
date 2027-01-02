import type { DecorKind, RoomId } from '../../../types';
import { SPOTS } from '../../../data/lobbyHall';
import { mix, rgba, shade } from '../../palette';
import { cel, flat, inside, line, outline, oval, pen, round, shape, type Ctx } from '../brush';
import { banner, barrel, bench, blob, block, books, bricks, candle, crate, dice, goods, jars, plant, poly, rug, shelf, shield, skull, sword, table, torch, windowHole } from './props';
import type { HallTheme } from './theme';

/** Como uma sala é pintada. O chão é y = 0, o teto é y = -h, e o piso sobe até `BACK`. */
export interface RoomLook {
  room: RoomId;
  w: number;
  h: number;
  level: number;
  /** Em obra: andaimes e tábuas no lugar da mobília. */
  closed: boolean;
  theme: HallTheme;
  banner: string;
  /** Chefes vencidos (troféus e estandartes) e mortos (velas). */
  trophies: number;
  candles: number;
  /** Camas usadas há pouco e pratos sujos. */
  messy: boolean;
}
/** Linha onde o piso encontra a parede do fundo. */
export const BACK = -17;

export interface Glow { x: number; y: number; r: number; color: string; fire?: boolean }
export type FxKind = 'vapor' | 'faisca' | 'bolha' | 'fumaca' | 'poeira';
export interface Emitter { kind: FxKind; x: number; y: number; /** Só com alguém trabalhando na sala. */ busy: boolean }

const at = (r: { room: RoomId; w: number }, kind: string) => SPOTS[r.room].filter((s) => s.kind === kind).map((s) => ({ x: s.at * r.w, face: s.face }));

const floorBoards = (c: Ctx, r: RoomLook, color: string) => {
  flat(c, round(0, BACK, r.w, -BACK, 0), color);
  c.strokeStyle = rgba(shade(color, -0.5), 0.5);
  c.lineWidth = 0.9;
  for (const y of [-11, -5]) { c.beginPath(); c.moveTo(0, y); c.lineTo(r.w, y); c.stroke(); }
  for (let i = 0; i * 23 < r.w; i++) for (const [k, y] of [[0, -17], [9, -11], [4, -5]]) { c.beginPath(); c.moveTo(i * 23 + k, y); c.lineTo(i * 23 + k - 1, y + 6); c.stroke(); }
  c.fillStyle = 'rgba(12,8,26,.3)';
  c.fillRect(0, BACK, r.w, 3);
};
const tiles = (c: Ctx, r: RoomLook, color: string) => {
  flat(c, round(0, BACK, r.w, -BACK, 0), color);
  for (let i = -1; i * 20 < r.w; i++) for (const y of [0, 1]) if ((i + y) % 2) flat(c, shape([i * 20 + y * 3, BACK + y * 8.5], [i * 20 + 20 + y * 3, BACK + y * 8.5], [i * 20 + 17 + y * 3, BACK + 8.5 + y * 8.5], [i * 20 - 3 + y * 3, BACK + 8.5 + y * 8.5]), rgba(shade(color, 0.25), 0.5));
  c.fillStyle = 'rgba(12,8,26,.3)';
  c.fillRect(0, BACK, r.w, 3);
};
/** Viga, rodapé e colunas: a moldura de toda sala. */
const frame = (c: Ctx, r: RoomLook) => {
  const t = r.theme;
  block(c, -2, -r.h, r.w + 4, 7, t.woodDark, 0);
  for (let x = 24; x < r.w - 10; x += 46) block(c, x, -r.h, 6, 11, t.wood, 1);
  for (const x of [0, r.w - 7]) { block(c, x, -r.h, 7, r.h + BACK, t.trim, 0); block(c, x - 2, -r.h + 6, 11, 5, shade(t.trim, 0.15)); block(c, x - 2, BACK - 5, 11, 6, shade(t.trim, -0.1)); }
};

type Painter = (c: Ctx, r: RoomLook) => void;
const ROOM: Record<RoomId, { back: Painter; front?: Painter; lights: (r: { room: RoomId; w: number; h: number }) => Glow[]; fx?: (r: { room: RoomId; w: number }) => Emitter[] }> = {
  training: {
    back: (c, r) => {
      const t = r.theme;
      windowHole(c, r.w * 0.5, -100, 26, 40, t);
      banner(c, r.w * 0.2, -108, 17, 44, r.banner);
      // suporte de armas
      block(c, r.w * 0.72, -84, 52, 4, t.woodDark);
      for (let i = 0; i < Math.min(5, 2 + r.level); i++) sword(c, r.w * 0.72 + 6 + i * 10, -62, 34, t);
      shield(c, r.w * 0.34, -78, 9, t.cloth, t);
      for (let i = 0; i < Math.min(5, r.trophies); i++) skull(c, r.w * 0.32 + i * 19, -111, 6.4, i + 1);
      rug(c, r.w * 0.5, -1, r.w * 0.86, shade(t.floor, -0.25));
    },
    lights: (r) => [{ x: r.w * 0.61, y: -84, r: 62, color: 'flame', fire: true }, { x: r.w * 0.05 + 6, y: -84, r: 56, color: 'flame', fire: true }],
    fx: (r) => at(r, 'work').map(({ x }) => ({ kind: 'poeira', x: x + 24, y: -8, busy: true })),
  },
  kitchen: {
    back: (c, r) => {
      const t = r.theme;
      const s = r.w * 0.225;
      // fogão de pedra com coifa
      poly(c, shade(t.wall, -0.15), [s - 12, -118], [s + 12, -118], [s + 24, -82], [s - 24, -82]);
      block(c, s - 23, -40, 46, 28, shade(t.brick, 0.05));
      flat(c, round(s - 12, -30, 24, 17, [9, 9, 1, 1]), '#2a1620');
      flat(c, shape([s - 8, -13], [s - 6, -26, s, -27], [s + 6, -24, s + 8, -13]), '#ff9a3c');
      flat(c, shape([s - 4, -13], [s - 3, -21, s, -22], [s + 3, -20, s + 4, -13]), '#ffe08a');
      cel(c, shape([s - 14, -54], [s - 15, -40, s - 7, -39], [s + 7, -39], [s + 15, -40, s + 14, -54]), '#4a5263', { ink: 1.3, shade: 2.4, rim: 1 });
      blob(c, s, -54, 15, 3.4, '#5d6679');
      flat(c, oval(s, -54, 12, 2.2), '#d98a4a');
      windowHole(c, r.w * 0.62, -104, 30, 36, t);
      shelf(c, r.w * 0.78, -66, 38, 36, 2, t, jars, 3);
      for (let i = 0; i < 4; i++) { outline(c, line([r.w * 0.4 + i * 8, -96], [r.w * 0.4 + i * 8, -90]), '#3a2a1c', 1); blob(c, r.w * 0.4 + i * 8, -85, 2.6, 5, i % 2 ? '#c2410c' : '#e7d8a8'); }
      for (const p of at(r, 'seat')) bench(c, p.x - p.face * 2, -7, 22, t, 15);
    },
    front: (c, r) => {
      const t = r.theme;
      table(c, r.w * 0.585, -2, r.w * 0.27, 21, t);
      for (let i = 0; i < 3; i++) { blob(c, r.w * 0.62 + i * 18, -25, 6.4, 2, '#e8e2d4'); flat(c, oval(r.w * 0.62 + i * 18, -25.6, 3.8, 1), r.messy ? '#7a5230' : '#d98a4a'); }
      if (r.messy) for (let i = 0; i < 3; i++) blob(c, r.w * 0.845, -24.5 - i * 2.4, 5.6, 1.7, '#d8d2c2');
    },
    lights: (r) => [{ x: r.w * 0.225, y: -24, r: 74, color: 'flame', fire: true }, { x: r.w * 0.72, y: -96, r: 58, color: 'flame' }],
    fx: (r) => [{ kind: 'vapor', x: r.w * 0.225, y: -58, busy: false }, { kind: 'vapor', x: r.w * 0.24, y: -58, busy: true }],
  },
  forge: {
    back: (c, r) => {
      const t = r.theme;
      const s = r.w * 0.15;
      poly(c, shade(t.wall, -0.28), [s - 14, -128], [s + 14, -128], [s + 28, -66], [s + 28, -12], [s - 28, -12], [s - 28, -66]);
      flat(c, round(s - 16, -52, 32, 38, [15, 15, 2, 2]), '#2a0f12');
      flat(c, shape([s - 13, -14], [s - 13, -42, s - 3, -46], [s + 2, -36, s + 6, -44], [s + 14, -32, s + 13, -14]), '#f9662b');
      flat(c, shape([s - 7, -14], [s - 7, -32, s, -34], [s + 7, -28, s + 7, -14]), '#ffd36b');
      outline(c, round(s - 16, -52, 32, 38, [15, 15, 2, 2]), shade(t.trim, -0.2), 3);
      block(c, r.w * 0.44, -92, 76, 4, t.woodDark);
      for (let i = 0; i < 6; i++) { const x = r.w * 0.46 + i * 12; outline(c, line([x, -88], [x, -72]), t.woodDark, 2); if (i % 2) block(c, x - 4, -74, 8, 5, t.metal); else sword(c, x, -58, 28, t); }
      windowHole(c, r.w * 0.88, -102, 20, 34, t);
      barrel(c, r.w * 0.94, -8, 8, t);
    },
    front: (c, r) => {
      const x = r.w * 0.54;
      block(c, x - 9, -14, 18, 12, r.theme.woodDark);
      poly(c, '#5b6475', [x - 20, -26], [x + 15, -26], [x + 15, -21], [x + 7, -19], [x + 9, -14], [x - 9, -14], [x - 7, -19], [x - 12, -21]);
      flat(c, round(x - 9, -28.4, 15, 2.6, 1), '#ffb46b');
    },
    lights: (r) => [{ x: r.w * 0.15, y: -30, r: 96, color: '#ff7a3c', fire: true }, { x: r.w * 0.72, y: -98, r: 52, color: 'flame', fire: true }],
    fx: (r) => [{ kind: 'faisca', x: r.w * 0.54, y: -28, busy: true }, { kind: 'faisca', x: r.w * 0.15, y: -40, busy: false }],
  },
  carpentry: {
    back: (c, r) => {
      const t = r.theme;
      windowHole(c, r.w * 0.5, -104, 34, 38, t, false);
      for (let i = 0; i < 5; i++) block(c, r.w * 0.04 + i * 5, -84 + i * 3, 5, 70 - i * 3, i % 2 ? t.wood : shade(t.wood, 0.14));
      shelf(c, r.w * 0.76, -58, 42, 34, 2, t, goods, 5);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) { blob(c, r.w * 0.88 + k * 9 + i * 4.5 - 9, -15 - i * 8, 4.6, 4.6, t.woodDark); flat(c, oval(r.w * 0.88 + k * 9 + i * 4.5 - 9, -15 - i * 8, 2.6), '#d8a96a'); }
    },
    front: (c, r) => {
      const t = r.theme;
      table(c, r.w * 0.39, -2, r.w * 0.24, 24, t);
      block(c, r.w * 0.37, -30, r.w * 0.28, 5, '#d8a96a');
      for (let i = 0; i < 9; i++) flat(c, oval(r.w * 0.36 + dice(i) * r.w * 0.32, -1 - dice(i + 9) * 4, 2.4, 1), '#e9c48c');
    },
    lights: (r) => [{ x: r.w * 0.3, y: -88, r: 62, color: 'flame', fire: true }],
    fx: (r) => [{ kind: 'poeira', x: r.w * 0.5, y: -30, busy: true }],
  },
  armazem: {
    back: (c, r) => {
      const t = r.theme;
      for (let i = 0; i < 3; i++) shelf(c, r.w * 0.06 + i * r.w * 0.3, -13, r.w * 0.27, 88, 4, t, goods, 11 + i * 9);
      crate(c, r.w * 0.05, -4, 20, t);
      barrel(c, r.w * 0.96 - 6, -5, 9, t);
      bench(c, r.w * 0.9, -7, 24, t);
    },
    lights: (r) => [{ x: r.w * 0.5, y: -112, r: 72, color: 'flame' }],
  },
  library: {
    back: (c, r) => {
      const t = r.theme;
      for (const [x, w] of [[0.03, 0.18], [0.22, 0.18], [0.56, 0.18], [0.75, 0.2]]) shelf(c, r.w * x, BACK + 3, r.w * w, 92, 5, t, books, Math.round(x * 100));
      windowHole(c, r.w * 0.48, -108, Math.min(40, r.w * 0.12), 62, t);
      for (const p of at(r, 'work')) bench(c, p.x - p.face * 2, -7, 20, t);
      blob(c, r.w * 0.48, -24, 9, 9, '#4f86a8');
      outline(c, oval(r.w * 0.48, -24, 11, 11), t.trim, 1.6);
      block(c, r.w * 0.48 - 2, -13, 4, 6, t.trim);
    },
    front: (c, r) => {
      for (const p of at(r, 'work')) { table(c, p.x + p.face * 24 - 15, -1, 30, 23, r.theme); block(c, p.x + p.face * 24 - 12, -27, 12, 4, '#8a3b3b'); candle(c, p.x + p.face * 24 + 9, -24, 7); }
    },
    lights: (r) => [...at(r, 'work').map(({ x, face }) => ({ x: x + face * 33, y: -38, r: 42, color: '#ffd27a' })), { x: r.w * 0.48, y: -104, r: 50, color: 'flame' }],
    fx: (r) => [{ kind: 'poeira', x: r.w * 0.48, y: -60, busy: false }],
  },
  alchemy: {
    back: (c, r) => {
      const t = r.theme;
      windowHole(c, r.w * 0.52, -106, 26, 42, t);
      shelf(c, r.w * 0.62, -60, r.w * 0.3, 46, 2, t, jars, 21);
      shelf(c, r.w * 0.06, -62, r.w * 0.2, 42, 2, t, jars, 27);
      // círculo de magia na parede
      for (const k of [20, 15]) outline(c, oval(r.w * 0.38, -84, k), rgba('#c4b5fd', 0.85), 1.3);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; outline(c, line([r.w * 0.38 + Math.cos(a) * 15, -84 + Math.sin(a) * 15], [r.w * 0.38 + Math.cos(a + 2.1) * 15, -84 + Math.sin(a + 2.1) * 15]), rgba('#c4b5fd', 0.7), 1); }
    },
    front: (c, r) => {
      const t = r.theme;
      const x = r.w * 0.31;
      for (const k of [-13, 11]) block(c, x + k, -6, 3.5, 6, '#2b3040');
      cel(c, shape([x - 19, -32], [x - 25, -8, x - 9, -4], [x + 9, -4], [x + 25, -8, x + 19, -32]), '#3d4456', { ink: 1.4, shade: 3, rim: 1.2 });
      blob(c, x, -32, 20, 4.6, '#525b70');
      flat(c, oval(x, -32, 16.5, 3.2), '#8b5cf6');
      table(c, r.w * 0.68, -2, r.w * 0.14, 25, t);
      jars(c, r.w * 0.69, -27, r.w * 0.12, 16, 33);
    },
    lights: (r) => [{ x: r.w * 0.31, y: -36, r: 70, color: '#a78bfa' }, { x: r.w * 0.75, y: -44, r: 46, color: '#7dd3fc' }, { x: r.w * 0.94, y: -88, r: 50, color: 'flame', fire: true }],
    fx: (r) => [{ kind: 'bolha', x: r.w * 0.31, y: -34, busy: false }, { kind: 'vapor', x: r.w * 0.31, y: -38, busy: true }],
  },
  banhos: {
    back: (c, r) => {
      const t = r.theme;
      for (let i = 0; i * 12 < r.w; i++) for (let y = 0; y < 3; y++) flat(c, round(i * 12 + 0.7, -54 + y * 12 + 0.7, 10.6, 10.6, 1), (i + y) % 2 ? '#5f9fb0' : '#74b3c2');
      windowHole(c, r.w * 0.2, -106, 24, 34, t);
      windowHole(c, r.w * 0.8, -106, 24, 34, t);
      banner(c, r.w * 0.5, -108, 20, 34, mix(r.banner, '#3aa0b8', 0.5), false);
      flat(c, oval(r.w * 0.5, -17, r.w * 0.27, 6), '#3f8fa6');
      for (const p of at(r, 'seat')) bench(c, p.x, -7, 24, t);
      plant(c, r.w * 0.045 + 6, -8, 0.9);
    },
    front: (c, r) => {
      const x = r.w * 0.5;
      const w = r.w * 0.27;
      flat(c, oval(x, -15, w - 2, 5), rgba('#7cd3e6', 0.55));
      cel(c, shape([x - w - 4, -17], [x - w, -1, x - w + 14, 0], [x + w - 14, 0], [x + w, -1, x + w + 4, -17], [x + w - 6, -10, x, -10], [x - w + 6, -10, x - w - 4, -17]), shade(r.theme.trim, 0.1), { ink: 1.4, shade: 2.6, rim: 1 });
    },
    lights: (r) => [{ x: r.w * 0.5, y: -70, r: 74, color: '#a5f3fc' }, { x: r.w * 0.93, y: -86, r: 46, color: 'flame', fire: true }],
    fx: (r) => [0.36, 0.5, 0.62].map((k) => ({ kind: 'vapor', x: r.w * k, y: -18, busy: false })),
  },
  praca: {
    back: (c, r) => {
      const t = r.theme;
      // pátio interno: arcos abertos para o céu
      const n = Math.max(3, Math.round(r.w / 90));
      for (let i = 0; i < n; i++) windowHole(c, (r.w * (i + 0.5)) / n, -104, (r.w / n) * 0.52, 74, t);
      for (let i = 0; i <= n; i++) if (i && i < n) { banner(c, (r.w * i) / n, -96, 13, 40, r.banner); }
      flat(c, oval(r.w * 0.5, -8, r.w * 0.2, 7), shade(t.ground, 0.25));
      outline(c, oval(r.w * 0.5, -8, r.w * 0.2, 7), t.trim, 1.8);
      for (const p of at(r, 'seat')) bench(c, p.x, -7, 24, t);
    },
    lights: (r) => [0.3, 0.7].map((k) => ({ x: r.w * k, y: -74, r: 64, color: 'flame', fire: true })),
  },
  capela: {
    back: (c, r) => {
      const t = r.theme;
      const x = r.w * 0.86;
      // vitral
      const p = round(x - 17, -112, 34, 58, [17, 17, 2, 2]);
      flat(c, p, '#31406f');
      inside(c, p, () => { for (let i = 0; i < 12; i++) flat(c, shape([x, -84], [x + Math.cos(i * 0.524) * 44, -84 + Math.sin(i * 0.524) * 44], [x + Math.cos(i * 0.524 + 0.524) * 44, -84 + Math.sin(i * 0.524 + 0.524) * 44]), rgba(['#f2b84b', '#7aa7e8', '#c2557a', '#7bc6a4'][i % 4], 0.75)); });
      outline(c, p, t.trim, 3.2);
      // lápides na parede
      for (let i = 0; i < 6; i++) { const lx = r.w * 0.08 + i * r.w * 0.108; cel(c, round(lx, -94, r.w * 0.075, 30, [9, 9, 1, 1]), mix(t.brick, '#8d93a5', 0.5), { ink: 1.1, shade: 2, rim: 0.8 }); for (const k of [0, 5, 10]) outline(c, line([lx + 5, -82 + k], [lx + r.w * 0.075 - 5, -82 + k]), 'rgba(20,14,34,.45)', 0.9); }
      block(c, x - 24, -32, 48, 21, mix(t.brick, '#e6e1d6', 0.45));
      block(c, x - 28, -36, 56, 6, mix(t.trim, '#ffffff', 0.3));
      rug(c, r.w * 0.44, -1, r.w * 0.66, '#5b2b4b');
      // uma vela por quem caiu
      for (let i = 0; i < Math.min(r.candles, 24); i++) candle(c, r.w * 0.08 + (i % 12) * r.w * 0.052, i < 12 ? -52 : -40, 5 + dice(i) * 4);
      for (const y of r.candles ? (r.candles > 12 ? [-52, -40] : [-52]) : []) block(c, r.w * 0.065, y, r.w * 0.62, 2.6, t.woodDark, 0.5);
      for (const k of [-16, 0, 16]) candle(c, x + k, -36, 9);
      for (const q of at(r, 'seat')) bench(c, q.x, -7, 26, t);
    },
    lights: (r) => [{ x: r.w * 0.86, y: -52, r: 76, color: '#ffd9a0' }, { x: r.w * 0.36, y: -58, r: 62, color: '#ffcf87' }],
  },
  mansion: {
    back: (c, r) => {
      const t = r.theme;
      for (const k of r.w > 500 ? [0.23, 0.41, 0.59, 0.77] : [0.23, 0.59]) windowHole(c, r.w * k, -108, 26, 44, t);
      for (const k of [0.07, 0.94]) banner(c, r.w * k, -108, 18, 52, r.banner);
      for (const b of at(r, 'bed')) {
        const w = 64;
        block(c, b.x - w / 2 - 3, -42, 5, 36, t.woodDark);
        block(c, b.x + w / 2 - 2, -30, 5, 24, t.woodDark);
        block(c, b.x - w / 2, -20, w, 11, t.wood);
        block(c, b.x - w / 2, -24, w, 6, '#efe7d8', 2.5);
        blob(c, b.x - w / 2 + 11, -27, 10, 4, '#fbf7ee');
      }
      if (r.w > 500) { shelf(c, r.w * 0.49 - 20, -56, 40, 32, 2, t, books, 61); }
    },
    front: (c, r) => {
      for (const b of at(r, 'bed')) {
        const x = b.x - 10;
        const lift = r.messy ? 3.5 : 0;
        cel(c, shape([x, -25], [x + 14, -28 - lift, x + 26, -25 + lift], [x + 40, -25], [x + 42, -10], [x + 1, -10]), r.banner, { ink: 1.2, shade: 2.4, rim: 1 });
      }
    },
    lights: (r) => (r.w > 500 ? [0.05, 0.32, 0.5, 0.68, 0.96] : [0.05, 0.5, 0.96]).map((k) => ({ x: r.w * k, y: -84, r: 60, color: 'flame', fire: true })),
  },
  maze: {
    back: (c, r) => {
      const t = r.theme;
      for (let i = 0; i * 74 < r.w - 50; i++) {
        const x = 40 + i * 74;
        const k = i % 4;
        flat(c, round(x, -92, 34, 74, [17, 17, 0, 0]), '#17111f');
        outline(c, round(x, -92, 34, 74, [17, 17, 0, 0]), shade(t.trim, -0.35), 3);
        if (k === 0) for (let n = 0; n < 4; n++) poly(c, t.metal, [x + 3 + n * 8, -18], [x + 6 + n * 8, -40], [x + 9 + n * 8, -18]);
        if (k === 1) { outline(c, line([x + 17, -90], [x + 17, -56]), t.woodDark, 2.4); cel(c, shape([x + 3, -56], [x + 17, -36, x + 31, -56], [x + 17, -48, x + 3, -56]), t.metal, { ink: 1.2, shade: 2, rim: 1 }); }
        if (k === 2) for (const y of [-70, -54, -38]) { blob(c, x + 17, y, 4, 4, '#4a4354'); flat(c, oval(x + 17, y, 1.8), '#e35d5d'); }
        if (k === 3) { blob(c, x + 17, -34, 15, 15, '#6f6a78'); for (let n = 0; n < 7; n++) { const a = n * 0.9; poly(c, t.metal, [x + 17 + Math.cos(a) * 13, -34 + Math.sin(a) * 13], [x + 17 + Math.cos(a + 0.18) * 20, -34 + Math.sin(a + 0.18) * 20], [x + 17 + Math.cos(a + 0.36) * 13, -34 + Math.sin(a + 0.36) * 13]); } }
      }
    },
    lights: (r) => Array.from({ length: Math.floor(r.w / 190) }, (_, i) => ({ x: 104 + i * 190, y: -72, r: 62, color: 'flame', fire: true })),
  },
  salao3: {
    back: (c, r) => {
      const t = r.theme;
      for (const k of [0.3, 0.7]) windowHole(c, r.w * k, -106, 34, 50, t);
      const n = Math.min(20, Math.max(0, r.trophies));
      for (let i = 0; i < n; i++) { const x = 60 + (i % 10) * ((r.w - 120) / 9); const y = i < 10 ? -50 : -92; block(c, x - 11, y + 12, 22, 4, t.woodDark); skull(c, x, y, 9.5, i + 1); }
      for (const q of at(r, 'seat')) bench(c, q.x, -7, 30, t);
      rug(c, r.w * 0.5, -1, r.w * 0.5, t.cloth);
    },
    lights: (r) => [0.1, 0.5, 0.9].map((k) => ({ x: r.w * k, y: -86, r: 66, color: 'flame', fire: true })),
  },
  salao4: {
    back: (c, r) => {
      const t = r.theme;
      for (let i = 0; i < 8; i++) windowHole(c, (r.w * (i + 0.5)) / 8, -112, (r.w / 8) * 0.76, 88, t, false);
      for (const q of at(r, 'seat')) bench(c, q.x, -7, 30, t);
      for (const k of [0.04, 0.5, 0.96]) plant(c, r.w * k, -8, 1.2);
    },
    lights: (r) => [0.06, 0.5, 0.94].map((k) => ({ x: r.w * k, y: -98, r: 60, color: 'flame' })),
  },
};

/** Obra parada: andaime, tábuas e pano. */
function building(c: Ctx, r: RoomLook) {
  const t = r.theme;
  flat(c, round(0, -r.h, r.w, r.h + BACK, 0), 'rgba(12,8,24,.45)');
  const n = Math.max(2, Math.round(r.w / 90));
  for (let i = 0; i <= n; i++) block(c, 10 + (i * (r.w - 26)) / n, -r.h + 12, 5, r.h - 18, t.wood);
  for (const y of [-88, -48]) block(c, 6, y, r.w - 12, 5, shade(t.wood, 0.1));
  for (let i = 0; i < n; i++) outline(c, line([14 + (i * (r.w - 26)) / n, -8], [14 + ((i + 1) * (r.w - 26)) / n, -48]), t.woodDark, 2.4);
  crate(c, r.w * 0.3, -3, 22, t);
  crate(c, r.w * 0.3 + 25, -3, 16, t);
  barrel(c, r.w * 0.7, -3, 9, t);
}

const TILED: RoomId[] = ['banhos', 'capela', 'alchemy', 'forge', 'maze', 'praca'];
export function paintRoom(c: Ctx, r: RoomLook) {
  pen.k = 1;
  c.save();
  c.translate(0, r.h);
  bricks(c, 0, -r.h, r.w, r.h, r.theme, r.room.length * 13 + r.w);
  if (TILED.includes(r.room)) tiles(c, r, r.room === 'banhos' ? '#8fb7bf' : mix(r.theme.trim, r.theme.slab, 0.45));
  else floorBoards(c, r, r.theme.floor);
  if (r.closed) building(c, r);
  else {
    ROOM[r.room].back(c, r);
    for (const g of ROOM[r.room].lights(r)) if (g.fire && g.y < -60) torch(c, g.x, g.y + 2, r.theme);
  }
  frame(c, r);
  c.restore();
}
/** Mobília que passa na frente de quem está na sala, ou null. */
export function frontOf(r: RoomLook): ((c: Ctx) => void) | null {
  const f = r.closed ? undefined : ROOM[r.room].front;
  return f ? (c) => { c.save(); c.translate(0, r.h); f(c, r); c.restore(); } : null;
}
export const lightsOf = (r: RoomLook): Glow[] => (r.closed ? [] : ROOM[r.room].lights(r).map((g) => (g.color === 'flame' ? { ...g, color: r.theme.flame } : g)));
export const emittersOf = (r: RoomLook): Emitter[] => (r.closed ? [] : ROOM[r.room].fx?.(r) ?? []);

// ---------------------------------------------------------------- enfeites

/** Enfeite do Mestre, apoiado em (0, 0). Estátua é pintada à parte, com o rosto de alguém. */
export function paintDecor(c: Ctx, kind: DecorKind, t: HallTheme, flag: string) {
  switch (kind) {
    case 'estandarte': block(c, -1.5, -58, 3, 58, t.woodDark); banner(c, 0, -57, 18, 36, flag); break;
    case 'lanterna': block(c, -1.5, -36, 3, 36, t.metal); block(c, -5, -46, 10, 12, '#ffd27a'); poly(c, t.metal, [-7, -46], [0, -53], [7, -46]); break;
    case 'canteiro': block(c, -16, -8, 32, 8, t.woodDark); for (let i = 0; i < 6; i++) { outline(c, line([-12 + i * 5, -8], [-12 + i * 5, -15 - (i % 2) * 3]), '#4d7c4a', 1.6); blob(c, -12 + i * 5, -16 - (i % 2) * 3, 2.7, 2.7, ['#f472b6', '#fde047', '#93c5fd'][i % 3]); } break;
    case 'caixotes': crate(c, -18, 0, 18, t); crate(c, 1, 0, 15, t); crate(c, -11, -18, 15, t); break;
    case 'braseiro': for (const k of [-7, 5]) poly(c, '#3a4150', [k, 0], [k + 2.5, 0], [k * 0.4 + 2, -18], [k * 0.4 - 1, -18]); poly(c, '#4c5566', [-11, -25], [11, -25], [6, -15], [-6, -15]); flat(c, shape([-8, -25], [-7, -38, 0, -44], [7, -37, 8, -25]), t.flame); flat(c, shape([-4, -25], [-3, -33, 0, -36], [4, -32, 4, -25]), '#fff1c2'); break;
    case 'arvore': poly(c, '#6b4a33', [-5, 0], [-3, -32], [4, -32], [6, 0]); for (const [x, y, r] of [[-11, -38, 12], [11, -40, 12], [0, -53, 14], [0, -38, 11]]) blob(c, x, y, r, r * 0.86, '#5f8a4a'); break;
    case 'fonte': blob(c, 0, -5, 23, 6, t.trim); flat(c, oval(0, -7, 18, 3.6), '#7cd3e6'); block(c, -2.5, -28, 5, 22, t.trim); blob(c, 0, -28, 10, 3, t.trim); for (const k of [-1, 1]) outline(c, line([k * 2, -31], [k * 12, -32, k * 13, -9]), rgba('#bfeefa', 0.9), 1.8); break;
    case 'runa': poly(c, '#4a5168', [-10, 0], [-12, -34], [-2, -46], [9, -36], [11, 0]); outline(c, line([-3, -34], [4, -28], [-3, -20], [4, -12]), '#7dd3fc', 2); break;
    case 'estatua': block(c, -14, -11, 28, 11, t.trim); break;
  }
}
