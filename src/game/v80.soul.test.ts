import { describe, expect, it } from 'vitest';
import type { Crime, GameState, Hero, Trial, Verdict } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { HOME_OPERATIONS, OPERATIONS, operationById } from '../data/operations';
import { heroTitle } from '../data/titles';
import { heldReason } from './availability';
import { bondKey } from './bonds';
import { chronicle } from './chronicle';
import { prepareSummon } from './gacha';
import { effectiveStats, gainHeroXp, generateHero, heroLevelCap, promoteLevel } from './heroes';
import { HOME_RETRY_MS, awaken, finishHomecoming, homeError, homeOutcome } from './homecoming';
import { itemCount } from './inventory';
import { EXECUTION_PLACE, TRIAL, evidence, judge, judgmentTick, spyOf, suspects } from './judgment';
import { dailyUpkeep, loyaltyDay, setCaptain } from './lobby';
import { LOYALTY, addLoyalty, loyaltyOf, withLoyalty } from './loyalty';
import { dayKey } from './missions';
import { heroOperationError, operationError, resolveOperations, startOperation } from './operations/operations';
import { mulberry32 } from './rng';
import { deliverRequest, tickRequests } from './requests';
import { advanceTime, taskError } from './simulation';
import { craftPromotionStone, decompose, decomposeError, nameMatches, needsName, recall, recallError, soulStones } from './soulStones';
import { toggleSquad } from './squad';
import { createInitialState, normalizeState } from './state';
import { canJoin, resolveExpedition, startExpedition } from './tower';
import { worldTick } from './worldTick';

const NOW = new Date(2026, 5, 10, 12).getTime();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(70 + i), 3, new Set(), NOW - 10 * DAY, 'guerreiro'), id: `h${i}`, traits: ['glutao', 'sociavel'], loyalty: 50, energy: 90, ...over });
const base = (heroes: Hero[], over: Partial<GameState> = {}): GameState => {
  const s = createInitialState(NOW - 10 * DAY);
  return { ...s, heroes, currency: { gold: 50_000, gems: 0 }, inventory: { ...s.inventory, racao: 40, minerio_ferro: 40, pedra_alma: 30 }, lobby: { ...s.lobby, lastUpkeepDay: dayKey(NOW) }, ...over };
};
const loyal = (s: GameState, i = 0) => loyaltyOf(s.heroes.find((h) => h.id === `h${i}`)!);

describe('F.1: Lealdade', () => {
  it('invocado nasce com 50, veterano de save antigo vale 60, e fica entre 0 e 100', () => {
    const s = base([]);
    expect(prepareSummon(s, 'gold', mulberry32(1), NOW)!.loyalty).toBe(50);
    const { loyalty: _, ...old } = hero(0);
    expect(loyaltyOf(normalizeState({ ...s, version: 8, heroes: [old as Hero] }, NOW).heroes[0])).toBe(60);
    expect([withLoyalty(hero(0), 900).loyalty, withLoyalty(hero(0), -900).loyalty]).toEqual([100, 0]);
    expect(addLoyalty(base([hero(0, { alive: false })]), ['h0'], 5).heroes[0].loyalty).toBe(50);
  });

  it('refeição do dia, fome e pedidos', () => {
    const fed = dailyUpkeep({ ...base([hero(0), hero(1, { satiety: 10 })]) }, NOW + DAY, loyaltyDay);
    expect([loyal(fed), loyal(fed, 1)]).toEqual([51, 48]);
    const poor = dailyUpkeep(base([hero(0, { satiety: 40 }), hero(1, { satiety: 90 })], { inventory: { ...base([]).inventory, racao: 0 } }), NOW + DAY, loyaltyDay);
    expect([loyal(poor), loyal(poor, 1)]).toEqual([47, 50]);
    const ask = (done: boolean) => {
      const s = base([hero(0)]);
      return { ...s, lobby: { ...s.lobby, requestsDay: dayKey(NOW), requests: [{ id: 'r', day: dayKey(NOW), heroId: 'h0', done, kind: 'item' as const, item: 'racao' as const }] } };
    };
    expect(loyal(deliverRequest(ask(false), 'r', NOW))).toBe(55);
    expect(loyal(tickRequests(ask(false), NOW + DAY))).toBe(47);
    expect(loyal(tickRequests(ask(true), NOW + DAY))).toBe(50);
  });

  it('vitória na Torre e horas de Mansão, só para quem viveu', () => {
    const go = (outcome: 'victory' | 'fled') => resolveExpedition(startExpedition(base([hero(0), hero(1)]), 1, ['h0', 'h1'], undefined, NOW), outcome, outcome === 'victory' ? ['h1'] : [], false, NOW);
    expect([loyal(go('victory')), loyal(go('victory'), 1), loyal(go('fled'))]).toEqual([52, 50, 50]);
    const s = base([hero(0, { task: { building: 'mansion', startedAt: NOW, endsAt: NOW + 9 * HOUR, processedUntil: NOW } })]);
    const rest = advanceTime({ ...s, lastTick: NOW, island: { ...s.island, buildings: { ...s.island.buildings, mansion: 5 } } }, NOW + HOUR, 3).state;
    expect(loyal(rest)).toBeCloseTo(53, 5);
  });
});

