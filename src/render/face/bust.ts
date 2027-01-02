import type { HeroClass } from '../../types';
import { set, type Grid } from '../pixel';
import type { Expression } from './expression';
import type { Face } from './traits';

/**
 * Rosto próprio do busto 48×48. Letras novas: 1 segunda íris, 2 marca de origem, 3 suor, 4 sangue.
 * O rosto fica entre y 8 e 31, com os olhos em 19–22.
 */
const CX = 23.5;
const SKIN = 'Ssi';
const rows = (g: Grid, x: number, y: number, lines: string[]) => lines.forEach((l, j) => [...l].forEach((c, i) => c !== '.' && set(g, x + i, y + j, c)));
const flip = (lines: string[]) => lines.map((l) => [...l].reverse().join(''));
const onto = (g: Grid, x: number, y: number, c: string, over: string) => over.includes(g[y]?.[x] ?? '?') && set(g, x, y, c);

/** Meia largura do rosto em cada linha, por formato. */
export function faceHalf(y: number, shape: Face['shape']): number {
  const chin = { fino: 32, angular: 32, quadrado: 31, jovem: 30, marcado: 31 }[shape];
  const w = { fino: 9, angular: 10, quadrado: 10.4, jovem: 10.2, marcado: 9.8 }[shape];
  if (y < 8 || y > chin) return 0;
  if (y < 18) return w * Math.sqrt(Math.max(0, 1 - ((18 - y) / 10.6) ** 2));
  if (shape === 'quadrado') return y < 27 ? w : w - Math.pow((y - 27) / 4, 2) * 4.2;
  if (shape === 'angular') return y < 23 ? w : w - (y - 23) * 0.74;
  if (shape === 'fino') return y < 23 ? w : w - Math.pow((y - 23) / 9, 1.35) * 6.2;
  if (shape === 'jovem') return y < 25 ? w : w - Math.pow((y - 25) / 5, 2) * 5;
  return y < 24 ? w : w - Math.pow((y - 24) / 7, 1.5) * 5;
}

const EYE: Record<Face['eyes'], [number, string[]]> = {
  determinado: [19, ['EEEEE', 'EeIIe', 'eIEIe', '.III.']],
  frio: [20, ['EEEEE', 'eIEIe', '.sss.']],
  cansado: [19, ['.sss.', 'EEEEE', 'eIEIe', '.III.', 'sssss', '.sss.']],
  arregalado: [18, ['EEEEE', 'eeeee', 'eIIIe', 'eIEIe', '.eee.']],
};

function eyes(g: Grid, f: Face, ex: Expression, blink: boolean) {
  let [y, left] = EYE[f.eyes];
  let right = flip(left);
  let ry = y;
  if (ex === 'panico') {
    [y, left] = [17, ['EEEEE', 'eeeee', 'eeIee', 'eeEee', 'eeeee', '.EEE.']];
    [ry, right] = [y, left];
  } else if (ex === 'ferido') {
    [y, left] = [20, ['EEEEE', 'eIEIe', '.QQQ.']];
    [ry, right] = [20, ['.sss.', 'EEEEE', '.QQQ.']];
  } else if (ex === 'determinado') {
    [y, left] = [18, ['EE...', 'EEEE.', 'eEEEE', 'eIEIe', '.III.']];
    [ry, right] = [y, flip(left)];
  }
  if (blink) [y, ry, left, right] = [20, 20, ['.sss.', 'EEEEE', '.sss.'], ['.sss.', 'EEEEE', '.sss.']];
  rows(g, 16, y, left);
  rows(g, 27, ry, f.iris2 === null ? right : right.map((r) => r.replace(/I/g, '1')));

  // sobrancelhas: de fora para dentro
  const [lift, tiltL, tiltR, thick] = ex === 'panico' ? [-3, -3, -3, 1] : ex === 'determinado' ? [0, 3, 3, 2] : ex === 'ferido' ? [0, 2, -2, f.browThick] : [f.eyes === 'arregalado' ? -2 : 0, f.brow, f.brow, f.browThick];
  for (let i = 0; i < 6; i++) for (let k = 0; k < thick; k++) {
    set(g, 15 + i, Math.round(16 + lift - tiltL / 2 + (tiltL * i) / 5) + k, 'j');
    set(g, 32 - i, Math.round(16 + lift - tiltR / 2 + (tiltR * i) / 5) + k, 'j');
  }
}

const NOSE = [['.i..', '.iS.', 'iSss', '.ss.'], ['.i..', '.is.', '.is.', '.sss'], ['.ii.', '.iSs', 'iiSs', 'ssss'], ['....', '.i..', '.iS.', '.ss.']];
const MOUTH = [['mmmmmm', '.ssss.'], ['.mmmm.', '..ss..'], ['m....m', '.mmmm.', '..ss..'], ['....mm', 'mmmm..', '.ss...']];

