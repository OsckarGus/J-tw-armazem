import { describe, expect, it } from 'vitest';
import type { GameState, Hero } from '../types';
import { HERO_CLASSES } from '../data/heroData';
import { heroTitles } from '../data/titles';
import { bootState } from './boot';
import { prepareSummon } from './gacha';
import { generateHero, summonQuote } from './heroes';
import { killHeroes } from './death';
import { mulberry32 } from './rng';
import { classFor, nounFor, sexOf, stampSex, voiceFor } from './sex';
import { createInitialState, normalizeState } from './state';

const NOW = new Date(2026, 5, 10, 12).getTime();
const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(300 + i), 3, new Set(), NOW), id: `h${i}`, ...over });

describe('V10 B: sexo dos heróis', () => {
  it('metade e metade, e só depende do id', () => {
    let f = 0;
    for (let i = 0; i < 10_000; i++) if (sexOf(`id-${i}`) === 'feminino') f++;
    expect(f).toBeGreaterThan(4800);
    expect(f).toBeLessThan(5200);
    expect(sexOf('abc')).toBe(sexOf('abc'));
  });
  it('quem é invocado já chega com o sexo gravado, sem mexer no sorteio', () => {
    const s = { ...createInitialState(NOW), inventory: { ...createInitialState(NOW).inventory, pergaminho: 5 }, currency: { gold: 99999, gems: 9999 } };
    const h = prepareSummon(s, 'gold', mulberry32(5), NOW)!;
    expect(h.sex).toBe(sexOf(h.id));
  });
  it('a migração grava o sexo nos vivos e no Memorial e não muda mais nada', () => {
    const base = createInitialState(NOW);
    const heroes = [0, 1, 2, 3].map((i) => hero(i));
    const memorial = [{ heroId: 'm1', name: 'Caído', level: 3, rarity: 2 as const, heroClass: 'mago' as const, appearance: heroes[0].appearance, traits: heroes[0].traits, floor: 4, diedAt: 5 }];
    const raw = { ...base, version: 10, heroes, memorial } as GameState;
    const loaded = normalizeState(JSON.parse(JSON.stringify(raw)), NOW);
    const s = stampSex(loaded);
    expect(s.heroes).toEqual(loaded.heroes.map((h) => ({ ...h, sex: sexOf(h.id) })));
    expect(s.memorial).toEqual([{ ...memorial[0], sex: sexOf('m1') }]);
    expect(stampSex(s)).toBe(s);
    expect(bootState(JSON.parse(JSON.stringify(raw)), NOW).heroes.map((h) => h.sex)).toEqual(heroes.map((h) => sexOf(h.id)));
  });
  it('o Memorial guarda o sexo de quem cai', () => {
    const s = stampSex({ ...createInitialState(NOW), heroes: [hero(1)] });
    expect(killHeroes(s, ['h1'], { floor: 2 }, NOW).memorial[0].sex).toBe(s.heroes[0].sex);
  });
});

describe('V10 B: concordância', () => {
  it('classes e títulos', () => {
    expect(HERO_CLASSES.map((c) => classFor('feminino', c)).sort()).toEqual(['Arqueira', 'Assassina', 'Escudeira', 'Guerreira', 'Maga']);
    expect(HERO_CLASSES.map((c) => classFor('masculino', c)).sort()).toEqual(['Arqueiro', 'Assassino', 'Escudeiro', 'Guerreiro', 'Mago']);
    const names = (sex: Hero['sex']) => heroTitles({ id: 'x', sex, homeWorld: 'reino_caido' }).map((t) => t.name);
    expect(names('feminino')).toEqual(['Desafiante da Morte', 'Caçadora de Chefes', 'Inquebrável', 'Veterana', 'Batizada em Sangue', 'Marcada pelo Portal', 'Salvadora do Reino Caído']);
    expect(names('masculino')).toContain('Caçador de Chefes');
  });
  it('palavras e expressões', () => {
    for (const [m, f] of [['o novo Capitão', 'a nova Capitã'], ['Morto', 'Morta'], ['exaustos', 'exaustas'], ['desarmado', 'desarmada'], ['espião', 'espiã'], ['designado', 'designada']]) {
      expect([nounFor('masculino', m), nounFor('feminino', m)]).toEqual([m, f]);
    }
  });
  it('a fala pronta sai certa para os dois', () => {
    const line = 'Interessante. Fui desmontado e montado de novo. Alguém anotou como?';
    expect(voiceFor('masculino', line)).toBe(line);
    expect(voiceFor('feminino', line)).toBe('Interessante. Fui desmontada e montada de novo. Alguém anotou como?');
    for (let i = 0; i < 200; i++) expect(summonQuote({ id: `q${i}`, heroClass: 'mago', sex: 'feminino' })).not.toMatch(/desmontado|montado/);
  });
});
