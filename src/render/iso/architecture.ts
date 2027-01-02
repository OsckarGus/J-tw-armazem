import type { BuildingId, IslandTheme } from '../../types';
import { mix } from '../palette';
import { SKINS, currentTheme, inTheme } from './themes';
import { BUILDINGS } from '../../game/islandMap';
import { Model, blocks, door, flat, glass, planks, thatch, tiles, type Face } from './model';
import { grain, rgb, type IsoSprite, type Shader } from './pix';

/** Arquitetura dos prédios da ilha: cada um tem três estágios, do barraco à fortaleza. */

const GREY = ['#7d828c', '#8b909a', '#9a9fa8', '#aaaeb6'];
const PALE = ['#b3b6c6', '#c2c5d3', '#d0d3df', '#dfe2ec'];
const DARK = ['#4a4644', '#57534e', '#656059', '#746e66'];
const OAK = ['#7d5229', '#8f6032', '#a0703c'];
const BRICK = ['#93402a', '#a84e33', '#b95e3e'];
const GOLD = '#fbbf24';

/** 0 = lote vazio, 1 = cabana de madeira (Nv1–2), 2 = oficina de pedra (Nv3–4), 3 = fortaleza arcana (Nv5). */
export type Stage = 0 | 1 | 2 | 3;
export const stageOf = (level: number): Stage => (level < 1 ? 0 : level < 3 ? 1 : level < 5 ? 2 : 3);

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

interface Theme {
  /** Telhas do claro ao escuro e a sombra entre elas. */
  roof: string[];
  shadow: string;
  /** Pedra da oficina. */
  stone: string[];
  /** Cor das runas e do estandarte na fortaleza. */
  rune: string;
}

const THEME: Record<BuildingId, Theme> = {
  training: { roof: ['#7a2e2e', '#913a38', '#a84a44'], shadow: '#571d1d', stone: GREY, rune: '#ef4444' },
  library: { roof: ['#8e2f2f', '#a33a3a', '#b84a42'], shadow: '#641f1f', stone: GREY, rune: '#60a5fa' },
  kitchen: { roof: ['#a8512a', '#bd6233', '#d0773f'], shadow: '#6e3018', stone: GREY, rune: '#fb923c' },
  forge: { roof: ['#3a3d47', '#474b56', '#565b67'], shadow: '#22242b', stone: DARK, rune: '#f97316' },
  alchemy: { roof: ['#4c2a85', '#5b34a0', '#6d43bb'], shadow: '#2e1a57', stone: GREY, rune: '#c084fc' },
  carpentry: { roof: ['#3f5a2c', '#4d6d36', '#5d8242'], shadow: '#2a3d1d', stone: DARK, rune: '#a3e635' },
  mansion: { roof: ['#1f3f9c', '#2a52b8', '#3b6bd6'], shadow: '#152b6e', stone: GREY, rune: '#fde047' },
  maze: { roof: ['#26524f', '#306662', '#3c7d78'], shadow: '#173836', stone: DARK, rune: '#2dd4bf' },
};
/** Telhas da fortaleza: a cor do prédio puxada para o azul-noite. */
const ARCANE_ROOF: Partial<Record<BuildingId, { roof: string[]; shadow: string }>> = {
  library: { roof: ['#1f3f9c', '#2a52b8', '#3b6bd6'], shadow: '#152b6e' },
};

interface Kit {
  m: Model;
  w: number;
  d: number;
  on: boolean;
  level: number;
  stage: 1 | 2 | 3;
  wall: number;
  side: Shader;
  roof: Shader;
  trim: string;
  rune: string;
  windows: Spot[];
  flags: BuildingArt['flags'];
}

/** Tela com folga para torre e estandarte. */
const canvasFor = (w: number, d: number) => new Model(Math.round(1.6 * d) + 14, 116, Math.round(1.6 * (w + d)) + 48, Math.round(116 + 0.8 * (w + d)) + 14);

