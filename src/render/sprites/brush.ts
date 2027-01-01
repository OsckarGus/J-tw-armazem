import type { Grid } from '../pixel';
import { set } from '../pixel';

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
export class Brush {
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

export type Draw = (b: Brush, f: number, atk: boolean) => void;

/** Pernas, tronco e braços de um humanoide de armadura. Devolve a mão da arma. */
export function humanoid(b: Brush, f: number, atk: boolean, o: { leg?: string; torso?: string; arm?: string; boot?: string; w?: number; robe?: string; far?: boolean } = {}) {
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
export const pauldrons = (b: Brush, x: number, y: number, w: number, pal: string) => {
  b.ell(x - 1, 14 + y, 3, 2.6, pal);
  b.ell(x + w, 14 + y, 3, 2.6, pal);
};

/** Capa esvoaçante atrás do corpo (desenhar antes). */
export function cape(b: Brush, f: number, atk: boolean, c: string, d: string) {
  const s = atk ? 3 : 0;
  for (let y = 13; y <= 29; y++) {
    const spread = 2 + (y - 13) * 0.4 + s;
    const wave = Math.round(Math.sin(y * 0.6 + f * 2));
    for (let x = Math.round(9 - spread) + wave; x < 22; x++) if (!(y > 26 && (x + f) % 4 === 0)) b.dot(x, y, x < 9 - spread + wave + 3 ? c : d);
  }
}

/** Espada longa a partir da mão: erguida ou estocando para a frente. */
export function sword(b: Brush, [hx, hy]: [number, number], atk: boolean, blade: string, edge: string, guard = 'G') {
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
