import type { BossKind, MonsterKind } from '../../data/monsters';
import type { Grid } from '../pixel';
import { set } from '../pixel';

/**
 * Monstros e chefes como grades de letras, sem DOM. Cada criatura é montada com formas sombreadas e olha
 * para a direita. O desenho é descrito em 24×24 (chefes, 32×32); o pincel redesenha as mesmas formas em
 * 32×32 (chefes, 48×48) com curvas e brilhos na resolução nova, não uma ampliação de pixels.
 */
export type MonsterAnim = 'idle' | 'attack' | 'hurt';
export const MONSTER_FRAMES: Record<MonsterAnim, number> = { idle: 2, attack: 2, hurt: 1 };

/**
 * M/l/m/n corpo (normal, claro, escuro, muito escuro), W/w branco, G/g dourado, C/c cristal, R/r vermelho,
 * A/a arcano, L/K couro e madeira, Y olho brilhante, k preto, O contorno.
 */
export const MONSTER_LETTERS = 'MlmnWwGgCcRrAaLKYkO.';

export const CHAPTER_BOSSES = ['sentinela', 'capataz', 'vane', 'arcebispo', 'soberano', 'arquivista', 'reflexo', 'comandante', 'valquiria', 'arquiteto'] as const;
type ChapterBoss = (typeof CHAPTER_BOSSES)[number];
type OldBoss = Exclude<BossKind, ChapterBoss>;

/** Dobra a resolução suavizando as diagonais (EPX): serve para os templates desenhados à mão. */
function epx(rows: string[]): string[] {
  const at = (x: number, y: number) => rows[y]?.[x] ?? '.';
  const w = Math.max(...rows.map((r) => r.length));
  return rows.flatMap((_, y) => {
    let a = '';
    let b = '';
    for (let x = 0; x < w; x++) {
      const [p, up, dn, lf, rt] = [at(x, y), at(x, y - 1), at(x, y + 1), at(x - 1, y), at(x + 1, y)];
      a += (lf === up && lf !== dn && up !== rt ? up : p) + (up === rt && up !== lf && rt !== dn ? rt : p);
      b += (dn === lf && dn !== rt && lf !== up ? lf : p) + (rt === dn && rt !== up && dn !== lf ? dn : p);
    }
    return [a, b];
  });
}

/** Pincel com formas sombreadas (luz vindo de cima e da esquerda). `k` = pixels por unidade do desenho. */
class Brush {
  readonly g: Grid;
  constructor(size: number, private k = 1) {
    this.g = Array.from({ length: size }, () => Array<string>(size).fill('.'));
  }
  /** Borda, em pixels, da unidade `v`. */
  private px(v: number) {
    return Math.floor(v * this.k + 1e-6);
  }
  private mid(v: number) {
    return (v + 0.5) * this.k - 0.5;
  }
  private fill(x0: number, y0: number, x1: number, y1: number, c: string) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(this.g, x, y, c);
  }
  dot(x: number, y: number, c: string) {
    this.rect(x, y, 1, 1, c);
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    const [X, Y, W, H] = [Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)];
    this.fill(this.px(X), this.px(Y), this.px(X + W), this.px(Y + H), c);
  }
  /** Bloco com luz na esquerda/topo e sombra na direita/base. */
  box(x: number, y: number, w: number, h: number, [c, hi, lo]: string) {
    this.rect(x, y, w, h, c);
    const [x0, y0, x1, y1] = [this.px(Math.round(x)), this.px(Math.round(y)), this.px(Math.round(x) + Math.ceil(w)), this.px(Math.round(y) + Math.ceil(h))];
    this.fill(x0, y0, x1, y0 + 1, hi);
    this.fill(x0, y0, x0 + 1, y1, hi);
    this.fill(x1 - 1, y0 + 1, x1, y1, lo);
    this.fill(x0 + 1, y1 - 1, x1 - 1, y1, lo);
  }
  /** Elipse sombreada: `pal` = normal, claro, escuro. */
  ell(ux: number, uy: number, urx: number, ury: number, [c, hi, lo]: string) {
    const [cx, cy, rx, ry] = [this.mid(ux), this.mid(uy), urx * this.k, ury * this.k];
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / (rx + 0.3);
        const ny = (y - cy) / (ry + 0.3);
        if (nx * nx + ny * ny > 1) continue;
        const s = nx * 0.55 + ny * 0.85;
        set(this.g, x, y, s > 0.5 ? lo : s < -0.62 ? hi : c);
      }
    }
  }
  line(ux0: number, uy0: number, ux1: number, uy1: number, c: string, units = 1) {
    // começa no primeiro pixel da unidade, para linhas grossas crescerem sempre para o mesmo lado
    const at = (v: number) => (this.k === 1 ? v : this.mid(v) - (units > 1 ? (this.k - 1) / 2 : 0));
    const [x0, y0, x1, y1] = [at(ux0), at(uy0), at(ux1), at(uy1)];
    const thick = Math.max(1, Math.round(units * this.k));
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let j = 0; j < thick; j++) set(this.g, steep ? x + j : x, steep ? y : y + j, c);
    }
  }
  /** Template desenhado à mão, com `size` unidades por letra. */
  art(x: number, y: number, rows: string[], size = 1) {
    const [x0, y0] = [this.px(Math.round(x)), this.px(Math.round(y))];
    const k = this.k * size;
    if (k === 1) return rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && set(this.g, x0 + i, y0 + j, ch)));
    const fine = epx(epx(rows));
    for (let j = 0; j < Math.round(rows.length * k); j++) {
      const row = fine[Math.floor(((j + 0.5) * 4) / k)];
      for (let i = 0; row && i < Math.round((row.length / 4) * k); i++) {
        const ch = row[Math.floor(((i + 0.5) * 4) / k)];
        if (ch && ch !== '.') set(this.g, x0 + i, y0 + j, ch);
      }
    }
  }
}

