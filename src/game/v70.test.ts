import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { POTENTIAL, POTENTIAL_RANKS } from '../data/potential';
import { BattleEngine, simulateBattle } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bondKey } from './bonds';
import { prepareSummon } from './gacha';
import { effectiveStats, gainHeroXp, generateHero, heroLevelCap, heroXpToNext } from './heroes';
import { homeWorldOf, potentialKnown, recoverMemory, rollPotential } from './potential';
import { ascend, promoteError, readyToPromote } from './promotion';
import { hashString, mulberry32 } from './rng';
import { AWAKEN_BONUS, affectSanity, changeSanity, expireMarks, sanityCrisis, sanityState, useElixir } from './sanity';
import type { BattleOptions, Unit } from './battle/engine';
import { arrange, autoFormation, formationError, moveTo, validPlan } from './formation';
import { MYTHIC_MILESTONES, MYTHIC_PASSIVES } from '../data/mythic';
import { HERO_TITLES, MASTER_TITLES, type HeroTitleId, type MasterTitleId } from '../data/titles';
import { creditVictory, itemName, mythicPassive, validateWeaponName } from './mythic';
import { checkTitles, equipHeroTitle, equipMasterTitle, wonPortalTitle } from './titles';
import { cancelForgeJob, advanceForge, equipItem, makeItem, startForgeJob, upgradeError } from './forge';
import { recipeById } from '../data/forge';
import { QUALITY_MULT, applyQuality } from './forgeQuality';
import { maxMasterEnergy } from './personal';
import { calmDown, sanityMax } from './sanity';
import { critBonus } from './heroes';
import { canJoin } from './tower';
import { RED_PORTAL, dungeonConfig, dungeonRewards, isRedPortal, startDungeon } from './dungeons';
import { PENALTIES } from '../data/penalty';
import { PENALTY_DEBUFF, activePenalty, stepPenalty } from './penalty';
import { closeDays, disciplineStats } from './discipline';
import { heroOperationError } from './operations/operations';
import { ITEM_ORDER, ITEMS } from '../data/items';
import { ALCHEMY_RECIPES, ALCHEMY_YIELD } from '../data/alchemy';
import { advanceAlchemy, cancelBrew, startBrew } from './alchemy';
import { bestBanquet, evolveBuilding, evolveCost, evolveError, prepareBanquet, serveBanquet } from './buildings';
import { QUALITIES, qualityFromStrikes, type StrikeResult } from './forgeQuality';
import { AlignRun } from './minigames/align';
import { NOTES, RhythmRun } from './minigames/rhythm';
import { TemperRun } from './minigames/temper';
import { TemperRun as OldTemperRun } from '../render/forgeMinigame';
import { advanceTime, assignTask, buildingLevel, buildingMult, buildingPower } from './simulation';
import { FLOOR_MODES } from '../data/floorModes';
import { bootState } from './boot';
import { resolveBattle } from './dungeons';
import { startTrial, trialConfig, trialError } from './promotionTrial';
import { promoteCost } from './promotion';
import { boatIsIn, buyOffer, merchantOffers } from './merchant';
import { FAIRY_BRIBE, bribeError, bribeFairy, fairyHint } from './fairy';
import { addFaith, addRankPoints, buildMonument, dailyUpkeep, disobeyChance, disobedient, monumentError, rankOf, RANK_POINTS, setCaptain } from './lobby';
import { DUELS_PER_DAY, duel, duelError } from './plaza';
import { dailyRequests, deliverRequest, tickRequests } from './requests';
import { dayKey } from './missions';
import { SAVE_VERSION, createInitialState, normalizeState } from './state';
import { itemCount } from './inventory';
import { resolveExpedition, startExpedition } from './tower';

const NOW = new Date(2026, 9, 10, 12).getTime();
const CLS = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
const toLevel = (lv: number) => { let x = 0; for (let l = 1; l < lv; l++) x += heroXpToNext(l); return x; };
const party = (n: number, lvl: number, rarity: number, seed = 1, extra: Partial<Hero> = {}): Hero[] => {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => gainHeroXp({
    ...generateHero(rng, rarity as Hero['rarity'], new Set(), 0, CLS[i % 5]), traits: ['sortudo', 'teimoso'] as [TraitId, TraitId], levelCap: 80, id: `h${i}`, ...extra,
  }, toLevel(lvl)).hero);
};
const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, ...extra });

describe('A: potencial oculto e memórias', () => {
  it('rollPotential segue os pesos e é determinístico', () => {
    const n = 10_000;
    const count: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const r = rollPotential(`heroi${i}`); count[r] = (count[r] ?? 0) + 1; }
    const total = POTENTIAL_RANKS.reduce((s, r) => s + POTENTIAL[r].weight, 0);
    for (const r of POTENTIAL_RANKS) expect(Math.abs(((count[r] ?? 0) / n) * 100 - (POTENTIAL[r].weight / total) * 100)).toBeLessThan(2);
    expect(rollPotential('abc')).toBe(rollPotential('abc'));
  });

  it('generateHero dá Rank D e não muda nada do que já gerava', () => {
    const rng = mulberry32(77);
    const old = Array.from({ length: 20 }, (_, i) => {
      const { potential, potentialRevealed, homeWorld, memories, hiddenPassives, sanity: _s, titles: _t, ...rest } = generateHero(rng, ((i % 7) + 1) as 1, new Set(), 1000);
      expect([potential, potentialRevealed, memories, hiddenPassives]).toEqual(['D', false, 0, []]);
      expect(homeWorld).toBe(homeWorldOf(rest.id));
      return rest;
    });
    // impressão digital gravada com o código da V6.0
    expect(hashString(JSON.stringify(old))).toBe(2306889083);
  });

  it('a invocação sorteia o Potencial e ajusta o teto', () => {
    const s = withHeroes([], { currency: { gold: 1e6, gems: 0 } });
    const ranks = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const h = prepareSummon(s, 'gold', mulberry32(i), NOW + i)!;
      expect(h.potential).toBe(rollPotential(h.id));
      expect(h.levelCap).toBe(heroLevelCap(h));
      ranks.add(h.potential);
    }
    expect(ranks.size).toBeGreaterThan(3);
  });

  it('Rank alto compensa estrelas: 1★ S no máximo supera 2★ D no máximo', () => {
    const atk = (rarity: 1 | 2 | 4, potential: 'S' | 'D') => {
      const h: Hero = { ...generateHero(mulberry32(1), rarity, new Set(), 0, 'guerreiro'), potential };
      return gainHeroXp({ ...h, levelCap: heroLevelCap(h) }, 1e7).hero;
    };
    expect(atk(1, 'S').level).toBe(25);
    expect(atk(1, 'S').stats.atk).toBeGreaterThan(atk(2, 'D').stats.atk);
    expect(atk(4, 'S').stats.atk).toBeGreaterThan(atk(4, 'D').stats.atk * 1.5);
  });

  it('promoção usa o teto novo e a migração nunca abaixa teto', () => {
    const base: Hero = { ...party(1, 1, 1)[0], potential: 'S', levelCap: 25 };
    expect(heroLevelCap(base)).toBe(25);
    const at10 = { ...gainHeroXp(base, toLevel(10)).hero };
    expect(readyToPromote(at10)).toBe(false);
    expect(promoteError(withHeroes([at10]), 'h0')).toMatch(/Nv\.25/);
    expect(readyToPromote(gainHeroXp(base, 1e7).hero)).toBe(true);
    const { potential: _p, potentialRevealed: _r, homeWorld: _w, memories: _m, hiddenPassives: _h, ...old } = { ...base, level: 12, levelCap: 77 };
    const raw = JSON.parse(JSON.stringify({ ...createInitialState(NOW), heroes: [old, { ...old, id: 'hx', level: 20, levelCap: 20, rarity: 2 }] }));
    const [a, b] = normalizeState(raw).heroes;
    expect(a).toMatchObject({ levelCap: 77, potential: rollPotential('h0'), potentialRevealed: false, memories: 0 });
    expect(b.levelCap).toBeGreaterThanOrEqual(20);
    expect(potentialKnown(b)).toBe(true);
  });

  it('cada promoção devolve uma memória; a 2ª desperta uma passiva que vale em combate', () => {
    let s = withHeroes([{ ...party(1, 10, 1)[0], levelCap: 10, homeWorld: 'deserto_vidro' }], { currency: { gold: 1e6, gems: 0 }, inventory: { ...createInitialState().inventory, pedra_promocao: 99 } });
    s = ascend(s, 'h0', 5);
    expect(s.heroes[0]).toMatchObject({ rarity: 2, memories: 1, hiddenPassives: [], potentialRevealed: true });
    expect(s.heroes[0].feats.map((f) => f.kind)).toEqual(['promovido', 'memoria']);
    s = { ...s, heroes: [gainHeroXp(s.heroes[0], 1e7).hero] };
    const before = effectiveStats(s.heroes[0]).def;
    const two = recoverMemory(s.heroes[0], 6);
    expect(two.hiddenPassives).toEqual(['sangue_de_vidro']);
    expect(effectiveStats(two).def).toBeCloseTo(before * 1.08);
    s = ascend(s, 'h0', 6);
    expect(s.heroes[0].hiddenPassives).toEqual(['sangue_de_vidro']);
    expect(s.heroes[0].feats.slice(-2).map((f) => f.kind)).toEqual(['memoria', 'passiva']);
    expect(s.heroes[0].feats.at(-2)!.text).toContain(HOME_WORLDS.deserto_vidro.fragments[1]);
  });
});

