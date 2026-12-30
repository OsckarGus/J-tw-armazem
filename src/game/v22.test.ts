import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { createInitialState, normalizeState } from './state';
import { baseLevelCap, effectiveStats, gainHeroXp, generateHero } from './heroes';
import { mulberry32 } from './rng';
import { synthError, synthesize, totalEssence } from './synthesis';
import { advanceForge, equipItem, equipRelic, forgeUnlocked, startForgeJob } from './forge';
import { advanceTime, assignTask } from './simulation';
import { resolveExpedition, startExpedition } from './tower';
import { PARTNER_MIN, arePartners, bondKey, inMourning, partneredInParty } from './bonds';
import { addPersonalMission, completePersonalMission } from './personal';
import { BattleEngine } from './battle/engine';

const T = (a: TraitId, b: TraitId = 'sortudo') => [a, b] as [TraitId, TraitId];
const hero = (seed: number, rarity: 1 | 2 | 3 | 4 | 5, cls: Hero['heroClass'] = 'guerreiro', traits = T('sociavel')): Hero => ({
  ...generateHero(mulberry32(seed), rarity, new Set(), 0, cls),
  id: `h${seed}`,
  traits,
});
const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(0), heroes, ...extra });

describe('migração v2 → v3', () => {
  it('preenche campos novos sem perder progresso', () => {
    const old = JSON.parse(JSON.stringify(withHeroes([{ ...hero(1, 1), level: 22 }]))) as Record<string, unknown>;
    for (const k of ['personalMissions', 'relics', 'items', 'forge', 'bonds']) delete old[k];
    const h = (old.heroes as Record<string, unknown>[])[0];
    delete h.levelCap;
    delete h.marks;
    old.currency = { gold: 50, gems: 1, tomes: 0, ingredients: 0 };
    old.version = 2;
    const s = normalizeState(old as Partial<GameState>);
    expect(s.version).toBe(3);
    expect(s.currency).toMatchObject({ gold: 50, ferro: 0, cristal: 0 });
    expect(s.heroes[0].levelCap).toBe(22); // nunca abaixo do nível atual
    expect(s.heroes[0].marks).toEqual([]);
    expect(s.forge.job).toBeNull();
    expect(s.master.energy).toBe(0);
  });

  it('o nível para no teto da raridade', () => {
    const h = gainHeroXp(hero(2, 1), 1e7).hero;
    expect(h.level).toBe(baseLevelCap(1));
  });
});

describe('síntese', () => {
  it('promove 2★ → 3★ consumindo os sacrifícios', () => {
    const main = hero(1, 2);
    const a = hero(2, 2, 'guerreiro'); // repetido: 3 de essência
    const b = hero(3, 2, 'mago'); // 2 de essência
    let s = withHeroes([main, a, b], { currency: { ...createInitialState().currency, gold: 1000 } });
    expect(totalEssence([a, b], main)).toBe(5);
    expect(synthError(s, main.id, [a.id, b.id], { kind: 'promote' })).toMatch(/Essência/);
    const c = hero(4, 1, 'guerreiro');
    s = { ...s, heroes: [...s.heroes, c] };
    s = synthesize(s, main.id, [a.id, b.id, c.id], { kind: 'promote' });
    const m = s.heroes.find((h) => h.id === main.id)!;
    expect(m.rarity).toBe(3);
    expect(m.stats.atk).toBeGreaterThan(main.stats.atk);
    expect(m.levelCap).toBe(main.levelCap + 5);
    expect(s.heroes).toHaveLength(1);
    expect(s.currency.gold).toBe(400);
  });

  it('eleva o nível máximo e transfere traço', () => {
    const main = hero(1, 3);
    const f = hero(2, 3, 'guerreiro', T('genio')); // 3★ repetido = 4 de essência
    let s = withHeroes([main, f], { currency: { ...createInitialState().currency, gold: 1000 } });
    const lim = synthesize(s, main.id, [f.id], { kind: 'limit' });
    expect(lim.heroes[0].levelCap).toBe(main.levelCap + 5);
    s = synthesize(s, main.id, [f.id], { kind: 'transfer', trait: 'genio', replace: 0 });
    expect(s.heroes[0].traits).toEqual(['genio', 'sortudo']);
    expect(synthError(withHeroes([main, f]), main.id, [f.id], { kind: 'transfer', trait: 'genio' })).toBeTruthy();
  });
});