type Draw = (b: Brush, f: number, atk: boolean) => void;

// ------------------------------------------------------------------ monstros comuns (24×24)

const MONSTER_DRAW: Record<MonsterKind, Draw> = {
  slime(b, f, atk) {
    const [rx, ry] = atk ? [8, 8.5] : f ? [10, 6] : [9, 7];
    const cy = 22 - ry;
    b.ell(11 + (atk ? 2 : 0), cy, rx, ry, 'Mlm');
    b.rect(4 + (f ? -2 : 0), 21, 15 + (f ? 4 : 0), 2, 'm');
    const x = atk ? 11 : 9;
    for (const dx of [0, 6]) {
      b.rect(x + dx, cy - 2, 2, 3, 'k');
      b.dot(x + dx, cy - 2, 'W');
    }
    if (atk) b.art(x + 2, cy + 2, ['kkkk', 'kRRk', '.kk.']);
    else b.rect(x + 3, cy + 2, 2, 1, 'k');
    b.rect(x - 4, cy - 3, 2, 1, 'W');
    b.dot(x - 5, cy - 2, 'W');
    b.dot(x + 1, cy + 4, 'l');
    b.dot(x + 6, cy + 3, 'l');
  },
  bat(b, f, atk) {
    const y = f ? 10 : 11;
    const up = atk ? -5 : f ? 3 : -4;
    for (const s of [-1, 1]) {
      const c = 11.5;
      for (let i = 0; i < 8; i++) {
        const x = c + s * (4 + i);
        const top = y + (up * i) / 7 - (i > 2 && i < 6 ? 1 : 0);
        const len = 6 - i * 0.5 + (i % 3 === 0 ? 2 : 0);
        b.rect(x, top, 1, len, i % 3 === 0 ? 'm' : 'M');
        b.dot(x, top, 'l');
      }
    }
    b.ell(11.5, y + 1, 4, 5, 'Mlm');
    b.art(8, y - 6, ['m......m', 'mM....Mm', 'mMM..MMm']);
    b.rect(9, y - 1, 2, 2, 'Y');
    b.rect(13, y - 1, 2, 2, 'Y');
    b.dot(10, y, 'k');
    b.dot(14, y, 'k');
    b.art(9, y + 2, atk ? ['kkkkkk', 'WkRRkW', '.kRRk.'] : ['kkkkkk', '.W..W.']);
    b.dot(10, y + 7, 'm');
    b.dot(13, y + 7, 'm');
  },
  goblin(b, f, atk) {
    const y = f ? 1 : 0;
    b.rect(8, 18, 3, 3, 'm');
    b.rect(13, 18, 3, 3, 'm');
    b.rect(7, 21, 4, 2, 'K');
    b.rect(13, 21, 4, 2, 'K');
    b.box(7, 12 + y, 10, 7 - y, 'LKn');
    b.rect(7, 16, 10, 1, 'n');
    b.dot(12, 16, 'G');
    b.line(6, 13 + y, 4, 17 + y, 'M', 2);
    // cabeça com orelhas grandes
    b.art(1, 4 + y, ['ll....', 'MMMl..', '.mMMMM', '...mMM']);
    b.art(17, 4 + y, ['....ll', '..MMMM', 'MMMMm.', 'MMm...']);
    b.ell(11.5, 7 + y, 6, 5, 'Mlm');
    b.art(8, 5 + y, ['nn...nn.', '.YY..YY.', '.Yk..Yk.', '...mm...']);
    b.art(9, 10 + y, atk ? ['WkWkkW', '.kRRk.'] : ['kkkkkk', '.W..W.']);
    if (atk) {
      b.line(16, 13, 19, 13, 'M', 2);
      b.line(19, 14, 23, 9, 'K', 2);
      b.rect(21, 7, 3, 4, 'L');
    } else {
      b.line(17, 13 + y, 19, 16 + y, 'M', 2);
      b.line(20, 17 + y, 21, 10 + y, 'K', 2);
      b.box(19, 6 + y, 4, 5, 'LKn');
      b.dot(20, 8 + y, 'w');
      b.dot(22, 7 + y, 'w');
    }
  },
  skeleton(b, f, atk) {
    const y = f ? 1 : 0;
    b.line(9, 17, 9, 21, 'W', 1);
    b.line(13, 17, 13, 21, 'W', 1);
    b.rect(8, 22, 3, 1, 'w');
    b.rect(13, 22, 3, 1, 'w');
    b.rect(8, 16, 7, 2, 'w');
    b.rect(11, 10 + y, 1, 7 - y, 'w');
    for (const r of [11, 13]) b.rect(8, r + y, 7, 1, 'W');
    b.dot(8, 12 + y, 'w');
    b.dot(14, 12 + y, 'w');
    b.ell(11, 5 + y, 4.5, 4.2, 'WWw');
    b.rect(8, 4 + y, 3, 3, 'k');
    b.rect(12, 4 + y, 3, 3, 'k');
    b.dot(9, 5 + y, 'R');
    b.dot(13, 5 + y, 'R');
    b.dot(11, 7 + y, 'k');
    b.art(8, 8 + y, ['WWWWWWW', '.kWkWk.']);
    // arco
    const ax = atk ? 20 : 19;
    b.line(14, 11 + y, ax - 1, 12 + y, 'W', 1);
    b.line(8, 11 + y, atk ? 13 : 5, atk ? 12 : 15 + y, 'w', 1);
    b.art(ax - 2, 6 + y, ['KK..', '..K.', '...K', '...K', '...K', '...K', '...K', '...K', '...K', '..K.', 'KK..']);
    if (atk) {
      b.line(ax - 2, 7, 14, 12, 'w');
      b.line(14, 12, ax - 2, 16, 'w');
      b.line(14, 12, 22, 12, 'L');
      b.dot(23, 12, 'W');
    } else b.line(ax - 2, 7 + y, ax - 2, 16 + y, 'w');
  },
  spider(b, f, atk) {
    const y = f ? 1 : 0;
    // patas arqueadas: quadril → joelho alto → chão
    const legs: [number, number, number, number, number][] = [[8, 12, 4, 6, 0], [8, 14, 5, 11, 4], [9, 15, 8, 15, 8], [15, 12, 19, 5, 23], [15, 14, 19, 10, 19], [14, 15, 14, 16, 14]];
    legs.forEach(([hx, hy, kx, ky, fx], i) => {
      const reach = atk && i === 3;
      const k = ky + y - ((i + f) % 2);
      b.line(hx, hy + y, kx, k, 'm');
      b.line(kx, k, fx, reach ? 13 : 22, 'm');
      b.dot(kx, k, 'l');
    });
    b.ell(9, 11 + y, 5, 4.5, 'Mlm');
    b.art(7, 9 + y, ['R..R', '.RR.', 'R..R']);
    b.ell(15.5, 13 + y, 3.6, 3.2, 'Mlm');
    b.art(14, 11 + y, ['Y..Y', '.YY.', 'k..k']);
    b.line(15, 16 + y, 15, 18 + y, 'W');
    b.line(17, 16 + y, atk ? 19 : 17, 18 + y, 'W');
  },
  ghost(b, f, atk) {
    const y = f ? 1 : 0;
    b.ell(11.5, 9 + y, 7, 7, 'Mlm');
    for (let x = 5; x <= 18; x++) {
      const hem = 19 + Math.round(Math.sin(x * 1.1 + f * 2) * 2);
      for (let yy = 10 + y; yy <= hem + y; yy++) b.dot(x, yy, x < 7 ? 'l' : x > 15 ? 'm' : 'M');
      b.dot(x, hem + y, 'm');
    }
    const ey = 7 + y;
    b.rect(8, ey, 3, 4, 'k');
    b.rect(13, ey, 3, 4, 'k');
    b.dot(9, ey + 1, 'C');
    b.dot(14, ey + 1, 'C');
    if (atk) b.art(9, ey + 5, ['kkkkkk', 'kkkkkk', '.kkkk.', '..kk..']);
    else b.rect(11, ey + 6, 2, 2, 'k');
    if (atk) {
      b.line(17, 11, 22, 9, 'l', 2);
      b.line(17, 15, 22, 15, 'M', 2);
      b.dot(23, 8, 'l');
      b.dot(23, 17, 'l');
    } else {
      b.line(17, 12 + y, 20, 15 + y, 'M', 2);
      b.line(5, 12 + y, 3, 15 + y, 'l', 2);
    }
  },
};