describe('B: sanidade', () => {
  const HOUR = 3600_000;

  it('morte na Torre abala os sobreviventes, e mais ainda o Parceiro', () => {
    let s = withHeroes(party(4, 10, 2), { bonds: { [bondKey('h0', 'h1')]: 500, [bondKey('h0', 'h3')]: 500 } });
    s = startExpedition(s, 1, ['h0', 'h1', 'h2'], undefined, NOW);
    s = resolveExpedition(s, 'victory', ['h0'], false, NOW);
    expect(s.heroes.map((h) => h.sanity)).toEqual([80, 55, 65, 55]); // h3 é Parceiro e ficou na ilha
  });

  it('descanso recupera 1 por hora, trabalho não, e nunca sai de 0 a 100', () => {
    const [a, b] = party(2, 5, 1).map((h) => ({ ...h, sanity: 50 }));
    const s = withHeroes([a, { ...b, task: { building: 'kitchen', startedAt: NOW, endsAt: NOW + 20 * HOUR, processedUntil: NOW } }]);
    const after = advanceTime(s, NOW + HOUR).state.heroes;
    expect(after[0].sanity).toBeCloseTo(51);
    expect(after[1].sanity).toBe(50);
    expect(advanceTime(withHeroes([a]), NOW + 10 * HOUR).state.heroes[0].sanity).toBeCloseTo(60);
    expect(changeSanity(a, 999).sanity).toBe(100);
    expect(changeSanity(a, -999).sanity).toBe(0);
    expect([80, 49, 24].map((sanity) => sanityState({ sanity }))).toEqual(['estavel', 'abalado', 'panico']);
  });

  it('a crise é determinística e segue 60/35/5', () => {
    const h = { ...party(1, 5, 1)[0], sanity: 0 };
    const n = { trauma: 0, panico: 0, despertar: 0 };
    for (let seed = 0; seed < 1000; seed++) {
      const r = sanityCrisis(h, seed, NOW);
      expect(sanityCrisis(h, seed, NOW)).toEqual(r);
      n[r.marks[0].kind as keyof typeof n]++;
    }
    expect(Math.abs(n.trauma - 600)).toBeLessThan(50);
    expect(Math.abs(n.panico - 350)).toBeLessThan(50);
    expect(Math.abs(n.despertar - 50)).toBeLessThan(25);
  });

  it('trauma corta ATQ por 24 h; Despertar soma 10% na base, uma vez só', () => {
    const h = { ...party(1, 5, 1)[0], sanity: 0 };
    const find = (kind: string, from: Hero) => Array.from({ length: 400 }, (_, i) => sanityCrisis(from, i, NOW)).find((x) => x.marks.at(-1)?.kind === kind);
    const hurt = find('trauma', h)!;
    expect(effectiveStats(hurt).atk).toBeCloseTo(effectiveStats(h).atk * 0.9);
    expect(expireMarks(withHeroes([hurt]), NOW + 23 * HOUR).heroes[0].marks).toHaveLength(1);
    expect(expireMarks(withHeroes([hurt]), NOW + 24 * HOUR).heroes[0].marks).toHaveLength(0);
    const up = find('despertar', h)!;
    expect(up.sanity).toBe(60);
    expect(effectiveStats(up).atk - effectiveStats(h).atk).toBeCloseTo(h.stats.atk * AWAKEN_BONUS);
    expect(find('despertar', { ...up, sanity: 0 })).toBeUndefined();
  });

  it('zerar dispara a crise; o Elixir recupera 35 e gasta o item', () => {
    let s = withHeroes([{ ...party(1, 5, 1)[0], sanity: 10 }]);
    s = affectSanity(s, 'h0', -15, NOW);
    expect(s.heroes[0].marks).toHaveLength(1);
    s = withHeroes([{ ...party(1, 5, 1)[0], sanity: 30 }]);
    expect(useElixir(s, 'h0', NOW)).toBe(s);
    s = useElixir({ ...s, inventory: { ...s.inventory, elixir_sanidade: 1 } }, 'h0', NOW);
    expect([s.heroes[0].sanity, s.inventory.elixir_sanidade]).toEqual([65, 0]);
  });

  it('só hesita quem está em pânico, e só com a opção', () => {
    const g = party(4, 12, 2);
    const ids = g.map((h) => h.id);
    const run = (sanity?: Record<string, number>) => simulateBattle(g, 4, 7, sanity ? { sanity } : {});
    const all = (v: number) => Object.fromEntries(ids.map((id) => [id, v]));
    expect(run(all(25))).toEqual(run());
    expect(run(all(10))).not.toEqual(run());
    const opts = battleOptionsFor(withHeroes(g.map((h) => ({ ...h, sanity: 12 }))), ids);
    expect(opts.sanity).toEqual(all(12));
  });
});

