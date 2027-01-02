import { currentTheme, currentTone, inTheme } from './iso/themes';
import { rgb } from './iso/pix';
import { describe, expect, it } from 'vitest';
import { GROUND_BOTTOM, GROUND_TOP } from '../game/battle/engine';
import type { Light } from './lighting';
import { HeavyBlow, SLASH_TIME, Shake, Slashes } from './hd2d/fx';
import { castsFor } from './hd2d/light';
import { planeKey } from './hd2d/planes';
import { QUALITY } from './hd2d/quality';
import { PLANE_SPEED, VANISH, project, scaleAt, tiles } from './hd2d/scene';
import { cardKey } from './hd2d/summon';
import type { HeroClass, Rarity, ScarKind } from '../types';
import { generateHero } from '../game/heroes';
import { mulberry32 } from '../game/rng';
import { WEAPONS } from '../data/heroData';
import { expressionOf, type Expression } from './face/expression';
import { faceOf } from './face/traits';
import { startTier } from './face/weapons';
import { gearKey, gearOf } from './heroSprite';
import { buildHeroGrid } from './sprites/heroGrid';
import { buildPortraitGrid } from './sprites/portraitGrid';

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

describe('V9.0 E: rostos sem clones', () => {
  const look = { skin: 1, hairStyle: 0, hairColor: 2, outfit: 3, accent: 4 };
  const text = (g: string[][]) => g.map((r) => r.join('')).join('\n');
  const CLASSES = Object.keys(WEAPONS) as HeroClass[];
  const EXPR: Expression[] = ['normal', 'ferido', 'panico', 'determinado'];

  it('em 2.000 ids com a mesma aparência, no máximo 0,5% dos retratos se repete', () => {
    const count = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      const id = `heroi-${i}`;
      const f = faceOf(id);
      const key = `${text(buildPortraitGrid(look, 'guerreiro', { id }, 0))}|${f.iris}|${f.iris2}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    const clones = [...count.values()].filter((n) => n > 1).reduce((a, b) => a + b, 0);
    expect(clones).toBeLessThanOrEqual(10);
  });
  it('doze heróis do mesmo save têm retratos e corpos diferentes', () => {
    const rng = mulberry32(90);
    const heroes = Array.from({ length: 12 }, () => generateHero(rng, 3, new Set(), 0));
    expect(new Set(heroes.map((h) => text(buildPortraitGrid(h.appearance, h.heroClass, gearOf(h), 0)))).size).toBe(12);
  });
  it('as 4 expressões mudam o retrato e o corpo de todas as classes', () => {
    for (const cls of CLASSES) for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
      if (faceOf(id).wear === 'tapa_olho') continue;
      expect(new Set(EXPR.map((expr) => text(buildPortraitGrid(look, cls, { id, expr }, 0)))).size, `${cls} ${id}`).toBe(4);
      expect(new Set(EXPR.map((expr) => text(buildHeroGrid(look, cls, { size: 'heroic', anim: 'idle', frame: 0, gear: { id, expr } })))).size, `${cls} ${id}`).toBe(4);
    }
  });
  it('a cicatriz de olho aparece na região do olho', () => {
    const eye = (scars: ScarKind[]) => buildPortraitGrid(look, 'guerreiro', { id: 'a' }, 0, scars).slice(18, 24).map((r) => r.slice(14, 34).join('')).join();
    expect((eye(['olho']).match(/q/g) ?? []).length).toBeGreaterThan((eye([]).match(/q/g) ?? []).length + 15);
  });
  it('o rosto só depende do id, e a heterocromia fica perto de 3%', () => {
    const a = generateHero(mulberry32(1), 1, new Set(), 0);
    const b = { ...generateHero(mulberry32(2), 7, new Set(), 0), id: a.id };
    expect(faceOf(a.id)).toEqual(faceOf(b.id));
    const n = Array.from({ length: 4000 }, (_, i) => faceOf(`x${i}`)).filter((f) => f.iris2 !== null);
    expect(n.length / 4000).toBeGreaterThan(0.015);
    expect(n.length / 4000).toBeLessThan(0.045);
    expect(n.every((f) => f.iris2 !== f.iris)).toBe(true);
  });
  it('Pânico vence a dor, que vence a determinação', () => {
    const h = { ...generateHero(mulberry32(3), 3, new Set(), 0), marks: [] };
    expect(expressionOf(h)).toBe('normal');
    expect(expressionOf(h, { resolve: true })).toBe('determinado');
    expect(expressionOf(h, { resolve: true, hp: 0.2 })).toBe('ferido');
    expect(expressionOf(h, { resolve: true, hp: 0.2, panic: true })).toBe('panico');
    expect(expressionOf({ ...h, marks: [{ kind: 'ferida', until: 100, from: 'x', at: 0 }] }, { now: 50 })).toBe('ferido');
  });
  it('cada arma inicial tem desenho próprio e a classe muda a silhueta', () => {
    for (const cls of CLASSES) {
      const tiers = WEAPONS[cls].map((_, tier) => text(buildHeroGrid(look, cls, { size: 'heroic', anim: 'idle', frame: 0, gear: { id: 'a', tier } })));
      expect(new Set(tiers).size, cls).toBe(7);
    }
    const shapes = CLASSES.map((cls) => text(buildHeroGrid(look, cls, { size: 'heroic', anim: 'idle', frame: 0, gear: { id: 'a', tier: 1 } })).replace(/[^.\n]/g, '#'));
    expect(new Set(shapes).size).toBe(5);
  });
  it('a arma inicial é reconhecida pelo nome, a forjada não', () => {
    const h = generateHero(mulberry32(4), 1, new Set(), 0);
    expect(startTier(h)).toBe(0);
    expect(startTier({ ...h, equipment: { ...h.equipment, weapon: { name: 'Espada de Aço', bonus: {}, style: 'aco' } } })).toBeUndefined();
  });
  it('a chave de cache leva id, expressão, arma, armadura, qualidade e cicatrizes', () => {
    const base = { id: 'a', expr: 'normal' as const, tier: 1 };
    const keys = [base, { ...base, id: 'b' }, { ...base, expr: 'ferido' as const }, { ...base, tier: 2 }, { ...base, weapon: 'aco' as const }, { ...base, armor: 'placas' as const }, { ...base, quality: 'lendaria' as const }, { ...base, scars: 'olho' }].map(gearKey);
    expect(new Set(keys).size).toBe(8);
  });
});

describe('F.3: temas da Ilha', () => {
  const light = (c: number) => ((c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255)) / 765;
  it('Livre não mexe em nada; Niflheim escurece pedra e madeira; El Dorado clareia', () => {
    for (const hex of ['#7d828c', '#dfe2ec', '#8f6032', '#4a4644']) {
      const c = rgb(hex);
      expect(inTheme('livre', () => currentTone()(c))).toBe(c);
      expect(light(inTheme('niflheim', () => currentTone()(c))), hex).toBeLessThan(light(c));
      expect(light(inTheme('niflheim', () => currentTone()(c))), hex).toBeLessThan(0.45);
      expect(light(inTheme('eldorado', () => currentTone()(c))), hex).toBeGreaterThan(light(c));
    }
  });

  it('o tema vale só durante o desenho, mesmo se ele falhar', () => {
    expect(() => inTheme('eldorado', () => { throw new Error('x'); })).toThrow();
    expect(currentTheme()).toBe('livre');
  });
});