// ------------------------------------------------------------------ chefes de capítulo (32×32)

/** Pernas, tronco e braços de um humanoide de armadura. Devolve a mão da arma. */
function humanoid(b: Brush, f: number, atk: boolean, o: { leg?: string; torso?: string; arm?: string; boot?: string; w?: number; robe?: string; far?: boolean } = {}) {
  const { leg = 'mMn', torso = 'Mlm', arm = 'Mlm', boot = 'n', w = 12, robe, far = true } = o;
  const x = Math.round(15 - w / 2) - (atk ? 2 : 0);
  const y = f;
  if (far) {
    b.line(x - 1, 14 + y, x - 3, 20 + y, arm[2], 3);
    b.rect(x - 4, 20 + y, 3, 3, 'w');
  }
  if (robe) {
    for (let yy = 21; yy <= 30; yy++) {
      const grow = Math.round((yy - 21) * 0.45);
      for (let xx = x - grow; xx < x + w + grow; xx++) {
        const k = xx - x + grow;
        b.dot(xx + (f && yy > 27 ? 1 : 0), yy, k < 2 ? robe[1] : k > w + 2 * grow - 4 || k % 5 === 4 ? robe[2] : robe[0]);
      }
    }
  } else {
    const s = atk ? 2 : 0;
    b.box(x + 1 - s, 22, 4, 7, leg);
    b.box(x + w - 5 + s, 22, 4, 7, leg);
    b.rect(x - s, 28, 5, 3, boot);
    b.rect(x + w - 5 + s, 28, 6, 3, boot);
  }
  b.box(x, 13 + y, w, 10 - y, torso);
  const sx = x + w - 1;
  const hand: [number, number] = atk ? [sx + 4, 16] : [sx + 3, 20 + y];
  b.line(sx, 14 + y, hand[0], hand[1], arm[0], 3);
  b.rect(hand[0], hand[1] - 1, 3, 3, 'w');
  return { x, y, w, hand, cx: x + w / 2 };
}

