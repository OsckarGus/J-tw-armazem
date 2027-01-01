import { describe, expect, it } from 'vitest';
import type { GameState, Hero, HeroClass, Rarity } from '../types';
import { FLOOR_MODES, MODE_INFO } from '../data/floorModes';
import { BattleEngine, simulateBattle } from './battle/engine';
import { floorThreat } from './tower';
import { FLOOR_LORE } from './towerLore';
import { gainHeroXp, generateHero } from './heroes';
import { promoteLabel } from './promotion';
import { mulberry32 } from './rng';
import { createInitialState } from './state';

const NOW = Date.UTC(2026, 9, 10, 12);
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];

/** Um herói de cada classe, com traços neutros e Rank D. */
export const party = (n: number, level: number, rarity: Rarity): Hero[] => Array.from({ length: n }, (_, i) => {
  const h = generateHero(mulberry32(900 + i), rarity, new Set(), NOW, CLASSES[i % 5]);
  return { ...gainHeroXp({ ...h, id: `h${i}`, potential: 'D', traits: ['glutao', 'sociavel'], levelCap: Math.max(h.levelCap, level) }, 1e9).hero, level, energy: 100, satiety: 100 };
});
export const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, ...extra });

const ESCORT_V7 = ['victory 36.80 0', 'victory 36.43 0', 'victory 37.27 0', 'victory 46.93 0', 'victory 46.90 0', 'victory 47.37 0'];

describe('A: coerência', () => {
  it('na Escolta anda um Sobrevivente Ferido, com os mesmos números de antes', () => {
    const team = party(5, 20, 3);
    const e = new BattleEngine(team, 7, 2, { mode: 'escolta' });
    expect(e.ally).toMatchObject({ name: 'Sobrevivente Ferido', atk: 0 });
    expect(e.ally!.maxHp).toBeCloseTo((e.heroes.reduce((n, h) => n + h.maxHp, 0) / 5) * 0.6);
    // gravado no código da V7
    const runs = [7, 17].flatMap((f) => [1, 2, 3].map((s) => simulateBattle(team, f, s, { mode: 'escolta' }))).map((r) => `${r.phase} ${r.time.toFixed(2)} ${r.deadIds.length}`);
    expect(runs).toEqual(ESCORT_V7);
  });

  it('nenhum texto da Torre oferece troca', () => {
    const texts = [...Object.values(MODE_INFO).flatMap((m) => [m.name, m.desc]), ...FLOOR_LORE.map((l) => JSON.stringify(l)), ...Object.keys(FLOOR_MODES).map((f) => floorThreat(Number(f)))];
    for (const t of texts) expect(t).not.toMatch(/negoci|comprar|vender|\bloja\b|mercador ferido/i);
  });

  it('a frase de promoção usa o nível da estrela, não o teto antigo', () => {
    const h: Hero = { ...party(1, 32, 4)[0], rarity: 4, potential: 'B', levelCap: 60 };
    expect(promoteLabel(h)).toBe('Promove a partir do Nv.46');
    expect(promoteLabel({ ...h, level: 52 })).toBe('Pronto para promover (Nv.52/60)');
    expect(promoteLabel({ ...h, rarity: 7 })).toBe('No topo');
  });
});
