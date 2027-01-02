import type { Appearance, HeroClass, ScarKind } from '../../types';
import { bustExtras, bustHairBack, bustHairFront, bustHead } from '../face/bust';
import { faceOf } from '../face/traits';
import type { Gear } from '../heroSprite';
import { set, type Grid } from '../pixel';
import { HERO_LETTERS, isForgedLook } from './heroGrid';

/**
 * Busto 48×48 do herói (cabeça e ombros) como grade de letras, sem DOM.
 * Ordem das camadas: arma e cabelo de trás, corpo, pescoço, cabeça, rosto, cabelo, cicatrizes.
 */
export const PORTRAIT_SIZE = 48;
/** Além das letras do boneco: i pele clara, j cabelo escuro, I íris, m boca. */
export const PORTRAIT_LETTERS = HERO_LETTERS + 'ijIm';

/** Quadro = respiração (0–1) + 2 × mecha (0–1) + 4 × piscar (0–1). */
export const PORTRAIT_FRAMES = 8;
export const portraitFrame = (breath: boolean, sway: boolean, blink: boolean) => (breath ? 1 : 0) + (sway ? 2 : 0) + (blink ? 4 : 0);

const CX = 23.5;
const CHIN = 31;

/** Meia largura do rosto na linha y. */
function faceHalf(y: number): number {
  if (y < 8 || y > CHIN) return 0;
  if (y < 18) return 10 * Math.sqrt(Math.max(0, 1 - ((18 - y) / 10.6) ** 2));
  if (y < 24) return 10;
  return 10 - Math.pow((y - 24) / 7, 1.7) * 5.6;
}

function each(g: Grid, f: (x: number, y: number, cur: string) => string | null | undefined | false) {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) {
    const c = f(x, y, g[y][x]);
    if (c) g[y][x] = c;
  }
}
const rows = (g: Grid, x: number, y: number, lines: string[]) => lines.forEach((l, j) => [...l].forEach((c, i) => c !== '.' && set(g, x + i, y + j, c)));

/** Traço grosso com o lado direito mais escuro. */
function bar(g: Grid, x0: number, y0: number, x1: number, y1: number, w: number, c: string, dark = c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
  for (let i = 0; i <= n; i++) for (let k = 0; k < w; k++) set(g, Math.round(x0 + ((x1 - x0) * i) / n) + k, Math.round(y0 + ((y1 - y0) * i) / n), k >= w - 1 && w > 1 ? dark : c);
}
const disc = (g: Grid, cx: number, cy: number, rx: number, ry: number, f: (nx: number, ny: number) => string | null) =>
  each(g, (x, y) => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1 ? f(nx, ny) : null;
  });

// ------------------------------------------------------------------ arma no ombro

function weapon(g: Grid, cls: HeroClass, forged: boolean) {
  const [w, v, gd, k] = forged ? ['w', 'v', 'g', 'k'] : ['W', 'V', 'G', 'K'];
  if (cls === 'guerreiro') {
    bar(g, 39, 30, 43, 6, 3, w, v);
    set(g, 44, 4, w);
    set(g, 44, 5, w);
    bar(g, 40, 27, 43, 9, 1, 'e');
    bar(g, 34, 29, 44, 31, 2, gd);
    bar(g, 37, 32, 36, 38, 2, k);
    if (forged) for (const y of [12, 17, 22]) set(g, 42 - Math.round((y - 12) / 6), y, gd);
  } else if (cls === 'mago') {
    bar(g, 40, 15, 40, 47, 2, k);
    disc(g, 40.5, 9.5, 4.6, 4.6, (x, y) => (forged ? (x * x + y * y > 0.55 ? gd : x < 0 && y < 0 ? 'e' : w) : x + y < -0.5 ? 'e' : x + y > 0.6 ? 'D' : 'A'));
    rows(g, 36, 13, [gd + '........' + gd, gd + gd + '......' + gd + gd, '.' + gd + gd + gd + gd + gd + gd + gd + gd + '.']);
  } else if (cls === 'arqueiro') {
    for (let y = 5; y <= 45; y++) {
      const x = Math.round(45 - (((y - 25) / 20) ** 2) * 8);
      set(g, x, y, k);
      set(g, x - 1, y, y < 8 || y > 42 ? gd : k);
      if (forged && Math.abs(y - 25) < 4) set(g, x, y, gd);
      set(g, 36, y, w);
    }
  } else if (cls === 'escudeiro') {
    disc(g, 38, 31, 9, 11, (x, y) => (x * x + y * y > 0.72 ? (forged ? gd : x > 0 ? 'V' : 'W') : Math.abs(x) < 0.14 || Math.abs(y + 0.2) < 0.12 ? gd : forged ? (x > 0.2 ? v : w) : x > 0.3 ? 'D' : 'A'));
  } else {
    for (const [x0, x1] of [[38, 44], [9, 3]]) {
      bar(g, x0, 36, x1, 24, 2, k);
      bar(g, x1 - 1, 27, x1 + 3, 29, 1, gd);
      rows(g, x1 - 1, 21, [w + w + v, w + 'e' + v, w + v + v]);
    }
  }
}