/** Ombreiras largas. */
const pauldrons = (b: Brush, x: number, y: number, w: number, pal: string) => {
  b.ell(x - 1, 14 + y, 3, 2.6, pal);
  b.ell(x + w, 14 + y, 3, 2.6, pal);
};

/** Capa esvoaçante atrás do corpo (desenhar antes). */
function cape(b: Brush, f: number, atk: boolean, c: string, d: string) {
  const s = atk ? 3 : 0;
  for (let y = 13; y <= 29; y++) {
    const spread = 2 + (y - 13) * 0.4 + s;
    const wave = Math.round(Math.sin(y * 0.6 + f * 2));
    for (let x = Math.round(9 - spread) + wave; x < 22; x++) if (!(y > 26 && (x + f) % 4 === 0)) b.dot(x, y, x < 9 - spread + wave + 3 ? c : d);
  }
}

/** Espada longa a partir da mão: erguida ou estocando para a frente. */
function sword(b: Brush, [hx, hy]: [number, number], atk: boolean, blade: string, edge: string, guard = 'G') {
  if (atk) {
    b.rect(hx - 1, hy, 3, 1, 'K');
    b.rect(hx + 2, hy - 2, 1, 5, guard);
    b.line(hx + 3, hy, 31, hy, blade, 2);
    b.line(hx + 3, hy + 1, 30, hy + 1, edge);
    b.dot(31, hy + 1, '.');
  } else {
    b.rect(hx + 1, hy + 1, 1, 3, 'K');
    b.rect(hx - 1, hy - 2, 5, 1, guard);
    b.rect(hx + 1, 5, 2, hy - 7, blade);
    b.rect(hx + 2, 6, 1, hy - 8, edge);
    b.dot(hx + 1, 4, blade);
  }
}