describe('F.2: Pedras de Alma', () => {
  it('rende estrelas ao quadrado mais um por dez níveis', () => {
    expect([[1, 1], [3, 29], [5, 30], [7, 80]].map(([rarity, level]) => soulStones({ rarity: rarity as Hero['rarity'], level }))).toEqual([1, 11, 28, 57]);
    expect([needsName({ rarity: 3, level: 29 }), needsName({ rarity: 4, level: 1 }), needsName({ rarity: 1, level: 30 })]).toEqual([false, true, true]);
    expect([nameMatches({ name: 'Íris Vale' }, ' íris vale '), nameMatches({ name: 'Íris Vale' }, 'iris')]).toEqual([true, false]);
  });

  it('sai da ilha sem Memorial, devolve os itens, pesa na Fé e nos Parceiros', () => {
    const blade = { id: 'w1', name: 'Lâmina', bonus: { atk: 9 }, slot: 'weapon' as const };
    const s = base([hero(0, { level: 20, equipment: { ...hero(0).equipment, weapon: blade } }), hero(1), hero(2)], { bonds: { [bondKey('h0', 'h1')]: 500 } });
    const r = decompose(s, 'h0', NOW);
    expect(r.heroes.map((h) => h.id)).toEqual(['h1', 'h2']);
    expect([itemCount(r, 'pedra_alma'), r.items, r.memorial, r.lobby.faith]).toEqual([41, [blade], [], 48]);
    expect(r.heroes.map((h) => h.sanity)).toEqual([70, 80]);
    expect(chronicle(r).find((c) => c.id === 'julgamentos')!.lines[0]).toContain('foi decomposto em 11 Pedras de Alma');
    expect(decompose({ ...s, heroes: [hero(0, { level: 19 }), hero(1)], bonds: {} }, 'h0', NOW).lobby.faith).toBe(50);
  });

  it('bloqueia Capitão, titular, ocupado, ausente, réu e o último herói', () => {
    const s = base([hero(0), hero(1)]);
    const lobby = (o: Partial<GameState['lobby']>) => ({ ...s, lobby: { ...s.lobby, ...o } });
    const blocked: GameState[] = [
      setCaptain(s, 'h0', NOW), lobby({ squad: ['h0'] }), lobby({ trial: { heroId: 'h0', crime: 'loot', at: NOW, taken: {}, stolen: {} } }),
      { ...s, heroes: [hero(0)] }, { ...s, heroes: [hero(0), hero(1, { alive: false })] },
      { ...s, heroes: [hero(0, { task: { building: 'training', startedAt: 0, endsAt: 1, processedUntil: 0 } }), hero(1)] },
      startExpedition(s, 1, ['h0'], undefined, NOW), { ...s, heroes: [hero(0, { alive: false }), hero(1)] },
    ];
    for (const b of blocked) {
      expect(decomposeError(b, 'h0')).not.toBeNull();
      expect(decompose(b, 'h0', NOW)).toBe(b);
    }
    expect(decomposeError(s, 'h0')).toBeNull();
  });

  it('fabrica Pedra de Promoção e recorda uma vez por dia, só 5★+', () => {
    const s = base([hero(0, { rarity: 5 }), hero(1, { rarity: 4 }), hero(2, { rarity: 7, memories: 6 })]);
    const stone = craftPromotionStone(s, NOW);
    expect([itemCount(stone, 'pedra_alma'), itemCount(stone, 'pedra_promocao'), stone.currency.gold]).toEqual([24, 1, 49_800]);
    const broke = { ...s, inventory: { ...s.inventory, pedra_alma: 5 } };
    expect(craftPromotionStone(broke, NOW)).toBe(broke);
    const r = recall(s, 'h0', NOW);
    expect([r.heroes[0].memories, itemCount(r, 'pedra_alma'), r.currency.gold]).toEqual([1, 20, 49_000]);
    expect(recall(r, 'h0', NOW + 1000)).toBe(r);
    expect(recall(r, 'h0', NOW + DAY).heroes[0]).toMatchObject({ memories: 2, hiddenPassives: [HOME_WORLDS[s.heroes[0].homeWorld].passives[0].id] });
    expect([recallError(s, 'h1', NOW), recallError(s, 'h2', NOW), recallError(broke, 'h0', NOW)].every(Boolean)).toBe(true);
  });
});

