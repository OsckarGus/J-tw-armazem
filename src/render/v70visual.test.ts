import { describe, expect, it } from 'vitest';
import { ALEMBICS, BOAT, BONFIRE, BUILDINGS, DOCK, MONUMENT_SLOTS } from '../game/islandMap';
import { MONUMENTS } from '../data/monuments';
import { trailColor } from './heroSprite';
import { Ground, groundAt, isWalkable } from './island/layout';
import { fairyPos } from './iso/fairy';
import { heightAt } from './iso/isoGrid';
import { ISO_CANVAS, worldToIso } from './iso/projection';

const inside = (x: number, y: number, up = 0) => {
  const p = worldToIso(x, y, heightAt(x, y));
  return p.sx >= 0 && p.sx <= ISO_CANVAS.w && p.sy - up >= 0 && p.sy <= ISO_CANVAS.h;
};

describe('ilha da V7', () => {
  it('há uma vaga na praça para cada Monumento, em terra firme, na tela e longe da fogueira', () => {
    expect(MONUMENT_SLOTS).toHaveLength(MONUMENTS.length);
    for (const s of MONUMENT_SLOTS) {
      expect(heightAt(s.x, s.y)).toBe(1);
      expect(inside(s.x, s.y, 30)).toBe(true);
      expect(Math.hypot(s.x - BONFIRE.x, s.y - BONFIRE.y)).toBeGreaterThan(12);
    }
    expect(new Set(MONUMENT_SLOTS.map((s) => `${s.x},${s.y}`)).size).toBe(MONUMENTS.length);
  });

  it('o Laboratório fica em terra, com porta e postos onde se pode andar', () => {
    const { door, slots } = BUILDINGS.alchemy;
    for (const p of [door, ...slots]) expect(isWalkable(p.x, p.y)).toBe(true);
    for (const a of ALEMBICS) expect(inside(a.x, a.y, 20)).toBe(true);
  });

  it('o barco boia na água, encostado no cais, e cabe na tela', () => {
    expect([Ground.Deep, Ground.Water]).toContain(groundAt(BOAT.x, Math.min(BOAT.y, 359)));
    expect(Math.abs(BOAT.x - DOCK.x)).toBeLessThan(20);
    expect(inside(DOCK.x, DOCK.y + DOCK.h)).toBe(true);
  });

  it('a Fada voa devagar e nunca sai da tela', () => {
    let prev = fairyPos(0);
    for (let t = 1 / 30; t < 120; t += 1 / 30) {
      const p = fairyPos(t);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(4);
      expect(p.x > 10 && p.x < ISO_CANVAS.w - 10 && p.y > 10 && p.y < ISO_CANVAS.h - 10).toBe(true);
      prev = p;
    }
  });
});

describe('arma Mítica', () => {
  it('tem rastro próprio, diferente da Lendária e da arma comum', () => {
    const gear = (quality?: 'lendaria' | 'mitica') => ({ weapon: 'aco', quality }) as never;
    const colors = [trailColor('guerreiro', gear('mitica')), trailColor('guerreiro', gear('lendaria')), trailColor('guerreiro')];
    expect(new Set(colors).size).toBe(3);
  });
});