const BOSS_DRAW: Record<ChapterBoss, Draw> = {
  // Golem de ferro oxidado: blocos, rebites, ferrugem e um visor vermelho.
  sentinela(b, f, atk) {
    const s = atk ? 1 : 0;
    b.box(8 - s, 23, 6, 8, 'mMn');
    b.box(18 + s, 23, 6, 8, 'mMn');
    b.box(1, 12 + f, 6, 9, 'Mlm');
    b.box(0, 20 + f, 8, 7, 'mMn');
    b.box(7, 11 + f, 18, 13 - f, 'Mlm');
    b.box(11, 14 + f, 10, 7, 'mnM');
    b.ell(15.5, 17 + f, 2.5, 2.5, atk ? 'YWR' : 'RYr');
    b.box(10, 2 + f, 12, 9, 'Mlm');
    b.rect(11, 5 + f, 10, 3, 'k');
    b.rect(atk ? 14 : 12 + f, 5 + f, 3, 2, 'R');
    b.rect(18, 5 + f, 3, 2, 'R');
    b.dot(19, 5 + f, 'Y');
    b.dot(13, 5 + f, 'Y');
    b.rect(13, 9 + f, 6, 1, 'n');
    b.rect(15, 0 + f, 2, 2, 'K');
    if (atk) {
      b.box(22, 12, 5, 6, 'Mlm');
      b.box(25, 10, 7, 9, 'mMn');
      b.rect(27, 12, 1, 5, 'l');
    } else {
      b.box(25, 12 + f, 6, 9, 'Mlm');
      b.box(24, 20 + f, 8, 7, 'mMn');
    }
    for (const [x, y] of [[8, 13], [22, 13], [8, 21], [22, 21], [11, 3], [20, 3], [3, 14], [28, 14]]) b.dot(x, y + f, 'w');
    for (const [x, y, w] of [[9, 22, 3], [20, 15, 3], [2, 17, 2], [27, 18, 3], [17, 3, 3], [10, 27, 2], [20, 28, 3], [4, 23, 2]]) b.rect(x, y + (y < 23 ? f : 0), w, 1, 'K');
  },
  // Mineiro brutamontes com cristais brotando do corpo e picareta.
  capataz(b, f, atk) {
    const h = humanoid(b, f, atk, { torso: 'LKn', w: 15, leg: 'mMn', boot: 'L' });
    b.ell(h.cx, 20 + f, 7, 4, 'LKn');
    b.rect(h.x, 21, 15, 1, 'k');
    b.dot(h.cx, 21, 'G');
    b.line(h.x + 3, 13 + f, h.x + 4, 20 + f, 'k');
    b.line(h.x + 11, 13 + f, h.x + 10, 20 + f, 'k');
    // cristais nas costas e no ombro
    b.art(h.x - 5, 4 + f, ['...C....', '..CWc...', '..CCc.C.', 'C.CCcCWc', 'CcCCcCCc', '.cCcccCc', '..cCCcc.', '...ccc..']);
    b.art(h.x + 12, 9 + f, ['.C..', 'CWc.', 'CCcC', '.ccc']);
    b.ell(h.cx, 8 + f, 5.5, 5, 'Mlm');
    b.art(h.cx - 5, 1 + f, ['...GGGG....', '.GGGGGGGG..', 'GGGGGGWWGg.', 'gggggggCCgg']);
    b.rect(h.cx - 2, 7 + f, 2, 2, 'Y');
    b.rect(h.cx + 2, 7 + f, 2, 2, 'Y');
    b.art(h.cx - 3, 10 + f, atk ? ['WkkkkkW', '.kRRRk.'] : ['nnnnnnn', '.nWnWn.']);
    if (atk) {
      b.line(h.hand[0], 17, 29, 10, 'K', 2);
      b.line(24, 6, 31, 12, 'C', 2);
      b.line(24, 5, 31, 11, 'W');
    } else {
      b.line(h.hand[0] + 1, 26, h.hand[0] + 1, 7, 'K', 2);
      b.art(h.hand[0] - 3, 4 + f, ['..CCCCCC', '.CWWWCCc', 'CCc..ccC', 'Cc.....c']);
    }
  },
  // General sitiante: armadura de aço, crista dourada, capa vermelha e espada.
  vane(b, f, atk) {
    cape(b, f, atk, 'R', 'r');
    const h = humanoid(b, f, atk, {});
    b.rect(h.cx - 1, 14 + f, 2, 8 - f, 'G');
    b.rect(h.x + 1, 17 + f, 10, 1, 'G');
    b.rect(h.x, 22, 12, 1, 'L');
    pauldrons(b, h.x, f, h.w, 'GWg');
    b.box(h.cx - 5, 4 + f, 10, 9, 'Mlm');
    b.rect(h.cx - 4, 7 + f, 9, 2, 'k');
    b.rect(h.cx - 1, 7 + f, 2, 1, 'Y');
    b.rect(h.cx + 3, 7 + f, 2, 1, 'Y');
    b.rect(h.cx + 1, 9 + f, 1, 4, 'G');
    b.rect(h.cx - 5, 5 + f, 10, 1, 'G');
    b.art(h.cx - 7, 0 + f, ['...RRRRRR..', '.RRRrrrRRR.', 'RRrr.GG.rRR', 'Rr..GGGG...']);
    sword(b, h.hand, atk, 'W', 'w');
  },
  // Clérigo cadavérico de mitra, com cruz dourada e cajado arcano.
  arcebispo(b, f, atk) {
    const h = humanoid(b, f, atk, { robe: 'Mlm', arm: 'Mlm' });
    b.rect(h.cx - 1, 13 + f, 3, 17 - f, 'G');
    b.rect(h.cx + 1, 13 + f, 1, 17 - f, 'g');
    b.rect(h.x + 2, 17 + f, 9, 2, 'G');
    b.art(h.x - 1, 12 + f, ['WWWWWWWWWWWWWW', '.wWWwWWWwWWWw.', '..w..w..w..w..']);
    b.ell(h.cx, 9 + f, 4.5, 4, 'WWw');
    b.rect(h.cx - 3, 8 + f, 2, 3, 'k');
    b.rect(h.cx + 1, 8 + f, 2, 3, 'k');
    b.dot(h.cx - 2, 9 + f, 'A');
    b.dot(h.cx + 2, 9 + f, 'A');
    b.art(h.cx - 2, 11 + f, ['WkWkW', atk ? 'kkkkk' : '.....']);
    b.art(h.cx - 5, 0 + f, ['....WW.....', '...WGGw....', '..WWGGWw...', '.WWGGGGWw..', '.WWWGGWWw..', '.GGGGGGGGg.']);
    const [hx] = h.hand;
    const top = atk ? 6 : 7 + f;
    b.line(hx + 1, atk ? 26 : 30, hx + 1, top, 'K', 1);
    b.ell(hx + 1, top - 2, atk ? 4 : 3, atk ? 4 : 3, 'AWa');
    b.art(hx - 2, top + 1, ['G.....G', '.GGGGG.']);
  },
  // Rei selado: rosto de cristal, coroa partida, correntes e cetro.
  soberano(b, f, atk) {
    cape(b, f, atk, 'R', 'r');
    const h = humanoid(b, f, atk, { w: 14 });
    pauldrons(b, h.x, f, h.w, 'GWg');
    b.art(h.x, 12 + f, ['WWWwWWWWwWWWWw', '.wWWWwWWWWwWW.']);
    b.line(h.x + 1, 15 + f, h.x + 12, 21, 'w');
    b.line(h.x + 12, 15 + f, h.x + 1, 21, 'w');
    b.ell(h.cx - 0.5, 18 + f, 2.4, 2.4, 'CWc');
    b.rect(h.x, 22, 14, 1, 'G');
    b.ell(h.cx, 8 + f, 5, 4.6, 'CWc');
    b.rect(h.cx - 3, 7 + f, 2, 2, 'k');
    b.rect(h.cx + 2, 7 + f, 2, 2, 'k');
    b.dot(h.cx - 2, 7 + f, 'R');
    b.dot(h.cx + 3, 7 + f, 'R');
    b.line(h.cx, 4 + f, h.cx + 1, 11 + f, 'c');
    b.rect(h.cx - 2, 11 + f, 5, 1, atk ? 'k' : 'c');
    b.art(h.cx - 6, 0 + f, ['G....G.....G', 'GG..GGG...GG', 'GRGGGCGG.GRG', 'gGGGGGGGGGGg']);
    const [hx, hy] = h.hand;
    if (atk) {
      b.line(hx, hy, 28, 8, 'G', 2);
      b.ell(28, 6, 3, 3, 'CWc');
    } else {
      b.line(hx + 1, 29, hx + 1, 11 + f, 'G', 2);
      b.ell(hx + 1.5, 8 + f, 3, 3, 'CWc');
      b.rect(hx - 1, 11 + f, 6, 1, 'g');
    }
  },
  // Bibliotecário vendado: túnica, livros flutuantes e pena.
  arquivista(b, f, atk) {
    const h = humanoid(b, f, atk, { robe: 'Mlm' });
    b.art(h.x - 1, 13 + f, ['AAAAAAAAAAAAAA', 'aAAAaaaaaaAAAa', '.aA........Aa.', '..A........A..', '..A........A..']);
    b.box(h.cx - 3, 17 + f, 7, 5, 'WWw');
    b.rect(h.cx, 17 + f, 1, 5, 'L');
    b.ell(h.cx, 8 + f, 5.5, 5.5, 'Mlm');
    b.ell(h.cx + 0.5, 9 + f, 3.8, 3.8, 'wWm');
    b.rect(h.cx - 4, 7 + f, 9, 3, 'W');
    b.rect(h.cx - 4, 9 + f, 9, 1, 'w');
    b.dot(h.cx, 8 + f, 'R');
    b.dot(h.cx + 3, 8 + f, 'R');
    b.dot(h.cx + 3, 10 + f, 'R');
    b.rect(h.cx, 12 + f, 3, 1, 'k');
    // livro aberto
    const bx = 23;
    const by = atk ? 6 : 9 - f * 2;
    b.art(bx, by, ['WWWWLWWWW', 'WWWWLWWWW', 'WWWWLWWWW', 'wWWwLwWWw', 'RRRRRRRRR']);
    if (atk) b.art(bx, by - 4, ['A..A..A', '.A.A.A.', '..AAA..']);
    b.art(0, 7 + f * 2, ['RRRR', 'RWWR', 'RRRR', 'rrrr']);
    b.art(1, 18 - f, ['CCCC', 'CWWC', 'CCCC', 'cccc']);
  },
  // Cavaleiro de vidro espelhado, rachado, com lâmina invertida.
  reflexo(b, f, atk) {
    const h = humanoid(b, f, atk, { arm: 'lWM', leg: 'Mlm', boot: 'm' });
    pauldrons(b, h.x, f, h.w, 'lWM');
    b.line(h.x + 2, 14 + f, h.x + 6, 18 + f, 'W');
    b.line(h.x + 6, 18 + f, h.x + 3, 21, 'C');
    b.line(h.x + 6, 18 + f, h.x + 10, 16 + f, 'C');
    b.ell(h.cx, 8 + f, 5, 5, 'lWM');
    b.rect(h.cx - 3, 7 + f, 2, 3, 'W');
    b.rect(h.cx + 2, 7 + f, 2, 3, 'W');
    b.dot(h.cx - 2, 8 + f, 'C');
    b.dot(h.cx + 3, 8 + f, 'C');
    b.line(h.cx, 3 + f, h.cx + 1, 7 + f, 'k');
    b.line(h.cx + 1, 7 + f, h.cx - 1, 12 + f, 'k');
    b.rect(h.cx, 11 + f, 4, 1, 'k');
    b.art(h.cx - 5, 1 + f, ['C.........C', 'CC.......CC', '.Cc..C..cC.', '..C.CWC.C..']);
    sword(b, h.hand, atk, 'C', 'c', 'l');
    // estilhaços orbitando
    for (const [x, y] of [[2, 6], [4, 26], [1, 16], [29, 27]]) b.art(x, y + (f ? -1 : 1), ['C', 'W', 'c']);
  },
  // Comandante renegado: armadura carmesim, penacho e montante.
  comandante(b, f, atk) {
    cape(b, f, atk, 'n', 'k');
    const h = humanoid(b, f, atk, { w: 14 });
    pauldrons(b, h.x, f, h.w, 'mln');
    b.art(h.x - 5, 9 + f, ['W....', 'wW...', '.wW..']);
    b.art(h.x + 14, 9 + f, ['....W', '...Ww', '..Ww.']);
    b.art(h.cx - 4, 15 + f, ['G..GG..G', 'GGGGGGGG', '.GkGGkG.', '..GGGG..', '...GG...']);
    b.rect(h.x, 22, 14, 1, 'k');
    b.box(h.cx - 5, 4 + f, 10, 9, 'mMn');
    b.rect(h.cx - 4, 7 + f, 9, 2, 'k');
    b.rect(h.cx - 2, 7 + f, 2, 1, 'Y');
    b.rect(h.cx + 2, 7 + f, 2, 1, 'Y');
    for (let i = 0; i < 4; i++) b.rect(h.cx - 3 + i * 2, 10 + f, 1, 2, 'k');
    b.art(h.cx - 9, 0 + f, ['....RRRRRR...', '..RRRRRRRRR..', '.RRrrrrRRRRR.', 'RRr....rrGG..', 'Rr...........']);
    sword(b, h.hand, atk, 'w', 'R');
    if (!atk) b.rect(h.hand[0], 6, 1, h.hand[1] - 8, 'W');
  },
  // Valquíria: asas, elmo alado dourado e lança de cristal.
  valquiria(b, f, atk) {
    const up = atk ? -3 : f * 2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = 15 + s * (4 + i);
        const top = 14 - i * 0.9 + up * (i / 11) - (i > 7 ? (i - 7) * 0.6 : 0);
        const len = 13 - i * 0.55 - (i % 3 === 2 ? 2 : 0);
        b.rect(x, top, 1, len, i % 3 === 2 ? 'w' : 'W');
        b.dot(x, top, 'W');
        b.dot(x, top + len - 1, 'w');
      }
    }
    b.box(11, 22, 4, 7, 'WWw');
    b.box(17, 22, 4, 7, 'WWw');
    b.rect(11, 27, 4, 4, 'G');
    b.rect(17, 27, 5, 4, 'G');
    b.box(11, 13 + f, 10, 7, 'Mlm');
    b.art(11, 14 + f, ['GG......GG', '.GGG..GGG.', '..GGGGGG..', '....GG....']);
    b.art(9, 20, ['..GGGGGGGGGG..', '..MMwMMwMMwM..', '.lMMwMMwMMwMm.', 'lMMMwMMwMMwMMm']);
    b.ell(15.5, 8 + f, 4.4, 4.4, 'WWw');
    b.rect(13, 8 + f, 2, 2, 'k');
    b.rect(17, 8 + f, 2, 2, 'k');
    b.dot(14, 8 + f, 'C');
    b.dot(18, 8 + f, 'C');
    b.art(8, 2 + f, ['WW............WW', '.WWW.GGGGGG.WWW.', '..WWGGGGGGGGWW..', '...wGGGWWGGGw...', '...GGGGGGGGGg...', '...G........g...', '...G........g...']);
    b.line(11, 14 + f, 8, 19 + f, 'M', 2);
    if (atk) {
      b.line(20, 15, 24, 16, 'M', 2);
      b.line(17, 17, 27, 17, 'K', 2);
      b.art(26, 14, ['C.....', 'CCCc..', 'CWWCCc', 'CWWWCC', 'CWWCCc', 'CCCc..', 'C.....']);
    } else {
      b.line(20, 14 + f, 23, 19 + f, 'M', 2);
      b.line(24, 30, 24, 8 + f, 'K', 1);
      b.art(22, 1 + f, ['..C..', '..W..', '.CWc.', '.CWc.', 'CCWcc', '.CWc.', '..c..']);
    }
  },
  // O Arquiteto: vazio geométrico com núcleo ciano e mãos separadas do corpo.
  arquiteto(b, f, atk) {
    const y = f;
    for (let yy = 13; yy <= 30; yy++) {
      const half = yy < 21 ? 8 - (yy - 13) * 0.45 : 4.5 + (yy - 21) * 0.5;
      for (let x = Math.round(15.5 - half); x <= 15.5 + half; x++) {
        if (yy > 25 && (x * 3 + yy * 5 + f * 2) % 7 === 0) continue;
        b.dot(x, yy + (yy < 25 ? y : 0), x < 15 - half + 2 ? 'l' : 'M');
      }
    }
    // circuitos
    b.line(15, 18 + y, 9, 15 + y, 'c');
    b.line(16, 18 + y, 22, 15 + y, 'c');
    b.line(15, 20 + y, 12, 29, 'C');
    b.line(16, 20 + y, 19, 29, 'C');
    b.ell(15.5, 18 + y, atk ? 4 : 3, atk ? 4 : 3, 'CWc');
    b.rect(15, 17 + y, 2, 2, 'W');
    // cabeça prismática
    b.art(9, 1 + y, [
      'C............C', 'Cc..........cC', '.Cc...CC...cC.', '..Cc.CWWC.cC..', '...cMMCCMMc...', '..MMMMMMMMMM..', '..lMMMMMMMMm..',
      '..lCCMMMMCCm..', '..lCWMMMMCWm..', '..lMMMMMMMMm..', '...lMMccMMm...', '....lMMMMm....',
    ]);
    b.art(6, 13 + y, ['CCCC............CCCC', '.cCCC..........CCCc.', '..cc............cc..']);
    const hand = ['C.C.C', 'CCCCC', 'cCWCc', '.cCc.'];
    b.art(1, (atk ? 10 : 18) - y * 2, hand);
    b.art(26, (atk ? 13 : 18) - y * 2, hand);
    if (atk) {
      for (let i = 0; i < 5; i++) b.dot(24 - i, 16 + (i % 2), 'W');
      b.art(0, 6, ['C..C..C', '.C.C.C.']);
    }
    for (const [x, yy] of [[4, 5], [27, 4], [5, 28], [26, 29]]) b.rect(x, yy + (f ? 1 : -1), 2, 2, 'C');
  },
};

