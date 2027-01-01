import { BONFIRE, BRIDGES, BUILDINGS, HILL, PORTAL, RIVER, SECTORS, inRect, riverX, type Point, type Rect, type WallKind } from '../../game/islandMap';
import { Ground, getIslandMap, groundAt } from '../island/layout';
import { TILE } from './projection';

/** Grade de elevação da ilha: praia e mar 0, campo 1, colina 2 e 3. Puro, sem canvas. */
export const COLS = 24;
export const ROWS = 18;

/** De onde a cachoeira nasce, no alto da colina. */
export const SPRING: Point = { x: RIVER[0].x, y: HILL.y - 4 };
export const STREAM_HALF = 5;

/** Leito completo, da nascente até o mar. */
export const RIVER_PATH: Point[] = [SPRING, ...RIVER];

/** Patamares da colina, em células: [coluna, linha, nível]. */
const TERRACES: [number, number, number][] = [
  [6, 3, 3], [7, 3, 3], [8, 3, 2],
  [5, 4, 2], [6, 4, 2], [7, 4, 2], [8, 4, 2],
];

const BUILT: Rect[] = [
  { x: PORTAL.x - 18, y: PORTAL.y - 2, w: 36, h: 30 },
  ...Object.values(BUILDINGS).flatMap((b) => [b.rect, ...[b.door, ...b.slots].map((p) => ({ x: p.x - 3, y: p.y - 3, w: 6, h: 6 }))]),
];

/** Beiras por onde a cachoeira cai: y de mundo e o nível de cima. */
export const TERRACE_EDGES = [{ y: 4 * TILE, z: 3 }, { y: 5 * TILE, z: 2 }];

let grid: Uint8Array | null = null;

export function elevationGrid(): Uint8Array {
  if (grid) return grid;
  getIslandMap();
  const g = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      let solid = 0;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
        const k = groundAt(c * TILE + 2 + i * 4, r * TILE + 2 + j * 4);
        if (k !== Ground.Deep && k !== Ground.Water && k !== Ground.Sand) solid++;
      }
      // tudo que é construído fica no campo, mesmo perto da praia
      const cell = { x: c * TILE, y: r * TILE, w: TILE, h: TILE };
      const built = BUILT.some((b) => b.x < cell.x + cell.w && b.x + b.w > cell.x && b.y < cell.y + cell.h && b.y + b.h > cell.y);
      g[r * COLS + c] = solid >= 15 || built ? 1 : 0;
    }
  }
  // pontas soltas de uma célula viram praia
  for (let i = 0; i < g.length; i++) if (g[i] && g[i - 1] + g[i + 1] + (g[i - COLS] ?? 0) + (g[i + COLS] ?? 0) < 2) g[i] = 0;
  for (const [c, r, z] of TERRACES) g[r * COLS + c] = z;
  // a água só desce: nenhuma célula do leito fica acima da anterior
  let level = 3;
  for (const i of riverCells()) {
    level = Math.min(level, g[i]);
    g[i] = level;
  }
  grid = g;
  return g;
}

/** Células por onde o rio passa, da nascente à foz, sem repetir. */
export function riverCells(): number[] {
  const out: number[] = [];
  const end = RIVER[RIVER.length - 1].y;
  for (let y = SPRING.y; y <= end; y++) {
    const i = Math.floor(y / TILE) * COLS + Math.floor(riverX(y) / TILE);
    if (!out.includes(i)) out.push(i);
  }
  return out;
}

/** Nível do chão num ponto do mundo. */
export function heightAt(x: number, y: number): number {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS ? 0 : elevationGrid()[r * COLS + c];
}

// ---------------------------------------------------------------- cercas e muretas

export interface WallPiece {
  kind: WallKind;
  /** Começo do trecho; ele segue `len` px de mundo no eixo indicado. */
  x: number;
  y: number;
  len: number;
  axis: 'x' | 'y';
  /** Trecho encostado num vão: ganha pilar na ponta (início, fim ou ambos). */
  post: 0 | 1 | 2 | 3;
}

const STEP = 8;
let walls: WallPiece[] | null = null;

/** Trechos de cerca e mureta, já com vãos para portões, caminhos, rio, árvores e lampiões. */
export function wallPieces(): WallPiece[] {
  if (walls) return walls;
  const m = getIslandMap();
  const free = (x: number, y: number, kind: WallKind) => {
    const g = groundAt(x, y);
    if (heightAt(x, y) !== 1 || g === Ground.River || g === Ground.Bridge || (g === Ground.Dirt && kind !== 'cerca')) return false;
    if (Math.abs(x - riverX(y)) < 11 || BRIDGES.some((b) => inRect(b, x, y, 6))) return false;
    return ![...m.trees, ...m.lamps].some((t) => Math.hypot(t.x - x, t.y - y) < 7);
  };
  const out: WallPiece[] = [];
  for (const s of Object.values(SECTORS)) {
    const side = (axis: 'x' | 'y', fixed: number, from: number, to: number, gate: 'n' | 's' | 'l' | 'o') => {
      const holes = s.gates.filter((g) => g[0] === gate);
      const run: (WallPiece | null)[] = [];
      for (let a = from; a < to - 1; a += STEP) {
        const len = Math.min(STEP, to - a);
        const [mx, my] = axis === 'x' ? [a + len / 2, fixed] : [fixed, a + len / 2];
        const open = holes.some((g) => a + len > g[1] && a < g[2]) || !free(mx, my, s.kind);
        run.push(open ? null : { kind: s.kind, x: axis === 'x' ? a : fixed, y: axis === 'x' ? fixed : a, len, axis, post: 0 });
      }
      run.forEach((p, i) => {
        if (!p) return;
        p.post = ((run[i - 1] ? 0 : 1) + (run[i + 1] ? 0 : 2)) as WallPiece['post'];
        out.push(p);
      });
    };
    side('x', s.y0, s.x0, s.x1, 'n');
    side('y', s.x0, s.y0, s.y1, 'o');
    side('x', s.y1, s.x0, s.x1, 's');
    side('y', s.x1, s.y0, s.y1, 'l');
  }
  walls = out;
  return out;
}

/** Quem cruza uma mureta dá um pulinho: altura extra (px) neste ponto. */
export function wallHop(x: number, y: number): number {
  let best = 0;
  for (const p of wallPieces()) {
    const along = p.axis === 'x' ? x - p.x : y - p.y;
    const off = Math.abs(p.axis === 'x' ? y - p.y : x - p.x);
    if (off < 6 && along >= -1 && along <= p.len + 1) best = Math.max(best, 7 * Math.cos((off / 6) * (Math.PI / 2)));
  }
  return best;
}

/** Bases com volume, para a ordem de desenho e os toques. */
export const VOLUMES = { library: BUILDINGS.library.rect, kitchen: BUILDINGS.kitchen.rect, forge: BUILDINGS.forge.rect, alchemy: BUILDINGS.alchemy.rect, carpentry: BUILDINGS.carpentry.rect, mansion: BUILDINGS.mansion.rect, maze: BUILDINGS.maze.rect };

export const inPlaza = (x: number, y: number) => Math.hypot(x - BONFIRE.x, y - BONFIRE.y) < 18;
