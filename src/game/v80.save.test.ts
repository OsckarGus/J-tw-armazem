import { describe, expect, it } from 'vitest';
import type { GameState, Hero, SectorChoice } from '../types';
import { QUESTIONS } from '../data/questions';
import { reducer, type Action } from '../store/reducer';
import { bootState } from './boot';
import { BattleEngine } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bossOf } from './bestiary';
import { gainHeroXp, generateHero } from './heroes';
import { itemCount } from './inventory';
import { START_LOYALTY, loyaltyOf } from './loyalty';
import { dayKey } from './missions';
import { perceptionOf } from './perception';
import { mulberry32 } from './rng';
import { buildingLevel } from './simulation';
import { SAVE_VERSION, createInitialState, normalizeState, validateSave } from './state';
import { enterFloor, startExpedition } from './tower';

const NOW = new Date(2026, 5, 10, 12).getTime();
const HOUR = 3600_000;

const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(300 + i), 3, new Set(), NOW - 9 * 24 * HOUR), id: `h${i}`, ...over });

/** Como a V7.0 gravava: sem nenhum campo da V8. */
function v7Save(): Partial<GameState> {
  const s = createInitialState(NOW - 90 * 24 * HOUR);
  const { tutorial: _a, intel: _b, infinite: _c, chronicle: _d, carpentry: _e, library: _f, bestiary: _g, ...rest } = s;
  const { squad: _h, judgments: _i, ...lobby } = s.lobby;
  const { madeira: _j, pedra_alma: _k, ...inventory } = s.inventory;
  const heroes = [
    hero(0, { level: 22, levelCap: 64, memories: 2, hiddenPassives: ['juramento_real'], potentialRevealed: true, task: { building: 'training', startedAt: NOW - HOUR, endsAt: NOW + HOUR, processedUntil: NOW } }),
    hero(1, { level: 9, sanity: 31, marks: [{ kind: 'trauma', until: NOW + HOUR, from: 'Andar 9', at: NOW - HOUR }], titles: { unlocked: ['veterano'], equipped: 'veterano' } }),
    hero(2, { alive: false, diedAt: 5 }),
  ];
  return JSON.parse(JSON.stringify({
    ...rest, version: 8, lastTick: NOW, heroes,
    inventory: { ...inventory, racao: 31, pedra_promocao: 7, minerio_mitico: 1 },
    currency: { gold: 4321, gems: 55 }, tower: { unlocked: 23, bestCleared: 22, clears: 30 }, bonds: { 'h0|h1': 240 },
    master: { ...rest.master, level: 8, xp: 7, mastery: { treino: 2 }, weaknesses: ['foco', 'disciplina'], diagnosedAt: NOW - 80 * 24 * HOUR, titles: { unlocked: ['arquiteto'], equipped: 'arquiteto' } },
    memorial: [{ heroId: 'h2', name: 'Caído', heroClass: 'mago', rarity: 2, level: 9, appearance: heroes[2].appearance, traits: heroes[2].traits, floor: 7, diedAt: 5 }],
    relics: [{ id: 'r1', heroName: 'Caído', heroId: 'h2', heroClass: 'mago', rarity: 2, floor: 7, bonus: { int: 3 }, at: 5 }],
    items: [{ id: 'i1', name: 'Espada de Aço', bonus: { atk: 12 }, style: 'aco', slot: 'weapon', quality: 'mitica', upgrades: 1, customName: 'Aurora', victories: 4, passives: [] }],
    island: { buildings: { training: 3, library: 4, kitchen: 2, forge: 5, alchemy: 2 }, mealProgress: 3, mealsServed: 12, quality: { forge: 'lendaria' }, banquets: ['refinada'] },
    lobby: { ...lobby, rank: 'C', rankPoints: 215, faith: 71, captain: { heroId: 'h0', proven: true, wins: 3 }, monuments: ['estatua'], lastUpkeepDay: dayKey(NOW), requestsDay: dayKey(NOW) },
    discipline: { log: { jarvis: { '2026-06-02': 'c' } }, names: { jarvis: 'Quadro' }, lastClosedDay: dayKey(NOW - 24 * HOUR), penaltySince: '2026-04-01', monthsClosed: ['2026-05'] },
    dungeons: { day: dayKey(NOW), runs: { despensa: 2 }, best: { minas_minerio: 4 } },
  })) as Partial<GameState>;
}

