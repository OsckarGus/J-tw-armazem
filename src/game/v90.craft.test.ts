import { describe, expect, it } from 'vitest';
import { RARE_BREWS } from '../data/alchemy';
import { RECIPES, recipeById } from '../data/forge';
import type { GameState, Hero } from '../types';
import { brewError, startBrew } from './alchemy';
import { MASTER_BANQUET, prepareBanquet, serveBanquet } from './buildings';
import { carpentryError, startCarpentry } from './carpentry';
import { craftLevel, craftXpToNext, strikeXp } from './craft';
import { advanceForge, startForgeJob, upgradeItem } from './forge';
import { applyQuality, qualityFromStrikes, type StrikeResult } from './forgeQuality';
import { generateHero } from './heroes';
import { loyaltyOf } from './loyalty';
import { mulberry32 } from './rng';
import { createInitialState, normalizeState } from './state';
import { useElixir } from './sanity';
import { reducer, type Action } from '../store/reducer';

const NOW = Date.UTC(2026, 6, 10, 15);
const MISS = { hit: false, perfect: false };
const HIT = { hit: true, perfect: false };
const BEST = { hit: true, perfect: true };
const of = (n: number, s: StrikeResult) => Array<StrikeResult>(n).fill(s);
/** XP total para estar no nível. */
const xpFor = (level: number) => Array.from({ length: level - 1 }, (_, i) => craftXpToNext(i + 1)).reduce((a, b) => a + b, 0);
const world = (level = 1): GameState => {
  const s = createInitialState(NOW);
  const heroes: Hero[] = [0, 1].map((i) => ({ ...generateHero(mulberry32(i + 1), 3, new Set(), NOW, i ? 'mago' : 'guerreiro'), id: `h${i}`, sanity: 20 }));
  const inventory = Object.fromEntries(['racao', 'minerio_ferro', 'minerio_cristal', 'madeira', 'elixir_sanidade', 'livro_habilidade'].map((id) => [id, 500]));
  return { ...s, heroes, craft: { xp: xpFor(level) }, currency: { ...s.currency, gold: 1e6 }, inventory: { ...s.inventory, ...inventory }, island: { ...s.island, buildings: { ...s.island.buildings, carpentry: 1, maze: 1 } } };
};

