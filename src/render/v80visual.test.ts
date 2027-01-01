import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_CHAPTERS } from '../game/towerLore';
import { BIOMES, makeFloor, makeWall } from './biomes';
import { ADMIN_BOSSES, MONSTER_FRAMES, MONSTER_LETTERS, buildMonsterGrid } from './sprites/monsterGrid';

/** Canvas de mentira: só anota as cores pintadas. */
function painted(draw: () => void): Set<string> {
  const colors = new Set<string>();
  const ctx = { set fillStyle(c: unknown) { if (typeof c === 'string') colors.add(c); }, fillRect() {}, clearRect() {}, createLinearGradient: () => ({ addColorStop() {} }) };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  draw();
  return colors;
}
afterEach(() => vi.unstubAllGlobals());

const ids = ALL_CHAPTERS.map((c) => c.biome);

describe('D: cenários e chefes dos andares 51–100', () => {
  it('cada bioma novo tem parede, chão, luz e destaque diferentes de todos os outros', () => {
    for (const key of ['wall', 'floor', 'accent'] as const) expect(new Set(ids.map((id) => BIOMES[id][key])).size, key).toBe(20);
    for (const make of [makeWall, makeFloor]) {
      const all = ids.map((id) => [...painted(() => make(id))].sort().join());
      expect(new Set(all).size).toBe(20);
      for (const id of ids.slice(10)) expect(painted(() => make(id)).size, id).toBeGreaterThan(8);
    }
  });

  it('os dez chefes novos têm cinco quadros diferentes, no tamanho certo e só com letras da paleta', () => {
    expect([...ADMIN_BOSSES].sort()).toEqual(ALL_CHAPTERS.slice(10).map((c) => c.boss).sort());
    for (const kind of ADMIN_BOSSES) {
      const frames = (['idle', 'attack', 'hurt'] as const).flatMap((a) => Array.from({ length: MONSTER_FRAMES[a] }, (_, f) => buildMonsterGrid(kind, a, f, 'heroic')));
      for (const g of frames) {
        expect(g).toHaveLength(48);
        expect(g.every((r) => r.length === 48)).toBe(true);
        expect(g.flat().filter((c) => c.length !== 1 || !MONSTER_LETTERS.includes(c))).toEqual([]);
      }
      expect(new Set(frames.map((g) => g.map((r) => r.join('')).join('\n'))).size, kind).toBe(5);
    }
  });
});