describe('C: lobby', () => {
  const DAY = 24 * 3600_000;
  const rich = (heroes: Hero[], extra: Partial<GameState> = {}) => withHeroes(heroes, {
    currency: { gold: 1e6, gems: 1000 }, inventory: { ...createInitialState().inventory, racao: 20, minerio_ferro: 500, minerio_cristal: 500 }, ...extra,
  });
  const lobby = (s: GameState, l: Partial<GameState['lobby']>): GameState => ({ ...s, lobby: { ...s.lobby, ...l } });

  it('a patente sobe nos limiares; a morte tira pontos, não a patente', () => {
    expect([0, 29, 30, 80, 150, 260, 400, 600].map(rankOf)).toEqual(['F', 'F', 'E', 'D', 'C', 'B', 'A', 'S']);
    let s = withHeroes(party(3, 20, 4));
    s = resolveExpedition(startExpedition(s, 1, ['h0', 'h1']), 'victory', [], false, NOW);
    expect([s.lobby.rankPoints, s.lobby.faith]).toEqual([15, 52]);
    s = setCaptain(addRankPoints(s, 14, NOW), 'h1', NOW);
    s = addRankPoints(s, 1, NOW);
    expect(s.lobby.rank).toBe('E');
    expect(s.heroes[1].feats.at(-1)).toMatchObject({ kind: 'patente' });
    s = resolveExpedition(startExpedition(s, 2, ['h0', 'h2'], undefined, NOW), 'defeat', ['h0', 'h2'], false, NOW);
    expect([s.lobby.rankPoints, s.lobby.rank, s.lobby.faith]).toEqual([20, 'E', 36]);
  });

  it('Fé: monumento +5, limites 0 a 100, vagas pela patente', () => {
    let s = buildMonument(rich([]), 'estatua', NOW);
    expect([s.lobby.faith, s.lobby.monuments]).toEqual([55, ['estatua']]);
    expect(s.currency.gold).toBe(1e6 - 800);
    expect(monumentError(s, 'estatua')).toMatch(/erguido/);
    expect(monumentError(s, 'obelisco')).toMatch(/Patente E/);
    expect(buildMonument(s, 'obelisco', NOW)).toBe(s);
    s = lobby(s, { rank: 'E' });
    expect(buildMonument(s, 'obelisco', NOW).lobby.faith).toBe(60);
    expect(addFaith(s, 999).lobby.faith).toBe(100);
    expect(addFaith(s, -999).lobby.faith).toBe(0);
  });

  it('4★ desobedece a Capitão 1★ não provado; provado, nunca', () => {
    const [a] = party(1, 5, 1);
    const big = { ...party(1, 5, 4)[0], id: 'hb' };
    const s = lobby(setCaptain(withHeroes([a, big]), 'h0', NOW), { faith: 0 });
    const n = (st: GameState) => Array.from({ length: 1000 }, (_, seed) => disobedient(st, ['h0', 'hb'], seed * 7919).length).reduce((x, y) => x + y, 0);
    expect(Math.abs(n(s) - 300)).toBeLessThan(45);
    expect(n(lobby(s, { captain: { heroId: 'h0', proven: true, wins: 3 } }))).toBe(0);
    expect(disobeyChance(lobby(s, { faith: 50 }), big, ['h0', 'hb'])).toBeCloseTo(0.15);
    expect(disobeyChance(s, big, ['hb'])).toBe(0);
  });

  it('Capitão dá +5% ao grupo, é provado após 3 vitórias e perde a prova na troca', () => {
    const g = party(3, 20, 4);
    let s = setCaptain(withHeroes(g), 'h0', NOW);
    const plain = new BattleEngine(g, 1, 1).heroes[1];
    const led = new BattleEngine(g, 1, 1, battleOptionsFor(s, ['h0', 'h1'])).heroes[1];
    expect(led.atk).toBeCloseTo(plain.atk * 1.05);
    expect(battleOptionsFor(s, ['h1', 'h2']).captain).toBeUndefined();
    for (let i = 0; i < 3; i++) {
      expect(s.lobby.captain.proven).toBe(false);
      s = resolveExpedition(startExpedition({ ...s, heroes: s.heroes.map((h) => ({ ...h, energy: 100 })) }, 1, ['h0', 'h1']), 'victory', [], false, NOW);
    }
    expect(s.lobby.captain).toEqual({ heroId: 'h0', proven: true, wins: 3 });
    expect(setCaptain(s, 'h1', NOW).lobby.captain).toEqual({ heroId: 'h1', proven: false, wins: 0 });
  });

  it('desobediente ignora as Ordens no motor', () => {
    const g = party(2, 10, 2);
    const eng = new BattleEngine(g, 1, 1, { disobey: ['h1'] });
    for (const u of eng.heroes) u.hp = 10;
    eng.order('heal');
    expect(eng.heroes[0].hp).toBeGreaterThan(10);
    expect(eng.heroes[1].hp).toBe(10);
  });

  it('racionamento cobra metade da ilha, não mata e pula o primeiro dia', () => {
    const s0 = rich(party(5, 5, 1));
    const first = dailyUpkeep(s0, NOW);
    expect(first.inventory.racao).toBe(20);
    expect(first.lobby.lastUpkeepDay).toBe(dayKey(NOW));
    expect(dailyUpkeep(first, NOW + 1000)).toBe(first);
    const fed = dailyUpkeep(first, NOW + DAY);
    expect(fed.inventory.racao).toBe(17);
    expect(fed.heroes).toEqual(first.heroes);
    const poor = dailyUpkeep({ ...first, inventory: { ...first.inventory, racao: 1 } }, NOW + DAY);
    expect(poor.inventory.racao).toBe(0);
    expect(poor.heroes.every((h) => h.alive && h.sanity === 75 && h.satiety === 55)).toBe(true);
    expect(poor.lobby.faith).toBe(47);
    const long = dailyUpkeep({ ...first, inventory: { ...first.inventory, racao: 0 } }, NOW + 30 * DAY);
    expect(long.heroes.every((h) => h.alive)).toBe(true);
    expect(long.lobby.faith).toBe(41); // no máximo 3 dias cobrados
  });

  it('duelos: 3 por dia, gastam energia, criam afinidade e abalam quem perde', () => {
    let s = withHeroes(party(2, 8, 2));
    for (let i = 0; i < DUELS_PER_DAY; i++) {
      expect(duelError(s, 'h0', 'h1', NOW)).toBeNull();
      s = duel(s, 'h0', 'h1', NOW);
    }
    expect(s.heroes.map((h) => h.energy)).toEqual([40, 40]);
    expect(s.bonds[bondKey('h0', 'h1')]).toBe(45);
    expect(s.heroes[0].sanity + s.heroes[1].sanity).toBe(154);
    expect(duelError(s, 'h0', 'h1', NOW)).toMatch(/3 duelos/);
    expect(duel(s, 'h0', 'h1', NOW)).toBe(s);
    expect(duelError({ ...s, heroes: s.heroes.map((h) => ({ ...h, energy: 10 })) }, 'h0', 'h1', NOW + DAY)).toMatch(/energia/);
  });

  it('pedidos: iguais para o mesmo dia; atender dá Fé e sanidade; esquecer tira', () => {
    const base = rich(party(4, 5, 1));
    const days = Array.from({ length: 60 }, (_, i) => dayKey(NOW + i * DAY));
    const all = days.flatMap((d) => dailyRequests(base, d));
    expect(all).toEqual(days.flatMap((d) => dailyRequests(base, d)));
    expect(new Set(all.map((r) => r.kind)).size).toBe(3);
    expect(Math.max(...days.map((d) => dailyRequests(base, d).length))).toBe(2);
    const today = dayKey(NOW);
    const ask = lobby(base, { requestsDay: today, requests: [
      { id: 'r1', day: today, heroId: 'h0', done: false, kind: 'item', item: 'racao' },
      { id: 'r2', day: today, heroId: 'h1', done: false, kind: 'folga', freeSince: null },
      { id: 'r3', day: today, heroId: 'h2', done: false, kind: 'treino', otherId: 'h3' },
    ] });
    let s = deliverRequest(ask, 'r1', NOW);
    expect([s.lobby.faith, s.heroes[0].sanity, s.inventory.racao]).toEqual([53, 90, 19]);
    expect(deliverRequest(s, 'r1', NOW)).toBe(s);
    s = tickRequests(tickRequests(s, NOW), NOW + 2 * 3600_000);
    expect(s.heroes[1].sanity).toBe(90);
    const task = { building: 'training' as const, startedAt: 0, endsAt: 1e15, processedUntil: 0 };
    s = tickRequests({ ...s, heroes: s.heroes.map((h) => (h.id === 'h2' || h.id === 'h3' ? { ...h, task } : h)) }, NOW + 3 * 3600_000);
    expect([s.heroes[2].sanity, s.lobby.faith]).toEqual([90, 59]);
    const late = tickRequests(ask, NOW + DAY);
    expect(late.heroes.slice(0, 3).map((h) => h.sanity)).toEqual([77, 77, 77]);
    expect(late.lobby.requestsDay).toBe(dayKey(NOW + DAY));
  });

  it('a Fada mostra o chefe certo, cobra 20 Gemas e revela um Rank', () => {
    const s = rich(party(1, 5, 1), { tower: { unlocked: 5, bestCleared: 4, clears: 4 } });
    expect(fairyHint(s, 5)).toMatchObject({ floor: 5, final: expect.stringContaining('Sentinela'), bossSkills: expect.any(String) });
    expect(fairyHint(s, 4).bossSkills).toBeNull();
    const poor = { ...s, currency: { gold: 0, gems: FAIRY_BRIBE - 1 } };
    expect(bribeFairy(poor, null, NOW)).toBe(poor);
    const told = bribeFairy(s, 'h0', NOW);
    expect(told.currency.gems).toBe(1000 - FAIRY_BRIBE);
    expect(told.heroes[0].potentialRevealed).toBe(true);
    expect(bribeError(told, NOW)).toMatch(/hoje/);
    expect(bribeError(told, NOW + DAY)).toBeNull();
  });

  it('Barco: some em dia sem barco, estoque fixo por dia, respeita a patente e vende uma vez', () => {
    const days = Array.from({ length: 200 }, (_, i) => dayKey(NOW + i * DAY));
    const inPort = days.filter(boatIsIn);
    expect(Math.abs(inPort.length - 100)).toBeLessThan(25);
    expect(merchantOffers(days.find((d) => !boatIsIn(d))!, 'S')).toEqual([]);
    for (const d of inPort) expect(merchantOffers(d, 'D').some((o) => o.item === 'pedra_promocao')).toBe(false);
    expect(inPort.some((d) => merchantOffers(d, 'C').some((o) => o.item === 'pedra_promocao'))).toBe(true);
    expect(merchantOffers(inPort[0], 'F')).toEqual(merchantOffers(inPort[0], 'F'));
    expect(merchantOffers(inPort[0], 'F')).toHaveLength(4);
    const at = NOW + days.indexOf(inPort[0]) * DAY;
    const offer = merchantOffers(inPort[0], 'F')[0];
    const s = buyOffer(rich([]), offer.id, at);
    expect(s.currency.gold).toBe(1e6 - offer.gold);
    expect(buyOffer(s, offer.id, at)).toBe(s);
  });
});

