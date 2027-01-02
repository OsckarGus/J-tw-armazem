import { mix, rgba, shade } from '../palette';

/** Pincel das peças: contorno escuro fino, cor em dois tons, realce e luz de borda. Luz vem da direita, de cima. */
export type Ctx = CanvasRenderingContext2D;
/** Segmentos de um caminho: M/L/Q/C/Z com números. */
export type Seg = [number, number] | [number, number, number, number] | [number, number, number, number, number, number];

/** Caminho fechado a partir do 1º ponto: 2 números = reta, 4 = quadrática, 6 = cúbica. */
export function shape(...segs: Seg[]): Path2D {
  const p = new Path2D();
  segs.forEach((s, i) => {
    if (!i) p.moveTo(s[0], s[1]);
    else if (s.length === 2) p.lineTo(s[0], s[1]);
    else if (s.length === 4) p.quadraticCurveTo(...s);
    else p.bezierCurveTo(...s);
  });
  p.closePath();
  return p;
}
export const line = (...segs: Seg[]): Path2D => {
  const p = new Path2D();
  segs.forEach((s, i) => {
    if (!i) p.moveTo(s[0], s[1]);
    else if (s.length === 2) p.lineTo(s[0], s[1]);
    else if (s.length === 4) p.quadraticCurveTo(...s);
    else p.bezierCurveTo(...s);
  });
  return p;
};
export const oval = (x: number, y: number, rx: number, ry = rx, rot = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
};
export const round = (x: number, y: number, w: number, h: number, r: number | number[]) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};
/** Membro: cápsula de (0, 0) a (0, len), que afina de w0 a w1. */
export const limb = (len: number, w0: number, w1: number) => {
  const a = w0 / 2;
  const b = w1 / 2;
  return shape([-a, 0], [-a, -a * 0.9, 0, -a], [a, -a * 0.9, a, 0], [b * 1.04, len * 0.6, b, len], [b, len + b * 0.9, 0, len + b], [-b, len + b * 0.9, -b, len], [-b * 1.04, len * 0.6, -a, 0]);
};

/** Pinta um membro sem riscar a emenda: `top`/`end` dizem quais pontas ganham contorno. */
export function celLimb(ctx: Ctx, len: number, w0: number, w1: number, color: string, o: Cel & { top?: boolean; end?: boolean } = {}) {
  cel(ctx, limb(len, w0, w1), color, { ...o, ink: 0, rim: 0 });
  const a = w0 / 2;
  const b = w1 / 2;
  const w = o.ink ?? 2.4;
  const c = o.inkColor ?? inkOf(color);
  for (const s of [-1, 1]) outline(ctx, line([s * a, 0], [s * b * 1.04, len * 0.6, s * b, len]), c, w);
  if (o.top) outline(ctx, line([-a, 0], [-a, -a * 0.9, 0, -a], [a, -a * 0.9, a, 0]), c, w);
  if (o.end) outline(ctx, line([-b, len], [-b, len + b * 0.9, 0, len + b], [b, len + b * 0.9, b, len]), c, w);
}

export interface Cel {
  /** Espessura do contorno (0 = sem). */
  ink?: number;
  /** Tamanho da faixa de sombra e da luz de borda. */
  shade?: number;
  rim?: number;
  /** Força da sombra (0 a 1). */
  depth?: number;
  inkColor?: string;
}

/** Grossura do traço do desenho em curso: o boneco pequeno pede traço mais grosso. Quem desenha uma peça ajusta antes. */
export const pen = { k: 1 };

const BIG = 4000;
const outside = (p: Path2D, dx: number, dy: number) => {
  const s = new Path2D();
  s.rect(-BIG, -BIG, BIG * 2, BIG * 2);
  s.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  return s;
};

export const inkOf = (c: string) => mix(shade(c, -0.72), '#140f1e', 0.45);

/** Peça pintada: cor, sombra dura de um lado, luz de borda do outro e contorno por cima. */
export function cel(ctx: Ctx, p: Path2D, color: string, { ink = 2.4, shade: dark = 5, rim = 1.8, depth = 0.26, inkColor }: Cel = {}) {
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  if (dark) {
    ctx.fillStyle = mix(shade(color, -depth), '#2b1b4d', 0.14);
    ctx.fill(outside(p, dark, -dark * 0.6), 'evenodd');
  }
  if (rim) {
    ctx.fillStyle = rgba(shade(color, 0.55), 0.75);
    ctx.fill(outside(p, -rim, rim * 0.7), 'evenodd');
  }
  ctx.restore();
  if (ink) outline(ctx, p, inkColor ?? inkOf(color), ink);
}

export function outline(ctx: Ctx, p: Path2D, color: string, w: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w * pen.k;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(p);
}

/** Cor chapada, para detalhes dentro de uma peça. */
export function flat(ctx: Ctx, p: Path2D, color: string) {
  ctx.fillStyle = color;
  ctx.fill(p);
}
/** Desenha só dentro de uma peça. */
export function inside(ctx: Ctx, p: Path2D, draw: () => void) {
  ctx.save();
  ctx.clip(p);
  draw();
  ctx.restore();
}