describe('F.3: Julgamento de Traição', () => {
  const spied = (i = 0) => hero(i, { spy: 'Farol Cinza' });
  const trial = (crime: Crime = 'sabotagem'): Trial => ({ heroId: 'h0', crime, at: NOW, taken: { racao: 9 }, stolen: { racao: 5 } });
  const court = (spy: boolean, over: Partial<GameState['lobby']> = {}) => {
    const s = base([spy ? spied() : hero(0, { loyalty: 10 }), hero(1), hero(2)]);
    return { ...s, lobby: { ...s.lobby, trial: trial(), ...over } };
  };

  it('espião só em invocação nova com Patente D ou mais, perto de 3%', () => {
    let n = 0;
    for (let i = 0; i < 10_000; i++) if (spyOf(`h${i}`)) n++;
    expect(n).toBeGreaterThan(230);
    expect(n).toBeLessThan(370);
    const count = (rank: 'E' | 'D') => {
      const s = base([]);
      return Array.from({ length: 400 }, (_, i) => prepareSummon({ ...s, lobby: { ...s.lobby, rank } }, 'gold', mulberry32(i), NOW + i)!).filter((h) => h.spy);
    };
    expect(count('E')).toEqual([]);
    const spies = count('D');
    expect(spies.length).toBeGreaterThan(0);
    for (const h of spies) expect(h.spy).toBe(spyOf(h.id));
    const old = { ...base(Array.from({ length: 200 }, (_, i) => hero(i, { id: `velho${i}` }))), version: 8 };
    expect(normalizeState(old, NOW).heroes.some((h) => h.spy)).toBe(false);
  });

  it('suspeitos: espião depois de três dias e Lealdade abaixo de 25', () => {
    const s = base([spied(), hero(1, { spy: 'X', createdAt: NOW - 2 * DAY }), hero(2, { loyalty: 24 }), hero(3, { loyalty: 25 })]);
    expect(suspects(s, NOW).map((x) => [x.hero.id, x.chance])).toEqual([['h0', 0.35], ['h2', 0.1]]);
    expect(suspects(base([spied()]), NOW)).toEqual([]);
  });

  it('o sorteio é do dia, abre no máximo um caso e um a cada sete dias', () => {
    const s = base([spied(), hero(1)]);
    const first = (from: GameState, start: number) => {
      let x = from;
      for (let d = start; d < start + 60; d++) {
        x = judgmentTick(x, NOW + d * DAY);
        if (x.lobby.trial) return { x, d };
      }
      throw new Error('nenhum julgamento em 60 dias');
    };
    const a = first(s, 0);
    expect(first(s, 0).x.lobby).toEqual(a.x.lobby);
    expect(judgmentTick(a.x, NOW + a.d * DAY + HOUR)).toBe(a.x);
    // mesmo dia, outro tick: nada novo
    const quiet = judgmentTick(s, NOW);
    if (!quiet.lobby.trial) expect(judgmentTick(quiet, NOW + HOUR)).toBe(quiet);
    const done = judge(a.x, 'perdoar', NOW + a.d * DAY + HOUR);
    expect(first(done, a.d + 1).d - a.d).toBeGreaterThanOrEqual(7);
    const { taken, stolen } = a.x.lobby.trial!;
    const [item] = Object.keys(taken) as (keyof typeof taken)[];
    expect(itemCount(a.x, item)).toBe(40 - taken[item]!);
    expect(stolen[item]).toBe(Math.ceil(taken[item]! / 2));
  });

  it('o loot escondido sai do último prêmio da Torre', () => {
    const won = resolveExpedition(startExpedition(base([hero(0), hero(1)]), 1, ['h1'], undefined, NOW), 'victory', [], false, NOW);
    expect(won.lobby.lastLoot).toEqual(won.lastResult!.rewards.items);
    let found: GameState | null = null;
    for (let i = 0; i < 400 && !found; i++) {
      const s = judgmentTick({ ...won, createdAt: i, heroes: [spied(), hero(1)], lobby: { ...won.lobby, trialDay: undefined } }, NOW);
      if (s.lobby.trial?.crime === 'loot') found = s;
    }
    const t = found!.lobby.trial!;
    expect(t.taken).toEqual(t.stolen);
    expect(t.taken.racao).toBe(Math.ceil(won.lobby.lastLoot!.racao! / 2));
    expect(evidence(found!, t).join(' ')).toContain('espião do Lobby Farol Cinza');
  });

  it('o réu fica preso à ilha até o veredito', () => {
    const s = court(true);
    const h = s.heroes[0];
    expect(heldReason(s, h)).toBe('Em julgamento');
    expect([canJoin(h, s), taskError(s, h, 'kitchen')]).toEqual(['Em julgamento', 'Em julgamento']);
    expect(heroOperationError(s, h)).toContain('Em julgamento');
    expect(setCaptain(s, 'h0', NOW)).toBe(s);
  });

  const verdict = (v: Verdict, spy: boolean) => judge(court(spy, { squad: ['h0', 'h1'] }), v, NOW + HOUR);
  it('perdoar devolve metade e soma 25; o espião continua espião', () => {
    const r = verdict('perdoar', true);
    expect([itemCount(r, 'racao'), loyal(r), r.heroes[0].spy, r.lobby.faith, r.lobby.trial]).toEqual([43, 75, 'Farol Cinza', 50, undefined]);
    expect(r.lobby.judgments).toEqual([{ openedAt: NOW, at: NOW + HOUR, heroId: 'h0', heroName: r.heroes[0].name, crime: 'sabotagem', verdict: 'perdoar', spy: 'Farol Cinza' }]);
    expect(judge(r, 'banir', NOW)).toBe(r);
  });

  it('Trabalhos Pesados: três dias só de Forja, Cozinha e Marcenaria', () => {
    const r = verdict('rebaixar', false);
    const h = r.heroes[0];
    expect([itemCount(r, 'racao'), loyal(r), r.lobby.faith, r.lobby.squad]).toEqual([45, 0, 53, ['h1']]);
    expect([canJoin(h, r), taskError(r, h, 'training'), taskError(r, h, 'kitchen')]).toEqual(['Trabalhos Pesados', 'Trabalhos Pesados', null]);
    expect(heroOperationError(r, h)).toContain('Trabalhos Pesados');
    const built = { ...r, island: { ...r.island, buildings: { ...r.island.buildings, mansion: 1 } } };
    expect(toggleSquad(built, 'h0', NOW)).toBe(built);
    // +2 por dia trabalhado, uma vez por dia
    const work = { ...r, lastTick: NOW + HOUR, heroes: [{ ...h, task: { building: 'kitchen' as const, startedAt: NOW + HOUR, endsAt: NOW + 3 * HOUR, processedUntil: NOW + HOUR } }, ...r.heroes.slice(1)] };
    expect(loyal(advanceTime(work, NOW + 2 * HOUR).state)).toBe(LOYALTY.laborDay);
    const over = judgmentTick(r, NOW + HOUR + 3 * DAY);
    expect(over.heroes[0].laborUntil).toBeUndefined();
    expect(heldReason(over, over.heroes[0])).toBeNull();
  });

  it('banir tira da ilha; a Fé depende de ter acertado', () => {
    for (const [spy, faith] of [[true, 55], [false, 45]] as const) {
      const r = verdict('banir', spy);
      expect([r.heroes.length, r.memorial.length, r.lobby.faith, itemCount(r, 'racao')]).toEqual([2, 0, faith, 45]);
    }
  });

  it('executar leva ao Memorial sem Relíquia; errar o culpado abala a ilha', () => {
    const right = verdict('executar', true);
    expect([right.heroes[0].alive, right.relics, right.lobby.faith, right.heroes[1].sanity, loyal(right, 1)]).toEqual([false, [], 58, 80, 50]);
    expect(right.memorial[0]).toMatchObject({ heroId: 'h0', place: EXECUTION_PLACE });
    const wrong = verdict('executar', false);
    expect([wrong.lobby.faith, wrong.heroes[1].sanity, loyal(wrong, 1), wrong.lobby.squad]).toEqual([40, 65, 45, ['h1']]);
    expect(chronicle(wrong).find((c) => c.id === 'julgamentos')!.lines[0]).toContain('foi executado');
  });

  it('sem veredito em 48 h, foge com o que pegou', () => {
    const s = court(true);
    expect(judgmentTick(s, NOW + TRIAL.fleeMs - 1)).toBe(s);
    const r = worldTick({ ...s, lastTick: NOW }, NOW + TRIAL.fleeMs);
    expect(r.heroes.map((h) => h.id)).toEqual(['h1', 'h2']);
    expect(r.lobby.judgments[0].verdict).toBe('fuga');
    expect(r.chronicle[0].kind).toBe('fuga');
    expect(r.lobby.trial).toBeUndefined();
  });
});