describe('D: grade, doutrinas, regras, ordens e Quebra de Limite', () => {
  const [S, G, A, M] = (['escudeiro', 'guerreiro', 'arqueiro', 'mago'] as const).map((heroClass, i) => ({ ...generateHero(mulberry32(70 + i), 3, new Set(), NOW, heroClass), id: `f${i}`, traits: ['glutao', 'sociavel'] }) satisfies Hero);
  const team = [S, G, A, M];
  const engine = (opts: BattleOptions = {}, heroes = team, floor = 4) => new BattleEngine(heroes, floor, 5, opts);
  /** Avança até a primeira onda aparecer. */
  const toFight = (e: BattleEngine) => {
    while (e.phase === 'advance') e.update(1 / 30);
    return e;
  };
  const unit = (e: BattleEngine, h: Hero) => e.heroes.find((u) => u.hero!.id === h.id)!;
  const spy = (e: BattleEngine) => e as unknown as { enemyTarget(u: Unit): Unit; nearest(u: Unit, side: 'enemy'): Unit; atkValue(u: Unit): number; applyDamage(u: Unit, raw: number, crit: boolean, silent: boolean): void };
  const cell = (row: 0 | 1 | 2, lane: 0 | 1 | 2) => ({ row, lane });

  it('a grade automática dá o mesmo resultado de hoje', () => {
    for (let seed = 1; seed <= 5; seed++) {
      for (const g of [team, party(5, 15, 3)]) expect(simulateBattle(g, 6, seed, { formation: autoFormation(g) })).toEqual(simulateBattle(g, 6, seed));
    }
    const five = party(5, 1, 1);
    for (const heroClass of ['mago', 'escudeiro'] as const) {
      const same = five.map((h) => ({ ...h, heroClass }));
      expect(formationError(autoFormation(same), same.map((h) => h.id))).toBeNull();
    }
  });

  it('grade: erros, troca de lugar e chegada de novos heróis', () => {
    const f = { f0: cell(0, 1), f1: cell(0, 0) };
    expect(formationError(f, ['f0', 'f1'])).toBeNull();
    expect(formationError(f, ['f0', 'f1', 'f2'])).toMatch(/sem posição/);
    expect(formationError(f, ['f0'])).toMatch(/fora do grupo/);
    expect(formationError({ f0: cell(0, 1), f1: cell(0, 1) }, ['f0', 'f1'])).toMatch(/mesma casa/);
    expect(moveTo(f, 'f0', cell(0, 0))).toEqual({ f0: cell(0, 0), f1: cell(0, 1) });
    expect(arrange([S, A], f)).toEqual({ f0: cell(0, 1), f2: cell(2, 1) });
  });

  it('corpo a corpo não alcança a Retaguarda enquanto a Vanguarda da faixa vive', () => {
    const formation = { f0: cell(0, 1), f1: cell(0, 0), f2: cell(2, 1), f3: cell(2, 0) };
    const e = toFight(engine({ formation }));
    const foe = e.makeMonster('goblin', false, unit(e, A).x, 134);
    expect(spy(e).enemyTarget(foe).cell!.row).toBe(0);
    unit(e, S).dead = true;
    expect(spy(e).enemyTarget(foe).hero!.id).toBe('f1');
    unit(e, G).dead = true;
    expect(spy(e).enemyTarget(foe).cell!.row).toBe(2);
    // sem grade montada, o inimigo colado no arqueiro bate nele
    const old = toFight(engine());
    expect(spy(old).enemyTarget(old.makeMonster('goblin', false, unit(old, A).x, unit(old, A).y)).hero!.id).toBe('f2');
    // e quem atira de longe alcança a Retaguarda da grade
    const far = toFight(engine({ formation }));
    const archers = [0, 1].map(() => spy(far).enemyTarget(far.makeMonster('skeleton', false, unit(far, S).x + 80, 134)).cell!.row);
    expect(archers.sort()).toEqual([0, 2]);
  });

  it('Escudeiro na Vanguarda cobre a faixa', () => {
    const e = engine({ formation: { f0: cell(0, 1), f1: cell(0, 0), f2: cell(2, 1), f3: cell(2, 0) } });
    expect(e.defenseOf(unit(e, A))).toBeCloseTo(unit(e, A).def * 1.1);
    expect(e.defenseOf(unit(e, M))).toBe(unit(e, M).def);
    unit(e, S).dead = true;
    expect(e.defenseOf(unit(e, A))).toBe(unit(e, A).def);
  });

  it('cada doutrina faz o que promete, e o desobediente fica de fora', () => {
    const fal = engine({ doctrine: 'falange', disobey: ['f1'] });
    expect(fal.defenseOf(unit(fal, S))).toBeCloseTo(unit(fal, S).def * 1.25);
    expect(fal.defenseOf(unit(fal, G))).toBe(unit(fal, G).def);
    expect(fal.defenseOf(unit(fal, A))).toBe(unit(fal, A).def);
    fal.update(0.1);
    expect(fal.camX).toBeCloseTo(3.6);

    const con = toFight(engine({ doctrine: 'conjuradores' }));
    const before = unit(con, M).hp;
    spy(con).applyDamage(unit(con, M), 20, false, true);
    expect(before - unit(con, M).hp).toBeCloseTo(15);
    for (const u of con.units) u.hp = u.maxHp = 1e6;
    while (con.fightT < 8.05) con.update(1 / 30);
    expect(unit(con, S).taunt).toBeGreaterThan(2);

    const formation = { f0: cell(0, 1), f1: cell(0, 0), f2: cell(2, 2), f3: cell(1, 1) };
    const pin = engine({ doctrine: 'pinca', formation });
    expect(spy(pin).atkValue(unit(pin, G))).toBeCloseTo(unit(pin, G).atk * 1.15);
    expect(spy(pin).atkValue(unit(pin, A))).toBe(unit(pin, A).atk);
    expect(pin.defenseOf(unit(pin, S))).toBeCloseTo(unit(pin, S).def * 0.9);

    const amb = toFight(engine({ doctrine: 'emboscada' }));
    const plain = toFight(engine());
    expect(amb.enemies[0].cd - plain.enemies[0].cd).toBeCloseTo(1.5);
    const blow = (e: BattleEngine) => {
      const foe = e.makeMonster('goblin', false, 0, 0);
      foe.hp = 1e6;
      e.hit(unit(e, G), foe, 10, true);
      return 1e6 - foe.hp;
    };
    expect(blow(amb)).toBeCloseTo(blow(plain) * 1.4);
    amb.fightT = plain.fightT = 5;
    expect(blow(amb)).toBeCloseTo(blow(plain));
  });

  it('doutrina travada pela patente não entra na expedição; a grade fica guardada', () => {
    let s = withHeroes(team);
    const formation = { f0: cell(0, 1), f1: cell(0, 0) };
    expect(validPlan(s, { doctrine: 'emboscada', formation }, ['f0', 'f1'])).toEqual({ formation, rules: {} });
    s = startExpedition(s, 1, ['f0', 'f1'], undefined, NOW, { doctrine: 'falange', formation, rules: { focusCasters: true } });
    expect(s.expedition!.plan).toEqual({ formation, doctrine: 'falange', rules: { focusCasters: true } });
    expect(s.lastFormation).toEqual(formation);
    expect(normalizeState(JSON.parse(JSON.stringify(s))).lastFormation).toEqual(formation);
    expect(battleOptionsFor(s, ['f0', 'f1'])).toMatchObject({ formation, doctrine: 'falange', limitBreak: { faith: 50 }, disobey: [] });
    expect(startDungeon(withHeroes(team), 'despensa', 1, ['f0', 'f1'], NOW, { formation }).expedition!.plan!.formation).toEqual(formation);
  });

  it('regras: recuar abaixo de 30% e focar conjuradores', () => {
    const e = toFight(engine({ rules: { retreatBelow30: true, focusCasters: true } }));
    const g = unit(e, G);
    for (const u of e.units) u.hp = u.maxHp = 1e6;
    g.hp = g.maxHp * 0.25;
    const x0 = (g.x = e.camX + 128);
    for (let i = 0; i < 90; i++) e.update(1 / 30);
    expect(g.x).toBeLessThan(x0 - 40);
    g.hp = g.maxHp * 0.6;
    e.update(1 / 30);
    expect(g.retreating).toBe(false);
    e.units = e.units.filter((u) => u.side === 'hero');
    const goblin = e.makeMonster('goblin', false, unit(e, A).x + 20, 130);
    const archer = e.makeMonster('skeleton', false, unit(e, A).x + 70, 130);
    e.units.push(goblin, archer);
    expect(spy(e).nearest(unit(e, A), 'enemy')).toBe(archer);
    const old = toFight(engine());
    old.units = [...old.heroes, goblin, archer];
    expect(spy(old).nearest(unit(old, A), 'enemy')).toBe(goblin);
  });

  it('Quebra de Limite: só com Fé 70, às vezes com 100, e vira habilidade e feito', () => {
    const run = (faith: number, length = 200) => Array.from({ length }, (_, seed) => simulateBattle(team, 5, seed, { limitBreak: { faith } }));
    expect(run(69, 20)).toEqual(Array.from({ length: 20 }, (_, seed) => simulateBattle(team, 5, seed)));
    expect(run(69, 20).every((r) => r.limitBreaks.length === 0)).toBe(true);
    const hits = run(100).flatMap((r) => r.limitBreaks);
    expect(hits.length).toBeGreaterThan(5);
    const b = hits[0];
    const hero = team.find((h) => h.id === b.heroId)!;
    expect(hero.skills).not.toContain(b.skillId);
    const s = resolveExpedition(startExpedition(withHeroes(team), 1, team.map((h) => h.id), undefined, NOW), 'victory', [], false, NOW, [], [b]);
    const after = s.heroes.find((h) => h.id === b.heroId)!;
    expect(after.skills).toContain(b.skillId);
    expect(after.feats.some((f) => f.kind === 'quebra_limite')).toBe(true);
  }, 20000);

  it('ordens Avançar e Proteger: efeito, recarga e desobediência', () => {
    const e = toFight(engine({ disobey: ['f1'] }));
    expect(e.order('advance')).toBe(true);
    expect(spy(e).atkValue(unit(e, A))).toBeCloseTo(unit(e, A).atk * 1.2);
    expect(spy(e).atkValue(unit(e, G))).toBe(unit(e, G).atk);
    expect(e.order('protect', 'f3')).toBe(false);
    e.orderCd = 0;
    expect(e.order('protect', 'f3')).toBe(true);
    expect(unit(e, S).taunt).toBe(6);
    e.orderCd = 0;
    // sem tanque que obedeça, a ordem é recusada e não gasta a recarga
    unit(e, S).dead = true;
    expect(e.order('protect', 'f3')).toBe(false);
    expect(e.orderCd).toBe(0);
  });
});

