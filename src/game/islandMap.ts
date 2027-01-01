import type { BuildingId } from '../types';

/**
 * Coordenadas da ilha (V4.0), em um lugar só: o desenho (`render/island/`) e a simulação leem daqui. Mexeu em posição, mexa apenas neste arquivo.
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
    // o fogão fica a leste: na vista isométrica, o norte da cabana é escondido pelo telhado
    door: { x: 262, y: 288 },
    slots: [
      { x: 266, y: 278 }, { x: 266, y: 300 }, { x: 284, y: 282 },
      { x: 284, y: 295 }, { x: 275, y: 275 }, { x: 275, y: 303 },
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
  alchemy: {
    rect: { x: 346, y: 82, w: 34, h: 26 },
    door: { x: 357, y: 112 },
    slots: [
      { x: 363, y: 118 }, { x: 377, y: 119 }, { x: 356, y: 124 },
      { x: 384, y: 112 }, { x: 370, y: 128 }, { x: 347, y: 116 },
    ],
  },
  carpentry: {
    rect: { x: 87, y: 118, w: 34, h: 24 },
    door: { x: 104, y: 146 },
    slots: [
      { x: 92, y: 149 }, { x: 105, y: 151 }, { x: 118, y: 149 },
      { x: 127, y: 125 }, { x: 127, y: 138 }, { x: 129, y: 150 },
    ],
  },
  mansion: {
    rect: { x: 272, y: 82, w: 46, h: 30 },
    door: { x: 294, y: 116 },
    slots: [
      { x: 278, y: 119 }, { x: 289, y: 122 }, { x: 301, y: 122 },
      { x: 312, y: 119 }, { x: 284, y: 127 }, { x: 306, y: 127 },
    ],
  },
  maze: {
    rect: { x: 104, y: 255, w: 42, h: 28 },
    door: { x: 150, y: 268 },
    slots: [
      { x: 152, y: 261 }, { x: 155, y: 272 }, { x: 151, y: 282 },
      { x: 140, y: 288 }, { x: 126, y: 288 }, { x: 112, y: 288 },
    ],
  },
};

/** Praça dos duelos, entre a fogueira e a mureta da vila. */
export const PLAZA: Point = { x: 219, y: 217 };
/** Bases dos Monumentos na vila, na ordem em que são erguidos. */
export const MONUMENT_SLOTS: Point[] = [
  { x: 207, y: 157 }, { x: 275, y: 159 }, { x: 222, y: 155 }, { x: 260, y: 155 }, { x: 202, y: 231 }, { x: 264, y: 236 },
];
/** Cais da praia sul: prancha de madeira do chão firme até o barco. */
export const DOCK: Rect = { x: 296, y: 322, w: 10, h: 28 };
export const BOAT: Point = { x: 287, y: 367 };

/** Bigorna da Forja (faíscas quando alguém trabalha). */
export const ANVIL: Point = { x: 331, y: 271 };
/** Ponto de mexer a panela (fora da cabana). */
export const CAULDRON: Point = { x: 274, y: 288 };
/** Caldeirões do Laboratório de Alquimia, ao lado da porta. */
export const ALEMBICS: Point[] = [{ x: 370, y: 117 }, { x: 387, y: 104 }];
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

export type WallKind = 'cerca' | 'cerquinha' | 'mureta' | 'muro' | 'vila' | 'roxa' | 'toras' | 'nobre' | 'escura';

export interface Sector {
  kind: WallKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Portões: trecho aberto em cada lado (n, s, l, o). */
  gates: ['n' | 's' | 'l' | 'o', number, number][];
}

/** Setores murados. Os portões ficam onde os caminhos chegam. */
export const SECTORS: Record<BuildingId | 'vila', Sector> = {
  training: { kind: 'cerca', x0: 74, y0: 164, x1: 142, y1: 210, gates: [['l', 180, 198]] },
  library: { kind: 'mureta', x0: 344, y0: 141, x1: 406, y1: 216, gates: [['o', 190, 214], ['s', 344, 356]] },
  forge: { kind: 'muro', x0: 306, y0: 236, x1: 378, y1: 290, gates: [['o', 244, 274], ['n', 306, 320]] },
  kitchen: { kind: 'cerquinha', x0: 200, y0: 266, x1: 294, y1: 314, gates: [['n', 234, 294]] },
  alchemy: { kind: 'roxa', x0: 334, y0: 74, x1: 396, y1: 134, gates: [['o', 112, 134], ['s', 334, 352]] },
  carpentry: { kind: 'toras', x0: 79, y0: 110, x1: 135, y1: 158, gates: [['l', 142, 158], ['s', 119, 135]] },
  mansion: { kind: 'nobre', x0: 262, y0: 74, x1: 326, y1: 133, gates: [['o', 110, 133], ['s', 262, 276]] },
  maze: { kind: 'escura', x0: 97, y0: 251, x1: 162, y1: 294, gates: [['n', 138, 162], ['l', 251, 272]] },
  vila: { kind: 'vila', x0: 194, y0: 146, x1: 290, y1: 242, gates: [['n', 226, 250], ['s', 228, 254], ['l', 190, 242], ['o', 182, 202]] },
};

/** Perto demais de um setor murado para nascer árvore ou moita (a vila só guarda distância da mureta). */
export function nearSector(x: number, y: number, pad: number): boolean {
  return Object.entries(SECTORS).some(([id, s]) => {
    // do lado sul e leste a folga é maior: ali a copa taparia o setor na vista isométrica
    const inside = x > s.x0 - pad && x < s.x1 + pad + 6 && y > s.y0 - pad && y < s.y1 + pad + 6;
    if (id !== 'vila') return inside;
    return inside && !(x > s.x0 + pad + 6 && x < s.x1 - pad && y > s.y0 + pad + 6 && y < s.y1 - pad);
  });
}

/** Caminhos de terra: da fogueira até portal e prédios, e a volta pelo oeste. */
export const PATHS: [number, number][][] = [
  [[BONFIRE.x, BONFIRE.y], [237, 144], [242, 99], [PORTAL.x, PORTAL.y + 12]],
  [[BONFIRE.x, BONFIRE.y], [205, 192], [176, 190], [139, 189]],
  [[BONFIRE.x, BONFIRE.y], [294, 201], [339, 207], [372, 189]],
  [[294, 201], [303, 172], [318, 146], [340, 127], [357, 115]],
  [[BONFIRE.x, BONFIRE.y], [241, 234], [246, 260], [268, 270], [268, 280]],
  [[BONFIRE.x, BONFIRE.y], [276, 225], [323, 262]],
  [[234, 262], [204, 254], [166, 250], [128, 244], [106, 212]],
  [[139, 189], [147, 176], [144, 163], [129, 149]],
  [[242, 112], [256, 124], [276, 127], [294, 118]],
  [[148, 247], [152, 257], [150, 266]],
];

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
