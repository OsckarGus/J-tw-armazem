import { describe, expect, it } from 'vitest';
import type { GameState, Hero, Operation } from '../types';
import { OPERATIONS } from '../data/operations';
import { isAway, onIsland } from './availability';
import { bootState } from './boot';
import { PARTNER_MIN, bondKey } from './bonds';
import { gainHeroXp, generateHero, heroXpToNext } from './heroes';
import { defenders } from './invasion/invasion';
import {
  MAX_ACTIVE_OPERATIONS, OPERATION_ENERGY_COST, draftOperation, operationError, operationHp, operationTimeline, resolveOperations, sendSupply, startOperation, successChance, supplyError,
} from './operations/operations';
import { hashString, mulberry32 } from './rng';
import { advanceTime, assignTask } from './simulation';
import { createInitialState } from './state';
import { canJoin, resolveExpedition } from './tower';

const CLS = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
const HOUR = 3600_000;

/** Grupo determinístico (sem sorteio fora da semente). */
function squad(n: number, level: number, rarity: number, seed: number): Hero[] {
  const rng = mulberry32(seed);
  let xp = 0;
  for (let l = 1; l < level; l++) xp += heroXpToNext(l);
  return Array.from({ length: n }, (_, i) => gainHeroXp({ ...generateHero(rng, rarity as 1, new Set(), 0, CLS[i % 5]), id: `h${i}`, levelCap: 80 }, xp).hero);
}

const withHeroes = (heroes: Hero[], now = 1000): GameState => {
  const s = createInitialState(now);
  return { ...s, heroes, master: { ...s.master, energy: 5 } };
};

describe('Operações: linha do tempo', () => {
  const s = withHeroes(squad(3, 12, 2, 5));
  const op = draftOperation(s, 'ruinas_vale', ['h0', 'h1', 'h2'], 1000)!;

  it('é determinística', () => {
    expect(operationTimeline(op, op.endsAt)).toEqual(operationTimeline(op, op.endsAt));
  });

  it('pedir até mais tarde só acrescenta eventos ao fim', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const o = { ...op, seed, supplies: [{ at: op.startedAt + 47 * 60_000 }] };
      const full = operationTimeline(o, o.endsAt);
      for (let t = o.startedAt; t < o.endsAt; t += 7 * 60_000) {
        const part = operationTimeline(o, t);
        expect(full.slice(0, part.length)).toEqual(part);
        expect(part.every((e) => e.at <= t)).toBe(true);
      }
    }
  });

  it('os eventos vêm em ordem e um suprimento não muda o passado', () => {
    const mid = op.startedAt + 2 * HOUR;
    const before = operationTimeline(op, mid - 1);
    const after = operationTimeline({ ...op, supplies: [{ at: mid }] }, op.endsAt);
    expect(after.slice(0, before.length)).toEqual(before);
    for (let i = 1; i < after.length; i++) expect(after[i].at).toBeGreaterThanOrEqual(after[i - 1].at);
  });
});

describe('Operações: sobrevivência', () => {
  const chance = (hero: Hero, id: string, difficulty: 'normal' | 'inferno') => {
    const s = withHeroes([hero]);
    return successChance(draftOperation({ ...s, settings: { ...s.settings, difficulty } }, id, [hero.id], 1000)!);
  };
  it('herói forte sobrevive à Provação de 2 h', () => {
    expect(chance(squad(1, 30, 4, 3)[0], 'provacao_floresta', 'inferno')).toBe(1);
  });
  it('herói 1★ nível 1 cai na Provação de 8 h no Inferno', () => {
    expect(chance(squad(1, 1, 1, 3)[0], 'provacao_neve', 'inferno')).toBe(0);
  });
  it('suprimentos aumentam a sobrevivência num cenário no limite', () => {
    const s = withHeroes(squad(1, 20, 2, 7));
    const base = draftOperation(s, 'provacao_ruinas', ['h0'], 1000)!;
    let without = 0;
    let withS = 0;
    for (let i = 1; i <= 10; i++) {
      const o: Operation = { ...base, seed: i * 9973 };
      if (operationHp(o, o.endsAt).h0 > 0) without++;
      // o Mestre envia assim que o herói cai abaixo de 60%
      let live = o;
      for (let t = o.startedAt; t < o.endsAt; t += 2 * 60_000) {
        const hp = operationHp(live, t).h0;
        if (hp > 0 && hp < 0.6 && live.supplies.length < 3) live = { ...live, supplies: [...live.supplies, { at: t }] };
      }
      if (operationHp(live, live.endsAt).h0 > 0) withS++;
    }
    expect(without).toBeGreaterThan(0);
    expect(without).toBeLessThan(10);
    expect(withS).toBeGreaterThan(without);
  });
});