function kit(id: BuildingId, level: number, on: boolean): Kit {
  const { w, h: d } = BUILDINGS[id].rect;
  const stage = stageOf(level) as 1 | 2 | 3;
  const t = { ...THEME[id], ...(stage === 3 ? ARCANE_ROOF[id] : {}) };
  const skin = SKINS[currentTheme()].roof;
  if (skin) Object.assign(t, { roof: skin.base.map((c, i) => mix(c, t.roof[i], skin.keep)), shadow: skin.shadow });
  return {
    m: canvasFor(w, d), w, d, on, level, stage, wall: [17, 20, 25][stage - 1],
    side: stage === 1 ? planks(OAK, '#5c3a1e') : stage === 2 ? blocks(t.stone, t.stone === DARK ? '#33302d' : '#5f646e') : blocks(PALE, '#8b8fa3', 11, 6),
    roof: stage === 1 ? thatch : Object.assign(tiles(t.roof, t.shadow), { raw: true }),
    trim: stage === 1 ? '#8a6a28' : stage === 2 ? t.shadow : GOLD,
    rune: THEME[id].rune, windows: [], flags: [],
  };
}

/** Faixa de runas gravadas na pedra; brilham com gente dentro ou à noite. */
function runes(k: Kit, f: Face, v: number, from = 4, to = f.nu - 4) {
  for (let u = from; u + 4 <= to; u += 9) {
    const s = Math.floor(grain(u, v, 51) * 4);
    k.m.on(f, u, v, 4, 5, (a, b) => {
      const ink = [a === 1 || b === 2, a === b || a === 3 - b, b === 0 || a === 1 || b === 4, a === 0 || a === 3 || b === 2][s];
      return ink ? rgb(k.rune) : 0;
    }, true);
  }
}

/** Corpo do prédio: paredes, embasamento e quinas do estágio. Devolve as duas faces visíveis. */
function body(k: Kit, x = 0, y = 0, w = k.w, d = k.d, wall = k.wall) {
  const { m } = k;
  m.box(x, y, 0, w, d, wall, k.side);
  const L = m.left(x, y + d, 0, w, wall);
  const R = m.right(x + w, y, 0, d, wall);
  for (const f of [L, R]) {
    const base = k.stage === 1 ? 4 : 7;
    m.on(f, 0, f.nv - base, f.nu, base, k.stage === 1 ? blocks(GREY, '#5f646e', 9, 4) : blocks(DARK, '#3a3633', 11, 6));
    if (k.stage === 1) for (const u of [0, f.nu - 3]) m.on(f, u, 0, 3, f.nv - base, flat('#5c3a1e'));
    if (k.stage === 2) m.on(f, 0, 0, f.nu, 3, flat('#5c3a1e'));
    if (k.stage === 3) {
      m.on(f, 0, 0, f.nu, 2, flat(GOLD));
      runes(k, f, 4);
    }
    if (k.stage > 1) finery(k, f, base);
  }
  return { L, R };
}

/** O que só um tema tem: colunas de ouro no El Dorado, cintas de aço rebitado em Niflheim. */
function finery(k: Kit, f: Face, base: number) {
  const theme = currentTheme();
  const h = f.nv - base;
  if (theme === 'eldorado') {
    const column = Object.assign((u: number, v: number) => rgb(v < 2 || v > h - 3 ? '#fde68a' : ['#b7791f', '#edc04a', '#fbe08a', '#d39a2c'][u]), { raw: true });
    for (const u of [0, f.nu - 4]) k.m.on(f, u, 0, 4, h, column);
  } else if (theme === 'niflheim') {
    const steel = Object.assign((u: number, v: number) => rgb(v === 0 ? '#93a1b8' : u % 8 === 3 ? '#c3cede' : grain(u >> 2, v, 61) > 0.5 ? '#6b778c' : '#5d687c'), { raw: true });
    k.m.on(f, 0, h - 3, f.nu, 3, steel);
    for (const u of [0, f.nu - 2]) k.m.on(f, u, 0, 2, h, steel);
  }
}