// ------------------------------------------------------------------ chefes da V1 (template antigo ampliado 2×)

const OLD: Record<OldBoss, string[]> = {
  rei_slime: [
    '',
    '.....G.G.G......',
    '.....GGGGG......',
    '....MMMMMMM.....',
    '...MMMMMMMMM....',
    '..MMWWMMMWWMM...',
    '..MMWkMMMWkMM...',
    '.MMMMMMMMMMMMM..',
    '.MMlMMkkkMMMMM..',
    '.MMMMMMMMMMMlM..',
    '.MlMMMMMMMMMMM..',
    '..mmmmmmmmmmm...',
  ],
  ogro: [
    '.....MMMMM......',
    '....MMMMMMM.....',
    '....MYMMMYM.....',
    '....MMWMWMM..KK.',
    '.....MMMMM..KKK.',
    '..MMLLLLLLLMMK..',
    '.MMMLLLLLLLMMK..',
    '.MM.LLLLLLL.MM..',
    '.MM.LGGGGGL.....',
    '....LLLLLLL.....',
    '....mmm.mmm.....',
    '....mmm.mmm.....',
    '...mmmm.mmmm....',
  ],
  lich: [
    '.....GGGGG......',
    '.....G.G.G......',
    '.....WWWWW...A..',
    '....WkWWWkW.AAA.',
    '....WWWkWWW..K..',
    '.....WkkkW...K..',
    '...MMMMMMMMM.K..',
    '..MMMMAAMMMMMK..',
    '..MWMMMMMMMWMK..',
    '...MMMMMMMMM.K..',
    '...MMMMMMMMM.K..',
    '..MMMMMMMMMMM...',
    '..mMmMmMmMmMm...',
  ],
  cavaleiro: [
    '.....mmmmm......',
    '....mMMMMMm.....',
    '....mYmmmYm.....',
    '....mMMMMMm..W..',
    '.....mmmmm...W..',
    '..AAMMMMMMMAAW..',
    '..mMMMMlMMMMmW..',
    '..mM.MMMMM.MGGG.',
    '..mM.MlllM..K...',
    '.....MMMMM......',
    '.....mm.mm......',
    '.....mm.mm......',
    '....mmm.mmm.....',
  ],
  dragao: [
    'M...........M...',
    'MM.........MM...',
    'MMM..MMMM.MMM...',
    '.MMMMMMMMMMM....',
    '..MMMYMMYMMM....',
    '..MMMMMMMMMMM...',
    '...MWMWMWMMMMM..',
    '....MMMMMMMlMMM.',
    '...MMlllllMMMMMM',
    '...MMlllllMM..MM',
    '...MM.MMM.MM...M',
    '...mm.....mm....',
  ],
};

