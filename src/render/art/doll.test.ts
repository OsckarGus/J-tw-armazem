import { describe, expect, it } from 'vitest';
import { BOSSES, MONSTERS, type BossKind, type MonsterKind } from '../../data/monsters';
import { HERO_CLASSES } from '../../data/heroData';
import { generateHero } from '../../game/heroes';
import { mulberry32 } from '../../game/rng';
import type { Hero } from '../../types';
import { dollOf } from './doll/doll';
import { MOODS } from './doll/head';
import { POSES, SLEEPING, blinking, poseOf } from './doll/poses';
import { BONES, LIMITS, blend, dimsOf, solve, type Limb, type Pose } from './doll/skeleton';
import { lookOf } from './look';
import { FOE_KINDS, foeOf } from './monsters/foes';
import { shelfPack } from './sheet';

const rng = mulberry32(5);
const people: Hero[] = Array.from({ length: 60 }, (_, i) => ({ ...generateHero(rng, ((i % 7) + 1) as Hero['rarity'], new Set(), 0), id: `b${i}` }));
const within = (v: number, [lo, hi]: [number, number]) => v >= lo - 1e-6 && v <= hi + 1e-6;
const limbOk = (l: Limb, lim: [number, number][]) => l.every((v, i) => within(v, lim[i]));
const sane = (p: Pose) => within(p.hip, LIMITS.hip) && within(p.torso, LIMITS.torso) && within(p.head, LIMITS.head) && within(p.sway, LIMITS.sway)
  && limbOk(p.armN, LIMITS.arm) && limbOk(p.armF, LIMITS.arm) && limbOk(p.legN, LIMITS.leg) && limbOk(p.legF, LIMITS.leg);

describe('V10 C: esqueleto e poses', () => {
  const d = dimsOf(lookOf(people[0]), 'normal');
  it('toda pose tem todos os ossos, no limite, em qualquer instante e classe', () => {
    for (const id of POSES) for (const cls of HERO_CLASSES) for (let i = 0; i <= 24; i++) {
      const p = poseOf(id, { t: i * 0.17, k: i / 24, cls });
      if (!sane(p)) throw new Error(`${id} de ${cls} em ${i}: ${JSON.stringify(p)}`);
      const j = solve(d, p);
      for (const b of BONES) if (![j[b]?.x, j[b]?.y, j[b]?.r].every(Number.isFinite)) throw new Error(`${id}: osso ${b}`);
    }
  });
  it('quem dorme está de olhos fechados', () => {
    for (const id of SLEEPING) for (let t = 0; t < 6; t += 0.3) expect(poseOf(id, { t }).eyes).toBe('fechados');
  });
  it('o pé de quem está em pé encosta no chão, e ninguém afunda', () => {
    for (const id of POSES) {
      const j = solve(d, { ...poseOf(id, { t: 0.4, k: 0.5 }), lift: 0 });
      for (const b of ['footN', 'footF'] as const) expect(j[b].y).toBeLessThanOrEqual(1e-6);
    }
    const stand = solve(d, poseOf('parado', { t: 0 }));
    expect(Math.max(stand.footN.y, stand.footF.y)).toBeCloseTo(-d.foot, 0);
  });
  it('a mesma hora dá o mesmo esqueleto; a troca de pose passa pelo meio', () => {
    expect(poseOf('andar', { t: 1.3 })).toEqual(poseOf('andar', { t: 1.3 }));
    const a = poseOf('parado', { t: 0 });
    const b = poseOf('sentar_banco', { t: 0 });
    expect(blend(a, b, 1)).toEqual(b);
    expect(blend(a, b, 0.5).legN[0]).toBeCloseTo((a.legN[0] + b.legN[0]) / 2);
  });
  it('cada um pisca no seu intervalo', () => {
    expect([blinking(0.05, 3), blinking(1, 3), blinking(3.05, 3)]).toEqual([true, false, true]);
  });
});