/** Porta de madeira com batente; na fortaleza, arco de pedra dourado. */
function entrance(k: Kit, f: Face, u: number) {
  const { m } = k;
  if (k.stage === 1) m.on(f, u - 1, f.nv - 23, 14, 23, flat('#5c3a1e'));
  else m.on(f, u - 2, f.nv - 25, 16, 25, (a, b) => (b < 3 && (a < 3 - b || a > 12 + b) ? 0 : rgb(k.stage === 3 ? (b < 2 || a < 1 || a > 14 ? GOLD : '#e6e2d4') : '#b7b3a4')));
  m.on(f, u, f.nv - 22, 12, 22, door(OAK));
}

/** Janela; nos níveis pares ganha floreira ou veneziana (a silhueta não muda). */
function window(k: Kit, f: Face, u: number, spot: Spot, h = 11) {
  const { m } = k;
  const v = f.nv - 20 - (k.stage === 1 ? 0 : 3);
  m.on(f, u, v, 11, h, glass(11, h, k.on, k.stage === 3 ? '#6b5a2a' : '#4b3a2a'), k.on);
  if (k.level % 2 === 0) {
    m.on(f, u - 1, v + h, 13, 3, (a, b) => rgb(b < 1 ? ['#f472b6', '#fde047', '#4ade80'][a % 3] : '#7a4b25'));
    for (const a of [u - 2, u + 11]) m.on(f, a, v, 2, h, flat('#8a5a30'));
  } else m.on(f, u - 1, v + h, 13, 1, flat('#5c3a1e'));
  k.windows.push(spot);
}

/** Placa pendurada, com moldura de madeira. */
function sign(k: Kit, f: Face, u: number, v: number, ink: (a: number, b: number) => string | null) {
  k.m.on(f, u, v, 11, 11, (a, b) => rgb(a === 0 || b === 0 || a === 10 || b === 10 ? '#5c3a1e' : (ink(a, b) ?? '#33302d')));
}

/** Chaminé que nasce atrás da cumeeira (desenhar antes do telhado). Devolve a boca. */
function stack(k: Kit, x: number, y: number, rise: number, hot = '#1c1917', w = 8, brick = BRICK): Spot {
  const { m, wall } = k;
  const sh = blocks(k.stage === 3 ? PALE : brick, k.stage === 3 ? '#8b8fa3' : '#3a211a', 7, 4);
  m.box(x, y, wall, w, 6, rise, sh, flat('#2b2220'));
  m.box(x - 1, y - 1, wall + rise - 1, w + 2, 8, 2, flat(k.stage === 3 ? GOLD : '#6b6f78'));
  m.fill(m.top(x + 1, y + 1, wall + rise + 1.2, w - 2, 4), flat(hot));
  return { x: x + w / 2, y: y + 3, z: wall + rise + 2 };
}

/** Torre da fortaleza: janelas altas, runas, telhado em ponta e estandarte. */
function tower(k: Kit, x: number, y: number, h: number, size = 13, cap: Shader = k.roof) {
  const { m } = k;
  m.box(x, y, 0, size, size, h, k.side);
  for (const f of [m.left(x, y + size, 0, size, h), m.right(x + size, y, 0, size, h)]) {
    m.on(f, (f.nu >> 1) - 3, 7, 7, 12, glass(7, 12, k.on, '#6b5a2a'), k.on);
    m.on(f, 0, 0, f.nu, 2, flat(GOLD));
    m.on(f, 0, 22, f.nu, 2, flat('#8b8fa3'));
    runes(k, f, 27, 3, f.nu - 2);
    m.on(f, 0, f.nv - 7, f.nu, 7, blocks(DARK, '#3a3633', 11, 6));
  }
  m.spire(x, y, h, size, size, 17, 2, cap);
  const tip = m.p(x + size / 2, y + size / 2, h + 17);
  m.pix.rect(tip[0] - 1, tip[1] - 4, 3, 5, GOLD);
  k.windows.push({ x: x + size, y: y + size / 2, z: h - 7 });
}

const finish = (k: Kit, outline: string, chimney: Spot | null = null, extra = 12): BuildingArt =>
  ({ sprite: k.m.sprite(outline), height: k.wall + extra, windows: k.windows, flags: k.flags, chimney });

/** Estandarte no alto da fortaleza, preso à ponta do telhado. */
const banner = (k: Kit, x: number, y: number, z: number) => k.stage === 3 && k.flags.push({ x, y, z, color: k.rune });

