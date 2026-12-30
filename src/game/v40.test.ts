import { describe, expect, it } from 'vitest';
import type { GameState, Hero } from '../types';
import { createInitialState } from './state';
import { generateHero } from './heroes';
import { mulberry32 } from './rng';
import { POWERS, powerCooldown, powerError, usePower } from './powers';
import { DEFENSE_MAP, simulateDefense } from './invasion/defense';
import * as islandMap from './islandMap';
import { BONFIRE, BRIDGES, BUILDINGS, HILL, ISLAND_H, ISLAND_W, PATHS, PORTAL, RIVER, bridgeRoute, crossesRiver, riverX, type Point } from './islandMap';
import { Ground, getIslandMap, groundAt, isWalkable, randomWalkPoint } from '../render/island/layout';
import { nightLevel } from '../render/island/nature';

const party = (n: number): Hero[] => {
  const rng = mulberry32(3);
  return Array.from({ length: n }, (_, i) => ({ ...generateHero(rng, 4, new Set(), 0), id: `h${i}`, energy: 50, satiety: 50 }));
};
const base = (n = 3, energy = 5): GameState => {
  const s = createInitialState();
  return { ...s, heroes: party(n), master: { ...s.master, energy } };
};

describe('ilha expandida', () => {
  const inside = (p: Point) => p.x > 0 && p.y > 0 && p.x < ISLAND_W && p.y < ISLAND_H;

  it('slots, fogueira, portal e pontes ficam no mapa e são caminháveis', () => {
    const spots: Point[] = [
      BONFIRE,
      { x: PORTAL.x, y: PORTAL.y + 14 },
      ...BRIDGES.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })),
      ...Object.values(BUILDINGS).flatMap((b) => [b.door, ...b.slots]),
    ];
    for (const p of spots) expect(inside(p) && groundAt(p.x, p.y) >= Ground.Sand && groundAt(p.x, p.y) !== Ground.River, `${p.x},${p.y}`).toBe(true);
    // o Campo de Treino é aberto por dentro, mas ninguém passeia nele: só vai quem tem tarefa
    for (const p of [...BRIDGES.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })), BONFIRE]) expect(isWalkable(p.x, p.y)).toBe(true);
    for (const id of ['library', 'kitchen', 'forge'] as const) for (const p of BUILDINGS[id].slots) expect(isWalkable(p.x, p.y), `${id} ${p.x},${p.y}`).toBe(true);
  });

  it('o rio não é caminhável, as pontes são, e os caminhos só cruzam por elas', () => {
    let river = 0;
    for (let y = RIVER[0].y + 6; y < 300; y += 4) {
      const x = riverX(y);
      if (BRIDGES.some((b) => y >= b.y - 2 && y <= b.y + b.h + 2)) continue;
      expect(groundAt(x, y), `rio em ${y}`).toBe(Ground.River);
      expect(isWalkable(x, y)).toBe(false);
      river++;
    }
    expect(river).toBeGreaterThan(30);
    expect(BRIDGES).toHaveLength(2);
    for (const path of PATHS) for (let i = 1; i < path.length; i++) expect(crossesRiver({ x: path[i - 1][0], y: path[i - 1][1] }, { x: path[i][0], y: path[i][1] })).toBe(false);
  });

  it('a rota entre as margens passa por uma ponte sem molhar o pé', () => {
    const rng = mulberry32(8);
    let crossed = 0;
    for (let i = 0; i < 300; i++) {
      const a = randomWalkPoint(rng);
      const b = randomWalkPoint(rng);
      const via = bridgeRoute(a, b);
      if (!via.length) continue;
      crossed++;
      if (via.length === 2) expect(crossesRiver(via[0], via[1])).toBe(false);
    }
    expect(crossed).toBeGreaterThan(20);
  });

  it('a Defesa usa as posições do mapa compartilhado e continua terminando', () => {
    expect(DEFENSE_MAP).toBe(islandMap.DEFENSE_MAP);
    for (const [id, p] of Object.entries(DEFENSE_MAP.buildings)) {
      const r = BUILDINGS[id as keyof typeof BUILDINGS].rect;
      expect(p).toEqual({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    }
    expect(DEFENSE_MAP.portal.x).toBe(PORTAL.x);
    for (let seed = 0; seed < 6; seed++) {
      const r = simulateDefense(party(4), { level: 5, buildings: ['training', 'library', 'kitchen', 'forge'] }, seed);
      expect(r.time).toBeLessThanOrEqual(181);
    }
  });

  it('decoração não cai no rio nem na colina; há lampiões', () => {
    const m = getIslandMap();
    expect(m.lamps.length).toBeGreaterThan(6);
    for (const p of [...m.trees, ...m.details, ...m.lamps]) {
      expect(groundAt(p.x, p.y)).not.toBe(Ground.River);
      expect(islandMap.inRect(HILL, p.x, p.y)).toBe(false);
    }
  });

  it('a noite cai entre 18h e 20h e termina às 7h', () => {
    expect([12, 7, 17.9].map(nightLevel)).toEqual([0, 0, 0]);
    expect([22, 0, 3, 20].map(nightLevel)).toEqual([1, 1, 1, 1]);
    expect(nightLevel(19)).toBeCloseTo(0.5);
  });
});

describe('poderes do Mestre', () => {
  it('Bênção cobra 1 de energia do Mestre e dá +40 ao alvo, até 100', () => {
    const s = usePower(base(), 'bencao', 'h1', 1000);
    expect(s.master.energy).toBe(4);
    expect(s.heroes.map((h) => h.energy)).toEqual([50, 90, 50]);
    const again = usePower(s, 'bencao', 'h1', 1001);
    expect(again.heroes[1].energy).toBe(100);
    expect(powerError(again, 'bencao', 'h1', 1002)).toContain('cheia');
    expect(usePower(again, 'bencao', 'h1', 1002)).toBe(again);
    expect(s.log.length).toBeGreaterThan(base().log.length);
  });

  it('Chuva alcança todos na ilha e respeita a recarga de 6 h', () => {
    const s = usePower(base(), 'chuva', null, 1000);
    expect(s.master.energy).toBe(3);
    expect(s.heroes.every((h) => h.energy === 65 && h.satiety === 60)).toBe(true);
    expect(powerCooldown(s, 'chuva', 1000)).toBe(POWERS.chuva.cooldownMs);
    expect(usePower(s, 'chuva', null, 2000)).toBe(s);
    expect(powerError(s, 'chuva', null, 2000)).toContain('recarga');
    expect(usePower(s, 'chuva', null, 1000 + POWERS.chuva.cooldownMs).master.energy).toBe(1);
  });

  it('quem está na Torre não recebe', () => {
    const s: GameState = { ...base(), expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'battle' } };
    expect(powerError(s, 'bencao', 'h0', 0)).toContain('Torre');
    expect(usePower(s, 'chuva', null, 0).heroes.map((h) => h.energy)).toEqual([50, 65, 65]);
  });

  it('sem energia do Mestre há erro e nada muda', () => {
    const s = base(2, 1);
    expect(powerError(s, 'chuva', null, 0)).toContain('Energia do Mestre');
    expect(usePower(s, 'chuva', null, 0)).toBe(s);
    expect(powerError(base(2, 0), 'bencao', 'h0', 0)).toContain('Energia do Mestre');
  });
});
