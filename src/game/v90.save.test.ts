import { describe, expect, it } from 'vitest';
import type { GameState, Hero } from '../types';
import { bondKey } from './bonds';
import { bootState } from './boot';
import { durabilityOf, maxDurability } from './durability';
import { gainHeroXp, generateHero } from './heroes';
import { defaultIslandStyle } from './islandLayout';
import { dayKey } from './missions';
import { personalRank } from './personalSkill';
import { mulberry32 } from './rng';
import { SAVE_VERSION, createInitialState, normalizeState, validateSave } from './state';
import { trainingOf } from './panic';
import { unarmedInfo } from './technique';
import { reducer } from '../store/reducer';

const NOW = new Date(2026, 5, 10, 12).getTime();
const HOUR = 3600_000;
const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(300 + i), 3, new Set(), NOW - 9 * 24 * HOUR), id: `h${i}`, loyalty: 72, ...over });
const star7 = (i: number, level: number, over: Partial<Hero> = {}): Hero => {
  const h = { ...generateHero(mulberry32(40 + i), 7, new Set(), NOW), id: `s${i}`, levelCap: 100, potential: 'S' as const };
  let x: Hero = h;
  while (x.level < level) x = gainHeroXp(x, 5000).hero;
  return { ...x, level, ...over };
};

/** Como a V8.0 gravava: sem nenhum campo da V9. */
function v8Save(): Partial<GameState> {
  const base = createInitialState(NOW - 90 * 24 * HOUR);
  const tower = { unlocked: 63, bestCleared: 62, clears: 90 };
  // o Códice de quem já subiu, como a V8 o deixou gravado
  const s = { ...base, codex: normalizeState({ ...base, tower }, NOW).codex };
  const { forced: _a, islandStyle: _b, craft: _c, rivalries: _d, ...rest } = s;
  const { squad2: _e, squad3: _f, ...lobby } = s.lobby;
  const heroes = [
    hero(0, { level: 22, levelCap: 64, memories: 2, potentialRevealed: true, perception: 31, equipment: { ...hero(0).equipment, weapon: { id: 'w1', name: 'Espada de Aço', bonus: { atk: 12 }, style: 'aco', slot: 'weapon', quality: 'mitica', upgrades: 2, customName: 'Aurora', victories: 4, passives: [] } } }),
    hero(1, { level: 9, sanity: 31, marks: [{ kind: 'trauma', until: NOW + HOUR, from: 'Andar 9', at: NOW - HOUR }], loyalty: 12 }),
    hero(2, { alive: false, diedAt: 5 }),
    star7(1, 91), star7(2, 60), star7(3, 95, { awakened: true }),
  ];
  return JSON.parse(JSON.stringify({
    ...rest, version: 9, lastTick: NOW, heroes,
    tutorial: { active: false, step: 'fim', done: true, replay: false },
    inventory: { ...s.inventory, racao: 31, madeira: 14, pedra_alma: 6, minerio_mitico: 1 },
    currency: { gold: 4321, gems: 55 }, tower, bonds: { 'h0|h1': 240 },
    memorial: [{ heroId: 'h2', name: 'Caído', heroClass: 'mago', rarity: 2, level: 9, appearance: heroes[2].appearance, traits: heroes[2].traits, floor: 7, diedAt: 5 }],
    relics: [{ id: 'r1', heroName: 'Caído', heroId: 'h2', heroClass: 'mago', rarity: 2, floor: 7, bonus: { int: 3 }, at: 5 }],
    items: [{ id: 'i1', name: 'Espada de Aço', bonus: { atk: 12 }, style: 'aco', slot: 'weapon', quality: 'lendaria', upgrades: 1 }],
    island: { buildings: { training: 5, library: 4, kitchen: 2, forge: 5, alchemy: 2, carpentry: 2, mansion: 1 }, mealProgress: 3, mealsServed: 12, quality: { forge: 'lendaria' }, banquets: ['refinada'] },
    lobby: { ...lobby, rank: 'C', rankPoints: 215, faith: 71, captain: { heroId: 'h0', proven: true, wins: 3 }, squad: ['h0', 's1'], lastUpkeepDay: dayKey(NOW), requestsDay: dayKey(NOW) },
    discipline: { log: { jarvis: { '2026-06-02': 'c' } }, names: { jarvis: 'Quadro' }, lastClosedDay: dayKey(NOW - 24 * HOUR), penaltySince: '2026-04-01', monthsClosed: ['2026-05'] },
    chronicle: [], infinite: { best: 0, records: [] },
  })) as Partial<GameState>;
}

