import { Pix } from './iso/pix';

/** Peças dos andares com objetivo: Sobrevivente Ferido, Artefato e saída. Desenhadas uma vez. */
const cache = new Map<string, HTMLCanvasElement>();
const keep = (key: string, make: () => Pix) => {
  let c = cache.get(key);
  if (!c) cache.set(key, (c = make().canvas()));
  return c;
};

/** Sobrevivente Ferido, 32×48 como os heróis: candidato de outro Lobby, enfaixado e apoiado num cajado. */
export function survivorSprite(frame: number): HTMLCanvasElement {
  const f = frame % 4;
  return keep(`sobrevivente${f}`, () => {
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
    // capa rasgada do outro Lobby
    p.rect(10, 22 + bob, 4, 15, '#7f1d1d');
    p.rect(9, 26 + bob, 2, 8, '#991b1b');
    p.rect(11, 37 + bob, 2, 2, '#7f1d1d');
    // túnica com faixas no peito
    p.rect(12, 23 + bob, 11, 15, '#52607a');
    p.rect(12, 23 + bob, 3, 15, '#3d495f');
    p.rect(12, 29 + bob, 11, 2, '#f1f5f9');
    p.rect(12, 32 + bob, 11, 2, '#e2e8f0');
    p.rect(16, 30 + bob, 3, 2, '#dc2626');
    p.rect(19, 24 + bob, 3, 4, '#f1f5f9');
    p.rect(20, 25 + bob, 1, 2, '#dc2626');
    // cabeça: barba por fazer e atadura na testa
    p.rect(14, 12 + bob, 9, 9, '#e0ac86');
    p.rect(14, 18 + bob, 9, 3, '#b08968');
    p.rect(20, 14 + bob, 1, 2, '#1f2937');
    p.rect(13, 7 + bob, 10, 4, '#4b3221');
    p.rect(12, 9 + bob, 3, 7, '#4b3221');
    p.rect(13, 11 + bob, 10, 2, '#f1f5f9');
    p.rect(19, 11 + bob, 2, 2, '#dc2626');
    // braço e cajado
    p.rect(22, 26 + bob, 5, 3, '#52607a');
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

/** Barricada do Cerco: caixotes, tábuas e estacas. Racha conforme perde vida (0 inteira, 2 quase no chão). */
export const barricadeSprite = (damage: 0 | 1 | 2) => keep(`barricada${damage}`, () => {
  const p = new Pix(38, 48);
  const WOOD = ['#5b3a1e', '#7a5230', '#96683f'];
  for (const [x, y, w, h] of [[3, 28, 16, 17], [18, 30, 17, 15], [9, 13, 18, 16]]) {
    if (damage === 2 && y === 13) continue;
    p.rect(x, y, w, h, WOOD[1]);
    p.rect(x, y, w, 2, WOOD[2]);
    p.rect(x, y + h - 2, w, 2, WOOD[0]);
    p.rect(x, y, 2, h, WOOD[0]);
    p.rect(x + w - 2, y, 2, h, WOOD[0]);
    for (let i = 3; i < Math.min(w, h) - 3; i++) p.rect(x + i, y + i, 2, 1, WOOD[0]);
  }
  for (const [x, top] of [[1, 18], [30, 14], [34, 24]]) {
    const cut = damage * 5;
    p.rect(x, top + cut, 3, 46 - top - cut, '#8a6a45');
    p.rect(x + 1, top - 3 + cut, 1, 3, '#d6c19c');
  }
  p.rect(0, 33, 38, 3, '#a97a45');
  p.rect(0, 36, 38, 1, '#5b3a1e');
  for (const x of [5, 19, 32]) p.rect(x, 34, 1, 1, '#e5e7eb');
  if (damage) for (let i = 0; i < 7; i++) p.rect(21 - (i % 3) * 2, 15 + i * 4, 2, 4, '#2b1a0d');
  return p.outline('#17110b');
});
