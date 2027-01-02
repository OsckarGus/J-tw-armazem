import { describe, expect, it } from 'vitest';
import { generateHero } from '../../game/heroes';
import { mulberry32 } from '../../game/rng';
import type { Hero } from '../../types';
import { HAIRS } from '../palette';
import { ArtCache, artKey, type ArtKey } from './artKey';
import { lookOf, partsKey } from './look';
import { ART_QUALITY, castingLights } from './quality';

describe('V10 A: chave e cache das texturas', () => {
  const base: ArtKey = { kind: 'boneco', hero: 'h1', sex: 'feminino', body: 'mini', pose: 'andar', frame: 2, expr: 'normal', gear: 'aco|couro', quality: 'alto', theme: 'livre', size: 2, extra: 'x' };
  it('qualquer coisa que mude o desenho muda a chave', () => {
    const other: Required<ArtKey> = { kind: 'monstro', hero: 'h2', sex: 'masculino', body: 'normal', pose: 'correr', frame: 3, expr: 'feliz', gear: 'runico|couro', quality: 'baixo', theme: 'niflheim', size: 1, extra: 'y' };
    const keys = (Object.keys(other) as (keyof ArtKey)[]).map((k) => artKey({ ...base, [k]: other[k] }));
    expect(new Set([artKey(base), ...keys]).size).toBe(keys.length + 1);
    expect(artKey({ ...base })).toBe(artKey(base));
  });
  it('textos com o separador não se confundem', () => {
    expect(artKey({ kind: 'a;b', hero: 'c' })).not.toBe(artKey({ kind: 'a', hero: 'b;c' }));
  });
  it('guarda os mais usados e solta os outros', () => {
    const gone: number[] = [];
    const c = new ArtCache<number>(2, (v) => gone.push(v));
    let made = 0;
    const get = (k: string) => c.get(k, () => ++made);
    get('a'); get('b'); get('a'); get('c');
    expect([made, gone, c.has('a'), c.has('b')]).toEqual([3, [2], true, false]);
    c.clear();
    expect([gone.length, c.size]).toEqual([3, 0]);
  });
});

describe('V10 A: qualidade gráfica', () => {
  const lights = [50, 10, 90, 30, 70].map((x) => ({ x, y: 0 }));
  it('cada nível liga e desliga o que promete', () => {
    const { ultra, alto, baixo } = ART_QUALITY;
    expect([ultra.resolution, alto.resolution, baixo.resolution]).toEqual([2, 1.5, 1]);
    expect([ultra.particles, alto.particles, baixo.particles]).toEqual([1, 0.5, 0]);
    expect([ultra.liveLight, alto.liveLight, baixo.liveLight]).toEqual([true, true, false]);
    expect([ultra.idle, alto.idle, baixo.idle]).toEqual(['completas', 'completas', 'essenciais']);
  });
  it('sombras: todas, as três mais próximas ou nenhuma', () => {
    expect(castingLights(ART_QUALITY.ultra, lights, 0, 0)).toHaveLength(5);
    expect(castingLights(ART_QUALITY.alto, lights, 0, 0).map((l) => l.x)).toEqual([10, 30, 50]);
    expect(castingLights(ART_QUALITY.baixo, lights, 0, 0)).toEqual([]);
  });
});

const NOW = 1_780_000_000_000;
/** Heróis de verdade, com ids diferentes, em toda classe e raridade. */
const crowd = (n: number): Hero[] => {
  const rng = mulberry32(77);
  return Array.from({ length: n }, (_, i) => ({ ...generateHero(rng, ((i % 7) + 1) as Hero['rarity'], new Set(), NOW), id: `gente-${i}` }));
};

describe('V10 B: aparência pelo sexo', () => {
  const people = crowd(10_000);
  const looks = people.map(lookOf);
  const of = (sex: string) => looks.filter((l) => l.sex === sex);
  it('mulher nunca tem pelo no rosto; homem tem em cerca de 35%', () => {
    expect(of('feminino').filter((l) => l.face.facial)).toEqual([]);
    const share = of('masculino').filter((l) => l.face.facial).length / of('masculino').length;
    expect(share).toBeGreaterThan(0.32);
    expect(share).toBeLessThan(0.38);
    expect(new Set(of('masculino').map((l) => l.face.facial))).toEqual(new Set([null, 'barba', 'cavanhaque', 'bigode', 'por_fazer']));
  });
  it('três portes de cada, com ombro, cintura, quadril e altura próprios', () => {
    expect(new Set(of('masculino').map((l) => l.build))).toEqual(new Set(['atletico', 'robusto', 'pesado']));
    expect(new Set(of('feminino').map((l) => l.build))).toEqual(new Set(['esguio', 'atletico', 'forte']));
    for (const l of looks) {
      const [lo, hi] = l.sex === 'masculino' ? [1, 1.08] : [0.92, 1];
      if (l.height < lo || l.height > hi) throw new Error(`altura de ${l.id}: ${l.height}`);
      if (l.sex === 'masculino' ? l.frame.hip >= l.frame.shoulder : l.frame.waist >= l.frame.hip - 0.15) throw new Error(`porte de ${l.id}`);
    }
  });
  it('Guerreiros e Escudeiros tendem aos portes maiores', () => {
    const light = (sex: string, bulky: boolean) => {
      const list = of(sex).filter((l) => ['guerreiro', 'escudeiro'].includes(l.cls) === bulky);
      return list.filter((l) => l.build === (sex === 'masculino' ? 'atletico' : 'esguio')).length / list.length;
    };
    for (const sex of ['masculino', 'feminino']) expect(light(sex, true)).toBeLessThan(light(sex, false) / 2);
  });
  it('cabelo: lista própria, com cortes dos dois lados, e a cor de sempre', () => {
    for (const cut of ['rabo', 'coque']) for (const sex of ['masculino', 'feminino']) expect(of(sex).some((l) => l.hair.cut === cut)).toBe(true);
    expect(of('feminino').some((l) => l.hair.cut === 'raspado')).toBe(false);
    expect(of('masculino').some((l) => l.hair.cut === 'tranca')).toBe(false);
    expect(looks.every((l, i) => l.hair.color === HAIRS[people[i].appearance.hairColor % HAIRS.length])).toBe(true);
  });
  it('só depende do herói', () => {
    const h = people[3];
    expect(lookOf(JSON.parse(JSON.stringify(h)))).toEqual(lookOf(h));
    expect(lookOf({ ...h, level: 40, energy: 3, name: 'Outro' } as Hero)).toEqual(lookOf(h));
  });
  it('de 2.000 heróis, no máximo 0,5% saem com as mesmas peças', () => {
    const keys = looks.slice(0, 2000).map(partsKey);
    expect(1 - new Set(keys).size / keys.length).toBeLessThanOrEqual(0.005);
  });
});
