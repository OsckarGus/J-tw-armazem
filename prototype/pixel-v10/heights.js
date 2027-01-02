// Altura e porte determinísticos, derivados do id. O mesmo herói nunca muda de altura.
const hash = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const HEIGHTS = {
  escudeiro: [188, 208],
  guerreiro: [164, 199],
  arqueiro: [150, 175],
  mago: [157, 186],
  assassino: [160, 186],
};
/** O sexo desloca só a distribuição dentro da faixa; não cria limites artificiais. */
export function heightOf(id, cls, sex) {
  const [lo, hi] = HEIGHTS[cls]; const r = (hash(`${id}|altura`) % 10001) / 10000;
  // curva em sino aproximada, com homens um pouco para cima e mulheres um pouco para baixo, mas com sobreposição grande
  const r2 = (hash(`${id}|altura2`) % 10001) / 10000; let t = (r + r2) / 2;
  t = Math.max(0, Math.min(1, t + (sex === 'm' ? 0.08 : -0.06)));
  return Math.round(lo + (hi - lo) * t);
}
export function buildOf(id, cls, sex) {
  const n = hash(`${id}|porte`) % 100;
  if (cls === 'escudeiro') return n < 55 ? 'pesado' : 'normal';
  if (cls === 'arqueiro' || cls === 'assassino') return n < 58 ? 'esguio' : 'normal';
  if (cls === 'guerreiro') return n < 28 ? 'pesado' : n < 50 ? 'esguio' : 'normal';
  return n < 62 ? 'esguio' : 'normal';
}
/** Altura visual do normal: 56–70 px, sem esticar pixels depois de desenhar. */
export const normalPixelHeight = (cm) => Math.round(56 + (cm - 150) / 58 * 14);
/** No Lobby, a cabeça continua chibi; a altura varia menos (35–43 px) para preservar o estilo mini. */
export const miniPixelHeight = (cm) => Math.round(35 + (cm - 150) / 58 * 8);
