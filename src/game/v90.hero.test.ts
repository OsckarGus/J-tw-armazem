import { describe, expect, it } from 'vitest';
import { TECHNIQUES, TECHNIQUE_RANKS, techniqueMinutesFor } from '../data/techniques';
import { SUMMON_QUOTES } from '../data/quotes';
import { TUTORIAL_STEPS, stepText } from '../data/tutorial';
import type { Hero, HeroClass, Stats } from '../types';
import { effectiveStats, gainHeroXp, generateHero, statCeiling, summonQuote } from './heroes';
import { mulberry32 } from './rng';
import { advanceTime } from './simulation';
import { createInitialState } from './state';
import { techniqueInfo, techniqueMinutes } from './technique';
import { guidedClimb, startTutorial } from './tutorial';

const T0 = Date.UTC(2026, 5, 10, 12);
const KEYS: (keyof Stats)[] = ['hp', 'atk', 'def', 'agi', 'int'];
const CLASSES = Object.keys(TECHNIQUES) as HeroClass[];
const hero = (seed = 1, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(seed), 3, new Set(), T0), id: `h${seed}`, ...over });

describe('V9 G: atributos oficiais', () => {
  it('a projeção nunca fica abaixo do atual e bate com subir de nível de verdade', () => {
    for (let i = 1; i <= 20; i++) {
      const h = hero(i, { rarity: ((i % 7) + 1) as Hero['rarity'] });
      const [now, top] = [effectiveStats(h), statCeiling(h)];
      for (const k of KEYS) expect(top[k]).toBeGreaterThanOrEqual(now[k]);
    }
    const h = hero(3, { levelCap: 30 });
    const maxed = gainHeroXp(h, 1e9).hero;
    expect(maxed.level).toBe(30);
    for (const k of KEYS) expect(statCeiling(h)[k]).toBeCloseTo(effectiveStats(maxed)[k], 0);
  });

  it('7★ travado projeta no Nv.80 e Desperto, no 100', () => {
    const sealed = hero(4, { rarity: 7, level: 80, levelCap: 80 });
    expect(statCeiling(sealed)).toEqual(effectiveStats(sealed));
    const at70 = { ...sealed, level: 70 };
    const free = { ...at70, awakened: true, levelCap: 100 };
    const gain = (h: Hero) => statCeiling(h).def - effectiveStats(h).def;
    expect(gain(free) / 1.1).toBeCloseTo(gain(at70) * 3, 5);
  });
});

describe('V9 G: técnicas', () => {
  it('sem treino é Básica Nvl. 1 e não muda nada', () => {
    for (const heroClass of CLASSES) {
      const h = hero(5, { heroClass });
      expect(techniqueInfo(h)).toMatchObject({ label: `${TECHNIQUES[heroClass]} Básica Nvl. 1`, bonus: 0 });
      expect(effectiveStats({ ...h, training: 0 })).toEqual(effectiveStats(h));
    }
  });

  it('graus nos limites certos, até Mestra Nvl. 5', () => {
    const at = (training: number) => techniqueInfo(hero(6, { heroClass: 'guerreiro', training })).label;
    TECHNIQUE_RANKS.forEach((rank, i) => {
      expect(at(techniqueMinutesFor(i * 5))).toBe(`Esgrima ${rank} Nvl. 1`);
      if (i) expect(at(techniqueMinutesFor(i * 5) - 1)).toBe(`Esgrima ${TECHNIQUE_RANKS[i - 1]} Nvl. 5`);
    });
    expect(techniqueInfo(hero(6, { heroClass: 'guerreiro', training: 1e9 }))).toMatchObject({ label: 'Esgrima Mestra Nvl. 5', bonus: 0.19, need: null });
  });

  it('+1% por nível: ATQ para quem bate, INT para Magos', () => {
    const min = techniqueMinutesFor(5);
    const g = hero(7, { heroClass: 'guerreiro' });
    expect(effectiveStats({ ...g, training: min }).atk).toBeCloseTo(effectiveStats(g).atk * 1.05);
    expect(effectiveStats({ ...g, training: min }).int).toBe(effectiveStats(g).int);
    const m = hero(7, { heroClass: 'mago' });
    expect(effectiveStats({ ...m, training: min }).int).toBeCloseTo(effectiveStats(m).int * 1.05);
    expect(effectiveStats({ ...m, training: min }).atk).toBe(effectiveStats(m).atk);
  });

  it('só o Mago soma as horas de Biblioteca', () => {
    for (const heroClass of ['mago', 'guerreiro'] as const) {
      const h = hero(8, { heroClass, energy: 100, satiety: 100, task: { building: 'library', startedAt: T0, endsAt: T0 + 3_600_000, processedUntil: T0 } });
      const s = { ...createInitialState(T0), heroes: [h], lastTickAt: T0 };
      const after = advanceTime(s, T0 + 3_600_000).state.heroes[0];
      expect(after.training).toBeUndefined();
      if (heroClass === 'mago') expect(techniqueMinutes(after)).toBeGreaterThan(30);
      else expect(techniqueMinutes(after)).toBe(0);
    }
  });
});

describe('V9 G: falas', () => {
  it('30 frases, sempre a mesma para o mesmo herói', () => {
    const all = Object.values(SUMMON_QUOTES).flat();
    expect(new Set(all).size).toBe(30);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const h = { id: `x${i}`, heroClass: CLASSES[i % 5] };
      expect(summonQuote(h)).toBe(summonQuote({ ...h }));
      expect(SUMMON_QUOTES[h.heroClass]).toContain(summonQuote(h));
      seen.add(summonQuote(h));
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('tutorial: os mesmos 7 passos, a subida protegida e o comentário da arma', () => {
    expect(TUTORIAL_STEPS).toEqual(['lobby', 'invocacao', 'treino', 'cozinha', 'grade', 'andar1', 'fim']);
    const s = startTutorial(createInitialState(T0));
    const climb = { ...s, tutorial: { ...s.tutorial, step: 'andar1' as const } };
    expect(guidedClimb(climb, 1)).toBe(true);
    expect(guidedClimb(climb, 2)).toBe(false);
    expect(stepText('grade', 'Espada Enferrujada')).toMatch(/^Veio com uma Espada Enferrujada\? Lixo, mas corta\. Abra a Torre/);
    expect(stepText('grade', 'Aurora Prismática')).toMatch(/^Abra a Torre/);
    expect(stepText('lobby', 'Espada Enferrujada')).toContain('sua Ilha');
  });
});