// ---------------------------------------------------------------- prédios

function library(level: number, on: boolean): BuildingArt {
  const k = kit('library', level, on);
  const { m, w, d, stage, wall } = k;
  const y = 5;
  const chimney = stage > 1 ? stack(k, 5, 7, 22) : null;
  const { L, R } = body(k, 0, y, w, d - y);
  const du = (L.nu >> 1) - 6;
  entrance(k, L, du);
  for (const u of [8, L.nu - 19]) window(k, L, u, { x: (u + 5) / 1.6, y: d, z: 10 });
  for (const u of stage > 1 ? [8, R.nu - 19] : [(R.nu >> 1) - 5]) window(k, R, u, { x: w, y: d - (u + 5) / 1.6, z: 10 });
  m.roofX(0, y, wall, w, d - y, 15, 3, k.roof, k.side, k.trim);
  const G = m.right(w, y, wall, d - y, 15);
  // rosácea na empena
  if (stage > 1) m.on(G, (G.nu >> 1) - 4, 13, 9, 9, (u, v) => {
    const r = Math.hypot(u - 4, v - 4);
    return r > 4.4 ? 0 : rgb(r > 3.2 ? '#d2cebf' : on ? '#fde68a' : (u + v) % 2 ? '#7c3aed' : '#38bdf8');
  });
  // livro aberto sobre a porta
  m.on(L, du, Math.max(1, L.nv - 34), 12, 8, (u, v) => rgb(u === 0 || v === 0 || u === 11 || v === 7 ? '#5c3a1e' : u === 5 || u === 6 ? '#7c3aed' : '#f5f0e0'));
  if (stage === 3) tower(k, w - 1, 3, 52);
  banner(k, 4, d / 2 + 3, wall + 15);
  return finish(k, '#1a1d26', chimney);
}

function kitchen(level: number, on: boolean): BuildingArt {
  const k = kit('kitchen', level, on);
  const { m, w, d, stage, wall } = k;
  const chimney = stage > 1 ? stack(k, 7, 5, 22) : null;
  const { L, R } = body(k);
  // a porta olha para o leste, onde fica o fogão
  entrance(k, R, (R.nu >> 1) - 6);
  for (const u of [10, L.nu - 23]) window(k, L, u, { x: (u + 5) / 1.6, y: d, z: 8 });
  sign(k, L, (L.nu >> 1) - 6, Math.max(2, L.nv - 27), (a, b) => (b > 4 && b < 9 && a > 2 && a < 8 ? '#d6d3d1' : b > 1 && b < 4 && (a + b) % 3 === 0 ? '#f5f0e0' : null));
  m.roofX(0, 0, wall, w, d, 12, 3, k.roof, k.side, k.trim);
  // barrica e réstia de alhos na parede da frente
  m.box(3, d + 2, 0, 6, 5, 7, (u, v) => rgb(v === 3 || v === 10 ? '#4b5563' : u % 3 ? '#8f6032' : '#6b4423'), flat('#a0703c'));
  if (level % 2 === 0) m.on(L, L.nu - 7, L.nv - 20, 3, 10, (u, v) => rgb((u + v) % 2 ? '#f5f0e0' : '#d9ceb4'));
  if (stage === 3) tower(k, 1, d - 12, 44, 11);
  banner(k, w - 2, d / 2, wall + 12);
  return finish(k, '#20170f', chimney, 8);
}

