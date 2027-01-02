import { describe, expect, it } from 'vitest';
import { ArtCache, artKey, type ArtKey } from './artKey';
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
