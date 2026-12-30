import type { BuildingId } from '../../types';
import { mulberry32 } from '../../game/rng';

export const ISLAND_W = 320;
export const ISLAND_H = 240;
/** Terreno em células de 2x2 px (coastline mais suave que tiles de 8 px). */
export const CELL = 2;
export const GW = ISLAND_W / CELL;
export const GH = ISLAND_H / CELL;

export const Ground = { Deep: 0, Water: 1, Sand: 2, Grass: 3, Dirt: 4 } as const;
export type Ground = (typeof Ground)[keyof typeof Ground];

export const BONFIRE = { x: 160, y: 130 };
export const PORTAL = { x: 160, y: 40 };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const BUILDINGS: Record<BuildingId, { rect: Rect; door: { x: number; y: number }; slots: { x: number; y: number }[] }> = {
  training: {
    rect: { x: 40, y: 104, w: 60, h: 40 },
    door: { x: 100, y: 128 },
    slots: [
      { x: 52, y: 122 }, { x: 72, y: 122 }, { x: 92, y: 122 },
      { x: 52, y: 140 }, { x: 72, y: 140 }, { x: 92, y: 140 },
    ],
  },
  library: {
    rect: { x: 226, y: 92, w: 44, h: 36 },
    door: { x: 248, y: 132 },
    slots: [
      { x: 234, y: 140 }, { x: 246, y: 140 }, { x: 258, y: 140 },
      { x: 234, y: 151 }, { x: 246, y: 151 }, { x: 258, y: 151 },
    ],
  },
  kitchen: {
    rect: { x: 140, y: 178, w: 40, h: 28 },
    door: { x: 160, y: 176 },
    slots: [
      { x: 136, y: 172 }, { x: 184, y: 172 }, { x: 128, y: 184 },
      { x: 192, y: 184 }, { x: 144, y: 168 }, { x: 176, y: 168 },
    ],
  },
  // V2.2: aparece após o chefe do Andar 5. Antes disso o terreno mostra só a fundação.
  forge: {
    rect: { x: 214, y: 158, w: 38, h: 24 },
    door: { x: 210, y: 178 },
    slots: [
      { x: 204, y: 190 }, { x: 222, y: 192 }, { x: 236, y: 192 },
      { x: 196, y: 182 }, { x: 250, y: 190 }, { x: 212, y: 196 },
    ],
  },
};

/** Bigorna da Forja (faíscas quando alguém trabalha). */
export const ANVIL = { x: 214, y: 186 };

/** Ponto de mexer a panela (fora da cabana). */
export const CAULDRON = { x: 160, y: 170 };
/** Bonecos de treino dentro do campo. */
export const DUMMIES = [{ x: 60, y: 120 }, { x: 80, y: 120 }, { x: 100, y: 120 }, { x: 60, y: 138 }, { x: 80, y: 138 }, { x: 100, y: 138 }];

