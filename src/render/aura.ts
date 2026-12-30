import type { Rarity } from '../types';
import { PRISM, RARITY_INFO } from '../data/heroData';

/** Cor da aura no instante t: 6★ pulsa em carmesim, 7★ percorre o arco-íris. */
export function auraColor(rarity: Rarity, t: number): string | null {
  if (rarity < 6) return null;
  if (rarity === 7) return PRISM[Math.floor(t * 6) % PRISM.length];
  return RARITY_INFO[6].color;
}

/** Aura pixelada em volta de um sprite de `size` px com a base em (x, y). */
export function drawAura(ctx: CanvasRenderingContext2D, rarity: Rarity, x: number, y: number, t: number, size = 16) {
  const c = auraColor(rarity, t);
  if (!c) return;
  const pulse = 0.35 + 0.25 * Math.sin(t * 5);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = c;
  const scale = size >= 24 ? 2 : 1;
  const w = size + 2 * scale;
  const h = size + 2 * scale;
  const x0 = Math.round(x - w / 2);
  const y0 = Math.round(y - h + scale);
  ctx.fillRect(x0, y0 + h - scale, w, scale);
  ctx.fillRect(x0, y0, scale, h);
  ctx.fillRect(x0 + w - scale, y0, scale, h);
  // faíscas subindo
  for (let i = 0; i < (rarity === 7 ? 4 : 2); i++) {
    const k = (t * 0.8 + i / 4) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = rarity === 7 ? PRISM[(i * 2 + Math.floor(t * 4)) % PRISM.length] : c;
    ctx.fillRect(Math.round(x0 + ((i * 5 + 2) % w)), Math.round(y0 + h - k * (h + 6 * scale)), scale, scale);
  }
  ctx.restore();
}