function forge(level: number, on: boolean): BuildingArt {
  const k = kit('forge', level, on);
  const { m, w, d, stage, wall } = k;
  // a fornalha exige chaminé de pedra desde a cabana
  const chimney = stack(k, w - 14, 2, [16, 22, 28][stage - 1], on ? '#c2410c' : '#1c1917', 10, DARK);
  const { L, R } = body(k);
  const mouth = L.nu - 25;
  m.on(L, mouth, L.nv - 24, 19, 24, (u, v) => (Math.hypot(u - 9, Math.min(0, v - 9)) > 9.6 ? 0 : rgb(stage === 3 ? GOLD : '#8b8778')));
  m.on(L, mouth + 3, L.nv - 21, 13, 21, (u, v) => {
    if (Math.hypot(u - 6, Math.min(0, v - 6)) > 6.6) return 0;
    if (!on) return rgb(v > 15 ? '#7c2d12' : '#1c1917');
    return rgb(v > 14 ? '#fde047' : v > 9 ? '#fb923c' : v > 5 ? '#c2410c' : '#431407');
  }, true);
  entrance(k, L, 7);
  sign(k, L, 23, L.nv - 25, (a, b) => (b > 1 && b < 5 && a > 1 && a < 9 ? '#c3c9d1' : a > 3 && a < 7 && b > 4 ? '#8f6032' : null));
  window(k, R, (R.nu >> 1) - 5, { x: w, y: d / 2, z: 10 });
  m.roofX(0, 0, wall, w, d, 11, 3, k.roof, k.side, k.trim);
  if (stage === 3) tower(k, -2, d - 10, 46, 11);
  banner(k, w - 4, d / 2, wall + 11);
  return finish(k, '#14120f', chimney, 9);
}

/** Fundação da Forja em ruínas: paredes quebradas e mato. */
function forgeRuins(): BuildingArt {
  const { w, h: d } = BUILDINGS.forge.rect;
  const m = new Model(62, 84, 150, 150);
  const stone = blocks(DARK, '#33302d');
  const broken = (f: { nu: number; nv: number }, seed: number) => (u: number, v: number) => (v < 5 + grain(u >> 2, 0, seed) * (f.nv - 8) ? 0 : stone(u, v));
  m.fill(m.top(0, 0, 0, w, d), (u, v) => (grain(u >> 1, v >> 1, 30) > 0.7 ? rgb('#4a7a35') : blocks(GREY, '#4f535c', 11, 8)(u, v)));
  for (const [f, s] of [[m.left(0, 3, 0, w, 12), 31], [m.right(3, 0, 0, d, 12), 32]] as const) m.fill(f, broken(f, s));
  for (const [f, s] of [[m.left(0, d, 0, w, 7), 33], [m.right(w, 0, 0, d, 9), 34]] as const) m.fill(f, broken(f, s));
  return { sprite: m.sprite('#1b1917'), height: 12, windows: [], flags: [], chimney: null };
}

const ALE = ['#a3e635', '#e879f9', '#22d3ee', '#fbbf24'];

/** Laboratório: chaminé torta do destilador, vitrine de frascos e, na fortaleza, o observatório de vidro. */
function alchemy(level: number, on: boolean): BuildingArt {
  const k = kit('alchemy', level, on);
  const { m, w, d, stage, wall } = k;
  const chimney = stack(k, 5, 2, 19, on ? '#c084fc' : '#1c1917', 7, DARK);
  const { L, R } = body(k);
  m.on(L, 10, L.nv - 27, 16, 27, (u, v) => (v < 4 && (u < 4 - v || u > 11 + v) ? 0 : rgb(stage === 1 ? '#5c3a1e' : stage === 3 ? '#e6e2d4' : '#b7b3a4')));
  m.on(L, 12, L.nv - 24, 12, 24, door(['#3b2a5e', '#4b3578', '#5d4391']));
  m.on(L, 16, L.nv - 19, 4, 4, flat(on ? '#a3e635' : '#3f6212'), on);
  // vitrine com frascos coloridos
  const flasks = (f: Face, u0: number, cols: number) => {
    const fw = cols * 6 + 3;
    const v0 = f.nv - 25;
    m.on(f, u0 - 1, v0 - 1, fw + 2, 17, flat('#5c3a1e'));
    m.on(f, u0, v0, fw, 15, (u, v) => {
      const row = v < 7 ? 0 : 1;
      if (v === 7 || v === 14) return rgb('#8b5a2b');
      const c = (u - 2) % 6;
      const i = Math.floor((u - 2) / 6);
      const vy = v - row * 8;
      const back = rgb(on ? '#3b2a5e' : '#1e1633');
      if (u < 2 || c < 0 || c > 3 || i >= cols || vy < 2) return back;
      return vy < 3 ? (c === 1 || c === 2 ? rgb('#e0f2fe') : back) : rgb(ALE[(i + row * 2) % 4]);
    }, on);
  };
  flasks(L, L.nu - 23, 3);
  flasks(R, (R.nu >> 1) - 9, level % 2 ? 2 : 3);
  k.windows.push({ x: w - 7, y: d, z: 9 }, { x: w, y: d / 2, z: 9 });
  m.roofX(0, 0, wall, w, d, 14, 3, k.roof, k.side, k.trim);
  // frasco na empena
  const G = m.right(w, 0, wall, d, 14);
  m.on(G, (G.nu >> 1) - 5, 11, 10, 10, (u, v) => {
    const r = Math.hypot(u - 4.5, v - 5.5);
    if (v < 3) return u === 4 || u === 5 ? rgb('#e0f2fe') : 0;
    return r > 4.6 ? 0 : rgb(r > 3.5 ? '#e0f2fe' : v > 5 ? '#a3e635' : '#4c2a85');
  });
  m.box(3, d + 2, 0, 7, 5, 6, (u, v) => rgb(v === 2 || v === 9 ? '#4b5563' : u % 3 ? '#6d4ba0' : '#4c2a85'), flat('#a3e635'));
  if (stage === 3) tower(k, w - 2, d - 14, 40, 13, (u, v) => rgb(u % 6 === 0 ? '#e0f2fe' : ['#67e8f9', '#38bdf8', '#7dd3fc'][(u + v) % 3]));
  banner(k, 4, d / 2, wall + 14);
  return finish(k, '#170f26', chimney);
}

