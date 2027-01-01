import { describe, expect, it } from 'vitest';
import type { Hero, HeroClass } from '../types';
import type { Difficulty } from '../data/difficulty';
import { RECIPES } from '../data/forge';
import { betFor } from './bets';
import { simulateBattle } from './battle/engine';
import { makeItem } from './forge';
import { gainHeroXp, generateHero } from './heroes';
import { mulberry32 } from './rng';

/** Metas da curva 51–100: 20 sementes, um herói de cada classe, com a Aposta que cada semente sorteia. */
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
const WEAPON: Record<HeroClass, string> = { guerreiro: 'espada_aco', assassino: 'espada_aco', mago: 'cajado_runico', escudeiro: 'escudo_pesado', arqueiro: 'arco_longo' };
const forged = (id: string, q: 'lendaria' | 'mitica') => makeItem(RECIPES.find((r) => r.id === id)!, q);

function party(seed: number, level: number, o: { gear?: boolean; mythic?: boolean; awakened?: boolean } = {}): Hero[] {
  return CLASSES.map((c, i) => {
    const raw = generateHero(mulberry32(seed + i), 7, new Set(), 0, c);
    let h = gainHeroXp({ ...raw, id: `b${i}`, traits: ['glutao', 'sociavel'], potential: 'D', levelCap: level, energy: 100 }, 1e9).hero;
    if (o.awakened) h = { ...h, stats: Object.fromEntries(Object.entries(h.stats).map(([k, v]) => [k, v * 1.1])) as unknown as Hero['stats'] };
    if (o.gear) h = { ...h, equipment: { ...h.equipment, weapon: forged(WEAPON[c], o.mythic && i === 1 ? 'mitica' : 'lendaria'), armor: forged(c === 'mago' ? 'manto_cristal' : 'placas', 'lendaria') } };
    return h;
  });
}

function winRate(floor: number, build: (seed: number) => Hero[], difficulty: Difficulty = 'normal') {
  let wins = 0;
  for (let s = 1; s <= 20; s++) if (simulateBattle(build(900 + (s % 4) * 50), floor, s * 101, { difficulty, bet: betFor(floor, s * 101) }).phase === 'victory') wins++;
  return wins / 20;
}

describe('curva dos andares 51–100', () => {
  it('7★ Nv80 sem equipamento vence o 50, mas o 60 em no máximo 30%', () => {
    expect(winRate(50, (s) => party(s, 80))).toBeGreaterThanOrEqual(0.9);
    expect(winRate(60, (s) => party(s, 80))).toBeLessThanOrEqual(0.3);
  }, 30_000);

  it('7★ Nv80 com arma e armadura Lendárias vence o 75 entre 40% e 80%', () => {
    const r = winRate(75, (s) => party(s, 80, { gear: true }));
    expect(r).toBeGreaterThanOrEqual(0.4);
    expect(r).toBeLessThanOrEqual(0.8);
  }, 30_000);

  it('Despertos Nv100 com Lendárias e uma Mítica vencem o 100 entre 40% e 80%; no Inferno, no máximo 30%', () => {
    const team = (s: number) => party(s, 100, { gear: true, mythic: true, awakened: true });
    const r = winRate(100, team);
    expect(r).toBeGreaterThanOrEqual(0.4);
    expect(r).toBeLessThanOrEqual(0.8);
    expect(winRate(100, team, 'inferno')).toBeLessThanOrEqual(0.3);
  }, 30_000);
});
