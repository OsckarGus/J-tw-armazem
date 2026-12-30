import { expect, it } from 'vitest';
import type { Hero, TraitId } from '../types';
import { RECIPES } from '../data/forge';
import { simulateBattle } from './battle/engine';
import { gainHeroXp, generateHero, heroXpToNext } from './heroes';
import { mulberry32 } from './rng';

/** Regressão da Torre: resultados gravados na V5.0, antes de qualquer mudança da V6. Não regrave estes números. */
const T = () => ['sortudo', 'teimoso'] as [TraitId, TraitId];
const toLevel = (lv: number) => { let x = 0; for (let l = 1; l < lv; l++) x += heroXpToNext(l); return x; };
const FORGED: Record<string, string> = { guerreiro: 'espada_aco', assassino: 'espada_aco', mago: 'cajado_runico', escudeiro: 'escudo_pesado', arqueiro: 'arco_longo' };
function party(n: number, lvl: number, rarity: number, forged: boolean, seed = 1): Hero[] {
  const rng = mulberry32(seed);
  const cls = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
  return Array.from({ length: n }, (_, i) => {
    let h: Hero = { ...generateHero(rng, rarity as Hero['rarity'], new Set(), 0, cls[i]), traits: T(), levelCap: 80, id: `p${seed}-${i}` };
    h = gainHeroXp(h, toLevel(lvl)).hero;
    if (forged) { const r = RECIPES.find((x) => x.id === FORGED[h.heroClass])!; h = { ...h, equipment: { ...h.equipment, weapon: { name: r.name, bonus: r.bonus } } }; }
    return h;
  });
}

const GROUPS = [party(4, 12, 2, false, 1), party(5, 30, 4, true, 2), party(5, 65, 6, true, 3)];

