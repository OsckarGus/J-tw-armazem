import { BRIDGES, ISLAND_H, RIVER, RIVER_HALF, inRect, riverX } from './layout';

type Ctx = CanvasRenderingContext2D;

/** Quem está até aqui da margem aparece refletido. */
export const REFLECT_DIST = 14;

export interface Mirror {
  /** Base do objeto (onde encosta no chão). */
  x: number;
  y: number;
  sprite: HTMLCanvasElement;
  /** Altura da base dentro do sprite (o resto é margem). */
  foot: number;
  flip?: boolean;
}

/** Distância do ponto até a margem do rio (0 = dentro d'água). */
export const bankDistance = (x: number, y: number) => (y < RIVER[0].y ? Infinity : Math.max(0, Math.abs(x - riverX(y)) - RIVER_HALF));

let mask: Path2D | null = null;
/** Polígono do rio com as pontes recortadas (regra par-ímpar). */
function riverMask(): Path2D {
  if (mask) return mask;
  const p = new Path2D();
  const ys: number[] = [];
  for (let y = RIVER[0].y; y <= ISLAND_H - 30; y += 4) ys.push(y);
  ys.forEach((y, i) => (i ? p.lineTo(riverX(y) - RIVER_HALF + 1, y) : p.moveTo(riverX(y) - RIVER_HALF + 1, y)));
  for (const y of [...ys].reverse()) p.lineTo(riverX(y) + RIVER_HALF - 1, y);
  p.closePath();
  for (const b of BRIDGES) p.rect(b.x - 2, b.y - 3, b.w + 4, b.h + 6);
  mask = p;
  return p;
}

const STRIP = 2;

/** Reflexos tremidos no rio: um só recorte por quadro, sprites já prontos em cache. */
export function drawReflections(ctx: Ctx, list: Mirror[], t: number) {
  const near = list.filter((m) => bankDistance(m.x, m.y) <= REFLECT_DIST);
  if (!near.length) return;
  ctx.save();
  ctx.clip(riverMask(), 'evenodd');
  ctx.globalAlpha = 0.25;
  for (const m of near) {
    const w = m.sprite.width;
    // da margem, a imagem se deita para dentro do rio
    const side = Math.sign(riverX(m.y) - m.x);
    const cx = Math.round(m.x + side * Math.min(bankDistance(m.x, m.y) + 3, Math.abs(riverX(m.y) - m.x)));
    const bridge = BRIDGES.find((b) => inRect(b, m.x, m.y, 2));
    const base = Math.round(bridge ? bridge.y + bridge.h + 2 : m.y);
    for (let k = 0; k < m.foot; k += STRIP) {
      const y = base + k;
      const sy = m.foot - k - STRIP;
      if (sy < 0) break;
      const dx = Math.round(Math.sin(t * 2 + y * 0.3));
      ctx.save();
      ctx.translate(cx + dx, y + STRIP);
      ctx.scale(m.flip ? -1 : 1, -1);
      ctx.drawImage(m.sprite, 0, sy, w, STRIP, -Math.floor(w / 2), 0, w, STRIP);
      ctx.restore();
    }
  }
  ctx.restore();
}
