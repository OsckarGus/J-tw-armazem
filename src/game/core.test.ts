import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../data/questions';
import { PILLARS } from '../data/pillars';
import { applyDiagnosis, findWeaknesses, scoreDiagnosis } from './master';
import { completeMission, generateDailyMissions, ensureDailyMissions } from './missions';
import { createInitialState, normalizeState, validateSave } from './state';
import { rollRarity, summon } from './gacha';
import { mulberry32 } from './rng';
import { generateHero } from './heroes';
import { advanceTime, assignTask } from './simulation';
import { simulateBattle } from './battle/engine';
import { resolveExpedition, startExpedition } from './tower';
import type { Pillar, TraitId } from '../types';

const answersFor = (fn: (pillar: Pillar) => number) =>
  Object.fromEntries(QUESTIONS.map((q) => [q.id, q.reverse ? 6 - fn(q.pillar) : fn(q.pillar)]));

describe('diagnóstico', () => {
  it('tem 60 perguntas, 10 por pilar', () => {
    expect(QUESTIONS).toHaveLength(60);
    for (const p of PILLARS) expect(QUESTIONS.filter((q) => q.pillar === p)).toHaveLength(10);
  });

  it('pontua 0..100 e detecta as 2 menores', () => {
    const scores: Record<Pillar, number> = { comunicacao: 1, disciplina: 5, foco: 2, vitalidade: 4, coragem: 3, intelecto: 5 };
    const attrs = scoreDiagnosis(answersFor((p) => scores[p]));
    expect(attrs.comunicacao).toBe(0);
    expect(attrs.disciplina).toBe(100);
    expect(attrs.coragem).toBe(50);
    expect(findWeaknesses(attrs)).toEqual(['comunicacao', 'foco']);
  });

  it('primeiro diagnóstico dá bônus inicial', () => {
    const s = applyDiagnosis(createInitialState(), answersFor(() => 3));
    expect(s.currency.gold).toBe(300);
    expect(s.currency.gems).toBe(30);
    expect(s.master.weaknesses).toHaveLength(2);
  });
});

describe('missões', () => {
  it('gera 4 missões determinísticas priorizando fraquezas', () => {
    const a = generateDailyMissions('2025-01-10', ['coragem', 'foco']);
    const b = generateDailyMissions('2025-01-10', ['coragem', 'foco']);
    expect(a).toEqual(b);
    expect(a.map((m) => m.pillar).slice(0, 3)).toEqual(['coragem', 'coragem', 'foco']);
    expect(a[3].critical).toBe(false);
    expect(new Set(a.map((m) => m.templateId)).size).toBe(4);
  });

  it('concluir credita recompensas uma única vez', () => {
    let s = applyDiagnosis(createInitialState(), answersFor(() => 3));
    s = ensureDailyMissions(s);
    const m = s.missions.list[0];
    const once = completeMission(s, m.id);
    const twice = completeMission(once, m.id);
    expect(once.currency.gold).toBe(s.currency.gold + m.reward.gold);
    expect(twice.currency.gold).toBe(once.currency.gold);
    expect(once.master.streak).toBe(1);
  });
});

describe('save', () => {
  it('valida e normaliza', () => {
    expect(validateSave({})).toBeTruthy();
    expect(validateSave(JSON.parse(JSON.stringify(createInitialState())))).toBeNull();
    const n = normalizeState({ version: 1, master: { name: 'X' } } as never);
    expect(n.island.buildings.training).toBe(1);
    expect(n.master.name).toBe('X');
  });
});

