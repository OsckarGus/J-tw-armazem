import { Layer } from './engine.js';
/** Escala vertical nearest-neighbour para a representação mini. O herói normal não usa isto. */
export function miniSized(src, targetH, outH = 46) {
  const out = new Layer(src.w + 2, outH); const top = outH - 2 - targetH;
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(src.h - 1, Math.floor(y / targetH * src.h));
    for (let x = 0; x < src.w; x++) { const p = src.get(x, sy); if (p) out.set(x + 1, top + y, p.r, p.i, p.e); }
  }
  return out;
}