function buildOld(kind: OldBoss, f: number, atk: boolean): Grid {
  const b = new Brush(32);
  const rows = OLD[kind];
  const y0 = 31 - rows.length * 2;
  // respiração: a metade de cima desce 1 px; ataque: o corpo avança
  rows.forEach((r, y) => {
    const dy = f && y < rows.length - 4 ? 1 : 0;
    [...r].forEach((ch, x) => ch !== '.' && b.rect(x * 2 + (atk && y < rows.length - 3 ? 1 : 0), y0 + y * 2 + dy, 2, 2, ch));
  });
  return b.g;
}

export const isChapterBoss = (k: string): k is ChapterBoss => (CHAPTER_BOSSES as readonly string[]).includes(k);

/** Inclina o corpo: os pés ficam, a cabeça anda `px` (negativo = para trás). */
const lean = (g: Grid, px: number): Grid =>
  g.map((row, y) => {
    const d = Math.round(px * (1 - y / (g.length - 1)));
    return row.map((_, x) => row[x - d] ?? '.');
  });

/** `classic` = 24×24 / 32×32 (V4); `heroic` = 32×32 / 48×48, com preparo do golpe e quadro de dano. */
export function buildMonsterGrid(kind: MonsterKind | BossKind, anim: MonsterAnim = 'idle', frame = 0, size: 'classic' | 'heroic' = 'classic'): Grid {
  const big = size === 'heroic';
  const atk = anim === 'attack' && (!big || frame % MONSTER_FRAMES.attack === 1);
  const f = anim === 'idle' ? frame % MONSTER_FRAMES.idle : 0;
  let g: Grid;
  if (kind in MONSTER_DRAW) {
    const b = new Brush(big ? 32 : 24, big ? 32 / 24 : 1);
    MONSTER_DRAW[kind as MonsterKind](b, f, atk);
    g = b.g;
  } else if (isChapterBoss(kind)) {
    const b = new Brush(big ? 48 : 32, big ? 1.5 : 1);
    BOSS_DRAW[kind](b, f, atk);
    g = b.g;
  } else if (big) {
    const b = new Brush(48, 1.5);
    b.art(0, 31 - OLD[kind as OldBoss].length * 2 + f, OLD[kind as OldBoss], 2);
    g = atk ? lean(b.g, 3) : b.g;
  } else return buildOld(kind as OldBoss, f, atk);
  if (!big || atk || anim === 'idle') return g;
  // preparo do golpe: recua; dano: joga o corpo para trás
  return lean(g, (anim === 'hurt' ? -5 : -3) * (g.length / 32));
}