// ------------------------------------------------------------------ corpo

function pauldron(g: Grid, x: number, y: number, m: [light: string, mid: string, dark: string], trim: string) {
  disc(g, x, y, 8.5, 7, (nx, ny) => (nx * nx + ny * ny > 0.78 && ny > -0.3 ? trim : nx + ny < -0.75 ? m[0] : nx + ny > 0.55 ? m[2] : m[1]));
  for (const dx of [-3, 3]) set(g, x + dx, y + 1, m[2]);
}

function body(g: Grid, cls: HeroClass, gear: Gear | undefined, up: number) {
  const dark = cls === 'assassino';
  const [lt, mid, sh, dp] = dark ? ['C', 'D', 'd', 'd'] : ['c', 'C', 'D', 'd'];
  const half = (y: number) => Math.min(20, 6.5 + Math.sqrt(Math.max(0, y - 34 + up)) * 5.2);
  // pescoço, com a sombra do queixo
  for (let y = 28; y < 40; y++) for (let x = 19; x <= 28; x++) set(g, x, y, y < 34 || x > 25 ? 's' : x < 21 ? 'i' : 'S');
  each(g, (x, y) => {
    if (y < 35 - up) return null;
    const dx = x - CX;
    const h = half(y);
    if (Math.abs(dx) > h) return null;
    // decote em V
    if (y < 40 - up && Math.abs(dx) < (40 - up - y) * 0.9 && cls !== 'escudeiro') return null;
    if (dx > h - 3) return dp;
    if (dx > 8 || (y > 43 && dx > 3)) return sh;
    return dx < -h + 4 || (dx < -9 && y < 40) ? lt : mid;
  });
  const y = 40 - up;
  if (cls === 'guerreiro') {
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) set(g, Math.round(CX + s * (i + 0.5)), y - 5 + 5 - i + k, 'A');
    bar(g, 14, y + 2, 32, y + 7, 3, 'L', 'B');
    rows(g, 22, y + 3, ['GGG', 'GeG', 'GGG']);
    pauldron(g, 7, y + 2, ['e', 'W', 'V'], 'A');
    pauldron(g, 40, y + 2, ['W', 'V', 'V'], 'A');
  } else if (cls === 'escudeiro') {
    each(g, (x, yy, c) => (yy >= y && Math.abs(x - CX) < 11 && c !== '.' ? (x < CX - 6 ? 'e' : x > CX + 5 ? 'V' : 'W') : null));
    for (let k = 0; k < 9; k++) { set(g, 23, y + k, 'A'); set(g, 24, y + k, 'A'); }
    for (let x = 18; x < 30; x++) { set(g, x, y + 3, 'A'); }
    // gorjal
    for (let j = 0; j < 6; j++) for (let x = 16 - j; x <= 31 + j; x++) set(g, x, y - 6 + j, j === 5 ? 'G' : x < 19 ? 'e' : x > 27 ? 'V' : 'W');
    pauldron(g, 7, y + 3, ['e', 'W', 'V'], 'G');
    pauldron(g, 40, y + 3, ['W', 'V', 'V'], 'G');
  } else if (cls === 'mago') {
    // gola alta aberta
    for (let j = 0; j < 12; j++) {
      const inner = 6 - Math.max(0, j - 5) * 0.9;
      const outer = 11.5 - j * 0.15;
      for (let x = 0; x < 48; x++) {
        const d = Math.abs(x - CX);
        if (d <= outer && d >= inner) set(g, x, y - 12 + j, d > outer - 1.1 || j === 0 ? 'G' : x < CX ? 'C' : 'D');
      }
    }
    for (let j = 1; j < 8; j++) for (const x of [23, 24]) set(g, x, y + j, 'G');
    rows(g, 21, y - 2, ['.GGGG.', 'GAeAAG', 'GAAAAG', '.GGGG.']);
    for (let i = 0; i < 12; i += 3) for (const s of [-1, 1]) set(g, Math.round(CX + s * (8 + i)), y + 5 - Math.floor(i / 6), 'A');
  } else if (cls === 'arqueiro') {
    for (let j = 0; j < 5; j++) for (let x = 15 - j; x <= 32 + j; x++) if (Math.abs(x - CX) > 5 - j * 0.9) set(g, x, y - 5 + j, j === 4 ? 'd' : x < 20 ? 'C' : 'D');
    bar(g, 12, y, 33, y + 8, 4, 'L', 'B');
    for (const t of [3, 9, 15]) set(g, 13 + t, y + Math.round((t / 21) * 8), 'G');
    rows(g, 22, y - 1, ['GG', 'GA']);
  } else {
    // cachecol que cobre o queixo
    for (let j = 0; j < 10; j++) {
      const h = 8 + Math.min(j, 5) * 0.9;
      for (let x = 0; x < 48; x++) if (Math.abs(x - CX) <= h) set(g, x, y - 11 + j, j === 0 || (x + j * 2) % 9 === 0 ? 'D' : x > CX + 5 ? 'D' : j % 4 === 3 ? 'D' : 'A');
    }
    rows(g, 29, y - 3, ['AAAD', '.AAD', '.AAAD', '..AAD', '..AAD', '..ADD', '...AD']);
    bar(g, 8, y + 3, 24, y + 8, 2, 'L', 'B');
  }
  if (gear?.armor === 'placas' && cls !== 'escudeiro') {
    pauldron(g, 7, y + 2, ['e', 'P', 'V'], 'V');
    pauldron(g, 40, y + 2, ['P', 'V', 'V'], 'V');
  } else if (gear?.armor === 'manto') {
    // runas de cristal na borda dos ombros
    for (const [x, yy] of [[6, 2], [9, 0], [12, -1], [35, -1], [38, 0], [41, 2]]) { set(g, x, y + yy, 'e'); set(g, x, y + yy + 1, 'c'); }
  }
}