describe('E: Prova de Promoção e andares com objetivo', () => {
  const ready = (heroClass: Hero['heroClass'] = 'guerreiro', k = 1): Hero => {
    const base: Hero = { ...generateHero(mulberry32(8), 2, new Set(), NOW, heroClass), id: 'p0', traits: ['glutao', 'sociavel'], potential: 'B' };
    const h = gainHeroXp({ ...base, levelCap: heroLevelCap(base) }, 1e9).hero;
    return { ...h, stats: Object.fromEntries(Object.entries(h.stats).map(([s, v]) => [s, v * k])) as unknown as Hero['stats'] };
  };
  const wallet = (h: Hero): GameState => withHeroes([h], { currency: { gold: 1e5, gems: 0 }, inventory: { ...createInitialState().inventory, pedra_promocao: 30 } });
  const fight = (h: Hero, seed = 3) => simulateBattle([h], trialConfig(h).floor, seed, { config: trialConfig(h) }).phase;

  it('a Prova tem 2 ondas e uma dupla de elite; fortes vencem, fracos caem', () => {
    const c = trialConfig(ready());
    expect([c.floor, c.waves.length, c.final.boss]).toEqual([9, 2, false]);
    const eng = new BattleEngine([ready('guerreiro', 50)], 9, 1, { config: c });
    while (!eng.finalSpawned) eng.update(1 / 30);
    expect(eng.enemies.filter((e) => e.elite)).toHaveLength(2);
    expect(fight(ready('guerreiro', 2))).toBe('victory');
    expect(fight(ready('guerreiro', 0.4))).toBe('defeat');
  });

  it('cobra na entrada; vitória promove sem cobrar de novo e traz uma memória', () => {
    const h = ready();
    const s = startTrial(wallet(h), 'p0', NOW);
    const cost = promoteCost(2);
    expect([s.currency.gold, s.inventory.pedra_promocao]).toEqual([1e5 - cost.gold!, 30 - cost.pedra_promocao!]);
    expect(s.expedition).toMatchObject({ phase: 'battle', heroIds: ['p0'], trial: { heroId: 'p0', toRarity: 3 } });
    expect(battleOptionsFor(s, ['p0']).config).toEqual(trialConfig(h));
    const won = resolveBattle(s, 'victory', [], false, NOW);
    expect([won.heroes[0].rarity, won.heroes[0].memories, won.currency.gold, won.expedition]).toEqual([3, 1, s.currency.gold, null]);
    expect(won.tower).toEqual(s.tower);
    expect(startTrial(s, 'p0', NOW)).toBe(s);
    expect(trialError({ ...wallet(h), currency: { gold: 0, gems: 0 } }, 'p0')).toMatch(/Ouro/);
    expect(trialError(wallet({ ...h, energy: 5 }), 'p0')).toMatch(/energia/);
  });

  it('derrota mata e grava o lugar no Memorial; recuar só custa caro', () => {
    const s = startTrial(wallet(ready()), 'p0', NOW);
    const lost = resolveBattle(s, 'defeat', ['p0'], false, NOW);
    expect(lost.heroes[0].alive).toBe(false);
    expect(lost.memorial[0].place).toBe('Prova de Promoção ★3');
    expect(lost.currency).toEqual(s.currency);
    const ran = resolveBattle(s, 'fled', [], false, NOW);
    expect(ran.heroes[0]).toMatchObject({ alive: true, rarity: 2, sanity: 70 });
    expect(ran.currency).toEqual(s.currency);
  });

  it('Prova interrompida é decidida ao reabrir', () => {
    const done = (k: number) => bootState(JSON.parse(JSON.stringify(startTrial(wallet(ready('guerreiro', k)), 'p0', NOW))), NOW + 1000);
    expect(done(3).heroes[0].rarity).toBe(3);
    expect(done(0.3).heroes[0].alive).toBe(false);
    expect(done(0.3).expedition).toBeNull();
  });

  const strong = party(5, 60, 6).map((h) => ({ ...h, traits: ['glutao', 'sociavel'] as Hero['traits'] }));
  it('andares especiais: fora da regressão e só com a opção', () => {
    for (const f of [1, 5, 10, 25, 50]) expect(FLOOR_MODES[f]).toBeUndefined();
    for (const f of [7, 13]) {
      const e = new BattleEngine(strong, f, 2);
      expect([e.ally, e.artifact]).toEqual([undefined, null]);
      expect(battleOptionsFor(startExpedition(withHeroes(strong, { tower: { unlocked: 50, bestCleared: 49, clears: 0 } }), f, ['h0']), ['h0']).mode).toBe(FLOOR_MODES[f]);
    }
  });

  it('Escolta: o Mercador morto é derrota, mesmo com o grupo de pé', () => {
    const e = new BattleEngine(strong, 7, 2, { mode: 'escolta' });
    expect(e.heroes).toHaveLength(5);
    while (e.phase === 'advance') e.update(1 / 30);
    e.hit(e.enemies[0], e.ally!, 1e9, false);
    e.update(1 / 30);
    expect([e.phase, e.deadHeroIds]).toEqual(['defeat', []]);
    expect(simulateBattle(strong, 7, 2, { mode: 'escolta' }).phase).toBe('victory');
    let hunters = 0;
    for (let seed = 0; seed < 200; seed++) {
      const x = new BattleEngine(strong, 7, seed, { mode: 'escolta' });
      while (x.phase === 'advance') x.update(1 / 30);
      x.update(1 / 30);
      hunters += x.enemies.filter((m) => m.timers.hunt).length / x.enemies.length / 200;
    }
    expect(Math.abs(hunters - 0.25)).toBeLessThan(0.07);
  });

  it('Extração: sair a tempo vence sem limpar o andar; estourar o tempo perde', () => {
    const e = new BattleEngine(strong, 13, 2, { mode: 'extracao' });
    while (e.collapseT === null) e.update(1 / 30);
    expect(e.waveIndex).toBe(1);
    expect(e.artifact!.carrier).not.toBeNull();
    for (const u of e.heroes) u.hp = u.maxHp = 1e7;
    while (!e.done) e.update(1 / 30);
    expect(e.phase).toBe('victory');
    expect(e.collapseT!).toBeGreaterThan(0);

    const late = new BattleEngine(strong, 13, 2, { mode: 'extracao' });
    while (late.collapseT === null) late.update(1 / 30);
    for (const u of late.heroes) {
      u.hp = u.maxHp = 1e7;
      u.speed = 1;
    }
    while (!late.done) late.update(1 / 30);
    expect([late.phase, late.collapseT]).toEqual(['defeat', 0]);

    const s = startExpedition(withHeroes(strong, { tower: { unlocked: 13, bestCleared: 12, clears: 0 } }), 13, ['h0'], undefined, NOW);
    expect(resolveExpedition(s, 'victory', [], false, NOW).lastResult!.rewards.items.pedra_promocao).toBe(1);
  });
});

describe('F: minigames, obras, alquimia e Banquete', () => {
  const PERFECT: StrikeResult = { hit: true, perfect: true };
  const HIT: StrikeResult = { hit: true, perfect: false };
  const MISS: StrikeResult = { hit: false, perfect: false };
  const rich = (extra: Partial<GameState> = {}) => withHeroes(party(2, 5, 2), {
    currency: { gold: 1e6, gems: 0 }, inventory: { ...createInitialState().inventory, racao: 30, minerio_ferro: 500, minerio_cristal: 500, livro_habilidade: 5 }, ...extra,
  });

  it('a têmpera continua a mesma e a qualidade sai da proporção de acertos', () => {
    expect(OldTemperRun).toBe(TemperRun);
    expect(qualityFromStrikes([PERFECT, PERFECT, PERFECT])).toBe('lendaria');
    const six = (hits: number, perfect = 0) => qualityFromStrikes(Array.from({ length: NOTES }, (_, i) => (i < perfect ? PERFECT : i < hits ? HIT : MISS)), NOTES);
    expect([six(0), six(3), six(4), six(5), six(6), six(6, 5), six(6, 6)]).toEqual(['comum', 'comum', 'refinada', 'refinada', 'obra_prima', 'obra_prima', 'lendaria']);
    expect(qualityFromStrikes([], NOTES)).toBe('comum');
  });

  it('Alinhamento: no prumo é perfeito, longe é erro, e a pausa não aceita toque', () => {
    const r = new AlignRun(5);
    expect(r.strike()).toEqual(MISS);
    expect(r.ready).toBe(false);
    r.strike();
    expect(r.strikes).toHaveLength(1);
    const until = (ok: (o: number) => boolean) => { for (let i = 0; i < 5000 && !(r.ready && ok(Math.abs(r.offset))); i++) r.update(1 / 240); };
    until((o) => o < 0.02);
    expect(r.strike()).toEqual(PERFECT);
    until((o) => o > 0.18 && o < 0.25);
    expect(r.strike()).toEqual(HIT);
    expect(r.done).toBe(true);
    expect(new AlignRun(1).giveUp()).toEqual([MISS, MISS, MISS]);
  });

  it('Ritmo: no tempo é perfeito, cedo demais estraga, trilha errada não conta, sem toque passa', () => {
    const r = new RhythmRun(3);
    expect(r.notes).toHaveLength(NOTES);
    expect(r.hit(r.notes[0].track)).toBeNull();
    const to = (at: number) => { while (r.t < at) r.update(1 / 240); };
    to(r.notes[0].at);
    expect(r.hit(r.notes[0].track)).toEqual(PERFECT);
    to(r.notes[1].at - 0.15);
    expect(r.hit(r.notes[1].track)).toEqual(HIT);
    to(r.notes[2].at - 0.4);
    expect(r.hit(r.notes[2].track)).toEqual(MISS);
    while (!r.done) r.update(1 / 60);
    expect(r.strikes).toEqual([PERFECT, HIT, MISS, MISS, MISS, MISS]);
    expect(new RhythmRun(9).notes).toEqual(new RhythmRun(9).notes);
  });

  it('evoluir prédio cobra, sobe o nível, guarda a melhor obra e para no 5', () => {
    let s = rich();
    const cost = evolveCost(1);
    s = evolveBuilding(s, 'training', [PERFECT, PERFECT, PERFECT], NOW);
    expect([s.island.buildings.training, s.island.quality?.training]).toEqual([2, 'lendaria']);
    expect([s.currency.gold, s.inventory.minerio_ferro]).toEqual([1e6 - cost.gold!, 500 - cost.minerio_ferro!]);
    expect(buildingPower(s, 'training')).toBeCloseTo(buildingMult(2) * 1.15);
    expect([buildingMult(1), buildingMult(3), buildingMult(1, 'refinada'), buildingMult(1, 'obra_prima')]).toEqual([1, 1.4, 1.05, 1.1]);
    for (let i = 0; i < 6; i++) s = evolveBuilding(s, 'training', [], NOW);
    expect([s.island.buildings.training, s.island.quality?.training]).toEqual([5, 'lendaria']);
    expect(evolveError(s, 'training')).toMatch(/máximo/);
    const poor = { ...rich(), currency: { gold: 0, gems: 0 } };
    expect(evolveBuilding(poor, 'library', [], NOW)).toBe(poor);
    expect(evolveBuilding(rich(), 'alchemy', [HIT, HIT], NOW).island.buildings.alchemy).toBe(2);
    // a obra acelera o treino de verdade
    const train = (quality: 'comum' | 'lendaria') => {
      const base = { ...rich({ lastTick: NOW }), heroes: party(1, 5, 2) };
      return advanceTime(assignTask({ ...base, island: { ...base.island, quality: { training: quality } } }, 'h0', 'training', 60 * 60_000, NOW), NOW + 30 * 60_000).state.heroes[0].stats.atk - base.heroes[0].stats.atk;
    };
    expect(train('lendaria') / train('comum')).toBeCloseTo(1.15);
  });

  it('alquimia: ingredientes na entrada, trabalho no Laboratório e rendimento pela qualidade', () => {
    for (const r of ALCHEMY_RECIPES) for (const [strikes, q] of [[[], 'comum'], [Array(NOTES).fill(HIT), 'obra_prima'], [Array(NOTES).fill(PERFECT), 'lendaria']] as [StrikeResult[], 'comum' | 'obra_prima' | 'lendaria'][]) {
      const s = startBrew(rich(), r.id, strikes, NOW);
      expect(s.alchemy!.job).toMatchObject({ recipeId: r.id, quality: q });
      for (const [id, n] of Object.entries(r.cost)) expect(s.inventory[id as 'racao']).toBe(rich().inventory[id as 'racao']! - n);
      const half = advanceAlchemy(s, r.work / 2, NOW);
      expect(half.inventory[r.id] ?? 0).toBe(rich().inventory[r.id] ?? 0);
      const done = advanceAlchemy(half, r.work, NOW);
      expect(done.inventory[r.id]).toBe((rich().inventory[r.id] ?? 0) + ALCHEMY_YIELD[q]);
      expect(done.alchemy!.job).toBeNull();
    }
    const busy = startBrew(rich(), 'pocao', [], NOW);
    expect(startBrew(busy, 'pocao', [], NOW)).toBe(busy);
    expect(cancelBrew(startBrew(rich(), 'elixir_sanidade', [], NOW)).inventory.racao).toBe(29);
    const worked = advanceTime({ ...assignTask(busy, 'h0', 'alchemy', 3 * 3600_000, NOW), lastTick: NOW }, NOW + 2 * 3600_000).state;
    expect(worked.inventory.pocao).toBe(1);
  });

  it('Banquete: 4 Rações, guarda a qualidade e serve primeiro o melhor', () => {
    let s = rich();
    s = { ...s, heroes: s.heroes.map((h) => ({ ...h, sanity: 30, satiety: 10 })) };
    s = prepareBanquet(prepareBanquet(s, [], NOW), Array(NOTES).fill(HIT), NOW);
    expect([s.inventory.racao, s.inventory.banquete, bestBanquet(s)]).toEqual([22, 2, 'obra_prima']);
    const fed = serveBanquet(s, NOW);
    expect(fed.heroes.map((h) => [h.sanity, h.satiety])).toEqual([[59, 40], [59, 40]]);
    expect([fed.inventory.banquete, bestBanquet(fed)]).toEqual([1, 'comum']);
    const last = serveBanquet(fed, NOW);
    expect([last.heroes[0].sanity, bestBanquet(last)]).toEqual([79, null]);
    expect(serveBanquet(last, NOW)).toBe(last);
  });

  it('save antigo: Laboratório no nível 1, sem qualidade, e itens novos catalogados', () => {
    const s = normalizeState(JSON.parse(JSON.stringify({ ...createInitialState(1), version: 7 })), NOW);
    expect([buildingLevel(s, 'alchemy'), s.island.quality ?? {}, s.alchemy?.job ?? null]).toEqual([1, {}, null]);
    expect(buildingPower(s, 'alchemy')).toBe(1);
    expect([...ITEM_ORDER].sort()).toEqual(Object.keys(ITEMS).sort());
    expect(QUALITIES.slice(0, 4)).toEqual(['comum', 'refinada', 'obra_prima', 'lendaria']);
  });
});

