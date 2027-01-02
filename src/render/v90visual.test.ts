import { describe, expect, it } from 'vitest';
import { GROUND_BOTTOM, GROUND_TOP } from '../game/battle/engine';
import type { Light } from './lighting';
import { HeavyBlow, SLASH_TIME, Shake, Slashes } from './hd2d/fx';
import { castsFor } from './hd2d/light';
import { planeKey } from './hd2d/planes';
import { QUALITY } from './hd2d/quality';
import { PLANE_SPEED, VANISH, project, scaleAt, tiles } from './hd2d/scene';
import { cardKey } from './hd2d/summon';
import type { Rarity } from '../types';

describe('V9.0 D: câmera 2.5D', () => {
  it('quanto mais fundo, menor, mais alto e mais perto do centro', () => {
    let last = project(300, GROUND_TOP);
    for (let y = GROUND_TOP + 1; y <= GROUND_BOTTOM; y++) {
      const p = project(300, y);
      expect(p.y).toBeGreaterThan(last.y);
      expect(p.s).toBeGreaterThan(last.s);
      expect(Math.abs(p.x - VANISH.x)).toBeGreaterThan(Math.abs(last.x - VANISH.x));
      last = p;
    }
    expect(last.y).toBeLessThan(180);
  });
  it('mantém a ordem da esquerda para a direita e acompanha a câmera', () => {
    for (const y of [GROUND_TOP, 130, GROUND_BOTTOM]) {
      expect(project(100, y).x).toBeLessThan(project(101, y).x);
      expect(project(100, y, 40).x).toBeCloseTo(project(60, y).x);
      expect(project(100, y).s).toBeCloseTo(scaleAt(project(100, y).y));
    }
  });
  it('planos do fundo andam mais devagar que os da frente', () => {
    const order = [PLANE_SPEED.deep, PLANE_SPEED.colonnade, PLANE_SPEED.wall, 1, PLANE_SPEED.front];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
  });
  it('as faixas cobrem a tela inteira em qualquer câmera', () => {
    for (const cam of [-50, 0, 33.3, 900]) {
      const xs = [...tiles(cam, 0.38, 256)].map(([x]) => x);
      expect(xs[0]).toBeLessThanOrEqual(0);
      expect(xs[xs.length - 1] + 256).toBeGreaterThanOrEqual(320);
    }
  });
});

describe('V9.0 D: qualidade gráfica', () => {
  const lights: Light[] = [[40, 60], [120, 60], [200, 60], [260, 60]].map(([x, y]) => ({ x, y, r: 40, color: '#ffffff', intensity: 1 }));
  it('o Baixo desliga planos, sombras projetadas, partículas e luz viva', () => {
    const q = QUALITY.baixo;
    expect([q.planes, q.shadows, q.particles, q.liveLight]).toEqual([0, 0, 0, false]);
    expect(castsFor(150, 140, lights, q.shadows)).toEqual([]);
  });
  it('o Alto projeta 2 sombras e o Ultra, a de todas as luzes ao alcance', () => {
    expect(castsFor(150, 140, lights, QUALITY.alto.shadows)).toHaveLength(2);
    expect(castsFor(150, 140, lights, QUALITY.ultra.shadows)).toHaveLength(4);
    expect(QUALITY.alto.planes).toBe(2);
    expect(QUALITY.ultra.planes).toBe(3);
    expect(QUALITY.alto.particles).toBe(QUALITY.ultra.particles / 2);
  });
  it('a sombra foge da luz', () => {
    expect(castsFor(150, 140, [lights[0]], 1)[0].dx).toBeGreaterThan(0);
    expect(castsFor(150, 140, [lights[3]], 1)[0].dx).toBeLessThan(0);
  });
});

describe('V9.0 D: efeitos e cache', () => {
  it('o arco do golpe some em 150 ms', () => {
    const s = new Slashes();
    s.add(0, 0, 1, 20, '#fff');
    s.update(SLASH_TIME - 0.01);
    expect(s.list).toHaveLength(1);
    s.update(0.02);
    expect(s.list).toHaveLength(0);
    expect(SLASH_TIME).toBe(0.15);
  });
  it('a tela não treme com menos movimento', () => {
    const at = (calm: boolean) => { const s = new Shake(calm, 6); s.add(1); return Array.from({ length: 20 }, (_, i) => s.offset(i / 10)); };
    expect(at(true).every(([x, y]) => x === 0 && y === 0)).toBe(true);
    expect(at(false).some(([x, y]) => x !== 0 || y !== 0)).toBe(true);
  });
  it('golpe pesado é o dobro da média recente', () => {
    const h = new HeavyBlow();
    for (let i = 0; i < 10; i++) expect(h.hit(100)).toBe(false);
    expect(h.hit(260)).toBe(true);
  });
  it('as chaves de cache levam peça, bioma, variante e raridade da carta', () => {
    const keys = [planeKey('vao', 'minas', 0), planeKey('vao', 'minas', 1), planeKey('vao', 'trono', 0), planeKey('chao', 'minas')];
    expect(new Set(keys).size).toBe(keys.length);
    const cards = ([1, 2, 3, 4, 5, 6, 7] as Rarity[]).flatMap((r) => [cardKey('frente', r), cardKey('verso', r)]);
    expect(new Set(cards).size).toBe(14);
  });
});