export const inRect = (r: Rect, x: number, y: number, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

// ------------------------------------------------------------ geração do mapa

function valueNoise(seed: number) {
  const rng = mulberry32(seed);
  const N = 16;
  const grid = Array.from({ length: N * N }, () => rng());
  const at = (x: number, y: number) => grid[((y % N) + N) % N * N + (((x % N) + N) % N)];
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Caminhos de terra: da fogueira até portal e prédios. */
export const PATHS: [number, number][][] = [
  [[BONFIRE.x, BONFIRE.y], [158, 96], [161, 66], [PORTAL.x, PORTAL.y + 12]],
  [[BONFIRE.x, BONFIRE.y], [130, 128], [104, 127]],
  [[BONFIRE.x, BONFIRE.y], [196, 134], [226, 136], [248, 134]],
  [[BONFIRE.x, BONFIRE.y], [161, 156], [160, 176]],
  [[BONFIRE.x, BONFIRE.y], [184, 150], [206, 176]],
];

export interface IslandMap {
  ground: Uint8Array;
  /** Distância (em células) da água até a terra mais próxima, para ondas. */
  shoreDist: Uint8Array;
  trees: { x: number; y: number; kind: number }[];
  rocks: { x: number; y: number }[];
  flowers: { x: number; y: number; c: number }[];
}

let cached: IslandMap | null = null;

export function getIslandMap(): IslandMap {
  if (cached) return cached;
  const n1 = valueNoise(7);
  const n2 = valueNoise(99);
  const ground = new Uint8Array(GW * GH);
  const cx = ISLAND_W / 2;
  const cy = 124;
  const rx = 142;
  const ry = 104;

  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const x = gx * CELL + 1;
      const y = gy * CELL + 1;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      const noise = (n1(x / 28, y / 28) - 0.5) * 0.22 + (n2(x / 9, y / 9) - 0.5) * 0.06;
      const v = d + noise;
      let g: Ground = v < 0.88 ? Ground.Grass : v < 1 ? Ground.Sand : v < 1.1 ? Ground.Water : Ground.Deep;
      if (g === Ground.Grass) {
        for (const path of PATHS) {
          for (let i = 0; i < path.length - 1; i++) {
            const w = 3 + (n2(x / 6, y / 6) - 0.5) * 2;
            if (distToSegment(x, y, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]) < w) g = Ground.Dirt;
          }
        }
        if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 16) g = Ground.Dirt;
      }
      ground[gy * GW + gx] = g;
    }
  }

  // BFS de distância da costa para as ondas.
  const shoreDist = new Uint8Array(GW * GH).fill(255);
  const q: number[] = [];
  for (let i = 0; i < ground.length; i++) if (ground[i] >= Ground.Sand) {
    shoreDist[i] = 0;
    q.push(i);
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    const d = shoreDist[i];
    if (d >= 40) continue;
    const x = i % GW;
    const y = (i / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (shoreDist[j] > d + 1) {
        shoreDist[j] = d + 1;
        q.push(j);
      }
    }
  }

  const rng = mulberry32(2024);
  const blocked = (x: number, y: number, pad: number) =>
    Object.values(BUILDINGS).some((b) => inRect(b.rect, x, y, pad + 10)) ||
    Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 30 ||
    Math.hypot(x - PORTAL.x, y - PORTAL.y) < 30;
  const groundAt = (x: number, y: number) => ground[Math.floor(y / CELL) * GW + Math.floor(x / CELL)] ?? Ground.Deep;
  const trees: IslandMap['trees'] = [];
  for (let i = 0; i < 400 && trees.length < 38; i++) {
    const x = 20 + rng() * 280;
    const y = 20 + rng() * 210;
    if (groundAt(x, y) !== Ground.Grass || groundAt(x, y + 6) !== Ground.Grass || blocked(x, y, 4)) continue;
    // mais árvores longe do centro
    if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 60 && rng() < 0.8) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 14)) continue;
    let nearPath = false;
    for (const path of PATHS) for (let k = 0; k < path.length - 1; k++) if (distToSegment(x, y, path[k][0], path[k][1], path[k + 1][0], path[k + 1][1]) < 9) nearPath = true;
    if (nearPath) continue;
    trees.push({ x: Math.round(x), y: Math.round(y), kind: Math.floor(rng() * 3) });
  }
  const rocks: IslandMap['rocks'] = [];
  for (let i = 0; i < 200 && rocks.length < 10; i++) {
    const x = 20 + rng() * 280;
    const y = 20 + rng() * 210;
    if (groundAt(x, y) === Ground.Sand || (groundAt(x, y) === Ground.Grass && rng() < 0.3)) {
      if (!blocked(x, y, 0)) rocks.push({ x: Math.round(x), y: Math.round(y) });
    }
  }
  const flowers: IslandMap['flowers'] = [];
  for (let i = 0; i < 600 && flowers.length < 70; i++) {
    const x = 20 + rng() * 280;
    const y = 20 + rng() * 210;
    if (groundAt(x, y) === Ground.Grass && !blocked(x, y, -6)) flowers.push({ x: Math.round(x), y: Math.round(y), c: Math.floor(rng() * 4) });
  }

  cached = { ground, shoreDist, trees, rocks, flowers };
  return cached;
}

export function groundAt(x: number, y: number): Ground {
  const m = getIslandMap();
  const gx = Math.floor(x / CELL);
  const gy = Math.floor(y / CELL);
  if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return Ground.Deep;
  return m.ground[gy * GW + gx] as Ground;
}

export const isWalkable = (x: number, y: number) =>
  groundAt(x, y) >= Ground.Sand && !Object.values(BUILDINGS).some((b) => inRect(b.rect, x, y, -2) && b !== BUILDINGS.training);

export function randomWalkPoint(rand: () => number = Math.random): { x: number; y: number } {
  const m = getIslandMap();
  for (let i = 0; i < 60; i++) {
    const x = 30 + rand() * 260;
    const y = 50 + rand() * 170;
    if (!isWalkable(x, y) || groundAt(x, y) === Ground.Sand && rand() < 0.6) continue;
    if (m.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 8)) continue;
    if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 12) continue;
    return { x, y };
  }
  return { x: BONFIRE.x + 24, y: BONFIRE.y + 8 };
}