describe('V10 C: Mini e Normal', () => {
  it('saem da mesma aparência, com ~2,5 e ~6 cabeças', () => {
    for (const h of people) {
      const look = lookOf(h);
      const mini = dollOf(look, 'mini');
      const normal = dollOf(look, 'normal');
      expect(mini.look).toBe(normal.look);
      expect(mini.parts.map((p) => p.id)).toEqual(normal.parts.map((p) => p.id));
      const heads = (x: typeof mini) => x.tall / (100 * x.dims.head);
      expect(heads(mini)).toBeGreaterThan(2.2);
      expect(heads(mini)).toBeLessThan(2.7);
      expect(heads(normal)).toBeGreaterThan(5.3);
      expect(heads(normal)).toBeLessThan(6.5);
    }
  });
  it('tem todas as peças do corpo e um rosto por expressão', () => {
    const doll = dollOf(lookOf(people[0]), 'mini');
    for (const id of ['cabeca', 'cabelo', 'cabelo_tras', 'tronco', 'bracoN', 'bracoF', 'antebracoN', 'antebracoF', 'maoN', 'maoF', 'coxaN', 'coxaF', 'canelaN', 'canelaF', 'peN', 'peF']) expect(doll.parts.some((p) => p.id === id)).toBe(true);
    expect(MOODS).toHaveLength(8);
    for (const p of doll.parts) expect(BONES).toContain(p.bone);
  });
  it('homem e mulher têm contornos diferentes', () => {
    const avg = (sex: string, pick: (d: ReturnType<typeof dimsOf>) => number) => {
      const list = people.map(lookOf).filter((l) => l.sex === sex).map((l) => pick(dimsOf(l, 'normal')));
      return list.reduce((a, b) => a + b, 0) / list.length;
    };
    expect(avg('masculino', (d) => d.shoulder / d.hip)).toBeGreaterThan(avg('feminino', (d) => d.shoulder / d.hip) * 1.3);
    expect(avg('feminino', (d) => d.hip / d.waist)).toBeGreaterThan(avg('masculino', (d) => d.hip / d.waist) * 1.15);
  });
});

describe('V10 C: monstros e chefes', () => {
  it('todos os monstros e chefes do jogo têm corpo novo', () => {
    expect([...FOE_KINDS].sort()).toEqual([...Object.keys(MONSTERS), ...Object.keys(BOSSES)].sort());
  });
  it('toda peça tem osso em toda ação', () => {
    for (const kind of FOE_KINDS) {
      const f = foeOf(kind);
      for (const act of ['parado', 'andar', 'guarda', 'atacar', 'conjurar', 'ferido', 'cair'] as const) for (const k of [0, 0.4, 1]) {
        const j = f.joints(act, 1.1, k);
        for (const p of f.puppet.parts) if (!j[p.bone] || !Number.isFinite(j[p.bone].x + j[p.bone].y + j[p.bone].r)) throw new Error(`${kind} ${act}: ${p.id} sem ${p.bone}`);
      }
    }
  });
  it('a cor muda com o bioma nos comuns e não nos chefes de capítulo', () => {
    const keys = (k: MonsterKind | BossKind) => new Set(Array.from({ length: 20 }, (_, i) => foeOf(k, i).puppet.key)).size;
    expect(keys('slime')).toBe(20);
    expect(keys('goblin')).toBe(20);
    expect(keys('vane')).toBe(1);
  });
});

it('V10 C: as peças da folha não se sobrepõem', () => {
  const r = mulberry32(3);
  const sizes = Array.from({ length: 30 }, () => ({ w: 20 + r() * 150, h: 20 + r() * 150 }));
  const { at, w, h } = shelfPack(sizes, 600);
  sizes.forEach((a, i) => {
    expect(at[i].x + a.w).toBeLessThanOrEqual(w);
    expect(at[i].y + a.h).toBeLessThanOrEqual(h);
    sizes.slice(i + 1).forEach((b, n) => {
      const q = at[i + 1 + n];
      expect(at[i].x + a.w <= q.x || q.x + b.w <= at[i].x || at[i].y + a.h <= q.y || q.y + b.h <= at[i].y).toBe(true);
    });
  });
});