describe('G: save v8 → v9', () => {
  it('preenche cada campo novo', () => {
    const s = normalizeState(v7Save(), NOW);
    expect(s.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(9);
    expect(s.tutorial).toEqual({ active: false, step: 'fim', done: true, replay: false });
    expect(s).toMatchObject({ intel: null, infinite: { best: 0, records: [] }, chronicle: [], carpentry: { job: null }, library: { project: null } });
    expect(s.bestiary).toEqual({ seen: [5, 10, 15, 20].map(bossOf), manuals: {} });
    expect([s.lobby.squad, s.lobby.judgments, s.lobby.trial]).toEqual([[], [], undefined]);
    for (const h of s.heroes) {
      expect([loyaltyOf(h), h.spy, h.awakened, h.homeReturnAt, h.laborUntil]).toEqual([60, undefined, undefined, undefined, undefined]);
      expect(perceptionOf(h)).toBe({ assassino: 20, arqueiro: 15, mago: 10, guerreiro: 5, escudeiro: 5 }[h.heroClass] + Math.floor(h.level / 4));
    }
    expect([itemCount(s, 'madeira'), itemCount(s, 'pedra_alma')]).toEqual([0, 0]);
    expect((['carpentry', 'mansion', 'maze', 'alchemy'] as const).map((b) => buildingLevel(s, b))).toEqual([0, 0, 0, 2]);
  });

  it('nada antigo muda: recursos, heróis, tetos, Lobby e ilha', () => {
    const raw = v7Save();
    const s = normalizeState(raw, NOW);
    for (const k of ['currency', 'inventory', 'tower', 'memorial', 'bonds', 'missions', 'gacha', 'powers', 'settings', 'relics', 'items', 'forge', 'personalMissions', 'dungeons', 'operations', 'island', 'master', 'discipline'] as const) expect(s[k], k).toEqual(raw[k]);
    expect(s.lobby).toMatchObject(raw.lobby!);
    expect(s.heroes).toEqual(raw.heroes!.map((h, i) => ({ ...h, levelCap: s.heroes[i].levelCap })));
    s.heroes.forEach((h, i) => expect(h.levelCap).toBeGreaterThanOrEqual(raw.heroes![i].levelCap));
  });

  it('o aviso da 8.0 aparece uma vez, e reabrir não muda mais nada', () => {
    const s = bootState(v7Save(), NOW);
    const notices = (x: GameState) => x.log.filter((l) => l.text.startsWith('Atualização 8.0'));
    expect(notices(s)).toHaveLength(1);
    expect(s.lobby.trial).toBeUndefined();
    const again = bootState(JSON.parse(JSON.stringify(s)), NOW);
    expect(notices(again)).toHaveLength(1);
    expect([again.heroes, again.lobby, again.bestiary]).toEqual([s.heroes, s.lobby, s.bestiary]);
  });

  it('quem passou do Andar 100 começa com o recorde', () => {
    expect(normalizeState({ ...v7Save(), tower: { unlocked: 104, bestCleared: 103, clears: 200 } }, NOW).infinite.best).toBe(103);
  });

  it('saves v1, v4 e v7 abrem e chegam à versão atual', () => {
    const old = v7Save();
    const plain = old.heroes!.map(({ id, name, rarity, heroClass, level, xp, stats, appearance, traits, alive, energy, satiety, skills, studyPoints, equipment, createdAt }) => ({ id, name, rarity, heroClass, level, xp, stats, appearance, traits, alive, energy, satiety, skills, studyPoints, equipment, task: null, createdAt }));
    const v1 = { version: 1, createdAt: 5, lastTick: NOW, master: { name: 'Mestre', level: 2, xp: 0, weaknesses: ['foco'], diagnosedAt: 9 }, currency: { gold: 10, gems: 1, food: 4 }, heroes: plain, tower: { unlocked: 3, bestCleared: 2, clears: 2 } };
    const { lobby: _l, penalty: _p, ...rest } = old;
    const v4 = { ...rest, version: 4, heroes: plain, island: { buildings: { training: 2, library: 1, kitchen: 1, forge: 1 }, mealProgress: 0, mealsServed: 0 } };
    for (const raw of [v1, v4, { ...rest, version: 7 }] as unknown as Partial<GameState>[]) {
      const copy = JSON.parse(JSON.stringify(raw));
      expect(validateSave(copy)).toBeNull();
      const s = bootState(copy, NOW);
      expect(s.version).toBe(SAVE_VERSION);
      expect(s.heroes).toHaveLength(3);
      expect(s.tutorial.done).toBe(true);
      expect(s.log.some((l) => l.text.startsWith('Atualização 8.0'))).toBe(true);
      expect(reducer(s, { type: 'TICK', now: NOW + 60_000 })!.heroes.every((h) => Number.isFinite(h.energy + loyaltyOf(h)))).toBe(true);
    }
  });
});

describe('G: um save novo, do diagnóstico ao Dossiê', () => {
  it('tutorial, Andar 1, Investigação no 4 e chefe do 5 com o Dossiê gasto', () => {
    const act = (x: GameState, a: Action) => reducer(x, a)!;
    /** Luta de verdade, com o que o estado manda para o motor. */
    const fight = (x: GameState) => {
      const e = x.expedition!;
      const engine = new BattleEngine(x.heroes.filter((h) => e.heroIds.includes(h.id)), e.floor, e.seed, battleOptionsFor(x, e.heroIds));
      while (!engine.done) engine.update(1 / 30);
      expect(engine.phase).toBe('victory');
      return act(x, { type: 'RESOLVE_EXPEDITION', outcome: 'victory', deadIds: [], lowHpIds: [] });
    };
    const clear = (x: GameState, floor: number) => fight(act(act({ ...x, heroes: x.heroes.map((h) => ({ ...h, energy: 100, task: null })) }, { type: 'START_EXPEDITION', floor, heroIds: x.heroes.map((h) => h.id) }), { type: 'EXPEDITION_BATTLE' }));

    let s = act(bootState(null), { type: 'DIAGNOSE', answers: Object.fromEntries(QUESTIONS.map((q) => [q.id, 3])) });
    expect(s.tutorial).toMatchObject({ active: true, step: 'lobby' });
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    for (const i of [0, 1, 2]) s = act({ ...s, currency: { ...s.currency, gold: 900 } }, { type: 'SUMMON', source: 'gold', hero: { ...gainHeroXp(hero(i, { heroClass: 'assassino', levelCap: 40, traits: ['sociavel', 'esforcado'] }), 1e6).hero, loyalty: START_LOYALTY } });
    s = act(s, { type: 'ASSIGN', heroId: 'h0', building: 'training', ms: HOUR });
    s = act(s, { type: 'ASSIGN', heroId: 'h1', building: 'kitchen', ms: HOUR });
    s = act(s, { type: 'TUTORIAL', step: 'grid' });
    expect(s.tutorial.step).toBe('andar1');
    s = clear(s, 1);
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    expect(s.tutorial).toMatchObject({ active: false, done: true });
    expect(s.heroes.every((h) => loyaltyOf(h) === START_LOYALTY + 2)).toBe(true);
    for (const f of [2, 3]) s = clear(s, f);

    // procura uma semente em que esgueirar até o fim passa limpo
    const quiet: SectorChoice = 'esgueirar';
    let scouted: GameState | null = null;
    for (let seed = 1; seed < 200 && !scouted; seed++) {
      let x = enterFloor(startExpedition({ ...s, heroes: s.heroes.map((h) => ({ ...h, energy: 100 })) }, 4, ['h0', 'h1'], undefined, NOW + seed));
      expect(x.expedition!.phase).toBe('investigacao');
      for (let i = 0; i < 8 && x.expedition?.phase === 'investigacao'; i++) x = act(x, { type: 'INVESTIGATE', choice: quiet });
      if (x.expedition?.phase === 'investigacao') x = act(x, { type: 'INVESTIGATE', choice: null });
      if (x.intel?.floor === 5) scouted = x;
    }
    expect(scouted!.tower.bestCleared).toBe(4);
    const boss = clear(scouted!, 5);
    expect([boss.tower.bestCleared, boss.intel, boss.bestiary.seen]).toEqual([5, null, [bossOf(5)]]);
  });
});