describe('gacha', () => {
  it('respeita as taxas aproximadas', () => {
    const rng = mulberry32(42);
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 20000; i++) counts[rollRarity('gold', 0, rng) - 1]++;
    expect(counts[0] / 20000).toBeGreaterThan(0.47);
    expect(counts[0] / 20000).toBeLessThan(0.53);
    expect(counts[4]).toBeGreaterThan(0);
  });

  it('pity garante 4★ na 10ª com gemas', () => {
    const lowRng = () => 0; // sempre 1★ sem pity
    expect(rollRarity('gems', 9, lowRng)).toBe(4);
    expect(rollRarity('gems', 3, lowRng)).toBe(1);
  });

  it('cobra e adiciona herói', () => {
    const s = { ...createInitialState(), currency: { gold: 300, gems: 0, tomes: 0, ingredients: 0, ferro: 0, cristal: 0, essence: 0 } };
    const r = summon(s, 'gold', mulberry32(1));
    expect(r.hero).not.toBeNull();
    expect(r.state.currency.gold).toBe(0);
    expect(summon(r.state, 'gold', mulberry32(1)).hero).toBeNull();
  });
});

describe('simulação offline', () => {
  it('treino dá XP e termina no prazo', () => {
    const t0 = 1_000_000;
    const hero = generateHero(mulberry32(5), 2, new Set(), t0, 'guerreiro');
    let s = { ...createInitialState(t0), heroes: [{ ...hero, traits: ['corajoso', 'sortudo'] as [TraitId, TraitId] }] };
    s = assignTask(s, hero.id, 'training', 30 * 60_000, t0);
    const { state, summary } = advanceTime(s, t0 + 3 * 3600_000);
    const h = state.heroes[0];
    expect(h.task).toBeNull();
    expect(h.level).toBeGreaterThan(1);
    expect(h.stats.atk).toBeGreaterThan(hero.stats.atk);
    expect(summary.finished).toBe(1);
  });

  it('cozinha serve refeições a todos', () => {
    const t0 = 0;
    const rng = mulberry32(9);
    const cook = { ...generateHero(rng, 1, new Set(), t0), traits: ['cozinheiro', 'sortudo'] as [TraitId, TraitId] };
    const other = { ...generateHero(rng, 1, new Set(), t0), satiety: 10, traits: ['corajoso', 'sortudo'] as [TraitId, TraitId] };
    let s = { ...createInitialState(t0), heroes: [cook, other] };
    s = assignTask(s, cook.id, 'kitchen', 3600_000, t0);
    const r = advanceTime(s, t0 + 3600_000);
    expect(r.summary.meals).toBeGreaterThan(2);
    expect(r.state.heroes[1].satiety).toBeGreaterThan(10);
  });
});

describe('torre', () => {
  const party = () => {
    const rng = mulberry32(77);
    return (['guerreiro', 'arqueiro', 'escudeiro'] as const).map((c) => ({
      ...generateHero(rng, 1, new Set(), 0, c),
      traits: ['corajoso', 'sortudo'] as [TraitId, TraitId],
    }));
  };

  it('andar 1 é vencível por 3 heróis 1★ e o motor é determinístico', () => {
    const a = simulateBattle(party(), 1, 123);
    const b = simulateBattle(party(), 1, 123);
    expect(a.phase).toBe('victory');
    expect(a).toEqual(b);
  });

  it('andar 15 mata um grupo iniciante', () => {
    const r = simulateBattle(party(), 15, 5);
    expect(r.phase).toBe('defeat');
    expect(r.deadIds).toHaveLength(3);
  });

  it('morte vai para o memorial e vitória desbloqueia andar', () => {
    const heroes = party();
    let s = { ...createInitialState(), heroes };
    s = startExpedition(s, 1, heroes.map((h) => h.id));
    expect(s.expedition?.heroIds).toHaveLength(3);
    s = resolveExpedition(s, 'victory', [heroes[0].id]);
    expect(s.heroes[0].alive).toBe(false);
    expect(s.memorial[0].floor).toBe(1);
    expect(s.tower.unlocked).toBe(2);
    expect(s.island.buildings.training).toBe(2);
    expect(s.heroes[1].floorsSurvived[0].floor).toBe(1);
  });
});