describe('F.4: Mundo Natal', () => {
  const ready = (over: Partial<Hero> = {}) => hero(0, { rarity: 7, level: 80, levelCap: 80, loyalty: 80, memories: 4, potential: 'D', ...over });

  it('pede 6★, Lealdade 80, quatro memórias e ainda não ter despertado', () => {
    expect(homeError(ready(), NOW)).toBeNull();
    for (const o of [{ rarity: 5 as const }, { loyalty: 79 }, { memories: 3 }, { awakened: true }, { alive: false }, { homeReturnAt: NOW + 1 }]) expect(homeError(ready(o), NOW)).not.toBeNull();
  });

  it('uma missão por mundo, de 12 h, fora da lista comum; só o dono do mundo lidera', () => {
    expect(HOME_OPERATIONS.map((o) => o.home)).toEqual(Object.keys(HOME_WORLDS));
    expect(OPERATIONS.some((o) => o.home)).toBe(false);
    const s = base([ready(), hero(1), hero(2)]);
    const id = `natal_${s.heroes[0].homeWorld}`;
    expect(operationById(id)).toMatchObject({ hours: 12, maxHeroes: 5, biome: 'mundo_natal' });
    expect(operationError(s, id, ['h0', 'h1'], NOW)).toBeNull();
    expect(operationError(s, id, ['h1', 'h0'], NOW)).not.toBeNull();
    expect(operationError(s, HOME_OPERATIONS.find((o) => o.home !== s.heroes[0].homeWorld)!.id, ['h0'], NOW)).toContain('mundo natal');
  });

  it('sucesso desperta: teto 100, +10%, seis memórias, título, feito e Crônicas', () => {
    const raw = ready();
    const before = { ...raw, hiddenPassives: HOME_WORLDS[raw.homeWorld].passives.map((p) => p.id) };
    const h = awaken(before, NOW);
    expect([h.awakened, h.levelCap, heroLevelCap(h), h.memories, h.hiddenPassives.length]).toEqual([true, 100, 100, 6, 2]);
    expect(heroTitle(h)!.name).toBe(`Salvador ${HOME_WORLDS[h.homeWorld].of}`);
    expect(gainHeroXp(h, 1e9).hero.level).toBe(100);
    const [a, b] = [effectiveStats({ ...h, awakened: undefined }), effectiveStats(h)];
    for (const k of ['hp', 'atk', 'def', 'agi', 'int'] as const) expect(b[k] / a[k]).toBeCloseTo(1.1, 6);
    expect(promoteLevel({ ...h, rarity: 6 })).toBe(promoteLevel({ rarity: 6, potential: 'D' }));
    const s = finishHomecoming(base([before]), { heroId: 'h0', outcome: 'desperto' }, NOW);
    expect(s.heroes[0].feats.at(-1)!.kind).toBe('desperto');
    expect(chronicle(s).find((c) => c.id === 'casa')!.lines).toHaveLength(1);
    // o save guarda o teto
    expect(normalizeState(s, NOW).heroes[0]).toMatchObject({ awakened: true, levelCap: 100 });
  });

  it('falha com o herói vivo custa 10 de Lealdade e sete dias de espera', () => {
    expect([homeOutcome('a', ['a', 'b', 'c'], ['a', 'b', 'c', 'd', 'e']), homeOutcome('a', ['a', 'b'], ['a', 'b', 'c', 'd']), homeOutcome('a', ['b'], ['a', 'b'])]).toEqual(['desperto', 'falhou', 'caiu']);
    const s = finishHomecoming(base([ready()]), { heroId: 'h0', outcome: 'falhou' }, NOW);
    expect([loyal(s), s.heroes[0].awakened]).toEqual([70, undefined]);
    const back = { ...s.heroes[0], loyalty: 80 };
    expect(homeError(back, NOW + HOME_RETRY_MS - 1)).toContain('1 dia');
    expect(homeError(back, NOW + HOME_RETRY_MS)).toBeNull();
  });

  it('a missão corre no motor de Operações e fecha com o desfecho no relatório', () => {
    const strong = { hp: 9000, atk: 900, def: 900, agi: 300, int: 300 };
    const s = base([ready({ stats: strong }), hero(1, { stats: strong })]);
    const go = startOperation(s, `natal_${s.heroes[0].homeWorld}`, ['h0', 'h1'], NOW);
    expect(go.operations.active[0]).toMatchObject({ homeHeroId: 'h0', endsAt: NOW + 12 * HOUR });
    const end = resolveOperations(go, NOW + 12 * HOUR);
    expect(end.operations.reports[0].home).toEqual({ heroId: 'h0', outcome: 'desperto' });
    expect(end.heroes[0].awakened).toBe(true);
    const weak = resolveOperations(startOperation(base([ready({ stats: { hp: 1, atk: 1, def: 1, agi: 1, int: 1 } })]), `natal_${s.heroes[0].homeWorld}`, ['h0'], NOW), NOW + 12 * HOUR);
    expect(weak.operations.reports[0].home!.outcome).toBe('caiu');
    expect(weak.heroes[0].alive).toBe(false);
  });
});
