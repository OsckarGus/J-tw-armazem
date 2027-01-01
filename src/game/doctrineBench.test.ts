import { describe, expect, it } from 'vitest';
import type { DoctrineId, Hero, HeroClass, Rarity } from '../types';
import type { Difficulty } from '../data/difficulty';
import type { FloorMode } from '../data/floorModes';
import { simulateBattle } from './battle/engine';
import { gainHeroXp, generateHero } from './heroes';
import { mulberry32 } from './rng';

/** Banco de provas das doutrinas: cenários e sementes fixos. A tabela final está em `docs/spec/v8.0.md`. */
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
const SEEDS = 30;
const PLANS = [undefined, 'falange', 'conjuradores', 'pinca', 'emboscada'] as const;

const squad = (rarity: Rarity, level: number): Hero[] => CLASSES.map((c, i) => {
  const h = { ...generateHero(mulberry32(400 + i), rarity, new Set(), 0, c), id: `b${i}`, traits: ['glutao', 'sociavel'] as Hero['traits'] };
  return { ...gainHeroXp({ ...h, levelCap: level }, 1e9).hero, energy: 100 };
});

interface Scenario { name: string; floor: number; rarity: Rarity; level: number; difficulty: Difficulty; mode?: FloorMode }
const SCENARIOS: Scenario[] = [
  { name: 'Aniquilação', floor: 15, rarity: 4, level: 25, difficulty: 'pesadelo' },
  { name: 'Chefe', floor: 20, rarity: 4, level: 30, difficulty: 'normal' },
  { name: 'Extração', floor: 13, rarity: 4, level: 22, difficulty: 'pesadelo', mode: 'extracao' },
  { name: 'Escolta', floor: 17, rarity: 4, level: 28, difficulty: 'pesadelo', mode: 'escolta' },
  { name: 'Cerco', floor: 18, rarity: 4, level: 28, difficulty: 'pesadelo', mode: 'cerco' },
];

const rate = (s: Scenario, doctrine?: DoctrineId) => {
  const team = squad(s.rarity, s.level);
  let wins = 0;
  for (let i = 1; i <= SEEDS; i++) {
    if (simulateBattle(team, s.floor, i * 7919, { difficulty: s.difficulty, ...(s.mode ? { mode: s.mode } : {}), ...(doctrine ? { doctrine } : {}) }).phase === 'victory') wins++;
  }
  return (wins / SEEDS) * 100;
};

describe('doutrinas em equilíbrio', () => {
  const table = SCENARIOS.map((s) => PLANS.map((d) => rate(s, d)));
  const mean = PLANS.map((_, k) => table.reduce((n, row) => n + row[k], 0) / table.length);
  const shown = SCENARIOS.map((s, i) => `${s.name}: ${table[i].map((v) => v.toFixed(0)).join(' / ')}`).join('\n');

  it('nenhuma é pior que lutar sem doutrina, e a melhor não dispara', () => {
    for (let k = 1; k < PLANS.length; k++) expect(mean[k], shown).toBeGreaterThanOrEqual(mean[0]);
    const own = mean.slice(1);
    expect(Math.max(...own) - Math.min(...own), shown).toBeLessThanOrEqual(20);
  });

  it('cada uma tem um lugar onde é a melhor escolha, ou quase', () => {
    for (const d of ['conjuradores', 'pinca', 'emboscada'] as const) {
      const k = PLANS.indexOf(d);
      expect(table.some((row) => row[k] > row[0] && Math.max(...row) - row[k] <= 5), `${d}\n${shown}`).toBe(true);
    }
  });
});