/** Cabeça inteira, com barba, sardas e marca de origem; o cabelo vem depois. */
export function bustHead(g: Grid, f: Face, ex: Expression, blink: boolean) {
  for (const [x0, light] of [[12, true], [33, false]] as const) rows(g, x0, 20, light ? ['.S', 'iS', 'Ss', 'Ss', '.s'] : ['.s.', '.ss', '.ss', '.ss', '.s.']);
  for (let y = 8; y < 33; y++) {
    const h = faceHalf(y, f.shape);
    for (let x = 0; h && x < 48; x++) {
      const dx = x - CX;
      if (Math.abs(dx) > h) continue;
      const edge = dx > h - 3 || !faceHalf(y + 1, f.shape) || (y > 26 && dx > 2.5 && dx > h - 4);
      const lit = dx < -h * 0.3 && dx > -h + 1 && ((y > 13 && y < 18) || (y > 22 && y < 27));
      // maçãs fundas nos rostos angulares e marcados
      const hollow = (f.shape === 'angular' || f.shape === 'marcado') && y > 24 && y < 29 && Math.abs(dx) > h - 3.2 && Math.abs(dx) < h - 0.6;
      set(g, x, y, edge || hollow ? 's' : lit ? 'i' : 'S');
    }
  }
  if (f.shape === 'marcado') for (const [x, y] of [[20, 26], [19, 27], [27, 26], [28, 27], [23, 30], [24, 30]]) set(g, x, y, 's');
  if (f.freckles) for (let i = 0; i < 9; i++) {
    const n = (f.grain >> i) & 7;
    onto(g, (i % 2 ? 27 : 15) + ((i * 2 + n) % 6), 24 + ((i + n) % 3), 'Q', SKIN);
  }
  eyes(g, f, ex, blink);
  rows(g, 22, 23, NOSE[f.nose]);
  if (ex === 'panico') rows(g, 21, 27, ['.mmmm.', 'mEEEEm', 'mEEEEm', '.mmmm.']);
  else if (ex === 'ferido') rows(g, 20, 27, ['.....mm', 'meEeEm.', 'mm.....']);
  else if (ex === 'determinado') rows(g, 20, 28, ['mmmmmmmm', 'm.ssss.m']);
  else rows(g, 21, 28 - (f.mouth === 2 ? 1 : 0), MOUTH[f.mouth]);
  beard(g, f);
  if (f.mark !== null) {
    const x = f.side > 0 ? 28 : 15;
    rows(g, x, 23, [['2...', '.2..', '..2.', '...2'], ['.22.', '2..2', '.22.'], ['2.2.2', '.2.2.'], ['.2..', '222.', '.2..', '.2..']][f.mark]);
  }
}

function beard(g: Grid, f: Face) {
  if (!f.beard) return;
  for (let y = 24; y < 34; y++) for (let x = 12; x < 36; x++) {
    const dx = Math.abs(x - CX);
    const h = faceHalf(Math.min(y, 31), f.shape);
    const lip = dx < 3.6 && y >= 27 && y <= 29;
    const on = f.beard === 'bigode' ? (y === 26 && dx < 4) || (y === 27 && dx > 2.5 && dx < 5.5)
      : f.beard === 'cavanhaque' ? y > 29 && dx < 3.6 - (y - 30) * 0.5
        : !lip && dx < h && (dx > h - 3.4 - (y - 24) * 0.5 || y > 29 || (y === 26 && dx < 4));
    if (on) onto(g, x, y, (x + y * 2) % 4 === 0 ? 'j' : x > CX + 4 ? 'j' : 'H', SKIN + 'Qm.');
  }
}

/** Mechas atrás da cabeça. */
export function bustHairBack(g: Grid, f: Face, sway: number) {
  const paint = (x: number, y: number, k: number) => set(g, x, y, k > 0.5 ? 'j' : k < -0.4 ? 'h' : (x + y) % 5 === 0 ? 'j' : 'H');
  if (f.hair === 'longo') {
    for (let y = 12; y < 46; y++) {
      const wave = Math.sin(y * 0.34 + f.grain) * 1.2 + (y > 30 ? sway * f.side : 0);
      const w = 13.5 + Math.min(2.5, Math.max(0, y - 26) * 0.16) - Math.max(0, y - 41);
      for (let x = 0; x < 48; x++) if (Math.abs(x - CX - wave) <= w) paint(x, y, (x - CX - wave) / w);
    }
  } else if (f.hair === 'rabo') {
    for (let y = 5; y < 44; y++) {
      const k = (y - 5) / 39;
      const c = CX + f.side * (11 + Math.sin(k * 2.7) * 6.5) + (y > 22 ? sway : 0);
      const w = 1.5 + Math.sin(Math.min(1, k * 1.1) * Math.PI) * 3.4;
      for (let x = 0; x < 48; x++) if (Math.abs(x - c) <= w) paint(x, y, (x - c) / w);
    }
    rows(g, f.side > 0 ? 33 : 11, 8, ['.AA', 'AAA', 'AA.']);
  } else if (f.hair === 'coque') {
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y < 30) paint(Math.round(CX + f.side * 9) + x, 5 + y, (x + y) / 7);
  }
}