// ------------------------------------------------------------------ rosto

function head(g: Grid, blink: boolean) {
  for (const [x0, light] of [[12, true], [33, false]] as const) rows(g, x0, 20, light ? ['.S', 'iS', 'Ss', 'Ss', '.s'].map((r) => r + '.') : ['.s.', '.ss', '.ss', '.ss', '.s.']);
  each(g, (x, y) => {
    const h = faceHalf(y);
    const dx = x - CX;
    if (!h || Math.abs(dx) > h) return null;
    if (dx > h - 3 || y > CHIN - 1 || (y > 26 && dx > 2.5 && dx > h - 4)) return 's';
    // luz da esquerda: testa e maçã do rosto
    if (dx < -h * 0.3 && dx > -h + 1 && ((y > 13 && y < 18) || (y > 22 && y < 27))) return 'i';
    return 'S';
  });
  for (const [x, dir] of [[16, 1], [27, -1]] as const) {
    rows(g, x, 16, dir === 1 ? ['jjjj.', '..jjj'] : ['.jjjj', 'jjj..']);
    rows(g, x, 19, blink ? ['.sss.', '.sss.', 'EEEEE', '.sss.'] : ['EEEEE', 'EeIIe', 'eIEIe', '.III.']);
  }
  rows(g, 22, 23, ['.i..', '.iS.', 'iSss', '.ss.']);
  rows(g, 21, 28, ['mmmmmm', '.ssss.']);
}

// ------------------------------------------------------------------ cabelo

/** Até onde o cabelo desce na coluna `dx`, por estilo. */
const HAIRLINE: ((dx: number) => number)[] = [
  (dx) => (Math.abs(dx) > 9 ? 20 : 13 + (Math.abs(Math.round(dx * 2)) % 5 < 2 ? 2 : 0)),
  (dx) => (Math.abs(dx) > 9 ? 19 : 12 + ((Math.round(dx) + 30) % 5) * 1.2),
  (dx) => (Math.abs(dx) > 9 ? 30 : 10 + Math.abs(dx) * 0.75),
  (dx) => (dx > 9 ? 18 : dx > 5 ? 11 : 11.5 + (5 - dx) * 0.62),
  (dx) => (Math.abs(dx) > 9.5 ? 16 : 11),
  (dx) => (Math.abs(dx) > 9 ? 17 : 11 + (dx < -2 ? Math.abs(dx + 2) * 0.35 : 0)),
];