describe('Operações: início', () => {
  const heroes = squad(8, 20, 3, 9);
  const s = withHeroes(heroes);
  it('parte, cobra energia e congela os atributos', () => {
    const r = startOperation(s, 'patrulha_costa', ['h0', 'h1'], 2000);
    expect(r.operations.active).toHaveLength(1);
    expect(r.heroes[0].energy).toBe(heroes[0].energy - OPERATION_ENERGY_COST);
    expect(r.operations.active[0].snapshot.map((x) => x.heroId)).toEqual(['h0', 'h1']);
    expect(r.operations.active[0].endsAt).toBe(2000 + 2 * HOUR);
  });
  it('recusa herói ocupado, cansado, na Torre, repetido e número errado', () => {
    const patch = (p: Partial<Hero>): GameState => ({ ...s, heroes: s.heroes.map((h) => (h.id === 'h0' ? { ...h, ...p } : h)) });
    expect(operationError(patch({ task: { building: 'training', startedAt: 0, endsAt: 9e9, processedUntil: 0 } }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/ocupado/);
    expect(operationError(patch({ energy: 49 }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/energia/);
    expect(operationError(patch({ alive: false }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/vivo/);
    const tower: GameState = { ...s, expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'marching' } };
    expect(operationError(tower, 'patrulha_costa', ['h0', 'h1'])).toMatch(/Torre/);
    expect(operationError(s, 'patrulha_costa', ['h0', 'h0'])).toMatch(/repetido/);
    expect(operationError(s, 'provacao_floresta', ['h0', 'h1'])).toMatch(/exatamente 1/);
    expect(startOperation(s, 'provacao_floresta', ['h0', 'h1'], 5)).toBe(s);
  });
  it('recusa a 3ª operação ao mesmo tempo', () => {
    let r = startOperation(s, 'patrulha_costa', ['h0', 'h1'], 2000);
    r = startOperation(r, 'provacao_floresta', ['h2'], 2000);
    expect(r.operations.active).toHaveLength(MAX_ACTIVE_OPERATIONS);
    expect(startOperation(r, 'provacao_ruinas', ['h3'], 2000)).toBe(r);
  });
});

describe('Operações: herói ausente', () => {
  const s = startOperation(withHeroes(squad(4, 20, 3, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
  it('não entra na Torre, não trabalha, não defende e não aparece na ilha', () => {
    expect(isAway(s, 'h0')).toBe(true);
    expect(canJoin(s.heroes[0], s)).toBe('Em operação');
    expect(assignTask(s, 'h0', 'training', HOUR, 2000)).toBe(s);
    expect(defenders(s).map((h) => h.id)).toEqual(['h2', 'h3']);
    expect(onIsland(s).map((h) => h.id)).toEqual(['h2', 'h3']);
    const later = advanceTime(s, 1000 + HOUR).state;
    expect(later.heroes[0]).toEqual(s.heroes[0]);
    expect(later.heroes[2].satiety).toBeLessThan(s.heroes[2].satiety);
  });
});

describe('Operações: desfecho', () => {
  it('paga uma vez só, mesmo fechado, e devolve o herói com 20 de energia', () => {
    const s = startOperation(withHeroes(squad(3, 40, 4, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
    const end = s.operations.active[0].endsAt;
    expect(resolveOperations(s, end - 1)).toBe(s);
    const r = resolveOperations(s, end);
    expect(r.currency.gold).toBe(Math.round(300 * 1.9));
    expect(r.heroes[0].energy).toBe(20);
    expect(r.operations.active).toHaveLength(0);
    expect(r.operations.reports[0].survivorIds).toEqual(['h0', 'h1']);
    expect(resolveOperations(r, end + HOUR)).toBe(r);
    // abrir o jogo depois do fim resolve no boot, sem pagar de novo no worldTick
    const b = bootState(s, end + HOUR);
    expect(b.operations.reports).toHaveLength(1);
    expect(b.currency.gold).toBe(r.currency.gold);
    // e quem voltou descansou na ilha pela hora que faltava
    expect(b.heroes[0].energy).toBeGreaterThan(20);
    expect(bootState(b, end + 2 * HOUR).currency.gold).toBe(r.currency.gold);
  });

  it('quem cai vai ao Memorial com o lugar, deixa Relíquia e enluta o Parceiro', () => {
    const base = withHeroes(squad(3, 1, 1, 9));
    const s = startOperation({ ...base, bonds: { [bondKey('h0', 'h2')]: PARTNER_MIN } }, 'provacao_neve', ['h0'], 1000);
    const r = resolveOperations(s, s.operations.active[0].endsAt);
    expect(r.heroes[0].alive).toBe(false);
    expect(r.memorial).toHaveLength(1);
    expect(r.memorial[0].place).toBe('Provação Solitária: Neve');
    expect(r.relics[0]).toMatchObject({ heroId: 'h0', place: 'Provação Solitária: Neve' });
    expect(r.heroes[2].marks).toHaveLength(1);
    expect(r.currency.gold).toBe(0);
    expect(r.operations.reports[0].deadIds).toEqual(['h0']);
  });

  it('todos os modelos têm biomas e recompensas crescentes por duração', () => {
    expect(OPERATIONS).toHaveLength(6);
    expect(OPERATIONS.filter((o) => o.solo)).toHaveLength(3);
    for (const solo of [true, false]) {
      const g = OPERATIONS.filter((o) => o.solo === solo).map((o) => o.rewards.gold);
      expect([...g].sort((a, b) => a - b)).toEqual(g);
    }
  });
});

describe('Operações: suprimento', () => {
  const s = startOperation(withHeroes(squad(2, 20, 3, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
  const id = s.operations.active[0].id;
  it('custa 1 de energia do Mestre e tem limite de 3', () => {
    let r = s;
    for (let i = 1; i <= 3; i++) {
      r = sendSupply(r, id, 1000 + i * 60_000);
      expect(r.master.energy).toBe(5 - i);
    }
    expect(sendSupply(r, id, 1000 + HOUR)).toBe(r);
    expect(r.operations.active[0].supplies).toHaveLength(3);
  });
  it('recusa fora da janela, sem energia e sem ninguém vivo', () => {
    expect(sendSupply(s, id, 999)).toBe(s);
    expect(sendSupply(s, id, s.operations.active[0].endsAt)).toBe(s);
    expect(supplyError({ ...s, master: { ...s.master, energy: 0 } }, id, 2000)).toMatch(/Energia/);
    const weak = startOperation(withHeroes(squad(1, 1, 1, 9)), 'provacao_neve', ['h0'], 1000);
    const wid = weak.operations.active[0].id;
    expect(supplyError(weak, wid, weak.operations.active[0].endsAt - 1)).toMatch(/ninguém/);
  });
});

describe('a Torre não mudou com a morte centralizada', () => {
  /** Tudo o que `resolveExpedition` altera, sem ids sorteados. Impressões digitais tiradas da V4.0. */
  const project = (s: GameState) =>
    JSON.stringify({
      heroes: s.heroes.map((h) => ({ id: h.id, lv: h.level, xp: h.xp, alive: h.alive, e: h.energy, sat: h.satiety, marks: h.marks, fl: h.floorsSurvived, relic: h.equipment.relic?.heroName ?? null })),
      memorial: s.memorial.map((m) => [m.heroId, m.floor, m.level, m.diedAt]),
      relics: s.relics.map((r) => [r.heroId, r.floor, r.bonus]),
      currency: s.currency, tower: s.tower, buildings: s.island.buildings,
      log: s.log.map((l) => [l.text, l.tone]),
      result: s.lastResult && { ...s.lastResult, relicIds: s.lastResult.relicIds.length },
    });
  it.each([['victory', 2609077090], ['defeat', 1838250957], ['fled', 3892481997]] as const)('%s com uma morte, relíquia carregada e Parceiros', (outcome, print) => {
    const heroes = squad(4, 12, 3, 9);
    heroes[1].equipment.relic = { id: 'r0', heroName: 'Antigo', heroId: 'x', heroClass: 'mago', rarity: 2, floor: 1, bonus: { int: 3 }, at: 0 };
    const s: GameState = {
      ...createInitialState(0), heroes, bonds: { [bondKey('h0', 'h1')]: 500, [bondKey('h1', 'h3')]: 500 },
      expedition: { floor: 5, heroIds: ['h0', 'h1', 'h2'], seed: 1, startedAt: 0, phase: 'battle' }, tower: { unlocked: 5, bestCleared: 4, clears: 4 },
    };
    const r = resolveExpedition(s, outcome, ['h1'], false, 1000);
    expect(r.lastResult!.relicIds).toHaveLength(1);
    expect(hashString(project(r))).toBe(print);
  });
});
