import { describe, expect, it } from 'vitest';
import { HOME_OPERATIONS, OPERATIONS, RIFT_OPERATION } from '../data/operations';
import type { GameState, Hero } from '../types';
import { reducer } from '../store/reducer';
import { betRewards, expeditionBet } from './bets';
import { closeMonths, MONTH_REWARD } from './discipline';
import { dungeonRewards } from './dungeons';
import { startSplit } from './flank';
import { BLESSING_COST, GEM_CURE, gemCure, gemCureError } from './gemShop';
import { generateHero } from './heroes';
import { completeMission, generateDailyMissions } from './missions';
import { giftError, operationHp, operationTimeline, sendGift, startOperation } from './operations/operations';
import { addPersonalMission, completePersonalMission } from './personal';
import { mulberry32 } from './rng';
import { createInitialState } from './state';
import { endInvestigation, floorRewards } from './tower';

const NOW = Date.UTC(2026, 6, 10, 15);
const hero = (i: number): Hero => ({ ...generateHero(mulberry32(700 + i), 3, new Set(), NOW), id: `h${i}`, energy: 100, sanity: 90 });
const world = (gems = 500): GameState => {
  const s = createInitialState(NOW);
  return { ...s, heroes: Array.from({ length: 8 }, (_, i) => hero(i)), currency: { gold: 1000, gems }, tower: { unlocked: 120, bestCleared: 100, clears: 100 }, tutorial: { ...s.tutorial, done: true, step: 'fim' } };
};
const MAIN = ['h0', 'h1', 'h2'];
const win = (s: GameState) => reducer(s, { type: 'RESOLVE_EXPEDITION', outcome: 'victory', deadIds: [], lowHpIds: [], limitBreaks: [], clutchIds: [] } as never)!;
const at = (floor: number, best: number, seed = 1): GameState => {
  const s = world();
  return { ...s, tower: { ...s.tower, bestCleared: best, unlocked: floor }, expedition: { floor, heroIds: MAIN, seed, startedAt: NOW, phase: 'battle' } };
};

describe('V9 K: a Torre não paga Gemas', () => {
  it('primeira vitória, vitória repetida, Aposta e Torre Infinita', () => {
    const bet = at(55, 54);
    expect(expeditionBet(bet.expedition!)).toBeDefined();
    for (const s of [at(7, 6), at(7, 20), bet, at(104, 103), at(120, 119)]) {
      const r = win(s);
      expect(r.currency.gems, `Andar ${s.expedition!.floor}`).toBe(500);
      expect(r.lastResult!.rewards.gems).toBe(0);
      expect(r.currency.gold).toBeGreaterThan(1000);
      expect(r.log.some((l) => /Gemas/.test(l.text))).toBe(false);
    }
  });

  it('Investigação sem ser visto', () => {
    const s = at(9, 8);
    const run = { done: true, detected: false, clues: 2, traps: 1 };
    const r = endInvestigation({ ...s, expedition: { ...s.expedition!, phase: 'investigacao', investigation: run as never } }, false, NOW);
    expect([r.lastResult!.outcome, r.lastResult!.rewards.gems, r.currency.gems]).toEqual(['victory', 0, 500]);
  });

  it('Operação Dividida', () => {
    const s = world();
    const split = startSplit({ ...s, tower: { ...s.tower, bestCleared: 19 } }, 20, MAIN, ['h5', 'h6'], undefined, NOW);
    expect(split.expedition!.flank).toBeDefined();
    expect(win(split).currency.gems).toBe(500);
  });

  it('as contas antigas continuam iguais; só o pagamento mudou', () => {
    expect(floorRewards(20, true).gems).toBe(173);
    expect(floorRewards(20, false).gems).toBe(0);
    expect(betRewards(floorRewards(60, true), 60).gems).toBe(floorRewards(60, true).gems + 50);
  });

  it('Masmorras e Operações: zero', () => {
    for (const id of ['minas_minerio', 'despensa', 'camara_ascensao'] as const) for (const red of [false, true]) expect(dungeonRewards(world(), id, 3, red).gems).toBe(0);
    for (const t of [...OPERATIONS, ...HOME_OPERATIONS]) expect(t.rewards.gems, t.id).toBe(0);
    expect(RIFT_OPERATION.rewards.gems).toBe(0);
  });
});