describe('V9 L: save v9 → v10', () => {
  it('preenche cada campo novo', () => {
    const s = normalizeState(v8Save(), NOW);
    expect(s.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(10);
    expect(s).toMatchObject({ forced: { lastAt: null }, craft: { xp: 0 }, rivalries: {} });
    expect(s.islandStyle).toEqual(defaultIslandStyle());
    expect([s.lobby.squad, s.lobby.squad2, s.lobby.squad3]).toEqual([['h0', 's1'], [], []]);
    expect(s.expedition?.flank).toBeUndefined();
    for (const h of s.heroes) {
      expect([h.unarmed, h.training, h.spare, h.personal]).toEqual([undefined, undefined, undefined, undefined]);
      expect([trainingOf(h), personalRank(h), unarmedInfo(h).done]).toEqual([0, 'F', 0]);
      for (const it of [h.equipment.weapon, h.equipment.armor]) expect([it.durability, durabilityOf(it)]).toEqual([undefined, maxDurability(it)]);
    }
  });

  it('nada antigo muda, chave por chave', () => {
    const raw = v8Save();
    const s = normalizeState(raw, NOW);
    for (const k of ['currency', 'inventory', 'tower', 'memorial', 'bonds', 'missions', 'gacha', 'powers', 'settings', 'relics', 'items', 'forge', 'personalMissions', 'dungeons', 'operations', 'island', 'codex', 'discipline', 'master', 'bestiary', 'chronicle', 'infinite', 'carpentry', 'library', 'tutorial'] as const) expect(s[k], k).toEqual(raw[k]);
    expect(s.lobby).toMatchObject(raw.lobby!);
    expect(s.heroes).toEqual(raw.heroes!.map((h, i) => ({ ...h, levelCap: s.heroes[i].levelCap })));
  });

  it('7★ sem Despertar fica selado no 80 sem perder nível', () => {
    const s = normalizeState(v8Save(), NOW);
    expect(s.heroes.filter((h) => h.rarity === 7).map((h) => [h.level, h.levelCap])).toEqual([[91, 91], [60, 80], [95, 100]]);
  });

  it('o aviso da 9.0 aparece uma vez, e reabrir não muda mais nada', () => {
    const s = bootState(v8Save(), NOW);
    const notices = (x: GameState) => x.log.filter((l) => l.text.startsWith('Atualização 9.0')).map((l) => l.text);
    expect(notices(s)).toHaveLength(1);
    for (const word of ['História Pessoal', 'Pânico', 'Missão Forçada', 'personalizável', 'rivais', '3 esquadrões', 'Ofício', 'durabilidade', 'Habilidade Pessoal', 'missões reais']) expect(notices(s)[0]).toContain(word);
    const again = bootState(JSON.parse(JSON.stringify(s)), NOW);
    expect(notices(again)).toHaveLength(1);
    expect([again.heroes, again.lobby, again.islandStyle, again.craft, again.rivalries]).toEqual([s.heroes, s.lobby, s.islandStyle, s.craft, s.rivalries]);
  });

  it('o que a V9 grava sobrevive a fechar e abrir', () => {
    const s = normalizeState(v8Save(), NOW);
    const weapon = { ...s.heroes[0].equipment.weapon, durability: 3.5, craft: 7 };
    const rich: GameState = { ...s, craft: { xp: 450 }, rivalries: { [bondKey('h0', 'h1')]: 61 }, forced: { lastAt: NOW }, heroes: s.heroes.map((h) => (h.id === 'h0' ? { ...h, equipment: { ...h.equipment, weapon }, spare: s.items[0], unarmed: 90, personal: { rank: 'C', marks: 2 }, training: 30 } : h)) };
    const back = normalizeState(JSON.parse(JSON.stringify(rich)), NOW);
    expect([back.heroes, back.craft, back.rivalries, back.forced]).toEqual([rich.heroes, rich.craft, rich.rivalries, rich.forced]);
  });

  it('saves v1, v4, v7 e v8 abrem e chegam a v10', () => {
    const old = v8Save();
    const plain = old.heroes!.slice(0, 3).map(({ id, name, rarity, heroClass, level, xp, stats, appearance, traits, alive, energy, satiety, skills, studyPoints, equipment, createdAt }) => ({ id, name, rarity, heroClass, level, xp, stats, appearance, traits, alive, energy, satiety, skills, studyPoints, equipment, task: null, createdAt }));
    const v1 = { version: 1, createdAt: 5, lastTick: NOW, master: { name: 'Mestre', level: 2, xp: 0, weaknesses: ['foco'], diagnosedAt: 9 }, currency: { gold: 10, gems: 1, food: 4 }, heroes: plain, tower: { unlocked: 3, bestCleared: 2, clears: 2 } };
    const { tutorial: _a, infinite: _b, chronicle: _c, carpentry: _d, library: _e, bestiary: _f, ...v7 } = old;
    const { lobby: _g, penalty: _h, ...v6 } = v7;
    const v4 = { ...v6, version: 4, heroes: plain, island: { buildings: { training: 2, library: 1, kitchen: 1, forge: 1 }, mealProgress: 0, mealsServed: 0 } };
    for (const raw of [v1, v4, { ...v6, version: 7 }, { ...v7, version: 8 }] as unknown as Partial<GameState>[]) {
      const copy = JSON.parse(JSON.stringify(raw)) as Partial<GameState>;
      expect(validateSave(copy)).toBeNull();
      const s = bootState(copy, NOW);
      expect([s.version, s.heroes.length]).toEqual([SAVE_VERSION, raw.heroes!.length]);
      s.heroes.forEach((h, i) => expect(h.level).toBeGreaterThanOrEqual(raw.heroes![i].level));
      expect(s.log.some((l) => l.text.startsWith('Atualização 9.0'))).toBe(true);
      expect(reducer(s, { type: 'TICK', now: NOW + 60_000 })!.version).toBe(SAVE_VERSION);
    }
  });
});