describe('V9 I: Proficiência de Ofício', () => {
  it('níveis pelos limiares, de 1 a 10', () => {
    expect(craftXpToNext(1)).toBe(120);
    for (let n = 2; n <= 10; n++) expect([craftLevel(xpFor(n) - 1), craftLevel(xpFor(n))]).toEqual([n - 1, n]);
    expect(craftLevel(1e9)).toBe(10);
  });

  it('cada minigame dá XP pelos acertos, e nada sem minigame', () => {
    expect([strikeXp([]), strikeXp(of(3, MISS)), strikeXp(of(3, HIT)), strikeXp([HIT, BEST, MISS])]).toEqual([0, 0, 25, 30]);
    const forged = advanceForge(startForgeJob(world(), 'espada_aco', null, 'comum', NOW), 999, NOW);
    const cases: [GameState, (strikes: StrikeResult[]) => Action, number][] = [
      [world(), (strikes) => ({ type: 'FORGE_START', recipeId: 'espada_aco', forHeroId: null, quality: 'comum', strikes }), 3],
      [forged, (strikes) => ({ type: 'FORGE_UPGRADE', itemId: forged.items[0].id!, strikes }), 3],
      [world(), (strikes) => ({ type: 'CARPENTRY_START', recipeId: 'arco_composto', forHeroId: null, strikes }), 3],
      [world(), (strikes) => ({ type: 'BREW', id: 'pocao', strikes }), 6],
      [world(), (strikes) => ({ type: 'PREPARE_BANQUET', strikes }), 6],
      [world(), (strikes) => ({ type: 'EVOLVE_BUILDING', building: 'training', strikes }), 3],
      [world(), (strikes) => ({ type: 'MAZE_SESSION', strikes }), 6],
    ];
    for (const [s, action, n] of cases) {
      const played = reducer(s, action(of(n, HIT)))!;
      expect(played.craft!.xp, action([]).type).toBe(10 + 5 * n);
      const plain = reducer(s, action([]))!;
      expect(plain).not.toBe(s);
      expect(plain.craft!.xp, action([]).type).toBe(0);
    }
    // trabalho recusado não ensina nada
    const poor = { ...world(), currency: { ...world().currency, gold: 0 } };
    expect(reducer(poor, cases[0][1](of(3, BEST)))!.craft!.xp).toBe(0);
  });

  it('margem: 0 é a regra de sempre, 1 perdoa um erro, 2 também sobe um acerto', () => {
    const q = (s: StrikeResult[], margin?: number) => qualityFromStrikes(s, 3, margin);
    const all = [MISS, HIT, BEST].flatMap((a) => [MISS, HIT, BEST].flatMap((b) => [MISS, HIT, BEST].map((c) => [a, b, c])));
    for (const s of all) expect(q(s, 0)).toBe(q(s));
    expect([q([BEST, BEST, MISS]), q([BEST, BEST, MISS], 1), q([BEST, BEST, MISS], 2)]).toEqual(['refinada', 'obra_prima', 'lendaria']);
    expect([q([HIT, MISS, MISS]), q([HIT, MISS, MISS], 1)]).toEqual(['comum', 'refinada']);
    expect([q([HIT, HIT, BEST], 2), q([HIT, BEST, BEST], 2)]).toEqual(['obra_prima', 'lendaria']);
    expect(q([], 2)).toBe('comum');
    const at = (level: number) => startCarpentry(world(level), 'arco_composto', null, [HIT, HIT, MISS], NOW).carpentry.job!.quality;
    expect([at(3), at(4)]).toEqual(['refinada', 'obra_prima']);
    const top = (level: number) => startCarpentry(world(level), 'arco_composto', null, [HIT, BEST, BEST], NOW).carpentry.job!.quality;
    expect([top(7), top(8)]).toEqual(['obra_prima', 'lendaria']);
  });

  it('+1% por nível fica gravado na peça feita pelo Mestre', () => {
    const r = recipeById('espada_aco')!;
    const make = (s: GameState, strikes?: StrikeResult[]) => advanceForge(startForgeJob(s, r.id, null, 'obra_prima', NOW, undefined, strikes), 999, NOW).items[0];
    const plain = applyQuality(r.bonus, 'obra_prima');
    expect(make(world(10)).bonus).toEqual(plain);
    const item = make(world(10), of(3, HIT));
    expect(item.craft).toBe(10);
    expect(item.bonus.atk).toBeCloseTo(plain.atk! * 1.1, 1);
    // depois o Mestre melhora, mas a peça fica como nasceu
    expect({ ...world(10), items: [item] }.items[0].bonus).toEqual(item.bonus);
    const rough = make(world(5), of(3, HIT));
    const up = upgradeItem({ ...world(10), items: [{ ...rough, quality: 'refinada' }] }, rough.id!, of(3, HIT), NOW).items[0];
    expect([up.quality, up.craft, up.bonus.atk]).toEqual(['obra_prima', 10, item.bonus.atk]);
  });

  it('receitas raras: bloqueadas abaixo do nível e sem o minigame', () => {
    const rare = RECIPES.filter((r) => r.minCraft);
    expect(rare.map((r) => [r.name, r.minCraft])).toEqual([['Lâmina de Damasco', 3], ['Armadura de Escamas', 5], ['Cajado de Obsidiana', 8], ['Arco de Teixo Ancestral', 4], ['Escudo de Cerne', 6]]);
    for (const r of rare) {
      const start = (level: number, strikes: StrikeResult[]) => (r.workshop ? startCarpentry(world(level), r.id, null, strikes, NOW).carpentry.job : startForgeJob(world(level), r.id, null, 'comum', NOW, undefined, strikes).forge.job);
      expect(start(r.minCraft! - 1, of(3, HIT)), r.name).toBeNull();
      expect(start(r.minCraft!, []), r.name).toBeNull();
      expect(start(r.minCraft!, of(3, HIT)), r.name).toMatchObject({ recipeId: r.id });
      if (r.workshop) expect(carpentryError(world(1), r.id)).toMatch(/Nv\./);
    }
    for (const b of RARE_BREWS) {
      expect(brewError(world(b.minCraft! - 1), b.id)).toMatch(/Nv\./);
      expect(startBrew(world(b.minCraft!), b.id, [], NOW).alchemy?.job ?? null).toBeNull();
      expect(startBrew(world(b.minCraft!), b.id, of(6, HIT), NOW).alchemy!.job!.recipeId).toBe(b.id);
    }
  });

  it('um degrau acima da melhor arma comum da classe', () => {
    const sum = (b: object) => Object.entries(b).reduce((n, [k, v]) => n + (k === 'hp' ? v / 10 : v), 0);
    for (const r of RECIPES.filter((x) => x.minCraft)) {
      const common = RECIPES.filter((x) => !x.minCraft && x.slot === r.slot && (r.classes.length ? r.classes.some((c) => x.classes.includes(c)) : !x.classes.length));
      expect(sum(r.bonus), r.name).toBeGreaterThan(Math.max(...common.map((x) => sum(x.bonus))));
    }
  });

  it('Banquete do Mestre soma 5 de Sanidade e de Lealdade; Elixir Maior, 60', () => {
    expect(prepareBanquet(world(5), of(6, HIT), NOW, true).island.masterBanquets).toBeUndefined();
    const ready = prepareBanquet(world(MASTER_BANQUET.minCraft), of(6, HIT), NOW, true);
    const common = serveBanquet(prepareBanquet(world(6), of(6, HIT), NOW), NOW);
    const feast = serveBanquet(ready, NOW);
    expect(feast.heroes[0].sanity).toBe(common.heroes[0].sanity + 5);
    expect(loyaltyOf(feast.heroes[0])).toBe(loyaltyOf(common.heroes[0]) + 5);
    expect(feast.island.masterBanquets).toEqual([]);
    const s = world();
    expect(useElixir({ ...s, inventory: { ...s.inventory, elixir_maior: 1 } }, 'h0', NOW, 'elixir_maior').heroes[0].sanity).toBe(80);
  });

  it('save antigo começa do zero e o de agora volta igual', () => {
    const { craft: _, ...old } = world();
    expect(normalizeState({ ...old, version: 9 }, NOW).craft).toEqual({ xp: 0 });
    expect(normalizeState(JSON.parse(JSON.stringify(world(7))), NOW).craft).toEqual({ xp: xpFor(7) });
  });
});