describe('G: Portal Vermelho e Zona de Penalidade', () => {
  const open = (n = 2): GameState => withHeroes(party(n, 30, 4), { tower: { unlocked: 31, bestCleared: 30, clears: 30 } });
  /** Procura um horário de entrada que dê (ou não) Portal Vermelho. */
  const enter = (tier: number, red: boolean) => {
    for (let t = NOW; ; t++) {
      const s = startDungeon(open(), 'minas_minerio', tier, ['h0', 'h1'], t);
      if (!!s.expedition!.redPortal === red) return s;
    }
  };

  it('só a partir do nível III, em cerca de 7% das entradas', () => {
    const rate = (tier: number) => Array.from({ length: 1000 }, (_, i) => isRedPortal(tier, i * 7919)).filter(Boolean).length / 1000;
    expect([rate(1), rate(2)]).toEqual([0, 0]);
    expect(rate(3)).toBeGreaterThan(0.045);
    expect(rate(3)).toBeLessThan(0.095);
    expect(rate(5)).toBe(rate(3));
    for (let t = NOW; t < NOW + 60; t++) expect(startDungeon(open(), 'despensa', 2, ['h0'], t).expedition).not.toHaveProperty('redPortal');
  });

  it('fecha com o chefe do capítulo, +30% de vida, e não deixa recuar nem mandar Ordens', () => {
    const plain = dungeonConfig('minas_minerio', 3);
    const red = dungeonConfig('minas_minerio', 3, true);
    expect(plain.hpMult).toBeUndefined();
    expect([red.waves, red.final, red.hpMult]).toEqual([plain.waves, { kind: 'capataz', boss: true }, 1.3]);
    const s = enter(3, true);
    const opts = battleOptionsFor(s, ['h0', 'h1']);
    expect([opts.sealed, opts.config]).toEqual([true, red]);
    expect(battleOptionsFor(enter(3, false), ['h0', 'h1'])).not.toHaveProperty('sealed');
    const eng = new BattleEngine(s.heroes, 15, 1, opts);
    const free = new BattleEngine(s.heroes, 15, 1, { ...opts, sealed: false, config: plain });
    eng.flee();
    expect([eng.done, eng.order('defend'), free.order('defend')]).toEqual([false, false, true]);
    while (!eng.enemies.length) eng.update(1 / 30);
    while (!free.enemies.length) free.update(1 / 30);
    expect(eng.enemies[0].maxHp / free.enemies[0].maxHp).toBeCloseTo(1.3);
    free.flee();
    expect(free.done).toBe(true);
  });

  it('paga mais; quem cai não morre: Ferida Grave, 24 h fora e sanidade abalada', () => {
    const s = enter(3, true);
    const now = s.expedition!.startedAt;
    const won = resolveBattle(s, 'victory', ['h1'], false, now);
    const base = dungeonRewards(s, 'minas_minerio', 3).items;
    expect(won.lastResult!.rewards.items).toEqual({ minerio_ferro: Math.round(base.minerio_ferro! * RED_PORTAL.drops), minerio_cristal: Math.round(base.minerio_cristal! * RED_PORTAL.drops), minerio_mitico: 1 });
    expect([won.memorial.length, won.heroes.every((h) => h.alive), won.lastResult!.deadIds]).toEqual([0, true, []]);
    const hurt = won.heroes[1];
    expect([hurt.sanity, hurt.energy, hurt.scars.length, canJoin(hurt, won)]).toEqual([s.heroes[1].sanity - 25, 0, 1, 'Ferida Grave']);
    expect(heroOperationError(won, { ...hurt, energy: 100 })).toMatch(/Ferida Grave/);
    expect(won.heroes[0].marks).toEqual([]);
    const later = expireMarks(won, now + RED_PORTAL.woundMs);
    expect(canJoin({ ...later.heroes[1], energy: 100 }, later)).toBeNull();
    expect(resolveBattle(s, 'defeat', ['h0', 'h1'], false, now).lastResult!.rewards.items.minerio_mitico ?? 0).toBe(0);
    // no portal comum, cair continua custando só a energia
    const normal = enter(3, false);
    expect(resolveBattle(normal, 'defeat', ['h0', 'h1'], false, now).heroes.every((h) => !h.marks.length && !h.scars.length && h.sanity === 80)).toBe(true);
  });

  const DAY = 24 * 3600_000;
  const day = (n: number) => dayKey(NOW + n * DAY);
  const diagnosed = (over: Partial<GameState> = {}): GameState => {
    const s = createInitialState(NOW);
    return { ...s, master: { ...s.master, diagnosedAt: NOW - 10 * DAY, energy: 3 }, discipline: { ...s.discipline, lastClosedDay: day(-1) }, ...over };
  };

  it('penalidade só quando o dia fecha sem nenhuma missão, e nunca acumula', () => {
    const s = diagnosed();
    expect(closeDays({ ...s, master: { ...s.master, diagnosedAt: null } }, NOW + DAY).penalty).toBeNull();
    expect(closeDays({ ...s, master: { ...s.master, lastMissionDay: day(0) } }, NOW + DAY).penalty).toBeNull();
    expect(closeDays({ ...s, discipline: { ...s.discipline, log: { habito: { [day(0)]: 'c' } } } }, NOW + DAY).penalty).toBeNull();
    const a = closeDays(s, NOW + DAY);
    expect(a.penalty).toMatchObject({ day: day(1), cleared: false });
    expect(PENALTIES.map((p) => p.id)).toContain(a.penalty!.mission.id);
    expect(closeDays(s, NOW + DAY).penalty).toEqual(a.penalty);
    expect([a.missions, disciplineStats(a, 'all', 'month', NOW)]).toEqual([s.missions, { ...disciplineStats(a, 'jarvis', 'month', NOW) }]);
    const b = closeDays(a, NOW + 2 * DAY);
    expect([b.penalty!.day, b.penalty!.cleared]).toEqual([day(2), false]);
    // vários dias fora: um único aviso
    expect(closeDays(s, NOW + 6 * DAY).log.filter((l) => l.text.startsWith('ZONA DE PENALIDADE'))).toHaveLength(1);
  });

  it('enquanto ativa, Treino e Biblioteca rendem 25% menos; cumprir devolve tudo e dá Energia', () => {
    const s = closeDays(diagnosed(), NOW + DAY);
    expect([buildingPower(s, 'training'), buildingPower(s, 'library'), buildingPower(s, 'kitchen')]).toEqual([1 - PENALTY_DEBUFF, 1 - PENALTY_DEBUFF, 1]);
    const timed = stepPenalty(stepPenalty(s, 'start', NOW), 'pause', NOW + 60_000);
    expect(timed.penalty!.mission).toMatchObject({ timerElapsed: 60_000, timerStartedAt: null });
    expect(stepPenalty(timed, 'reset', NOW).penalty!.mission.timerElapsed).toBe(0);
    const done = stepPenalty(timed, 'clear', NOW);
    expect([buildingPower(done, 'training'), done.master.energy, activePenalty(done)]).toEqual([1, 4, null]);
    expect(stepPenalty(done, 'clear', NOW)).toBe(done);
    expect(normalizeState(JSON.parse(JSON.stringify(s)), NOW).penalty).toEqual(s.penalty);
  });
});