describe('V9 K: o mundo real continua pagando', () => {
  it('missão do Jarvis, hábito e mês de Disciplina', () => {
    const list = generateDailyMissions('2026-07-10', []);
    let s: GameState = { ...world(0), missions: { ...world().missions, day: '2026-07-10', list } };
    s = completeMission(s, list[0].id, NOW);
    expect(s.currency.gems).toBe(list[0].reward.gems);
    s = addPersonalMission({ ...s, currency: { gold: 0, gems: 0 } }, { title: 'Ler', pillar: list[0].pillar, difficulty: 2 }, NOW);
    expect(completePersonalMission(s, s.personalMissions[0].id, NOW).currency.gems).toBeGreaterThan(0);
    const june = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2026-06-${String(i + 1).padStart(2, '0')}`, 'c']));
    const m = closeMonths({ ...world(0), discipline: { ...world().discipline, log: { jarvis: june as never } } }, NOW);
    expect(m.currency.gems).toBe(MONTH_REWARD.gems);
  });
});

describe('V9 K: novas saídas de Gemas', () => {
  const hurt = (s: GameState, id: string): GameState => ({ ...s, heroes: s.heroes.map((h) => (h.id === id ? { ...h, energy: 10, marks: [{ kind: 'ferida' as const, until: NOW + 9e6, from: 'Portal', at: NOW }] } : h)) });
  const mine = (s: GameState, id: string) => s.heroes.find((h) => h.id === id)!;

  it('cura instantânea: custo, limites e só na Ilha', () => {
    const s = hurt(world(20), 'h0');
    const a = gemCure(s, 'h0', 'ferida', NOW);
    expect([mine(a, 'h0').marks, a.currency.gems]).toEqual([[], 20 - GEM_CURE.ferida]);
    const b = gemCure(a, 'h0', 'energia', NOW);
    expect([mine(b, 'h0').energy, b.currency.gems]).toEqual([100, 0]);
    expect(gemCure(b, 'h0', 'energia', NOW)).toBe(b);
    expect(gemCureError(b, 'h0', 'ferida')).toMatch(/Sem Ferida/);
    expect(gemCureError({ ...s, currency: { gold: 0, gems: 14 } }, 'h0', 'ferida')).toMatch(/Faltam Gemas/);
    expect(gemCureError({ ...s, expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'battle' } }, 'h0', 'energia')).toMatch(/Ilha/);
  });

  it('nunca em morto', () => {
    const s0 = hurt(world(), 'h0');
    const s = { ...s0, heroes: s0.heroes.map((h) => (h.id === 'h0' ? { ...h, alive: false } : h)) };
    for (const k of ['ferida', 'energia'] as const) expect(gemCure(s, 'h0', k, NOW)).toBe(s);
  });

  /** Uma operação com alguém ferido num instante e, se der, alguém morto depois. */
  const op = () => {
    const s = startOperation({ ...world(), settings: { ...world().settings, difficulty: 'inferno' } }, 'patrulha_costa', MAIN, NOW);
    return { s, o: s.operations.active[0] };
  };

  it('Bênção do Mestre: 20 Gemas, vida cheia na próxima pausa e o passado não muda', () => {
    const { s, o } = op();
    const before = operationTimeline(o, o.endsAt);
    const hit = before.find((e) => e.kind === 'combate' && Object.values(e.hp).some((v) => v > 0 && v < 1))!;
    const when = hit.at + 1;
    const id = Object.entries(hit.hp).find(([, v]) => v > 0 && v < 1)![0];
    const r = sendGift(s, o.id, 'bencao_mestre', id, when);
    expect(r.currency.gems).toBe(500 - BLESSING_COST);
    expect(r.inventory).toEqual(s.inventory);
    const after = operationTimeline(r.operations.active[0], o.endsAt);
    const gift = after.find((e) => e.item === 'bencao_mestre')!;
    expect([gift.heroId, gift.hp[id]]).toEqual([id, 1]);
    const past = before.filter((e) => e.at <= hit.at);
    expect(after.slice(0, past.length)).toEqual(past);
  });

  it('Bênção recusada sem Gemas, sem alvo ferido e em quem já morreu', () => {
    const { s, o } = op();
    expect(giftError(s, o.id, 'bencao_mestre', 'h0', NOW)).toMatch(/ferido/);
    const end = o.endsAt - 1;
    const dead = Object.entries(operationHp(o, end)).find(([, v]) => v <= 0)?.[0];
    expect(dead).toBeDefined();
    expect(giftError(s, o.id, 'bencao_mestre', dead!, end)).not.toBeNull();
    expect(sendGift(s, o.id, 'bencao_mestre', dead!, end)).toBe(s);
    expect(giftError({ ...s, currency: { gold: 0, gems: 19 } }, o.id, 'bencao_mestre', 'h0', NOW)).toMatch(/Faltam Gemas/);
  });
});