describe('forja e relíquias', () => {
  it('só abre após o Andar 5 e forja com o trabalho do ferreiro', () => {
    const smith = hero(1, 2, 'guerreiro', T('esforcado'));
    const c = { ...createInitialState().currency, ferro: 20, cristal: 5, gold: 2000 };
    let s = withHeroes([smith], { currency: c });
    expect(startForgeJob(s, 'espada_aco')).toBe(s);
    s = { ...s, tower: { unlocked: 6, bestCleared: 5, clears: 5 } };
    expect(forgeUnlocked(s)).toBe(true);
    s = startForgeJob(s, 'espada_aco', smith.id, 0);
    expect(s.currency.ferro).toBe(14);
    s = assignTask(s, smith.id, 'forge', 2 * 3600_000, 0);
    s = advanceTime(s, 2 * 3600_000).state;
    expect(s.forge.job).toBeNull();
    const w = s.heroes[0].equipment.weapon;
    expect(w.name).toBe('Espada de Aço');
    expect(w.style).toBe('aco');
    expect(s.items).toHaveLength(0); // espada inicial não forjada não volta ao inventário
  });

  it('item de outra classe não equipa', () => {
    const mage = hero(1, 2, 'mago');
    let s = withHeroes([mage], { forge: { job: { recipeId: 'espada_aco', progress: 0, forHeroId: null }, crafted: 0 } });
    s = advanceForge(s, 999, 0);
    expect(s.items).toHaveLength(1);
    expect(equipItem(s, mage.id, s.items[0].id!)).toBe(s);
  });

  it('herói que cai deixa Relíquia equipável', () => {
    const a = hero(1, 3, 'escudeiro');
    const b = hero(2, 2);
    let s = startExpedition(withHeroes([a, b]), 1, [a.id, b.id]);
    s = resolveExpedition(s, 'victory', [a.id]);
    expect(s.relics).toHaveLength(1);
    expect(s.relics[0].heroName).toBe(a.name);
    expect(s.lastResult?.relicIds).toEqual([s.relics[0].id]);
    const before = effectiveStats(s.heroes[1]).def;
    s = equipRelic(s, b.id, s.relics[0].id);
    expect(effectiveStats(s.heroes[1]).def).toBeGreaterThan(before);
    expect(s.relics).toHaveLength(0);
  });
});

describe('laços', () => {
  it('treinar junto por 3h forma Parceiros, que ganham bônus na Torre', () => {
    const a = hero(1, 2);
    const b = hero(2, 2, 'arqueiro');
    let s = withHeroes([a, b]);
    s = assignTask(assignTask(s, a.id, 'training', 8 * 3600_000, 0), b.id, 'training', 8 * 3600_000, 0);
    s = advanceTime(s, 3.2 * 3600_000).state;
    expect(s.bonds[bondKey(a.id, b.id)]).toBeGreaterThanOrEqual(PARTNER_MIN);
    expect(arePartners(s, a.id, b.id)).toBe(true);
    const set = partneredInParty(s, [a.id, b.id]);
    const plain = new BattleEngine(s.heroes, 1, 1).heroes[0];
    const buffed = new BattleEngine(s.heroes, 1, 1, { partnered: set }).heroes[0];
    expect(buffed.atk / plain.atk).toBeCloseTo(1.1);
    expect(buffed.def / plain.def).toBeCloseTo(1.1);
  });

  it('a morte de um Parceiro gera Vontade Herdada ou Luto', () => {
    const dead = hero(1, 2);
    const brave = hero(2, 2, 'arqueiro', T('corajoso'));
    const shy = hero(3, 2, 'mago', T('medroso'));
    let s = withHeroes([dead, brave, shy], { bonds: { [bondKey(dead.id, brave.id)]: 999, [bondKey(dead.id, shy.id)]: 999 } });
    s = startExpedition(s, 1, [dead.id]);
    s = resolveExpedition(s, 'defeat', [dead.id], false, 1000);
    expect(s.heroes[1].marks[0]).toMatchObject({ kind: 'vontade', chapter: 0 });
    expect(s.heroes[2].marks[0]).toMatchObject({ kind: 'luto' });
    expect(inMourning(s.heroes[2], 1000 + 3600_000)).toBe(true);
    expect(inMourning(s.heroes[2], 1000 + 13 * 3600_000)).toBe(false);
    const crit = (h: Hero) => new BattleEngine([h], 3, 1).heroes[0].crit;
    expect(crit(s.heroes[1]) - crit(brave)).toBeCloseTo(0.15);
  });
});

describe('jarvis 2.0', () => {
  it('missão pessoal rende 1x por dia e dá Energia do Mestre', () => {
    let s = addPersonalMission(createInitialState(0), { title: 'Meditar', pillar: 'foco', difficulty: 3 }, 0);
    const id = s.personalMissions[0].id;
    const day = new Date(2030, 0, 10, 12).getTime();
    s = completePersonalMission(s, id, day);
    expect(s.master.energy).toBe(2);
    expect(s.currency.gold).toBeGreaterThan(0);
    expect(completePersonalMission(s, id, day + 3600_000)).toBe(s);
    expect(completePersonalMission(s, id, day + 24 * 3600_000).master.energy).toBe(4);
  });

  it('Ordens do Mestre: cura, defesa e recarga', () => {
    const eng = new BattleEngine([hero(1, 1)], 3, 1);
    const u = eng.heroes[0];
    u.hp = u.maxHp * 0.3;
    expect(eng.order('heal')).toBe(true);
    expect(u.hp).toBeCloseTo(u.maxHp * 0.6);
    expect(eng.order('defend')).toBe(false); // recarga
    eng.update(4.1);
    expect(eng.order('defend')).toBe(true);
    expect(eng.defendT).toBeGreaterThan(0);
  });
});