/** Marcenaria: galpão com toras empilhadas e cavalete na frente. */
function carpentry(level: number, on: boolean): BuildingArt {
  const k = kit('carpentry', level, on);
  const { m, w, d, stage, wall } = k;
  const chimney = stage > 1 ? stack(k, 6, 3, 19) : null;
  const { L, R } = body(k);
  // portão largo de duas folhas, aberto para a bancada
  m.on(L, 6, L.nv - 23, 24, 23, flat('#5c3a1e'));
  m.on(L, 8, L.nv - 21, 20, 21, (u, v) => rgb(u < 4 || u > 15 ? (v % 6 ? '#a0703c' : '#6b4423') : v > 14 ? '#c89058' : v > 12 ? '#8f6032' : on ? '#7a4a1c' : '#2b1a0e'), on);
  // serra na placa
  sign(k, L, L.nu - 18, L.nv - 24, (a, b) => (b > 3 && b < 7 && a > 1 && a < 8 ? '#c3c9d1' : b === 7 && a % 2 ? '#c3c9d1' : a > 6 && b > 2 && b < 8 ? '#a0522d' : null));
  window(k, R, (R.nu >> 1) - 5, { x: w, y: d / 2, z: 9 });
  m.roofX(0, 0, wall, w, d, 12, 3, k.roof, k.side, k.trim);
  // pilha de toras encostada na parede leste
  const bark = (u: number, v: number) => rgb(v % 6 === 0 ? '#4a2f1b' : (u >> 2) % 3 ? '#7d5229' : '#8f6032');
  const rings = (u: number, v: number) => rgb(Math.hypot((u % 6) - 2.5, (v % 6) - 2.5) < 1.6 ? '#8f6032' : Math.hypot((u % 6) - 2.5, (v % 6) - 2.5) < 2.9 ? '#dcb88a' : '#4a2f1b');
  m.box(w + 1, 1, 0, 8, 10, 6, rings, bark);
  m.box(w + 2, 2, 6, 6, 8, 3, rings, bark);
  // cavalete com uma tábua
  m.box(w - 11, d + 3, 0, 2, 4, 5, flat('#6b4423'));
  m.box(w - 3, d + 3, 0, 2, 4, 5, flat('#6b4423'));
  m.box(w - 14, d + 4, 5, 16, 2, 1, flat('#c89058'), flat(level % 2 ? '#dcb88a' : '#e6c874'));
  if (stage === 3) tower(k, -1, d - 11, 44, 11);
  banner(k, w - 3, d / 2, wall + 12);
  return finish(k, '#1c140a', chimney, 9);
}