describe('H: Forja Mítica e títulos', () => {
  const DAY = 24 * 3600_000;
  const day = (n: number) => dayKey(NOW + n * DAY);
  const smithy = (ore = 1): GameState => withHeroes(party(2, 30, 4), {
    currency: { gold: 1e6, gems: 0 }, tower: { unlocked: 31, bestCleared: 30, clears: 0 },
    inventory: { ...createInitialState().inventory, minerio_ferro: 100, minerio_cristal: 100, minerio_mitico: ore },
  });

  it('o nome da peça aceita só letras, espaço e hífen, de 2 a 24 caracteres', () => {
    for (const ok of ['Aurora', 'Quebra-Céu', 'Fúria do Mar', 'Zé', 'A'.repeat(24)]) expect(validateWeaponName(ok)).toBeNull();
    for (const bad of ['', 'A', '   ', 'A'.repeat(25), 'Lâmina 7', '<b>oi</b>', '-Corte', 'Fogo!']) expect(validateWeaponName(bad)).toBeTruthy();
  });

  it('Mítica só com três perfeitos, Minério Mítico e nome válido', () => {
    const perfect = qualityFromStrikes(Array(3).fill({ hit: true, perfect: true }));
    expect([perfect, QUALITY_MULT.mitica]).toEqual(['lendaria', 2.1]);
    const s = smithy();
    expect(startForgeJob(s, 'espada_aco', null, 'obra_prima', NOW, 'Aurora')).toBe(s);
    expect(startForgeJob(s, 'espada_aco', null, 'lendaria', NOW, 'X1')).toBe(s);
    expect(startForgeJob(s, 'espada_aco', null, 'mitica', NOW)).toBe(s);
    const none = smithy(0);
    expect(startForgeJob(none, 'espada_aco', null, 'lendaria', NOW, 'Aurora')).toBe(none);
    expect(startForgeJob(s, 'espada_aco', null, 'lendaria', NOW).inventory.minerio_mitico).toBe(1);
    const job = startForgeJob(s, 'espada_aco', null, 'lendaria', NOW, '  Aurora Partida ');
    expect([job.inventory.minerio_mitico, job.forge.job!.quality, job.forge.job!.customName]).toEqual([0, 'mitica', 'Aurora Partida']);
    expect(cancelForgeJob(job).inventory.minerio_mitico).toBe(1);
    const done = advanceForge(job, 1e4, NOW);
    const sword = done.items[0];
    expect(sword).toMatchObject({ name: 'Espada de Aço', customName: 'Aurora Partida', quality: 'mitica', victories: 0, passives: [], bonus: applyQuality(recipeById('espada_aco')!.bonus, 'mitica') });
    expect(itemName(sword)).toBe('Aurora Partida');
    expect(upgradeError(done, sword.id!)).toMatch(/Mítica/);
  });

  it('vitórias evoluem a arma em 10, 25, 50 e 100, sempre do mesmo jeito', () => {
    const item = { ...makeItem(recipeById('espada_aco')!, 'mitica', 'Aurora'), id: 'it-fixo' };
    let h: Hero = { ...party(1, 30, 4)[0], equipment: { ...party(1, 30, 4)[0].equipment, weapon: item } };
    const plain = effectiveStats(h);
    const seen: number[] = [];
    for (let i = 1; i <= 110; i++) {
      const r = creditVictory(h, NOW);
      if (r.evolved.length) seen.push(i);
      h = r.hero;
    }
    const { victories, passives } = h.equipment.weapon;
    expect([seen, victories, new Set(passives).size]).toEqual([MYTHIC_MILESTONES, 110, 4]);
    expect(passives![0]).toBe(mythicPassive('it-fixo', 10));
    expect(h.feats.filter((f) => f.kind === 'arma_evoluiu')).toHaveLength(4);
    const one = { ...h, equipment: { ...h.equipment, weapon: { ...h.equipment.weapon, passives: ['vento' as const] } } };
    expect(effectiveStats(one).agi / plain.agi).toBeCloseTo(1 + MYTHIC_PASSIVES.vento.mods.agi!);
    // arma comum não conta vitória
    const common = party(1, 30, 4)[0];
    expect(creditVictory(common, NOW).hero).toBe(common);
  });

  it('vencer na Torre soma vitória e batiza quem empunha a Mítica; Masmorra não', () => {
    let s = smithy();
    s = { ...s, items: [{ ...makeItem(recipeById('placas')!, 'comum') }, { ...makeItem({ ...recipeById('espada_aco')!, classes: [] }, 'mitica', 'Aurora') }] };
    s = equipItem(s, 'h0', s.items[1].id!, NOW);
    const won = resolveBattle(startExpedition(s, 5, ['h0', 'h1'], undefined, NOW), 'victory', [], false, NOW);
    expect(won.heroes.map((h) => [h.equipment.weapon.victories ?? null, h.titles!.unlocked.includes('batizado')])).toEqual([[1, true], [null, false]]);
    const dungeon = resolveBattle(startDungeon(s, 'despensa', 1, ['h0'], NOW), 'victory', [], false, NOW);
    expect([dungeon.heroes[0].equipment.weapon.victories, dungeon.heroes[0].titles!.unlocked]).toEqual([0, []]);
  });

  /** Cada título do Mestre: um estado que quase merece e um que merece. */
  const green = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [day(i - n), 'c' as const]));
  const base = smithy();
  const MASTER: Record<MasterTitleId, [GameState, GameState]> = {
    inabalavel: [
      { ...base, discipline: { ...base.discipline, log: { a: green(40), b: { [day(-15)]: 'f' } } } },
      { ...base, discipline: { ...base.discipline, log: { a: green(30) } } },
    ],
    senhor_torre: [{ ...base, tower: { ...base.tower, bestCleared: 24 } }, { ...base, tower: { ...base.tower, bestCleared: 25 } }],
    arquiteto: [
      { ...base, island: { ...base.island, buildings: { training: 5, library: 5, kitchen: 5, forge: 5 } } },
      { ...base, island: { ...base.island, buildings: { training: 5, library: 5, kitchen: 5, forge: 5, alchemy: 5 } } },
    ],
    pai_caidos: [{ ...base, memorial: Array(9).fill({}) }, { ...base, memorial: Array(10).fill({}) }],
    sem_penalidade: [
      { ...base, discipline: { ...base.discipline, penaltySince: day(-90) }, penalty: { day: day(-59), cleared: true, mission: {} as never } },
      { ...base, discipline: { ...base.discipline, penaltySince: day(-60) } },
    ],
  };
  it.each(Object.keys(MASTER_TITLES) as MasterTitleId[])('título do Mestre %s: na hora certa, não antes', (id) => {
    const [almost, ready] = MASTER[id];
    expect(checkTitles(almost, NOW).master.titles?.unlocked ?? []).not.toContain(id);
    const s = checkTitles(ready, NOW);
    expect(s.master.titles!.unlocked).toContain(id);
    expect(checkTitles(s, NOW)).toBe(s);
    expect(equipMasterTitle(ready, id)).toBe(ready);
    expect(equipMasterTitle(equipMasterTitle(s, id), null).master.titles!.equipped).toBeNull();
  });

  it('bônus dos títulos do Mestre valem só enquanto equipados', () => {
    const wear = (id: MasterTitleId | null): GameState => ({ ...base, master: { ...base.master, titles: { unlocked: [], equipped: id } } });
    expect([maxMasterEnergy(wear('inabalavel')), maxMasterEnergy(wear(null))]).toEqual([11, 10]);
    expect(buildingPower(wear('arquiteto'), 'kitchen') / buildingPower(wear(null), 'kitchen')).toBeCloseTo(1.1);
    expect([promoteCost(3, wear('sem_penalidade')), promoteCost(3, wear(null))]).toEqual([{ pedra_promocao: 6, gold: 1870 }, promoteCost(3)]);
    const win = (s: GameState) => resolveBattle(startExpedition(s, 3, ['h0'], undefined, NOW), 'victory', [], false, NOW);
    expect(win(wear('senhor_torre')).lastResult!.rewards.gold).toBe(Math.round(win(wear(null)).lastResult!.rewards.gold * 1.1));
    expect(win(wear('pai_caidos')).lobby.faith - win(wear(null)).lobby.faith).toBe(5);
  });

  const hero = () => smithy().heroes[0];
  const floors = (n: number, floor: number) => Array.from({ length: n }, () => ({ floor, at: NOW, victory: true }));
  it('títulos dos heróis: chefes, 50 andares, crise vencida e vitória por um fio', () => {
    const got = (h: Hero, events = {}) => checkTitles({ ...base, heroes: [h] }, NOW, events).heroes[0].titles!.unlocked;
    expect([got({ ...hero(), floorsSurvived: floors(9, 10) }), got({ ...hero(), floorsSurvived: floors(10, 10) })]).toEqual([[], ['cacador']]);
    expect([got({ ...hero(), floorsSurvived: floors(49, 3) }), got({ ...hero(), floorsSurvived: floors(50, 3) })]).toEqual([[], ['veterano']]);
    const broken: Hero = { ...hero(), marks: [{ kind: 'trauma', until: NOW + 10, from: 'x', at: NOW }] };
    expect(got(broken)).toEqual([]);
    expect(got(expireMarks({ ...base, heroes: [broken] }, NOW + 11).heroes[0])).toEqual(['inquebravel']);
    expect(got(calmDown({ ...hero(), marks: [{ kind: 'panico', at: NOW }] }))).toEqual(['inquebravel']);
    const end = (outcome: 'victory' | 'defeat', clutch: string[]) => resolveBattle(startExpedition(smithy(), 3, ['h0', 'h1'], undefined, NOW), outcome, [], false, NOW, [], [], clutch).heroes.map((h) => h.titles!.unlocked);
    expect([end('victory', ['h0']), end('defeat', ['h0'])]).toEqual([[['desafiante'], []], [[], []]]);
    const rate = Array.from({ length: 1000 }, (_, i) => wonPortalTitle(i * 977)).filter(Boolean).length / 1000;
    expect(rate).toBeGreaterThan(0.2);
    expect(rate).toBeLessThan(0.3);
  });

  it.each(Object.keys(HERO_TITLES) as HeroTitleId[])('título de herói %s: equipado dá o bônus, sem ele volta ao normal', (id) => {
    const h: Hero = { ...hero(), titles: { unlocked: [id], equipped: null } };
    const s = { ...base, heroes: [h] };
    const on = equipHeroTitle(s, 'h0', id).heroes[0];
    const { crit = 0, ...mods } = HERO_TITLES[id].mods;
    expect(critBonus(on) - critBonus(h)).toBeCloseTo(crit);
    for (const [k, v] of Object.entries(mods)) expect(effectiveStats(on)[k as 'atk'] / effectiveStats(h)[k as 'atk']).toBeCloseTo(1 + v, 1);
    expect(sanityMax(on)).toBe(id === 'inquebravel' ? 110 : 100);
    const off = equipHeroTitle({ ...s, heroes: [{ ...on, sanity: 110 }] }, 'h0', null).heroes[0];
    expect([effectiveStats(off), off.sanity]).toEqual([effectiveStats(h), 100]);
    expect(equipHeroTitle({ ...base, heroes: [{ ...h, titles: { unlocked: [], equipped: null } }] }, 'h0', id).heroes[0].titles!.equipped).toBeNull();
  });

  it('o Barco só vende Minério Mítico para a Patente S', () => {
    const sells = (rank: 'A' | 'S') => Array.from({ length: 200 }, (_, i) => merchantOffers(day(i), rank)).flat().filter((o) => o.item === 'minerio_mitico');
    expect(sells('A')).toEqual([]);
    expect(sells('S').every((o) => o.qty === 1)).toBe(true);
    expect(sells('S').length).toBeGreaterThan(10);
  });
});

