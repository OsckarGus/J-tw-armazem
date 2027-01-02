import { describe, expect, it } from 'vitest';
import type { GameState, Hero } from '../types';
import { dayKey } from './missions';
import { battleOptionsFor, forecastPanic } from './battleOptions';
import { BattleEngine, PANIC_MULT } from './battle/engine';
import { bootState } from './boot';
import { generateHero, gainHeroXp } from './heroes';
import { recommendedPower as towerPower } from './fairy';
import { FORCED, forcedTick, openRift } from './forced';
import { operationError, operationHp, operationPower, recommendedPower } from './operations/operations';
import { RIFT_ID, RIFT_OPERATION, operationById } from '../data/operations';
import { announcePanic, panicCheck, panicText } from './panic';
import { mulberry32 } from './rng';
import { LOBBY_TIME_SCALE, advanceTime } from './simulation';
import { createInitialState } from './state';
import { worldTick } from './worldTick';
import { reducer } from '../store/reducer';

const NOW = Date.UTC(2026, 9, 10, 12);
const DAY = 86_400_000;
const hero = (i: number, o: Partial<Hero> = {}, rarity: Hero['rarity'] = 1): Hero =>
  ({ ...generateHero(mulberry32(40 + i), rarity, new Set(), NOW, 'guerreiro'), id: `h${i}`, name: `Herói ${i}`, traits: ['glutao', 'sociavel'], ...o });
const save = (heroes: Hero[], o: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, lastTick: NOW, ...o });
const won = { floorsSurvived: [{ floor: 1, at: 0, victory: true }] };

describe('C.1: Pânico', () => {
  it('regra 1: novato 1★ sem treino; 600 min ou uma vitória dão coragem', () => {
    const s = save([hero(0), hero(1, { training: 600 }), hero(2, won), hero(3, { training: 599, floorsSurvived: [{ floor: 1, at: 0, victory: false }] }), hero(4, { stats: { hp: 900, atk: 300, def: 200, agi: 99, int: 99 } }, 2)]);
    expect(panicCheck(s, ['h0', 'h1', 'h2', 'h3', 'h4'], 1, 1).panic).toEqual(['h0', 'h3']);
  });

  it('regra 2: grupo com menos da metade do recomendado assusta até 3★', () => {
    const s = save([hero(0, won, 3), hero(1, won, 4)]);
    expect(towerPower(30, 'inferno')).toBeGreaterThan(1000);
    expect(panicCheck(s, ['h0', 'h1'], 30, 1)).toEqual({ panic: ['h0'], flee: [], calmed: [] });
    const strong = (i: number, r: Hero['rarity']) => gainHeroXp({ ...hero(i, won, r), levelCap: 60 }, 1e9).hero;
    expect(panicCheck(save([strong(0, 3), strong(1, 4)]), ['h0', 'h1'], 1, 1).panic).toEqual([]);
  });

  it('regra 3: Sanidade abaixo de 25, em qualquer estrela, e recua na metade da vida', () => {
    const s = save([hero(0, { ...won, sanity: 24 }, 7), hero(1, { ...won, sanity: 25 }, 7)]);
    expect(panicCheck(s, ['h0', 'h1'], 1, 1)).toEqual({ panic: ['h0'], flee: ['h0'], calmed: [] });
    expect(forecastPanic(s, ['h0', 'h1'], 1)).toEqual({ panic: ['h0'], panicked: ['h0'] });
  });

  it('Capitão provado acalma cerca de metade', () => {
    const s = save([hero(0), hero(1, won, 5)], { lobby: { ...createInitialState(NOW).lobby, captain: { heroId: 'h1', proven: true, wins: 3 } } });
    let calm = 0;
    for (let seed = 0; seed < 1000; seed++) calm += panicCheck(s, ['h0', 'h1'], 1, seed * 7919).calmed.length;
    expect(calm).toBeGreaterThan(440);
    expect(calm).toBeLessThan(560);
    const rookie = { ...s, lobby: { ...s.lobby, captain: { heroId: 'h1', proven: false, wins: 0 } } };
    expect(panicCheck(rookie, ['h0', 'h1'], 1, 1).panic).toEqual(['h0']);
  });

  it('motor: 30% exatos em todos os atributos, sem gastar sorteio; Encorajar devolve tudo, uma vez só', () => {
    const team = [hero(0), hero(1)];
    const calm = new BattleEngine(team, 1, 9);
    const e = new BattleEngine(team, 1, 9, { panic: ['h0'] });
    const [a, b] = [calm.heroes, e.heroes];
    for (const k of ['hp', 'maxHp', 'atk', 'def', 'agi', 'int'] as const) {
      expect(b[0][k]).toBeCloseTo(a[0][k] * PANIC_MULT, 8);
      expect(b[1][k]).toBe(a[1][k]);
    }
    expect(b[0].cd).toBe(a[0].cd);
    expect(calm.order('rally')).toBe(false);
    expect(e.order('rally')).toBe(true);
    for (const k of ['hp', 'maxHp', 'atk', 'def', 'agi', 'int', 'crit'] as const) expect(e.heroes[0][k]).toBeCloseTo(a[0][k], 8);
    expect(e.orderCd).toBeGreaterThan(0);
    e.orderCd = 0;
    expect(e.order('rally')).toBe(false);
    expect(new BattleEngine(team, 1, 9, { panic: ['h0'], sealed: true }).order('rally')).toBe(false);
    expect(new BattleEngine(team, 51, 9, { panic: ['h0'], bet: 'silencio' }).order('rally')).toBe(false);
  });

  it('notificação oficial na luta; a primeira subida com a Isel fica de fora', () => {
    expect(panicText(hero(0))).toBe('Herói 0 (1 estrela) está em Pânico. Todos os atributos são reduzidos em 30%.');
    expect(panicText(hero(0), '1★')).toBe('Herói 0 (1★) está em Pânico. Todos os atributos são reduzidos em 30%.');
    const s = save([hero(0)], { expedition: { floor: 1, heroIds: ['h0'], seed: 5, startedAt: NOW, phase: 'battle' } });
    expect(battleOptionsFor(s, ['h0']).panic).toEqual(['h0']);
    expect(announcePanic(s, NOW).log.at(-1)!.text).toContain('está em Pânico');
    const marching = { ...s, expedition: { ...s.expedition!, phase: 'marching' as const } };
    expect(reducer(marching, { type: 'EXPEDITION_BATTLE' })!.log.filter((l) => l.text.includes('Pânico'))).toHaveLength(1);
    const guided = { ...s, expedition: { ...s.expedition!, guided: true as const } };
    expect(battleOptionsFor(guided, ['h0']).panic).toBeUndefined();
  });
});

