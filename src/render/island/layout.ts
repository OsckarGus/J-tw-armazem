import { HOME_LAYOUT, type IslandLayout } from '../../game/islandLayout';
import { mulberry32 } from '../../game/rng';
import { BONFIRE, BRIDGES, BUILDINGS, HILL, ISLAND_H, ISLAND_W, MONUMENT_SLOTS, PATHS, PLAZA, PORTAL, RIVER_HALF, RIVER, inRect, nearSector, onBridge, riverX, type Point } from '../../game/islandMap';

export * from '../../game/islandMap';

/** Terreno em células de 2x2 px (coastline mais suave que tiles de 8 px). */
export const CELL = 2;
export const GW = ISLAND_W / CELL;
export const GH = ISLAND_H / CELL;

export const Ground = { Deep: 0, Water: 1, Sand: 2, Grass: 3, Dirt: 4, River: 5, Bridge: 6 } as const;
export type Ground = (typeof Ground)[keyof typeof Ground];
/** Terra firme (rio e mar ficam de fora; ponte conta). */
export const isLand = (g: number) => g >= Ground.Sand && g !== Ground.River;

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

export interface IslandMap {
  ground: Uint8Array;
  /** Distância (em células) da água até a terra mais próxima, para ondas. */
  shoreDist: Uint8Array;
  trees: { x: number; y: number; kind: number }[];
  rocks: { x: number; y: number }[];
  flowers: { x: number; y: number; c: number }[];
  /** Detalhes baixos do chão, pintados no terreno. */
  details: { x: number; y: number; kind: 'boulder' | 'bush' | 'mushroom' | 'stump' }[];
  /** Lampiões ao longo dos caminhos (acendem à noite). */
  lamps: { x: number; y: number }[];
}

let cached: IslandMap | null = null;

