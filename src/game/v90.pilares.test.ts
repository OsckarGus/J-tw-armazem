import { describe, expect, it } from 'vitest';
import type { GameState, Hero, HeroClass } from '../types';
import { expeditionIds, isAway } from './availability';
import { BattleEngine, simulateBattle } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bootState } from './boot';
import { killHeroes } from './death';
import { FLANK, flankConfig, flankError, flankKind, startSplit } from './flank';
import { generateHero } from './heroes';
import { mulberry32 } from './rng';
import { taskError } from './simulation';
import { SQUAD_MAX, moveToSquad, squadIds, squadOf } from './squads';
import { toggleSquad } from './squad';
import { createInitialState, normalizeState } from './state';
import { enterFloor, floorRewards, floorScale, resolveExpedition, startExpedition } from './tower';

const NOW = Date.UTC(2026, 6, 10, 15);
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
const hero = (i: number, strong = true): Hero => {
  const h = generateHero(mulberry32(300 + i), 3, new Set(), NOW, CLASSES[i % 5]);
  return { ...h, id: `h${i}`, name: `Herói ${i}`, traits: [] as unknown as Hero['traits'], energy: 100, sanity: 90, level: strong ? 50 : 1, floorsSurvived: [{ floor: 1, at: 0, victory: true }], stats: strong ? { hp: 4000, atk: 400, def: 200, agi: 60, int: 400 } : h.stats };
};
const world = (n = 10, weakFrom = 99): GameState => {
  const s = createInitialState(NOW);
  return { ...s, heroes: Array.from({ length: n }, (_, i) => hero(i, i < weakFrom)), tower: { unlocked: 100, bestCleared: 30, clears: 30 }, tutorial: { ...s.tutorial, done: true, step: 'fim' } };
};
const MAIN = ['h0', 'h1', 'h2', 'h3', 'h4'];
const SIDE = ['h5', 'h6', 'h7'];

describe('V9 H: esquadrões', () => {
  it('cada herói em um esquadrão só, no máximo cinco por esquadrão', () => {
    let s = world();
    for (const h of s.heroes) s = moveToSquad(s, h.id, 2, NOW);
    expect(squadIds(s, 2)).toHaveLength(SQUAD_MAX);
    s = moveToSquad(s, 'h0', 3, NOW);
    expect([squadOf(s, 'h0'), squadIds(s, 2)]).toEqual([3, ['h1', 'h2', 'h3', 'h4']]);
    s = moveToSquad(s, 'h0', 1, NOW);
    expect([s.lobby.squad, squadIds(s, 3)]).toEqual([['h0'], []]);
    expect(squadOf(moveToSquad(s, 'h0', null, NOW), 'h0')).toBeNull();
  });

  it('morto sai do esquadrão e não volta', () => {
    let s = moveToSquad(moveToSquad(world(), 'h1', 2, NOW), 'h2', 3, NOW);
    s = killHeroes(s, ['h1', 'h2'], { floor: 3, witnessIds: [] }, NOW);
    expect([squadIds(s, 2), squadIds(s, 3)]).toEqual([[], []]);
    expect(moveToSquad(s, 'h1', 2, NOW)).toBe(s);
  });

  it('a Mansão continua só para o 1º', () => {
    const base = world();
    let s: GameState = { ...base, island: { ...base.island, buildings: { ...base.island.buildings, mansion: 1 } } };
    s = moveToSquad(moveToSquad(s, 'h0', 1, NOW), 'h1', 2, NOW);
    expect(taskError(s, s.heroes[0], 'mansion')).toBeNull();
    expect(taskError(s, s.heroes[1], 'mansion')).toBe('Só titulares entram');
    // promovido pela Mansão, deixa o 2º
    expect(squadOf(toggleSquad(s, 'h1', NOW), 'h1')).toBe(1);
  });

  it('save antigo abre sem 2º nem 3º e os de agora sobrevivem ao recarregar', () => {
    const s = moveToSquad(world(), 'h1', 3, NOW);
    expect(squadIds(normalizeState(JSON.parse(JSON.stringify(s)), NOW), 3)).toEqual(['h1']);
    expect(squadIds(normalizeState({ ...world(), version: 9 }, NOW), 2)).toEqual([]);
  });
});