describe('C.3: treino acumulado', () => {
  it('soma os minutos de Ilha no Campo de Treino, e em nenhum outro lugar', () => {
    const at = (building: 'training' | 'library') => save([hero(0, { energy: 100, satiety: 100, task: { building, startedAt: NOW, endsAt: NOW + DAY, processedUntil: NOW } })]);
    const after = (b: 'training' | 'library') => advanceTime(at(b), NOW + 20 * 60_000, LOBBY_TIME_SCALE).state.heroes[0].training;
    expect(after('training')).toBeCloseTo(60, 4);
    expect(after('library')).toBeUndefined();
  });
});

describe('C.2: Missão Forçada', () => {
  const ready = (o: Partial<GameState> = {}) => save([hero(0, {}, 3), hero(1, {}, 3), hero(2, {}, 3)], {
    createdAt: NOW - 30 * DAY, tower: { unlocked: 11, bestCleared: 10, clears: 10 }, tutorial: { ...createInitialState(NOW).tutorial, active: false, done: true }, ...o,
  });
  /** Primeiro dia em que o sorteio cai. */
  const lucky = (s: GameState) => Array.from({ length: 200 }, (_, d) => NOW + d * DAY).find((t) => forcedTick(s, t) !== s)!;

  it('determinística, em torno de 20% dos dias, sozinha e sem tarefa', () => {
    const s = ready();
    const hits = Array.from({ length: 400 }, (_, d) => forcedTick(s, NOW + d * DAY) !== s).filter(Boolean).length;
    expect(hits).toBeGreaterThan(55);
    expect(hits).toBeLessThan(105);
    const t = lucky(s);
    const busy = { ...s, heroes: s.heroes.map((h) => ({ ...h, task: { building: 'training' as const, startedAt: t, endsAt: t + DAY, processedUntil: t } })) };
    const a = forcedTick(busy, t);
    expect(a.operations).toEqual(forcedTick(busy, t).operations);
    const op = a.operations.active[0];
    expect(op).toMatchObject({ templateId: RIFT_ID, forced: true, gifts: [] });
    expect(op.heroIds).toHaveLength(1);
    expect(a.heroes.find((h) => h.id === op.heroIds[0])!.task).toBeNull();
    expect([1, 2]).toContain((op.endsAt - op.startedAt) / 3600_000);
    const need = recommendedPower({ ...RIFT_OPERATION, power: op.power! }, op.difficulty) / operationPower(op.snapshot);
    expect(need).toBeGreaterThan(0.95);
    expect(need).toBeLessThan(1.35);
    expect(a.log.at(-1)!.text).toContain('O Sistema puxou');
  });

  it('respeita cada condição', () => {
    const s = ready();
    const t = lucky(s);
    const no = (o: Partial<GameState>) => { const x = { ...s, ...o }; return expect(forcedTick(x, t)).toBe(x); };
    no({ tutorial: { ...s.tutorial, done: false } });
    no({ tower: { unlocked: 10, bestCleared: 9, clears: 9 } });
    no({ forced: { lastAt: t - FORCED.everyMs + 1 } });
    no({ heroes: [s.heroes[0], { ...s.heroes[1], alive: false }] });
    no({ heroes: s.heroes.map((h) => ({ ...h, marks: [{ kind: 'ferida' as const, until: t + DAY, from: 'x', at: t }] })) });
    const young = { ...s, createdAt: t - FORCED.minAgeMs + 1 };
    expect(forcedTick(young, t)).toBe(young);
    expect(forcedTick({ ...s, forced: { lastAt: t - FORCED.everyMs } }, t).operations.active).toHaveLength(1);
  });

  it('no máximo uma a cada 7 dias', () => {
    let s = ready();
    const at: number[] = [];
    for (let d = 0; d < 120; d++) {
      const next = forcedTick(s, NOW + d * DAY);
      if (next !== s) at.push(d);
      s = { ...next, operations: { ...next.operations, active: [] } };
    }
    expect(at.length).toBeGreaterThan(4);
    at.slice(1).forEach((d, i) => expect(d - at[i]).toBeGreaterThanOrEqual(7));
  });

  it('sem volta: nada cancela, o Mestre não abre Fendas, e ela não ocupa vaga de Operação', () => {
    const s = openRift(ready(), ready().heroes[0], 2, 1.2, NOW);
    for (const type of ['CANCEL_TASK', 'OPERATION_CANCEL', 'OPERATION_RECALL', 'RECALL']) {
      const next = reducer(s, { type, id: s.operations.active[0].id, heroId: 'h0' } as never) ?? s;
      expect(next.operations.active).toEqual(s.operations.active);
    }
    expect(operationError(ready(), RIFT_ID, ['h0'], NOW)).toBe('Só o Sistema abre uma Fenda.');
    const two = { ...s, operations: { ...s.operations, active: [...s.operations.active, { ...s.operations.active[0], id: 'x', forced: undefined, heroIds: ['zz'] }] } };
    expect(operationError(two, 'patrulha_costa', ['h1', 'h2'], NOW)).toBeNull();
    expect(operationById(RIFT_ID)!.biome).toBe('fenda');
  });

  it('resolve no boot, com morte permanente para quem cai', () => {
    const base = ready({ master: { ...createInitialState(NOW).master, diagnosedAt: NOW, weaknesses: ['foco'] } });
    let dead = 0;
    let back = 0;
    for (let i = 0; i < 40; i++) {
      const t = NOW + i * 60_000;
      const s = openRift({ ...base, lastTick: t }, base.heroes[0], 2, 1.3, t);
      const op = s.operations.active[0];
      const falls = operationHp(op, op.endsAt).h0 <= 0;
      const after = bootState(JSON.parse(JSON.stringify(s)), op.endsAt + 1000);
      expect(after.heroes.find((h) => h.id === 'h0')!.alive).toBe(!falls);
      expect(after.memorial.some((m) => m.heroId === 'h0')).toBe(falls);
      expect(after.operations.reports.at(-1)).toMatchObject({ templateId: RIFT_ID });
      if (falls) dead++; else back++;
    }
    expect(back).toBeGreaterThan(0);
    expect(dead).toBeGreaterThan(0);
  });

  it('o relógio do mundo abre a Fenda', () => {
    const s = ready();
    const t = lucky(s);
    expect(worldTick({ ...s, missions: { day: dayKey(t), list: [] } }, t).operations.active.some((o) => o.forced)).toBe(true);
  });
});