/** Mansão: casa comprida que vira palacete, com ala central e torre na fortaleza (à frente, para não tapar o Portal). */
function mansion(level: number, on: boolean): BuildingArt {
  const k = kit('mansion', level, on);
  const { m, w, d, stage } = k;
  k.wall += 3;
  const { wall } = k;
  const chimney = stage > 1 ? stack(k, w - 14, 4, 22) : null;
  const { L, R } = body(k);
  const du = (L.nu >> 1) - 6;
  for (const u of [5, 20, L.nu - 31, L.nu - 16]) window(k, L, u, { x: (u + 5) / 1.6, y: d, z: 11 });
  for (const u of [7, R.nu - 18]) window(k, R, u, { x: w, y: d - (u + 5) / 1.6, z: 11 });
  m.roofX(0, 0, wall, w, d, 15, 3, k.roof, k.side, k.trim);
  // ala da entrada, com empena para o sul
  const px = w / 2 - 7;
  m.box(px, d, 0, 14, 5, wall, k.side);
  const P = m.left(px, d + 5, 0, 14, wall);
  if (stage === 3) m.on(P, 0, 0, P.nu, 2, flat(GOLD));
  entrance(k, P, (P.nu >> 1) - 6);
  m.roofY(px, d, wall, 14, 5, 9, 2, k.roof, k.side, k.trim);
  // brasão: coroa dourada
  m.on(P, (P.nu >> 1) - 4, P.nv - 35, 9, 7, (a, b) => (b === 6 || (b > 2 && b < 6) || (b <= 2 && a % 4 === 0) ? rgb(level % 2 ? GOLD : '#fde68a') : 0));
  // degraus
  m.box(px + 2, d + 5, 0, 10, 3, 1.5, flat(stage === 1 ? '#a0703c' : '#b7b3a4'));
  if (stage === 3) tower(k, w - 8, d - 9, 50, 12);
  banner(k, du / 1.6, d / 2, wall + 15);
  return finish(k, '#171a26', chimney, 13);
}

/** Labirinto: paredes baixas em corredores, com a guarita no canto e, na fortaleza, a torre no meio. */
function maze(level: number, on: boolean): BuildingArt {
  const k = kit('maze', level, on);
  const { m, w, d, stage } = k;
  const h = [7, 9, 11][stage - 1];
  const cap = flat(['#a0703c', '#9a9fa8', '#eef0f7'][stage - 1]);
  m.fill(m.top(0, 0, 0, w, d), stage === 1 ? (u, v) => rgb(['#a07c4e', '#ac8858', '#b89563'][Math.floor(grain(u >> 1, v >> 1, 11) * 3)]) : blocks(stage === 3 ? PALE : GREY, '#6d6a5e', 13, 9));
  // placas de pressão e lâminas no chão
  for (const [x, y] of [[9, 9], [24, 6], [33, 18], [14, 21]]) m.box(x, y, 0, 4, 4, 0.6, flat('#4b5563'), flat(on ? k.rune : level % 2 ? '#64748b' : '#b91c1c'));
  const wall = (x: number, y: number, ww: number, dd: number) => {
    m.box(x, y, 0, ww, dd, h, k.side, cap);
    if (stage === 3 && ww > 8) runes(k, m.left(x, y + dd, 0, ww, h), 6);
  };
  // de trás para a frente, para as paredes se cobrirem na ordem certa
  wall(0, 0, w, 2);
  wall(0, 2, 2, d - 2);
  wall(18, 2, 2, 8);
  wall(6, 6, 9, 2);
  wall(25, 11, w - 31, 2);
  if (stage === 3) tower(k, 14, 9, 44, 10);
  wall(8, 14, 2, 8);
  wall(w - 2, 0, 2, 9);
  wall(15, 20, 16, 2);
  wall(w - 2, 17, 2, d - 17);
  wall(0, d - 2, w, 2);
  // postes do portão, a leste
  for (const y of [8, 16]) {
    m.box(w - 3, y, 0, 3, 2, h + 7, k.side, cap);
    m.box(w - 3.5, y - 0.5, h + 7, 4, 3, 1.5, flat(stage === 3 ? GOLD : '#5c3a1e'));
  }
  k.windows.push({ x: w, y: 12, z: h + 4 });
  banner(k, 1, d - 1, h + 2);
  k.wall = h;
  return finish(k, '#12191a', null, 3);
}