describe('I: save v7 completo → v8', () => {
  const HOUR = 3600_000;
  /** Como a V6.0 gravava: sem nenhum campo da V7. */
  const v6Save = () => {
    const heroes = party(4, 18, 2).map((h, i): Hero => ({
      ...h, level: i === 3 ? 25 : h.level,
      levelCap: i === 2 ? 60 : 30,
      scars: i === 1 ? [{ id: 'c1', kind: 'olho', from: 'Andar 5', at: 7 }] : [],
      feats: i === 1 ? [{ at: 3, kind: 'promovido', text: 'Ascendeu para 2★.' }] : [{ at: 3, kind: 'chefe', text: 'Venceu o Andar 5' }],
      floorsSurvived: [{ floor: 5, at: 3, victory: true }],
      task: i === 0 ? { building: 'training', startedAt: NOW - HOUR, endsAt: NOW + HOUR, processedUntil: NOW } : null,
    }));
    const s = withHeroes(heroes, {
      currency: { gold: 4321, gems: 55 }, tower: { unlocked: 23, bestCleared: 22, clears: 30 }, bonds: { 'h0|h1': 40 }, lastTick: NOW, codex: { entries: { 1: { floor: 1, at: 2, by: 'Nara' } } },
      memorial: [{ heroId: 'x', name: 'Caído', heroClass: 'mago', rarity: 2, level: 9, appearance: heroes[0].appearance, floor: 7, diedAt: 5, killedBy: '' }] as unknown as GameState['memorial'],
      inventory: { ...createInitialState().inventory, racao: 9, pedra_promocao: 7 },
      dungeons: { day: dayKey(NOW), runs: { despensa: 2 }, best: { minas_minerio: 4 } },
    });
    const { lobby: _l, penalty: _p, ...rest } = s;
    const old = {
      ...rest, version: 7,
      master: { ...rest.master, level: 8, xp: 7, mastery: { treino: 2 }, weaknesses: ['foco', 'disciplina'], diagnosedAt: NOW - 90 * 24 * HOUR },
      discipline: { log: { jarvis: { '2026-01-02': 'c' } }, names: { jarvis: 'Quadro' }, lastClosedDay: dayKey(NOW - 24 * HOUR), monthsClosed: ['2026-01'] },
      island: { buildings: { training: 3, library: 4, kitchen: 2, forge: 1 }, mealProgress: 3, mealsServed: 12 },
      heroes: heroes.map(({ potential: _a, potentialRevealed: _b, homeWorld: _c, memories: _d, hiddenPassives: _e, sanity: _f, titles: _g, ...h }) => h),
    };
    return JSON.parse(JSON.stringify(old)) as Partial<GameState>;
  };

  it('preenche tudo que é novo', () => {
    const s = normalizeState(v6Save(), NOW);
    expect(s.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(8);
    for (const h of s.heroes) expect(h).toMatchObject({ potential: rollPotential(h.id), homeWorld: homeWorldOf(h.id), memories: 0, hiddenPassives: [], sanity: 80, titles: { unlocked: [], equipped: null } });
    // revelado para quem já foi promovido ou chegou ao nível 20
    expect(s.heroes.map((h) => h.potentialRevealed)).toEqual([false, true, false, true]);
    expect(s.lobby).toMatchObject({ faith: 50, lastUpkeepDay: dayKey(NOW), rankPoints: 22 * RANK_POINTS.firstClear + RANK_POINTS.death });
    expect(s.lobby.rank).toBe(rankOf(s.lobby.rankPoints));
    expect([buildingLevel(s, 'alchemy'), s.island.quality ?? {}, s.penalty, s.master.titles?.unlocked ?? []]).toEqual([1, {}, null, []]);
    expect(ITEM_ORDER.slice(0).map((id) => itemCount(s, id)).every(Number.isFinite)).toBe(true);
    expect([itemCount(s, 'elixir_sanidade'), itemCount(s, 'banquete'), itemCount(s, 'minerio_mitico')]).toEqual([0, 0, 0]);
    expect(s).not.toHaveProperty('lastFormation');
    expect(s.discipline.penaltySince).toBe(dayKey(NOW));
  });

  it('não mexe em nada antigo nem diminui o teto de ninguém', () => {
    const raw = v6Save();
    const s = normalizeState(raw, NOW);
    for (const k of ['currency', 'inventory', 'tower', 'memorial', 'bonds', 'missions', 'gacha', 'powers', 'settings', 'relics', 'items', 'forge', 'personalMissions', 'dungeons', 'operations', 'island'] as const) expect(s[k]).toEqual(raw[k]);
    expect(s.codex.entries[1]).toEqual(raw.codex!.entries[1]);
    expect(s.master).toEqual(raw.master);
    expect(s.discipline).toEqual({ ...raw.discipline, penaltySince: dayKey(NOW) });
    s.heroes.forEach((h, i) => {
      const { levelCap, ...old } = raw.heroes![i];
      expect(h).toMatchObject(old);
      expect(h.levelCap).toBeGreaterThanOrEqual(levelCap);
    });
  });

  it('avisa uma vez só, sem penalidade de surpresa, e reabre igual', () => {
    const s = bootState(v6Save(), NOW);
    const notices = (x: GameState) => x.log.filter((l) => l.text.startsWith('Atualização 7.0'));
    expect(notices(s)).toHaveLength(1);
    expect(notices(s)[0].text).toContain('subir de estrela agora exige vencer uma Prova Solitária, e quem perde morre');
    expect(s.penalty).toBeNull();
    const again = bootState(JSON.parse(JSON.stringify(s)), NOW);
    expect(notices(again)).toHaveLength(1);
    expect([again.heroes, again.lobby, again.master]).toEqual([s.heroes, s.lobby, s.master]);
  });
});
