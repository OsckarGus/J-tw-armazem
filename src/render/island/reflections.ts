import { BRIDGES, ISLAND_H, RIVER, RIVER_HALF, inRect, riverX, type Point } from './layout';
import { heightAt } from '../iso/isoGrid';
import { LIFT, worldToIso } from '../iso/projection';

type Ctx = CanvasRenderingContext2D;

/** Quem está até aqui da margem aparece refletido. */
export const REFLECT_DIST = 16;

export interface Mirror {
  /** Base do objeto no mundo (onde encosta no chão). */
  x: number;
  y: number;
  sprite: HTMLCanvasElement;
  /** Base dentro do sprite, em pixels dele (o resto é margem), e coluna do pé. */
  foot: number;
  ax: number;
  flip?: boolean;
  /** Onde a imagem toca a água, na tela (prédios: a margem logo abaixo deles). */
  at?: { x: number; y: number };
}

/** Distância do ponto até a margem do rio (0 = dentro d'água). */
export const bankDistance = (x: number, y: number) => (y < RIVER[0].y ? Infinity : Math.max(0, Math.abs(x - riverX(y)) - RIVER_HALF));

let mask: Path2D | null = null;
/** Lâmina d'água do rio na tela, com as pontes recortadas (regra par-ímpar). */
function riverMask(): Path2D {
  if (mask) return mask;
  const p = new Path2D();
  const ys: number[] = [];
  for (let y = RIVER[0].y; y <= ISLAND_H - 30 && heightAt(riverX(y), y) > 0; y += 4) ys.push(y);
  const line = (x: number, y: number, first: boolean, z = 0.5) => {
    const s = worldToIso(x, y, z);
    if (first) p.moveTo(s.sx, s.sy);
    else p.lineTo(s.sx, s.sy);
  };
  ys.forEach((y, i) => line(riverX(y) - RIVER_HALF + 2, y, !i));
  for (const y of [...ys].reverse()) line(riverX(y) + RIVER_HALF - 1, y, false);
  p.closePath();
  for (const b of BRIDGES) {
    [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h + 3], [b.x, b.y + b.h + 3]].forEach(([x, y], i) => line(x, y, !i, 1));
    p.closePath();
  }
  mask = p;
  return p;
}

/** Água logo abaixo de um ponto na tela (a mesma coluna), a no máximo `reach` px de mundo; null se não houver. */
export function waterBelow(x: number, y: number, reach = 34): Point | null {
  for (let s = 0; s <= reach; s++) if (y + s < ISLAND_H - 30 && bankDistance(x + s, y + s) === 0 && heightAt(x + s, y + s) > 0) return { x: x + s, y: y + s };
  return null;
}

/** Fatia do reflexo, em pixels do sprite. */
const STRIP = 4;

/** Reflexos tremidos no rio: um só recorte por quadro, sprites (em dobro da resolução lógica) já prontos em cache. */
export function drawReflections(ctx: Ctx, list: Mirror[], t: number) {
  const near = list.filter((m) => m.at || bankDistance(m.x, m.y) <= REFLECT_DIST);
  if (!near.length) return;
  ctx.save();
  ctx.clip(riverMask(), 'evenodd');
  ctx.globalAlpha = 0.3;
  for (const m of near) {
    const p = worldToIso(m.x, m.y, 1);
    // o espelho fica meio nível abaixo do pé; sob a ponte, a imagem sai do outro lado dela
    const bridge = BRIDGES.some((b) => inRect(b, m.x, m.y, 2));
    const base = Math.round(m.at ? m.at.y : p.sy + (bridge ? 0.5 : 0.25) * LIFT);
    const left = m.at ? m.at.x : p.sx;
    // de um prédio basta a parte que cabe no rio
    for (let k = 0; k * 2 < Math.min(m.foot, 110); k += STRIP / 2) {
      const sy = m.foot - k * 2 - STRIP;
      if (sy < 0) break;
      const dx = Math.round(Math.sin(t * 2 + (base + k) * 0.3) * 2) / 2;
      ctx.save();
      ctx.translate(left + dx, base + k + STRIP / 2);
      ctx.scale(m.flip ? -1 : 1, -1);
      ctx.drawImage(m.sprite, 0, sy, m.sprite.width, STRIP, -m.ax / 2, 0, m.sprite.width / 2, STRIP / 2);
      ctx.restore();
    }
  }
  ctx.restore();
}
