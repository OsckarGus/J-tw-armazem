import { describe, expect, it } from 'vitest';
import type { DoctrineId, Hero, HeroClass } from '../types';
import { RECIPES } from '../data/forge';
import type { Difficulty } from '../data/difficulty';
import { betFor } from './bets';
import { simulateBattle } from './battle/engine';
import { bossOf } from './bestiary';
import { makeItem } from './forge';
import { gainHeroXp, generateHero } from './heroes';
import { mulberry32 } from './rng';
import { INTEL } from './tactics/investigation';

const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
const WEAPON: Record<HeroClass, string> = { guerreiro: 'espada_aco', assassino: 'espada_aco', mago: 'cajado_runico', escudeiro: 'escudo_pesado', arqueiro: 'arco_longo' };
const forged = (id: string, q: 'lendaria' | 'mitica') => makeItem(RECIPES.find((r) => r.id === id)!, q);

/** O melhor grupo possível sem História Pessoal: um 7★ Nv.80 de cada classe, Lendárias e uma Mítica. */
const sealedParty = (seed: number): Hero[] => CLASSES.map((c, i) => {
  const raw = generateHero(mulberry32(seed + i), 7, new Set(), 0, c);
  const h = gainHeroXp({ ...raw, id: `b${i}`, traits: ['glutao', 'sociavel'], potential: 'D', levelCap: 80, energy: 100 }, 1e9).hero;
  return { ...h, equipment: { ...h.equipment, weapon: forged(WEAPON[c], i === 1 ? 'mitica' : 'lendaria'), armor: forged(c === 'mago' ? 'manto_cristal' : 'placas', 'lendaria') } };
});

describe('B.3: o Andar 100 não cai no Nv.80', () => {
  // as sementes se repartem entre as doutrinas: a melhor delas também precisa dar zero
  const doctrines: (DoctrineId | undefined)[] = [undefined, 'falange', 'conjuradores', 'pinca', 'emboscada'];
  it.each<[Difficulty, number]>([['normal', 50], ['pesadelo', 50], ['inferno', 50]])('%s (%i sementes): 0%% com Dossiê, Manual Nv.3, Capitão, Fé 100 e qualquer doutrina', (difficulty, seeds) => {
    for (const doctrine of doctrines) {
      let wins = 0;
      for (let s = 1; s <= seeds; s++) {
        const r = simulateBattle(sealedParty(900 + (s % 4) * 50), 100, s * 101, { difficulty, bet: betFor(100, s * 101), captain: true, limitBreak: { faith: 100 }, intel: INTEL.completo, bestiary: { [bossOf(100)]: 3 }, ...(doctrine ? { doctrine } : {}) });
        if (r.phase === 'victory') wins++;
      }
      expect(wins, `${difficulty} ${doctrine ?? 'sem doutrina'}`).toBe(0);
    }
  }, 60_000);
});