/** [grupo, andar, dificuldade, semente, desfecho, mortos, tempo em s] */
const EXPECTED: [number, number, 'normal' | 'inferno', number, string, string, number][] = [
  [0, 1, 'normal', 1, 'victory', '', 21.1],
  [0, 1, 'normal', 2, 'victory', '', 22.1],
  [0, 1, 'normal', 3, 'victory', '', 22.4],
  [0, 1, 'inferno', 1, 'victory', '', 25.3],
  [0, 1, 'inferno', 2, 'victory', '', 25.6],
  [0, 1, 'inferno', 3, 'victory', '', 25.2],
  [0, 5, 'normal', 1, 'victory', '', 43.1],
  [0, 5, 'normal', 2, 'victory', '', 43.3],
  [0, 5, 'normal', 3, 'victory', '', 44.6],
  [0, 5, 'inferno', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 57.6],
  [0, 5, 'inferno', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 57.6],
  [0, 5, 'inferno', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 59.6],
  [0, 10, 'normal', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 59],
  [0, 10, 'normal', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 61.4],
  [0, 10, 'normal', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 61.2],
  [0, 10, 'inferno', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 25.6],
  [0, 10, 'inferno', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 28.6],
  [0, 10, 'inferno', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 24.9],
  [0, 25, 'normal', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 11],
  [0, 25, 'normal', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 12.3],
  [0, 25, 'normal', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 11.2],
  [0, 25, 'inferno', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 10.4],
  [0, 25, 'inferno', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 10.3],
  [0, 25, 'inferno', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 10.5],
  [0, 50, 'normal', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 10.2],
  [0, 50, 'normal', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 10.2],
  [0, 50, 'normal', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 9.9],
  [0, 50, 'inferno', 1, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 9.8],
  [0, 50, 'inferno', 2, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 9.8],
  [0, 50, 'inferno', 3, 'defeat', 'p1-0,p1-1,p1-2,p1-3', 9.7],
  [1, 1, 'normal', 1, 'victory', '', 21.2],
  [1, 1, 'normal', 2, 'victory', '', 20.2],
  [1, 1, 'normal', 3, 'victory', '', 20.5],
  [1, 1, 'inferno', 1, 'victory', '', 21.2],
  [1, 1, 'inferno', 2, 'victory', '', 21.3],
  [1, 1, 'inferno', 3, 'victory', '', 21.2],
  [1, 5, 'normal', 1, 'victory', '', 31.3],
  [1, 5, 'normal', 2, 'victory', '', 31.5],
  [1, 5, 'normal', 3, 'victory', '', 31.7],
  [1, 5, 'inferno', 1, 'victory', '', 33],
  [1, 5, 'inferno', 2, 'victory', '', 33],
  [1, 5, 'inferno', 3, 'victory', '', 33.3],
  [1, 10, 'normal', 1, 'victory', '', 41],
  [1, 10, 'normal', 2, 'victory', '', 40.9],
  [1, 10, 'normal', 3, 'victory', '', 40.7],
  [1, 10, 'inferno', 1, 'victory', '', 45.6],
  [1, 10, 'inferno', 2, 'victory', '', 44.9],
  [1, 10, 'inferno', 3, 'victory', '', 45.3],
  [1, 25, 'normal', 1, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 56.4],
  [1, 25, 'normal', 2, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 56.4],
  [1, 25, 'normal', 3, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 57.6],
  [1, 25, 'inferno', 1, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 25.5],
  [1, 25, 'inferno', 2, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 26],
  [1, 25, 'inferno', 3, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 26.3],
  [1, 50, 'normal', 1, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 17.5],
  [1, 50, 'normal', 2, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 15.1],
  [1, 50, 'normal', 3, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 18.5],
  [1, 50, 'inferno', 1, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 11.8],
  [1, 50, 'inferno', 2, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 11.5],
  [1, 50, 'inferno', 3, 'defeat', 'p2-0,p2-1,p2-4,p2-2,p2-3', 11.3],
  [2, 1, 'normal', 1, 'victory', '', 19.1],
  [2, 1, 'normal', 2, 'victory', '', 19.1],
  [2, 1, 'normal', 3, 'victory', '', 19.2],
  [2, 1, 'inferno', 1, 'victory', '', 19.4],
  [2, 1, 'inferno', 2, 'victory', '', 19.2],
  [2, 1, 'inferno', 3, 'victory', '', 19.3],
  [2, 5, 'normal', 1, 'victory', '', 28.7],
  [2, 5, 'normal', 2, 'victory', '', 29],
  [2, 5, 'normal', 3, 'victory', '', 29.1],
  [2, 5, 'inferno', 1, 'victory', '', 29.4],
  [2, 5, 'inferno', 2, 'victory', '', 29.4],
  [2, 5, 'inferno', 3, 'victory', '', 29.4],
  [2, 10, 'normal', 1, 'victory', '', 35.7],
  [2, 10, 'normal', 2, 'victory', '', 36.3],
  [2, 10, 'normal', 3, 'victory', '', 35.6],
  [2, 10, 'inferno', 1, 'victory', '', 38.7],
  [2, 10, 'inferno', 2, 'victory', '', 38.8],
  [2, 10, 'inferno', 3, 'victory', '', 38.7],
  [2, 25, 'normal', 1, 'victory', '', 48.8],
  [2, 25, 'normal', 2, 'victory', '', 48.9],
  [2, 25, 'normal', 3, 'victory', '', 48.7],
  [2, 25, 'inferno', 1, 'victory', 'p3-0', 54.3],
  [2, 25, 'inferno', 2, 'victory', 'p3-0', 54.3],
  [2, 25, 'inferno', 3, 'victory', 'p3-0', 54.4],
  [2, 50, 'normal', 1, 'victory', '', 51.8],
  [2, 50, 'normal', 2, 'victory', '', 51.9],
  [2, 50, 'normal', 3, 'victory', '', 51.6],
  [2, 50, 'inferno', 1, 'defeat', 'p3-0,p3-1,p3-4,p3-2,p3-3', 56.3],
  [2, 50, 'inferno', 2, 'defeat', 'p3-0,p3-1,p3-4,p3-2,p3-3', 56.7],
  [2, 50, 'inferno', 3, 'defeat', 'p3-0,p3-1,p3-4,p3-2,p3-3', 58.5],
];

it.each(EXPECTED)('grupo %i no andar %i (%s, semente %i) é igual ao da V5.0', (g, floor, difficulty, seed, phase, dead, time) => {
  const r = simulateBattle(GROUPS[g], floor, seed, { difficulty });
  expect([r.phase, r.deadIds.join(), Math.round(r.time * 10) / 10]).toEqual([phase, dead, time]);
});
