import { ISO_CANVAS } from './projection';

type Ctx = CanvasRenderingContext2D;

const BODY = [
  '..hh..',
  '.hhhh.',
  '.hssh.',
  '..ss..',
  '.dddd.',
  'sddds.',
  '.dddd.',
  'dddddd',
  '.s..s.',
  '.s..s.',
];
const COLOR: Record<string, string> = { h: '#fde047', s: '#ffe4c9', d: '#34d399' };

/** Voo da Fada pela ilha, em px da tela isométrica: lento o bastante para ser tocada. */
export function fairyPos(t: number): { x: number; y: number } {
  return {
    x: ISO_CANVAS.w * 0.5 + Math.sin(t * 0.11) * 125 + Math.sin(t * 0.37) * 18,
    y: ISO_CANVAS.h * 0.5 + Math.sin(t * 0.17 + 1) * 62 + Math.sin(t * 1.9) * 4,
  };
}

/** Fada Guia: corpo, asas batendo, brilho e um rastro de pó. */
export function drawFairy(ctx: Ctx, t: number, rich: boolean) {
  for (let i = rich ? 14 : 6; i > 0; i--) {
    const p = fairyPos(t - i * 0.09);
    const k = 1 - i / 15;
    ctx.fillStyle = `rgba(${i % 2 ? '253,230,138' : '167,243,208'},${k * 0.7})`;
    ctx.fillRect(Math.round(p.x + Math.sin(i * 2.1) * 3), Math.round(p.y + 3 + i * 0.5 + Math.cos(i * 1.7) * 2), i % 3 ? 0.5 : 1, i % 3 ? 0.5 : 1);
  }
  const { x, y } = fairyPos(t);
  const g = ctx.createRadialGradient(x, y, 1, x, y, 15);
  g.addColorStop(0, 'rgba(254,249,195,0.6)');
  g.addColorStop(1, 'rgba(167,243,208,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 15, y - 15, 30, 30);
  drawFairyBody(ctx, Math.round(x * 2) / 2, Math.round(y * 2) / 2, Math.sin(t * 26) > 0);
}

/** Isel de perto: corpo e asas, sem o brilho e o rastro. Usada na ilha e no retrato do tutorial. */
export function drawFairyBody(ctx: Ctx, ox: number, oy: number, flap: boolean) {
  for (const d of [-1, 1]) {
    ctx.fillStyle = 'rgba(224,242,254,0.85)';
    for (let i = 0; i < 5; i++) ctx.fillRect(ox + d * (1.5 + i) - 0.5, oy - 4 + (flap ? -i * 0.6 : i * 0.3), 1, 3.5 - i * 0.4);
    ctx.fillStyle = 'rgba(125,211,252,0.7)';
    for (let i = 0; i < 3; i++) ctx.fillRect(ox + d * (1.5 + i) - 0.5, oy, 1, 2 - i * 0.4);
  }
  BODY.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = COLOR[row[i]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(ox - 2 + i * 0.75, oy - 4 + j * 0.75, 0.75, 0.75);
    }
  });
}