function hairBack(g: Grid, style: number, sway: number) {
  if (style === 2) {
    for (let y = 14; y < 45; y++) {
      const s = y > 32 ? sway : 0;
      const w = y > 40 ? 11 - (y - 40) : 14 - (y > 30 ? 1 : 0);
      for (let x = 0; x < 48; x++) {
        const dx = x - s - CX;
        if (Math.abs(dx) <= w) set(g, x, y, (x - s + (y >> 3)) % 4 === 0 ? 'j' : dx < -10 && y < 34 ? 'h' : dx > 9 ? 'j' : 'H');
      }
    }
  } else if (style === 5) {
    // rabo de cavalo caindo pela esquerda
    for (let y = 8; y < 42; y++) {
      const k = (y - 8) / 34;
      const c = 11 - Math.sin(k * 2.6) * 5.5 + (y > 24 ? sway : 0);
      const w = 1.5 + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 3;
      for (let x = 0; x < 24; x++) if (Math.abs(x - c) <= w) set(g, x, y, x - c > w * 0.45 ? 'j' : x - c < -w * 0.2 && y < 30 ? 'h' : 'H');
    }
    rows(g, 11, 9, ['.AA', 'AAA', 'AA.']);
  }
}

function hairFront(g: Grid, style: number, sway: number) {
  const buzz = style === 4;
  const [rx, ry] = buzz ? [11, 11.5] : [12.6, 13.4];
  const line = HAIRLINE[style];
  if (style === 1) {
    // mechas espetadas
    for (const [x0, y0, x1, y1] of [[14, 12, 7, 6], [17, 8, 12, 0], [22, 7, 21, -1], [27, 7, 31, 0], [31, 9, 39, 5], [34, 14, 40, 12], [13, 16, 7, 14]]) {
      for (let i = 0; i <= 16; i++) {
        const w = Math.max(1, Math.round(5 * (1 - i / 16)));
        for (let k = -w; k <= w; k++) set(g, Math.round(x0 + ((x1 - x0) * i) / 16 + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? 0 : k * 0.6)), Math.round(y0 + ((y1 - y0) * i) / 16 + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? k * 0.6 : 0)), k > w * 0.4 ? 'j' : k < 0 && i > 5 ? 'h' : 'H');
      }
    }
  }
  each(g, (x, y) => {
    const dx = x - CX;
    const d = (dx / rx) ** 2 + ((y - 16.5) / ry) ** 2;
    const limit = line(dx);
    const inside = d <= 1 || (y > 16 && y <= limit && Math.abs(dx) <= rx - 0.5 && Math.abs(dx) > 9);
    if (!inside || y > limit) return null;
    if (buzz) return (x + y) % 3 === 0 || dx > 6 ? 'j' : dx < -2 && y < 9 ? 'h' : 'H';
    if (dx > 8 || y > limit - 1) return 'j';
    // faixa de brilho e fios
    const band = d > 0.42 && d < 0.66 && y < 13;
    if (band && dx < 4 && dx > -10 && (x * 3) % 7 !== 0) return 'h';
    if ((x + Math.round(dx * 0.2 * (y - 5))) % 5 === 0 && y > 7) return 'j';
    return 'H';
  });
  // mecha solta que balança
  const s = sway;
  if (style === 0) rows(g, 27 + s, 13, ['HHH', 'hHj', '.Hj', '.Hj', '..j']);
  else if (style === 1) rows(g, 21 + s, 13, ['hHH', 'hHj', '.Hj', '.H.', '.j.']);
  else if (style === 2) { rows(g, 13 + s, 21, ['hHj', 'hHj', 'hHj', 'HHj', 'HHj', '.Hj', '.Hj', '.H.']); rows(g, 32 + s, 21, ['Hjj', 'Hjj', 'Hjj', 'Hj.', 'Hj.', 'Hj.', '.j.']); }
  else if (style === 3) rows(g, 13 + s, 20, ['HHHHHj', 'hHHHj.', 'hHHj..', 'HHj...', '.Hj...', '.j....']);
  else if (style === 4) rows(g, 24 + s, 3, ['.H', 'H.', 'HH']);
  else rows(g, 32 + s, 14, ['HHj', '.Hj', '.Hj', '.Hj', '.Hj', '..j', '..j']);
}

