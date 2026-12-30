import type { BuildingId } from '../types';

/**
 * Coordenadas da ilha (V4.0), em um lugar só: o desenho (`render/island/`) e o motor da Defesa
 * (`game/invasion/defense.ts`) leem daqui. Mexeu em posição, mexa apenas neste arquivo.
 */
export const ISLAND_W = 480;
export const ISLAND_H = 360;

export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  w: number;
  h: number;
}

export const inRect = (r: Rect, x: number, y: number, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

export const BONFIRE: Point = { x: 240, y: 195 };
export const PORTAL: Point = { x: 240, y: 62 };

export const BUILDINGS: Record<BuildingId, { rect: Rect; door: Point; slots: Point[] }> = {
  training: {
    rect: { x: 75, y: 166, w: 60, h: 40 },
    door: { x: 135, y: 190 },
    slots: [
      { x: 87, y: 184 }, { x: 107, y: 184 }, { x: 127, y: 184 },
      { x: 87, y: 202 }, { x: 107, y: 202 }, { x: 127, y: 202 },
    ],
  },
  library: {
    rect: { x: 350, y: 147, w: 44, h: 36 },
    door: { x: 372, y: 187 },
    slots: [
      { x: 358, y: 195 }, { x: 370, y: 195 }, { x: 382, y: 195 },
      { x: 358, y: 206 }, { x: 370, y: 206 }, { x: 382, y: 206 },
    ],
  },
  kitchen: {
    rect: { x: 220, y: 274, w: 40, h: 28 },
    door: { x: 240, y: 272 },
    slots: [
      { x: 216, y: 268 }, { x: 264, y: 268 }, { x: 208, y: 280 },
      { x: 272, y: 280 }, { x: 224, y: 264 }, { x: 256, y: 264 },
    ],
  },
  forge: {
    rect: { x: 331, y: 243, w: 38, h: 24 },
    door: { x: 327, y: 263 },
    slots: [
      { x: 321, y: 275 }, { x: 339, y: 277 }, { x: 353, y: 277 },
      { x: 313, y: 267 }, { x: 367, y: 275 }, { x: 329, y: 281 },
    ],
  },
};

/** Bigorna da Forja (faíscas quando alguém trabalha). */
export const ANVIL: Point = { x: 331, y: 271 };
/** Ponto de mexer a panela (fora da cabana). */
export const CAULDRON: Point = { x: 240, y: 266 };
/** Bonecos de treino dentro do campo. */
export const DUMMIES: Point[] = [{ x: 95, y: 182 }, { x: 115, y: 182 }, { x: 135, y: 182 }, { x: 95, y: 200 }, { x: 115, y: 200 }, { x: 135, y: 200 }];

/** Colina rochosa a noroeste, de onde cai a cachoeira. */
export const HILL: Rect = { x: 114, y: 68, w: 54, h: 38 };

/** Leito do rio, da base da cachoeira até o mar ao sul (y sempre crescente). */
export const RIVER: Point[] = [
  { x: 141, y: 104 }, { x: 147, y: 126 }, { x: 166, y: 156 }, { x: 176, y: 190 }, { x: 171, y: 222 }, { x: 166, y: 250 }, { x: 181, y: 288 }, { x: 186, y: 358 },
];
export const RIVER_HALF = 6;

/** Pontes de madeira, onde os caminhos cruzam o rio. */
export const BRIDGES: Rect[] = [
  { x: 162, y: 184, w: 28, h: 12 },
  { x: 152, y: 244, w: 28, h: 12 },
];

/** Caminhos de terra: da fogueira até portal e prédios, e a volta pelo oeste. */
export const PATHS: [number, number][][] = [
  [[BONFIRE.x, BONFIRE.y], [237, 144], [242, 99], [PORTAL.x, PORTAL.y + 12]],
  [[BONFIRE.x, BONFIRE.y], [205, 192], [176, 190], [139, 189]],
  [[BONFIRE.x, BONFIRE.y], [294, 201], [339, 207], [372, 189]],
  [[BONFIRE.x, BONFIRE.y], [241, 234], [240, 272]],
  [[BONFIRE.x, BONFIRE.y], [276, 225], [323, 262]],
  [[234, 262], [204, 254], [166, 250], [128, 244], [106, 212]],
];

const centerOf = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Alvos da horda e ponto de encontro dos defensores. */
export const DEFENSE_MAP: { portal: Point; buildings: Record<BuildingId, Point>; rally: Point } = {
  portal: { x: PORTAL.x, y: PORTAL.y + 10 },
  buildings: {
    training: centerOf(BUILDINGS.training.rect),
    library: centerOf(BUILDINGS.library.rect),
    kitchen: centerOf(BUILDINGS.kitchen.rect),
    forge: centerOf(BUILDINGS.forge.rect),
  },
  rally: { x: BONFIRE.x, y: BONFIRE.y - 10 },
};

/** Centro do rio na altura `y` (preso às pontas do leito). */
export function riverX(y: number): number {
  if (y <= RIVER[0].y) return RIVER[0].x;
  for (let i = 1; i < RIVER.length; i++) {
    const a = RIVER[i - 1];
    const b = RIVER[i];
    if (y <= b.y) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
  }
  return RIVER[RIVER.length - 1].x;
}

export const onBridge = (x: number, y: number) => BRIDGES.some((b) => inRect(b, x, y));

/** Linha reta que molharia o pé: passa pelo leito fora de uma ponte. */
export function crossesRiver(a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const y = a.y + ((b.y - a.y) * i) / n;
    if (y > RIVER[0].y - 4 && Math.abs(x - riverX(y)) < RIVER_HALF + 1 && !onBridge(x, y)) return true;
  }
  return false;
}

/** Pontos intermediários para ir de `a` até `b` pela ponte mais próxima (vazio se o caminho é livre). */
export function bridgeRoute(a: Point, b: Point): Point[] {
  if (!crossesRiver(a, b)) return [];
  const west = a.x < riverX(a.y);
  let best: Point[] = [];
  let len = Infinity;
  for (const br of BRIDGES) {
    const y = br.y + br.h / 2;
    const w = { x: br.x - 3, y };
    const e = { x: br.x + br.w + 3, y };
    const [p, q] = west ? [w, e] : [e, w];
    // mesma margem dos dois lados: basta contornar a curva pela cabeceira da ponte
    const same = west === b.x < riverX(b.y);
    const pts = same ? [p] : [p, q];
    const last = pts[pts.length - 1];
    const d = Math.hypot(p.x - a.x, p.y - a.y) + Math.hypot(last.x - b.x, last.y - b.y);
    if (d < len) {
      len = d;
      best = pts;
    }
  }
  return best;
}