/** Galpão de armas do Campo de Treino; o piso e os bonecos ficam à parte. */
function armory(level: number, on: boolean): BuildingArt {
  const k = kit('training', level, on);
  const { m, stage } = k;
  const [w, d] = [13, 9];
  k.wall -= 3;
  const { L } = body(k, 0, 0, w, d, k.wall);
  entrance(k, L, (L.nu >> 1) - 6);
  m.roofX(0, 0, k.wall, w, d, 8, 2, k.roof, k.side, k.trim);
  if (level % 2 === 0) m.on(L, 1, L.nv - 14, 3, 9, flat('#c3c9d1'));
  if (stage === 3) tower(k, 13, -1, 42, 10);
  banner(k, 1, d / 2, k.wall + 8);
  return finish(k, '#1f140a', null, 6);
}

/** Lote vazio: terra limpa, estacas com corda e a placa da obra. */
function lot(id: BuildingId): BuildingArt {
  const { w, h: d } = BUILDINGS[id].rect;
  const m = canvasFor(w, d);
  m.fill(m.top(0, 0, 0, w, d), (u, v) => {
    const n = grain(u >> 1, v >> 1, 41);
    return n > 0.8 ? rgb('#5b9a45') : rgb(['#8a6a44', '#97754c', '#a38055'][Math.floor(n * 3.7)]);
  });
  const rope = (x: number, y: number, ww: number, dd: number) => m.box(x, y, 4, ww, dd, 0.6, flat('#d9ceb4'));
  const stake = (x: number, y: number) => m.box(x, y, 0, 1.6, 1.6, 6, flat('#6b4423'), flat('#a9753d'));
  rope(0, 0.5, w, 0.6);
  rope(0.5, 0, 0.6, d);
  for (const [x, y] of [[0, 0], [w / 2, 0], [w - 1.6, 0], [0, d - 1.6]]) stake(x, y);
  // toras e pedras à espera da obra
  m.box(7, 6, 0, 12, 4, 3, planks(OAK, '#5c3a1e'), flat('#a0703c'));
  m.box(w - 14, 8, 0, 6, 5, 3, blocks(GREY, '#5f646e'));
  const f = m.left(w / 2 - 6, d - 6, 5, 12, 8);
  m.box(w / 2 - 1, d - 7, 0, 1.6, 1.6, 6, flat('#6b4423'));
  m.on(f, 0, 0, f.nu, f.nv, (u, v) => rgb(u === 0 || v === 0 || u === f.nu - 1 || v === f.nv - 1 ? '#5c3a1e' : Math.abs(u - 9) + Math.abs(v - 7) < 5 && (u === 9 || v === 7) ? '#fde68a' : '#8b5a2b'));
  stake(w - 1.6, d - 1.6);
  rope(0, d - 1, w, 0.6);
  rope(w - 1, 0, 0.6, d);
  return { sprite: m.sprite('#1b1917'), height: 8, windows: [], flags: [], chimney: null };
}

const DRAW: Record<BuildingId, (level: number, on: boolean) => BuildingArt> = { training: armory, library, kitchen, forge, alchemy, carpentry, mansion, maze };
const cache = new Map<string, BuildingArt>();

/** Prédio pronto em volume. Só é redesenhado quando muda o nível (e com ele o estágio), a luz das janelas ou a Forja abre. */
export function buildingArt(id: BuildingId, level: number, on: boolean, open = true, theme: IslandTheme = 'livre'): BuildingArt {
  const ruins = id === 'forge' && !open;
  const key = `${theme}|${ruins ? 'ruinas' : `${id}|${stageOf(level)}|${level}|${on}`}`;
  let art = cache.get(key);
  if (!art) cache.set(key, (art = inTheme(theme, () => (ruins ? forgeRuins() : level < 1 ? lot(id) : DRAW[id](level, on)))));
  return art;
}
