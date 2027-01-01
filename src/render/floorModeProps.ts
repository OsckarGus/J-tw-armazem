import { Pix } from './iso/pix';

/** Peças dos andares com objetivo: Mercador Ferido, Artefato e saída. Desenhadas uma vez. */
const cache = new Map<string, HTMLCanvasElement>();
const keep = (key: string, make: () => Pix) => {
  let c = cache.get(key);
  if (!c) cache.set(key, (c = make().canvas()));
  return c;
};

/** Mercador Ferido, 32×48 como os heróis, mancando com um cajado e a mochila cheia. */
export function merchantSprite(frame: number): HTMLCanvasElement {
  const f = frame % 4;
  return keep(`mercador${f}`, () => {
    const p = new Pix(32, 48);
    const bob = f % 2;
    const step = [0, 2, 0, -1][f];
    // pernas: a da frente enfaixada
    p.rect(13 - step, 37, 4, 8, '#4a3a2c');
    p.rect(18 + step, 37, 4, 8, '#5f4a38');
    p.rect(18 + step, 39, 4, 1, '#f1f5f9');
    p.rect(18 + step, 41, 4, 1, '#dc2626');
    p.rect(12 - step, 44, 6, 2, '#2b1d12');
    p.rect(18 + step, 44, 6, 2, '#2b1d12');
    // mochila
    p.ball(9, 27 + bob, 6, 9, ['#6b4423', '#8f6032', '#a97a45'], 2);
    p.rect(4, 19 + bob, 11, 3, '#c9a268');
    p.rect(5, 16 + bob, 4, 3, '#7c3aed');
    p.rect(10, 17 + bob, 3, 2, '#22c55e');
    // túnica
    p.rect(12, 23 + bob, 11, 15, '#2f6f5e');
    p.rect(12, 23 + bob, 3, 15, '#24574a');
    p.rect(12, 31 + bob, 11, 2, '#c9a268');
    p.rect(19, 24 + bob, 3, 4, '#f1f5f9');
    p.rect(20, 25 + bob, 1, 2, '#dc2626');
    // cabeça: barba e chapéu de viagem
    p.rect(14, 12 + bob, 9, 9, '#e0ac86');
    p.rect(14, 18 + bob, 9, 5, '#d6d3d1');
    p.rect(20, 14 + bob, 1, 2, '#1f2937');
    p.rect(11, 10 + bob, 15, 2, '#7a4b25');
    p.rect(14, 6 + bob, 9, 4, '#8f6032');
    p.rect(14, 9 + bob, 9, 1, '#dc2626');
    // braço e cajado
    p.rect(22, 26 + bob, 5, 3, '#2f6f5e');
    p.rect(26, 26 + bob, 2, 3, '#e0ac86');
    p.rect(27, 16, 2, 30, '#8b5a2b');
    return p.outline('#17110b');
  });
}

/** Artefato da Extração: um ídolo de ouro com a joia acesa. */
export const artifactSprite = () => keep('artefato', () => {
  const p = new Pix(22, 26);
  p.rect(4, 21, 14, 3, '#b45309');
  p.rect(6, 18, 10, 3, '#d97706');
  p.ball(11, 11, 7, 8, ['#92400e', '#d97706', '#fbbf24', '#fef08a'], 3);
  p.rect(8, 9, 6, 6, '#7c2d12');
  p.rect(9, 10, 4, 4, '#22d3ee');
  p.rect(9, 10, 2, 2, '#ecfeff');
  p.rect(3, 6, 2, 7, '#fbbf24');
  p.rect(17, 6, 2, 7, '#fbbf24');
  return p.outline('#1c0f05');
});

/** Porta de saída, no ponto onde o grupo começou. */
export const exitSprite = () => keep('saida', () => {
  const p = new Pix(52, 84);
  p.rect(0, 0, 52, 84, '#4b5563');
  for (let y = 0; y < 84; y += 7) for (let x = (y / 7) % 2 ? 0 : 5; x < 52; x += 10) p.rect(x, y, 9, 6, (x + y) % 3 ? '#6b7280' : '#7b8494');
  p.rect(9, 9, 34, 75, '#0ea5e9');
  p.rect(13, 13, 26, 71, '#7dd3fc');
  p.rect(18, 19, 16, 65, '#e0f2fe');
  return p.outline('#111827');
});
