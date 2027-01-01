import { describe, expect, it } from 'vitest';
import type { GameState, Hero, HeroClass, Rarity } from '../types';
import { FLOOR_MODES, MODE_INFO } from '../data/floorModes';
import { BattleEngine, simulateBattle } from './battle/engine';
import { floorThreat } from './tower';
import { FLOOR_LORE } from './towerLore';
import { gainHeroXp, generateHero } from './heroes';
import { promoteLabel } from './promotion';
import { mulberry32 } from './rng';
import { createInitialState, normalizeState } from './state';
import { QUESTIONS } from '../data/questions';
import { TUTORIAL_STEPS } from '../data/tutorial';
import { reducer, type Action } from '../store/reducer';
import { startTutorial, veteranTutorial } from './tutorial';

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

describe('B: tutorial da Isel', () => {
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, 3]));
  const act = (s: GameState, a: Action) => reducer(s, a)!;
  const step = (s: GameState) => s.tutorial.step;
  const tick = (s: GameState) => act(s, { type: 'TICK', now: s.lastTick });

  it('save novo: o diagnóstico abre o tutorial e cada condição avança um passo só', () => {
    const [h] = party(1, 5, 2);
    let s = act(createInitialState(), { type: 'DIAGNOSE', answers });
    expect(s.tutorial).toEqual({ active: true, step: 'lobby', done: false, replay: false });
    expect(step(tick(s))).toBe('lobby');
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    expect(step(s)).toBe('invocacao');
    // sem invocar, o botão não avança
    expect(step(act(s, { type: 'TUTORIAL', step: 'next' }))).toBe('invocacao');
    s = act(s, { type: 'SUMMON', source: 'gold', hero: h });
    expect(step(s)).toBe('treino');
    expect(step(tick(s))).toBe('treino');
    s = act(s, { type: 'ASSIGN', heroId: h.id, building: 'training', ms: 60_000 });
    expect(step(s)).toBe('cozinha');
    s = act(act(s, { type: 'CANCEL_TASK', heroId: h.id }), { type: 'ASSIGN', heroId: h.id, building: 'kitchen', ms: 60_000 });
    expect(step(s)).toBe('grade');
    expect(step(tick(s))).toBe('grade');
    s = act(s, { type: 'TUTORIAL', step: 'grid' });
    expect(step(s)).toBe('andar1');
    s = act(act(s, { type: 'CANCEL_TASK', heroId: h.id }), { type: 'START_EXPEDITION', floor: 1, heroIds: [h.id] });
    expect(step(s)).toBe('fim');
    const gems = s.currency.gems;
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    expect([s.tutorial.active, s.tutorial.done, s.currency.gems]).toEqual([false, true, gems + 10]);
    expect(act(s, { type: 'TUTORIAL', step: 'next' }).currency.gems).toBe(gems + 10);
  });

  it('rever: sem condição e sem Gemas; pular encerra', () => {
    let s = act({ ...createInitialState(NOW), tutorial: veteranTutorial() }, { type: 'TUTORIAL', step: 'replay' });
    for (const t of TUTORIAL_STEPS) {
      expect(step(s)).toBe(t);
      s = act(s, { type: 'TUTORIAL', step: 'next' });
    }
    expect([s.tutorial.active, s.currency.gems]).toEqual([false, 0]);
    const open = startTutorial(createInitialState(NOW));
    expect(act(open, { type: 'TUTORIAL', step: 'skip' }).tutorial).toMatchObject({ active: false, done: true });
  });

  it('veterano não é interrompido', () => {
    const { tutorial: _, ...old } = { ...createInitialState(NOW), version: 8 };
    const s = normalizeState({ ...old, master: { ...old.master, diagnosedAt: NOW } }, NOW);
    expect(s.tutorial).toMatchObject({ active: false, done: true });
  });
});
