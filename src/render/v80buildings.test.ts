import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUILDINGS } from '../game/islandMap';
import { buildingArt, stageOf } from './iso/architecture';

const BUILDING_IDS = Object.keys(BUILDINGS) as (keyof typeof BUILDINGS)[];

/** Canvas de mentira que guarda os pixels escritos. */
let last: Uint8ClampedArray;
beforeAll(() => {
  const ctx = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (img: { data: Uint8ClampedArray }) => void (last = img.data),
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
});
afterAll(() => vi.unstubAllGlobals());

/** Cores e silhueta (só a opacidade) de um prédio, resumidas em dois números. */
function look(id: (typeof BUILDING_IDS)[number], level: number, on = false) {
  const art = buildingArt(id, level, on);
  let [pixels, shape] = [7, 7];
  last.forEach((v, i) => {
    pixels = (Math.imul(pixels, 31) + v) | 0;
    if (i % 4 === 3) shape = (Math.imul(shape, 31) + (v ? 1 : 0)) | 0;
  });
  return { pixels, shape, art };
}

describe('E.2: a ilha evolui à vista', () => {
  it('os níveis caem em lote, cabana, oficina e fortaleza', () => {
    expect([0, 1, 2, 3, 4, 5].map(stageOf)).toEqual([0, 1, 1, 2, 2, 3]);
  });

  for (const id of BUILDING_IDS) {
    it(`${id}: cada estágio tem outra silhueta, e o nível do meio muda só os detalhes`, () => {
      const [n0, n1, n2, n3, n4, n5] = [0, 1, 2, 3, 4, 5].map((l) => look(id, l));
      expect(new Set([n0, n1, n3, n5].map((x) => x.shape)).size).toBe(4);
      expect([n2.shape, n4.shape]).toEqual([n1.shape, n3.shape]);
      expect(n2.pixels).not.toBe(n1.pixels);
      expect(n4.pixels).not.toBe(n3.pixels);
      // as luzes acendem sem mudar o contorno, e o desenho fica guardado
      const lit = look(id, 5, true);
      expect(lit.shape).toBe(n5.shape);
      expect(lit.pixels).not.toBe(n5.pixels);
      expect(buildingArt(id, 5, true)).toBe(lit.art);
      expect([n1.art.flags.length, n5.art.flags.length]).toEqual([0, 1]);
    });
  }
});
