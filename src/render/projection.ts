import { GROUND_BOTTOM, GROUND_TOP } from '../game/battle/engine';

/** Escala de uma unidade pela profundidade: 0,86 no fundo da arena, 1,10 na frente. */
export const depthScale = (y: number) => 0.86 + (0.24 * (Math.max(GROUND_TOP, Math.min(GROUND_BOTTOM, y)) - GROUND_TOP)) / (GROUND_BOTTOM - GROUND_TOP);

/**
 * Prende a escala a degraus de 0,125 (0,25 no canvas 2×) para os pixels não ficarem borrados.
 * Com degraus de 0,5 no canvas 2× todas as faixas cairiam em 1,0 e a profundidade sumiria.
 */
export const snapScale = (s: number) => Math.round(s * 8) / 8;

/** Alturas das fileiras de lajotas: baixas ao fundo, altas na frente. Somam `h`. */
export function floorRows(h: number, rows = 8): number[] {
  const total = (rows * (rows + 5)) / 2;
  const out: number[] = [];
  let acc = 0;
  let sum = 0;
  for (let i = 0; i < rows; i++) {
    sum += i + 3;
    const end = Math.round((sum / total) * h);
    out.push(end - acc);
    acc = end;
  }
  return out;
}
