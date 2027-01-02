import type { Light } from '../lighting';
import { silhouette } from '../heroSprite';
import { GROUND_TOP } from '../../game/battle/engine';

export interface ShadowCast {
  /** Direção da sombra na tela e comprimento em fração da altura. */
  dx: number;
  dy: number;
  a: number;
}

const REACH = 170;
/** Luz na parede ilumina a partir do pé dela; luz no chão, de onde está. */
const footOf = (l: Light) => ({ x: l.x, y: Math.max(GROUND_TOP + 2, l.y) });

/** Sombras de uma unidade: as `max` luzes que mais pesam sobre ela, cada uma empurrando a sombra para longe. */
export function castsFor(x: number, y: number, lights: readonly Light[], max: number): ShadowCast[] {
  if (max <= 0) return [];
  const out: (ShadowCast & { d: number })[] = [];
  for (const l of lights) {
    const f = footOf(l);
    const vx = x - f.x;
    const vy = (y - f.y) * 1.6;
    const d = Math.hypot(vx, vy);
    if (d < 4 || d > REACH) continue;
    const k = 1 - d / REACH;
    // perto do fundo a sombra ainda desce um pouco, para não sumir atrás do corpo
    out.push({ dx: (vx / d) * (0.5 + (d / REACH) * 0.5), dy: Math.max(0.12, (vy / d) * 0.42), a: 0.5 * k * Math.min(1, l.intensity), d });
  }
  return out.sort((a, b) => b.a - a.a).slice(0, max).map(({ dx, dy, a }) => ({ dx, dy, a }));
}

/** Silhueta do sprite deitada no chão. (x, y) é o pé, na tela. */
export function drawCast(ctx: CanvasRenderingContext2D, spr: HTMLCanvasElement, x: number, y: number, c: ShadowCast, scale: number, flip: boolean, foot: number) {
  ctx.save();
  ctx.globalAlpha = c.a;
  // o eixo vertical do sprite vira a direção da sombra
  ctx.transform(scale * (flip ? -1 : 1), 0, -c.dx * scale, -c.dy * scale, x, y);
  ctx.drawImage(silhouette(spr), -spr.width / 2, -spr.height + foot, spr.width, spr.height);
  ctx.restore();
}