/** Camadas da frente: franja, trança, espetado, laterais raspadas e as pontas de nascença. */
export function bustHairFront(g: Grid, f: Face, sway: number) {
  const s = f.side;
  // pontas da franja: cada herói tem as suas
  for (let i = 0; i < 10; i++) if ((f.grain >> i) & 1) {
    const x = 15 + i * 2;
    let y = 16;
    while (y > 6 && !'Hhj'.includes(g[y][x])) y--;
    if (y > 6 && y < 16) { set(g, x, y + 1, 'H'); set(g, x + 1, y + 1, 'j'); if ((f.grain >> (i + 9)) & 1) set(g, x, y + 2, 'j'); }
  }
  if (f.hair === 'franja') {
    for (let i = 0; i < 15; i++) {
      const w = 7 - i * 0.42;
      for (let k = 0; k < w; k++) set(g, Math.round(CX + s * (1 + i * 0.62 + k) + (i > 9 ? sway : 0)), 8 + i, k === 0 ? 'h' : k >= w - 2 || (k + i) % 4 === 0 ? 'j' : 'H');
    }
  } else if (f.hair === 'espetado') {
    for (let i = 0; i < 6; i++) {
      const a = -2.75 + i * 0.47 + (((f.grain >> i) & 3) - 1.5) * 0.06;
      const len = 7 + ((f.grain >> (i * 2)) & 3);
      for (let d = 0; d <= len; d += 0.5) for (let k = -4; k <= 4; k++) {
        if (Math.abs(k) > 4.4 * (1 - d / len)) continue;
        set(g, Math.round(CX + Math.cos(a) * (10 + d) - Math.sin(a) * k), Math.round(15 + Math.sin(a) * (10 + d) + Math.cos(a) * k), k > 1 ? 'j' : k < 0 && d > 2 ? 'h' : 'H');
      }
    }
  } else if (f.hair === 'tranca') {
    const x = Math.round(CX - s * 11);
    for (let y = 22; y < 45; y++) {
      const seg = (y - 22) % 5;
      const w = y > 42 ? 1 : seg === 4 ? 1 : 2;
      for (let k = -w; k <= w; k++) set(g, x + k + (y > 32 ? sway : 0), y, y === 41 ? 'A' : (seg + k + 5) % 3 === 0 ? 'j' : k < 0 ? 'h' : 'H');
    }
  } else if (f.hair === 'raspado') {
    for (let y = 9; y < 23; y++) for (let x = 10; x < 38; x++) if (Math.abs(x - CX) > 8 && 'Hhj'.includes(g[y][x])) set(g, x, y, (x + y) % 2 ? 's' : 'j');
  }
}

/** Por cima de tudo: bandana, tapa-olho, brinco, suor e sangue. */
export function bustExtras(g: Grid, f: Face, ex: Expression, cls: HeroClass) {
  if (f.wear === 'bandana' && cls !== 'arqueiro') {
    for (let y = 9; y < 13; y++) for (let x = 11; x < 37; x++) if (SKIN.includes(g[y][x]) || 'Hhj'.includes(g[y][x])) set(g, x, y, y === 12 ? 'u' : y === 9 ? 'a' : 'A');
    rows(g, f.side > 0 ? 36 : 7, 11, f.side > 0 ? ['AAA.', '.uAA', 'A.uA', 'uA..'] : ['.AAA', 'AAu.', 'Au.A', '..Au']);
  } else if (f.wear === 'tapa_olho') {
    for (let i = 0; i < 24; i++) { const y = Math.round(f.side > 0 ? 12 + i * 0.42 : 21 - i * 0.42); if (g[y][13 + i] !== '.') set(g, 13 + i, y, 'q'); }
    rows(g, f.side > 0 ? 26 : 15, 18, ['qqqqqqq', 'qqqqqqq', 'qLqqqqq', 'qqqqqqq', '.qqqqq.', '..qqq..']);
  }
  if (f.earring) rows(g, f.earring === 'esquerdo' ? 12 : 34, 25, ['G', 'G', f.grain & 1 ? 'A' : 'G']);
  if (ex === 'panico') { rows(g, 13, 14, ['.3', '33', '33', '.3']); rows(g, 33, 17, ['3.', '33', '3.']); }
  if (ex === 'ferido') { rows(g, 29, 11, ['44..', '.44.', '..4.', '..44', '...4', '...4']); rows(g, 20, 29, ['4', '4', '4']); set(g, 30, 25, '4'); }
}