// ------------------------------------------------------------------ marcas

const SKIN = 'Ssi';
const HAIRS = 'Hhj';

function drawScars(g: Grid, scars: ScarKind[], up: number) {
  const onto = (x: number, y: number, c: string, over: string) => over.includes(g[y]?.[x] ?? '.') && g[y][x] !== '.' && set(g, x, y, c);
  for (const k of scars) {
    if (k === 'corte_rosto') {
      // risco claro com a borda avermelhada, da sobrancelha à bochecha
      for (let i = 0; i < 14; i++) {
        const x = 26 + Math.round(i * 0.5);
        onto(x + 1, 15 + i, 'm', SKIN);
        onto(x, 15 + i, 'r', SKIN + 'jm');
      }
    } else if (k === 'olho') {
      for (let i = 0; i < 24; i++) { const x = 13 + i; const y = Math.round(21 - i * 0.42); if (g[y][x] !== '.') set(g, x, y, 'q'); }
      rows(g, 15, 18, ['qqqqqqq', 'qqqqqqq', 'qLqqqqq', 'qqqqqqq', '.qqqqq.', '..qqq..']);
    } else if (k === 'queimadura') {
      for (let y = 22; y < 31; y++) for (let x = 25; x < 35; x++) {
        const d = Math.hypot((x - 31) / 4.6, (y - 26.5) / 4.4);
        if (d < 1 - ((x * 5 + y * 3) % 4) * 0.08) onto(x, y, d < 0.45 && (x + y) % 3 === 0 ? 'm' : 'Q', SKIN);
      }
    } else if (k === 'braco') {
      for (let y = 42 - up; y < 47 - up; y++) for (let x = 0; x < 13; x++) if (g[y][x] !== '.') set(g, x, y, (y + Math.floor(x / 4)) % 3 === 0 ? 'V' : 'z');
      rows(g, 6, 43 - up, ['QQ', '.Q']);
    } else {
      for (let y = 0; y < 24; y++) for (let k2 = 0; k2 < 3; k2++) onto(Math.round(20 - (y - 4) * 0.25) + k2, y, k2 === 2 ? 'V' : 'z', HAIRS);
    }
  }
}

export function buildPortraitGrid(a: Appearance, cls: HeroClass, gear: Gear | undefined, frame: number, scars: ScarKind[] = []): Grid {
  const g: Grid = Array.from({ length: PORTRAIT_SIZE }, () => Array<string>(PORTRAIT_SIZE).fill('.'));
  const up = frame & 1;
  const sway = frame & 2 ? 1 : 0;
  const style = ((a.hairStyle % 6) + 6) % 6;
  const own = gear?.id ? faceOf(gear.id) : null;
  const ex = gear?.expr ?? 'normal';
  const tier = gear?.tier ?? -1;
  const drawHead = () => (own ? bustHead(g, own, ex, !!(frame & 4)) : head(g, !!(frame & 4)));
  weapon(g, cls, isForgedLook(cls, gear?.weapon) || tier >= 0);
  if (tier === 0 && cls === 'guerreiro') for (const [x, y] of [[43, 9], [42, 15], [41, 16], [42, 22]]) set(g, x, y, '.');
  hairBack(g, style, sway);
  if (own) bustHairBack(g, own, sway);
  body(g, cls, gear, up);
  if (cls === 'assassino') {
    // a cabeça fica entre o pescoço e o cachecol
    const scarf = g.map((r) => r.slice());
    drawHead();
    each(g, (x, y) => (y >= 29 - up && 'AD'.includes(scarf[y][x]) ? scarf[y][x] : null));
  } else drawHead();
  if (cls === 'arqueiro') each(g, (_x, y, c) => (SKIN.includes(c) && (y === 13 || y === 14) ? (y === 13 ? 'A' : 'D') : null));
  hairFront(g, style, sway);
  if (own) bustHairFront(g, own, sway);
  if (cls === 'arqueiro' && style === 4) for (let x = 14; x < 34; x++) set(g, x, 13, 'A');
  if (own) bustExtras(g, own, ex, cls);
  drawScars(g, scars, up);
  return g;
}