describe('V9 H: Operação Dividida', () => {
  it('só em Chefe, Cerco e Escolta', () => {
    const kinds = Array.from({ length: 15 }, (_, i) => flankKind(i + 1));
    expect(kinds).toEqual([null, null, null, null, 'flanco', null, 'suprimentos', 'flanco', null, 'flanco', null, 'flanco', null, null, 'flanco']);
    expect(flankConfig(20)).toEqual(flankConfig(20));
    expect(flankConfig(20).waves).toHaveLength(2);
    expect(flankConfig(20).scale).toBeCloseTo(floorScale(20) * 0.8);
  });

  it('recusa grupos inválidos', () => {
    const s = world();
    expect(flankError(s, 20, MAIN, SIDE)).toBeNull();
    expect(flankError(s, 21, MAIN, SIDE)).toMatch(/Só andares/);
    expect(flankError(s, 20, MAIN, ['h5'])).toMatch(/de 2 a 5/);
    expect(flankError(s, 20, MAIN, ['h4', 'h5'])).toMatch(/duas frentes/);
    expect(startSplit(s, 20, MAIN, ['h4', 'h5'], undefined, NOW)).toBe(s);
    const first = { ...s, tutorial: { ...s.tutorial, active: true, done: false, step: 'andar1' as const } };
    expect(flankKind(1)).toBeNull();
    expect(startSplit(first, 1, MAIN, SIDE, undefined, NOW)).toBe(first);
  });

  it('o flanco é decidido na partida, sempre igual, e os dois grupos ficam fora da Ilha', () => {
    const a = startSplit(world(), 20, MAIN, SIDE, undefined, NOW);
    expect(startSplit(world(), 20, MAIN, SIDE, undefined, NOW).expedition).toEqual(a.expedition);
    expect(a.expedition!.flank).toMatchObject({ heroIds: SIDE, kind: 'flanco', result: { phase: 'victory', deadIds: [] } });
    expect(expeditionIds(a)).toEqual([...MAIN, ...SIDE]);
    expect(['h0', 'h6', 'h9'].map((id) => isAway(a, id))).toEqual([true, true, false]);
  });

  const engine = (kind: 'flanco' | 'suprimentos', outcome: 'victory' | 'defeat', at = 2) =>
    new BattleEngine(world().heroes.slice(0, 5), 20, 7, { flank: { kind, outcome, at } });
  const until = (e: BattleEngine, t: number) => { while (e.time < t) e.update(1 / 30); return e; };

  it('vencer o flanco vale a partir do segundo certo', () => {
    const e = until(engine('flanco', 'victory'), 1.9);
    expect(e.flankState).toBeNull();
    const atk = (x: BattleEngine) => (x as unknown as { atkValue(u: unknown): number }).atkValue(x.heroes[0]);
    const before = atk(e);
    until(e, 2.1);
    expect(e.flankState).toBe('victory');
    expect(atk(e)).toBeCloseTo(before * 1.1);
  });

  it('suprimentos devolvem 25% da vida uma vez, e só a quem está de pé', () => {
    const e = until(engine('suprimentos', 'victory'), 1.9);
    for (const h of e.heroes) h.hp = h.maxHp * 0.5;
    e.heroes[1].dead = true;
    until(e, 2.1);
    expect(e.heroes[0].hp / e.heroes[0].maxHp).toBeCloseTo(0.75);
    expect([e.heroes[1].dead, e.heroes[1].hp / e.heroes[1].maxHp]).toEqual([true, 0.5]);
    until(e, 3);
    expect(e.heroes[0].hp / e.heroes[0].maxHp).toBeCloseTo(0.75);
  });

  it('perder manda uma cópia da última onda', () => {
    const e = until(engine('flanco', 'defeat'), 1.9);
    expect(e.enemies).toHaveLength(0);
    until(e, 2.1);
    expect(e.enemies.map((u) => u.monster)).toEqual(e.cfg.waves.at(-1));
    expect(e.phase).toBe('fight');
    while (!e.done) e.update(1 / 30);
    expect(e.phase).toBe('victory');
  });

  it('sem flanco, nada muda', () => {
    const party = world().heroes.slice(0, 5);
    for (const floor of [5, 7, 8, 20]) expect(simulateBattle(party, floor, 99, { flank: undefined })).toEqual(simulateBattle(party, floor, 99));
    const s = startExpedition(world(), 20, MAIN, undefined, NOW);
    expect(battleOptionsFor(s, MAIN)).not.toHaveProperty('flank');
  });

  it('mortos do flanco vão ao Memorial, mesmo com o grupo principal vitorioso', () => {
    const s = startSplit(world(8, 5), 30, MAIN, SIDE, undefined, NOW);
    const { deadIds, phase } = s.expedition!.flank!.result;
    expect(phase).toBe('defeat');
    expect(deadIds).toEqual(SIDE);
    const r = resolveExpedition(enterFloor(s), 'victory', [], false, NOW);
    expect(r.memorial.map((m) => m.heroId).sort()).toEqual(SIDE);
    expect(r.heroes.filter((h) => !h.alive).map((h) => h.id)).toEqual(SIDE);
    expect(r.lastResult).toMatchObject({ flank: { kind: 'flanco', won: false }, survivorIds: MAIN });
  });

  it('o flanco leva metade do XP, conta o andar e ganha o feito', () => {
    const s = startSplit(world(), 31 + 4, MAIN, SIDE, undefined, NOW);
    const low = { ...s, tower: { ...s.tower, bestCleared: 34 }, heroes: s.heroes.map((h) => ({ ...h, level: 50, levelCap: 60, xp: 0 })) };
    const r = resolveExpedition(low, 'victory', [], false, NOW);
    const xp = floorRewards(35, true, s.settings.difficulty).xp;
    const of = (id: string) => r.heroes.find((h) => h.id === id)!;
    expect([of('h0').xp, of('h5').xp]).toEqual([xp, Math.round(xp / 2)]);
    expect(of('h5').floorsSurvived.at(-1)).toMatchObject({ floor: 35, victory: true });
    expect(of('h5').feats.length).toBeGreaterThan(0);
    expect(of('h8').floorsSurvived).toHaveLength(1);
  });

  it('fechar o jogo no meio resolve as duas frentes', () => {
    const s = enterFloor(startSplit(world(8, 5), 30, MAIN, SIDE, undefined, NOW));
    const r = bootState(JSON.parse(JSON.stringify(s)), NOW + 1000);
    const main = simulateBattle(s.heroes.slice(0, 5), 30, s.expedition!.seed, battleOptionsFor(s, MAIN));
    expect(r.expedition).toBeNull();
    expect(r.lastResult!.deadIds.slice().sort()).toEqual([...main.deadIds, ...SIDE].sort());
    for (const id of SIDE) expect(r.heroes.find((h) => h.id === id)!.alive).toBe(false);
    expect(FLANK.seed).toBe(0x5f1a);
  });
});
