import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { POTENTIAL, POTENTIAL_RANKS } from '../data/potential';
import { simulateBattle } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bondKey } from './bonds';
import { prepareSummon } from './gacha';
import { effectiveStats, gainHeroXp, generateHero, heroLevelCap, heroXpToNext } from './heroes';
import { homeWorldOf, potentialKnown, recoverMemory, rollPotential } from './potential';
import { ascend, promoteError, readyToPromote } from './promotion';
import { hashString, mulberry32 } from './rng';
import { AWAKEN_BONUS, affectSanity, changeSanity, expireMarks, sanityCrisis, sanityState, useElixir } from './sanity';
import { advanceTime } from './simulation';
import { createInitialState, normalizeState } from './state';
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
      const { potential, potentialRevealed, homeWorld, memories, hiddenPassives, sanity: _s, ...rest } = generateHero(rng, ((i % 7) + 1) as 1, new Set(), 1000);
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