export function getIslandMap(): IslandMap {
  if (cached) return cached;
  const n1 = valueNoise(7);
  const n2 = valueNoise(99);
  const ground = new Uint8Array(GW * GH);
  const cx = ISLAND_W / 2;
  const cy = ISLAND_H * 0.517;
  const rx = ISLAND_W * 0.444;
  const ry = ISLAND_H * 0.433;

  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const x = gx * CELL + 1;
      const y = gy * CELL + 1;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      const noise = (n1(x / 42, y / 42) - 0.5) * 0.22 + (n2(x / 9, y / 9) - 0.5) * 0.06;
      const v = d + noise;
      let g: Ground = v < 0.88 ? Ground.Grass : v < 1 ? Ground.Sand : v < 1.1 ? Ground.Water : Ground.Deep;
      if (g === Ground.Grass) {
        for (const path of PATHS) {
          for (let i = 0; i < path.length - 1; i++) {
            const w = 3 + (n2(x / 6, y / 6) - 0.5) * 2;
            if (distToSegment(x, y, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]) < w) g = Ground.Dirt;
          }
        }
        if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 18) g = Ground.Dirt;
      }
      if (g >= Ground.Sand && y >= RIVER[0].y) {
        // o leito alarga aos poucos até a foz
        const half = RIVER_HALF - 1 + (n2(x / 7, y / 7) - 0.5) * 2 + Math.max(0, (y - 300) / 14);
        if (onBridge(x, y)) g = Ground.Bridge;
        else if (Math.abs(x - riverX(y)) < half) g = Ground.River;
      }
      ground[gy * GW + gx] = g;
    }
  }

  // BFS de distância da costa para as ondas.
  const shoreDist = new Uint8Array(GW * GH).fill(255);
  const q: number[] = [];
  for (let i = 0; i < ground.length; i++) if (isLand(ground[i])) {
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
    Math.hypot(x - PORTAL.x, y - PORTAL.y) < 30 ||
    Object.values(BUILDINGS).some((b) => b.slots.some((p) => Math.hypot(x - p.x, y - p.y) < 13)) ||
    inRect(HILL, x, y, pad + 6) ||
    nearSector(x, y, pad + 3) ||
    (y > RIVER[0].y - 10 && Math.abs(x - riverX(y)) < RIVER_HALF + 8) ||
    BRIDGES.some((b) => inRect(b, x, y, 10));
  const groundAt = (x: number, y: number) => ground[Math.floor(y / CELL) * GW + Math.floor(x / CELL)] ?? Ground.Deep;
  /** Ponto ao acaso dentro das margens do mapa. */
  const spot = () => ({ x: ISLAND_W * (0.06 + rng() * 0.88), y: ISLAND_H * (0.08 + rng() * 0.88) });
  const nearPaths = (x: number, y: number, pad: number) =>
    PATHS.some((path) => path.some((p, k) => k > 0 && distToSegment(x, y, path[k - 1][0], path[k - 1][1], p[0], p[1]) < pad));
  const trees: IslandMap['trees'] = [];
  for (let i = 0; i < 1200 && trees.length < 74; i++) {
    const { x, y } = spot();
    if (groundAt(x, y) !== Ground.Grass || groundAt(x, y + 6) !== Ground.Grass || blocked(x, y, 4)) continue;
    // mais árvores longe do centro
    if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 80 && rng() < 0.85) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 14)) continue;
    if (nearPaths(x, y, 10)) continue;
    trees.push({ x: Math.round(x), y: Math.round(y), kind: Math.floor(rng() * 3) });
  }
  const rocks: IslandMap['rocks'] = [];
  for (let i = 0; i < 400 && rocks.length < 16; i++) {
    const { x, y } = spot();
    if (groundAt(x, y) === Ground.Sand && !blocked(x, y, 0)) rocks.push({ x: Math.round(x), y: Math.round(y) });
  }
  // flores em canteiros: cada centro espalha um punhado da mesma cor
  const flowers: IslandMap['flowers'] = [];
  for (let i = 0; i < 200 && flowers.length < 190; i++) {
    const { x, y } = spot();
    if (groundAt(x, y) !== Ground.Grass || blocked(x, y, 0) || nearPaths(x, y, 8)) continue;
    const c = Math.floor(rng() * 4);
    for (let k = 0; k < 7; k++) {
      const fx = Math.round(x + (rng() - 0.5) * 16);
      const fy = Math.round(y + (rng() - 0.5) * 10);
      if (groundAt(fx, fy) === Ground.Grass && !nearPaths(fx, fy, 5)) flowers.push({ x: fx, y: fy, c: rng() < 0.85 ? c : (c + 1) % 4 });
    }
  }
  const details: IslandMap['details'] = [];
  const plan = { boulder: 12, bush: 24, mushroom: 16, stump: 9 } as const;
  for (const kind of Object.keys(plan) as (keyof typeof plan)[]) {
    let n = 0;
    for (let i = 0; i < 500 && n < plan[kind]; i++) {
      const { x, y } = spot();
      if (groundAt(x, y) !== Ground.Grass || groundAt(x, y + 5) !== Ground.Grass || blocked(x, y, 2) || nearPaths(x, y, 12)) continue;
      // cogumelos só na sombra das árvores; o resto, longe delas
      const tree = Math.min(...trees.map((t) => Math.hypot(t.x - x, t.y - y)));
      if (kind === 'mushroom' ? tree > 14 || tree < 6 : tree < 12) continue;
      if (details.some((d) => Math.hypot(d.x - x, d.y - y) < 12)) continue;
      details.push({ x: Math.round(x), y: Math.round(y), kind });
      n++;
    }
  }
  const lamps: IslandMap['lamps'] = [];
  for (const path of PATHS) {
    let walked = 26;
    for (let k = 1; k < path.length; k++) {
      const [ax, ay] = path[k - 1];
      const [bx, by] = path[k];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 0; d < len; d++, walked++) {
        if (walked % 44) continue;
        // alterna o lado do caminho
        const side = lamps.length % 2 ? 9 : -9;
        const x = Math.round(ax + ((bx - ax) * d) / len - ((by - ay) / len) * side);
        const y = Math.round(ay + ((by - ay) * d) / len + ((bx - ax) / len) * side);
        if (!isLand(groundAt(x, y)) || Object.values(BUILDINGS).some((b) => inRect(b.rect, x, y, 6)) || Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 26) continue;
        if (BRIDGES.some((b) => inRect(b, x, y, 3)) || Math.abs(x - riverX(y)) < RIVER_HALF + 3 || lamps.some((l) => Math.hypot(l.x - x, l.y - y) < 26)) continue;
        lamps.push({ x, y });
      }
    }
  }

  // praça e Monumentos ficam livres, sem mexer no sorteio do resto da ilha
  const clear = (p: Point) => Math.hypot(p.x - PLAZA.x, p.y - PLAZA.y) > 20 && !MONUMENT_SLOTS.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < 13);
  /** Copa logo à frente de um Monumento o esconderia na vista isométrica. */
  const hides = (t: Point) => MONUMENT_SLOTS.some((m) => Math.abs(t.x - t.y - (m.x - m.y)) < 16 && t.x + t.y > m.x + m.y && t.x + t.y < m.x + m.y + 60);
  const open = trees.filter((t) => clear(t) && !hides(t) && !lamps.some((l) => Math.hypot(l.x - t.x, l.y - t.y) < 9));
  cached = { ground, shoreDist, trees: open, rocks, flowers: flowers.filter(clear), details: details.filter(clear), lamps: lamps.filter(clear) };
  return cached;
}

export function groundAt(x: number, y: number): Ground {
  const m = getIslandMap();
  const gx = Math.floor(x / CELL);
  const gy = Math.floor(y / CELL);
  if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return Ground.Deep;
  return m.ground[gy * GW + gx] as Ground;
}

export const isWalkable = (x: number, y: number, layout: IslandLayout = HOME_LAYOUT) =>
  isLand(groundAt(x, y)) && !inRect(HILL, x, y, -2) && !Object.values(layout.sites).some((b) => inRect(b.rect, x, y, -2) && b !== layout.sites.training);

export function randomWalkPoint(rand: () => number = Math.random, layout: IslandLayout = HOME_LAYOUT): { x: number; y: number } {
  const m = getIslandMap();
  for (let i = 0; i < 60; i++) {
    const x = ISLAND_W * (0.09 + rand() * 0.82);
    const y = ISLAND_H * (0.2 + rand() * 0.72);
    if (!isWalkable(x, y, layout) || groundAt(x, y) === Ground.Sand && rand() < 0.6) continue;
    // ninguém passeia parado em cima da ponte
    if (groundAt(x, y) === Ground.Bridge) continue;
    if (m.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 8)) continue;
    if (Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 12 || MONUMENT_SLOTS.some((p) => Math.hypot(p.x - x, p.y - y) < 11)) continue;
    return { x, y };
  }
  return { x: BONFIRE.x + 24, y: BONFIRE.y + 8 };
}
