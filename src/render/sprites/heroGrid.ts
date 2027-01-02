import { buildHeroicGrid } from './heroicGrid';
import type { Appearance, HeroClass, WeaponStyle } from '../../types';
import type { Gear } from '../heroSprite';
import { overlay, set, type Grid } from '../pixel';

/**
 * Bonecos dos heróis como grades de letras (sem DOM, testável).
 * Cabeça, cabelo e chapéu são templates; pernas, braços e armas são traçados a partir da pose,
 * então a mesma animação serve para os três tamanhos.
 */
export type Anim = 'idle' | 'walk' | 'guard' | 'attack' | 'cast' | 'hit' | 'sit';
/** `heroic` = 32×48 (arena, cartão, cenas); `heroic-mini` = 16×24 (ilha). */
export type SpriteSize = 16 | 24 | 32 | 'heroic' | 'heroic-mini';
export interface FrameSpec { size: SpriteSize; anim: Anim; frame: number; blink?: boolean; gear?: Gear; /** Capa sem balanço (movimento reduzido). */ calm?: boolean }
export const FRAME_COUNT: Record<Anim, number> = { idle: 4, walk: 6, guard: 2, attack: 4, cast: 4, hit: 1, sit: 1 };

/**
 * Letras conhecidas: S/s pele, H/h cabelo, C/c/D/d roupa (normal, clara, escura, mais escura), A detalhe,
 * L cinto, B bota, E/e olho, W/V/G/K arma básica, w/v/g/k arma forjada, P placa, O contorno,
 * r corte, q tapa-olho, Q queimadura, z faixa e mecha branca. No heroico: i pele clara, j cabelo escuro, m boca,
 * l/a claros e u escuro (couro e detalhe), X/x/y capa (normal, clara, escura).
 */
export const HERO_LETTERS = 'SsHhCcDdALBEeWVGKwvgkPOrqQzijmlauXxy.';

/** Classes que usam o formato forjado de cada estilo de arma. */
const FORGED_FOR: Partial<Record<WeaponStyle, HeroClass[]>> = {
  aco: ['guerreiro', 'assassino'], runico: ['mago'], pesado: ['escudeiro'], longo: ['arqueiro'],
  composto: ['arqueiro'], freixo: ['guerreiro'], carvalho: ['escudeiro'],
  damasco: ['guerreiro', 'assassino'], obsidiana: ['mago'], teixo: ['arqueiro'], cerne: ['escudeiro'],
};
export const isForgedLook = (cls: HeroClass, style?: WeaponStyle) => !!style && !!FORGED_FOR[style]?.includes(cls);

// ------------------------------------------------------------------ medidas

interface Geo {
  head: [number, number];
  /** x, y, largura, altura do tronco. */
  body: [number, number, number, number];
  foot: number;
  legW: number;
  armW: number;
  bootH: number;
}

/** O boneco da ilha usa os templates de 16 px num corpo mais alto. */
type Template = 16 | 24 | 32;
const GEO: Record<Template | 'heroic-mini', Geo> = {
  'heroic-mini': { head: [5, 4], body: [5, 9, 6, 6], foot: 22, legW: 2, armW: 1, bootH: 2 },
  16: { head: [5, 3], body: [5, 8, 6, 4], foot: 14, legW: 2, armW: 1, bootH: 1 },
  24: { head: [8, 4], body: [8, 11, 8, 6], foot: 22, legW: 3, armW: 2, bootH: 2 },
  32: { head: [10, 6], body: [11, 16, 10, 8], foot: 30, legW: 4, armW: 3, bootH: 3 },
};

const HEAD: Record<Template, string[]> = {
  16: ['SSSSSS', 'SSSSSS', 'sESSES', 'sSSSSS', '.sSSS.'],
  24: ['SSSSSSSS', 'SSSSSSSS', 'sSSSSSSS', 'sSSESSES', 'sSSESSES', 'sSSSSSSS', '.sSSssS.'],
  32: [
    '.SSSSSSSSSS.', 'SSSSSSSSSSSS', 'SSSSSSSSSSSS', 'sSSSSSSSSSSS', 'sSSSeESSSeES',
    'sSSSEESSSEES', 'sSSSEESSSEES', 'sSSSSSSSSSSS', 'ssSSSSsssSSS', '.ssSSSSSSSS.',
  ],
};

/** Cabelos: [x, y] do template na grade, depois as linhas. Ordem = `appearance.hairStyle`. */
const HAIR: Record<Template, { x: number; y: number; styles: string[][] }> = {
  16: {
    x: 4, y: 1,
    styles: [
      ['........', '.HhhHHH.', 'HhhHHHHH', 'H......H'],
      ['H..H..H.', 'HhHhHHHH', 'HhhHHHHH', 'H......H'],
      ['........', '.HhhHHH.', 'HhhHHHHH', 'HH....HH', 'H......H', 'H......H', 'H......H', 'H......H'],
      ['........', '.HhhHHH.', 'HhhHHHHH', 'HHHH...H', 'HH......'],
      ['........', '........', '.HhHHHH.'],
      ['........', '.HhhHHH.', 'HhhHHHHH', 'HH.....H', 'HH......', 'H.......', 'H.......'],
    ],
  },
  24: {
    x: 6, y: 1,
    styles: [
      ['............', '...HHHHHH...', '.HHhhhHHHHH.', '.HhhhHHHHHH.', '.HhHHHHHHHH.', '.HH......HH.', '.H........H.'],
      ['..H..H..H...', '..HH.HH.HHH.', 'HHhHHhHHHHH.', '.HhhHHHHHHHH', '.HHHHHHHHHH.', '.HH.HH.H.HH.', '.H........H.'],
      [
        '............', '...HHHHHH...', '.HHhhhHHHHH.', '.HhhhHHHHHH.', '.HHHHHHHHHH.', '.HHH....HHH.', '.HH......HH.',
        '.HH......HH.', '.Hh......hH.', '.HH......HH.', '.HH......HH.', '.HH......HH.', '..H......H..',
      ],
      ['............', '...HHHHHH...', '.HHhhhhHHHH.', '.HhhhhHHHHH.', '.HHHHHHHHHH.', '.HHHHHHH.HH.', '.HHHHH....H.', '.HHH........', '.HH.........'],
      ['............', '............', '...HHHHHH...', '..HhhHHHHH..', '..H......H..'],
      ['............', '...HHHHHH...', '.HHhhhHHHHH.', '.HhhHHHHHHH.', '.HHHHHHHHHH.', 'AHH......HH.', 'HHH.......H.', 'HhH.........', 'HH..........', 'HH..........', '.H..........'],
    ],
  },
  32: {
    x: 7, y: 2,
    styles: [
      [
        '......HHHHHH......', '....HHhhhHHHHH....', '...HhhhhHHHHHHH...', '..HHhhhHHHHHHHHH..', '..HhhhHHHHHHHHHH..',
        '..HhHHHHHHHHHHHH..', '..HHHHHHHHHHHHHH..', '..HHH........HHH..', '..HH..........HH..', '..H............H..',
      ],
      [
        '....H....H....H...', '....HH..HHH..HH...', '.H..HHhHHhHHHHH.H.', '..HHHhhHhHHHHHHH..', '..HHhhHHHHHHHHHH..',
        '..HhhHHHHHHHHHHH..', '..HHHHHHHHHHHHHH..', '..HHHH.HHH.HH.HH..', '..HH....H......H..', '..H............H..',
      ],
      [
        '......HHHHHH......', '....HHhhhHHHHH....', '...HhhhhHHHHHHH...', '..HHhhhHHHHHHHHH..', '..HhhhHHHHHHHHHH..',
        '..HhHHHHHHHHHHHH..', '..HHHHH....HHHHH..', '..HHH........HHH..', '..HhH........HHH..', '..HhH........HhH..',
        '..HhH........HhH..', '..HHH........HhH..', '..HHH........HHH..', '..HhH........HHH..', '..HHH........HhH..',
        '..HHH........HHH..', '..HHH........HHH..', '...HH........HH...',
      ],
      [
        '......HHHHHH......', '....HHhhhhHHHH....', '...HhhhhhHHHHHH...', '..HHhhhhHHHHHHHH..', '..HhhhhhHHHHHHHH..',
        '..HhhhHHHHHHHHHH..', '..HHHHHHHHHHHHHH..', '..HHHHHHHHH..HHH..', '..HHHHHHHH....HH..', '..HHHHHHH......H..',
        '..HHHHH...........', '..HHH.............',
      ],
      ['..................', '..................', '.....HHHHHHHH.....', '....HhhhHHHHHH....', '...HhhHHHHHHHHH...', '...HHHHHHHHHHHH...', '...HH........HH...'],
      [
        '......HHHHHH......', '....HHhhhHHHHH....', '...HhhhhHHHHHHH...', '..HHhhhHHHHHHHHH..', '..HhhhHHHHHHHHHH..',
        '..HhHHHHHHHHHHHH..', '.AHHHHHHHHHHHHHH..', 'AAHHH........HHH..', 'HHHH..........HH..', 'HhhH...........H..',
        'HhHH..............', 'HhH...............', 'HHH...............', 'HHH...............', '.HH...............', '.H................',
      ],
    ],
  },
};

/** Chapéus e capuzes por classe. `crop`: linhas da grade acima disso perdem o cabelo. */
const HAT: Record<Template, Partial<Record<HeroClass, { x: number; y: number; crop: number; rows: string[] }>>> = {
  16: {
    mago: { x: 3, y: 0, crop: 4, rows: ['....CC....', '...cCCD...', '..cCCCCD..', 'AAAAAAAAAA'] },
    escudeiro: { x: 4, y: 1, crop: 4, rows: ['..WWWW..', '.WeWWWV.', 'WWWWWWVV', 'W......V', 'W......V'] },
    assassino: { x: 4, y: 1, crop: 4, rows: ['..DDDD..', '.DCDDDd.', 'DDDDDDDd', 'D......d', 'D......d', 'DAAAAAAd'] },
    arqueiro: { x: 3, y: 0, crop: 0, rows: ['A.........', 'WA........', '.A........', '.AAAAAAAA.'] },
  },
  24: {
    mago: { x: 4, y: 0, crop: 5, rows: ['........CC......', '......cCCCD.....', '.....cCCCCD.....', '....cCCCCCCD....', '....AAAGGAAA....', '.cCCCCCCCCCCCCD.'] },
    escudeiro: { x: 7, y: 2, crop: 6, rows: ['..WWWWWW..', '.WeeWWWWV.', 'WWeWWWWWVV', 'GGGGGGGGGG', 'WV......VV', 'WV......VV', 'W........V'] },
    assassino: {
      x: 6, y: 2, crop: 6,
      rows: ['...DDDDDD...', '..DCCDDDDd..', '.DCCDDDDDDd.', '.DDDDDDDDDd.', '.DD......Dd.', '.D........d.', '.D........d.', '.DAAAAAAAAd.', '..AAAAAAAA..'],
    },
    arqueiro: { x: 4, y: 0, crop: 0, rows: ['A...........', 'WA..........', 'WA..........', '.WA.........', '..A.........', '...AAAAAAAAAA'] },
  },
  32: {
    mago: {
      x: 5, y: 0, crop: 8,
      rows: [
        '...........CCC........', '.........cCCCCD.......', '........cCCCCCD.......', '.......cCCCCCCCD......', '......ccCCCCCCCDD.....',
        '.....ccCCCCCCCCCDD....', '.....AAAAAAGGAAAAA....', '..cCCCCCCCCCCCCCCCCD..', '.ccCCCCCCCCCCCCCCCCCD.',
      ],
    },
    escudeiro: {
      x: 8, y: 3, crop: 9,
      rows: [
        '....WWWWWWWW....', '..WWeeWWWWWWVV..', '.WWeeWWWWWWWWVV.', '.WWeWWWWWWWWWVV.', '.WWWWWWWWWWWWVV.', '.GGGGGGGGGGGGGG.',
        '.WWV........WVV.', '.WW..........VV.', '.WW..........VV.', '.WV..........VV.', '..V..........V..',
      ],
    },
    assassino: {
      x: 7, y: 3, crop: 9,
      rows: [
        '.....DDDDDDDD.....', '...DDCCDDDDDDdd...', '..DDCCDDDDDDDDdd..', '..DCCDDDDDDDDDDd..', '..DCDDDDDDDDDDdd..', '..DDDDDDDDDDDDdd..',
        '..DDD........Ddd..', '..DD..........dd..', '..DD..........dd..', '..DD..........dd..', '..DDAAAAAAAAAAdd..', '...DAAAAAAAAAAd...', '....AAAAAAAAAA....',
      ],
    },
    arqueiro: { x: 5, y: 0, crop: 0, rows: ['AA..............', 'WAA.............', 'WWA.............', '.WWA............', '..WAA...........', '...WA...........', '....AA..........', '....AAAAAAAAAAAAAA'] },
  },
};

type Torso = Partial<Record<HeroClass, string[]>> & { base: string[] };
const TORSO: Record<Template, Torso> = {
  16: {
    base: ['cCAACD', 'cCCCCD', 'LLGGLL', 'CCCCDD'],
    guerreiro: ['cAAAAD', 'cCAACD', 'LLGGLL', 'CCCCDD'],
    escudeiro: ['WWAAWV', 'WWWWVV', 'LLGGLL', 'CCCCDD'],
    arqueiro: ['LCCCCD', 'cLLCCD', 'LLGGLL', 'CCCCDD'],
    assassino: ['DLDDLd', 'DDLLDd', 'LLGGLL', 'DDDDdd'],
  },
  24: {
    base: ['cCCCCCCD', 'cCCAACCD', 'cCCAACCD', 'cCCCCCDD', 'LLLGGLLL', 'CCCCCCDD'],
    guerreiro: ['cCAAAACD', 'cCCAACCD', 'cAAAAAAD', 'cCCAACDD', 'LLLGGLLL', 'CCCCCCDD'],
    escudeiro: ['WWWWWWVV', 'WeWAAWWV', 'WWAAAAVV', 'WWWAAVVV', 'LLLGGLLL', 'CCCCCCDD'],
    arqueiro: ['LLCCCCCD', 'cLLCCCCD', 'cCLLCCCD', 'cCCLLCDD', 'LLLGGLLL', 'CCCCCCDD'],
    assassino: ['CLDDDDLd', 'CDLDDLDd', 'CDDLLDDd', 'CDLDDLdd', 'LLLGGLLL', 'DDDDDDdd'],
  },
  32: {
    base: ['cCCCCCCCDD', 'ccCCCCCCCD', 'cCCCAACCCD', 'cCCAAAACCD', 'cCCCAACCDD', 'cCCCCCCCDD', 'LLLLGGLLLL', 'CCCCCCCDDD'],
    guerreiro: ['cCAAAAAACD', 'ccCAAAACCD', 'cCCCAACCCD', 'cAAAAAAAAD', 'cCCCAACCDD', 'cCCCAACCDD', 'LLLLGGLLLL', 'CCCCCCCDDD'],
    escudeiro: ['WWWWWWWWVV', 'WeeWWWWWWV', 'WeWWAAWWVV', 'WWWAAAAWVV', 'WWWWAAWWVV', 'WWWWWWWVVV', 'LLLLGGLLLL', 'CCCCCCCDDD'],
    arqueiro: ['LLCCCCCCDD', 'cLLCCCCCCD', 'cCLLCCCCCD', 'cCCLLCCCCD', 'cCCCLLCCDD', 'cCCCCLLCDD', 'LLLLGGLLLL', 'CCCCCCCDDD'],
    assassino: ['CLLDDDDLLd', 'CDLLDDLLDd', 'CDDLLLLDDd', 'CDDDLLDDDd', 'CDDLLLLDdd', 'CDLLDDLLdd', 'LLLLGGLLLL', 'DDDDDDDddd'],
  },
};

// ------------------------------------------------------------------ poses (em unidades do tamanho 24)

interface Leg { dx: number; lift: number }
interface Pose {
  /** Tronco e cabeça sobem `bob` px (direto, sem escala). */
  bob: number;
  /** Braços sobem com atraso (respiração). */
  armBob?: number;
  shift: number;
  near: [number, number];
  far: [number, number];
  /** Ângulo da arma em graus: -90 = para cima, 0 = para a frente. */
  angle: number;
  legs: [near: Leg, far: Leg];
}

const STAND: [Leg, Leg] = [{ dx: 0, lift: 0 }, { dx: 0, lift: 0 }];
const LUNGE: [Leg, Leg] = [{ dx: 3, lift: 0 }, { dx: -2, lift: 0 }];

/** Golpe de cada classe: preparo, golpe, recuperação. */
const ATTACK: Record<HeroClass, { near: [number, number]; far: [number, number]; angle: number }[]> = {
  guerreiro: [{ near: [0, -3], far: [-1, 4], angle: -135 }, { near: [2, 2], far: [-1, 3], angle: 0 }, { near: [3, 4], far: [-1, 4], angle: 45 }],
  assassino: [{ near: [0, 1], far: [-2, 1], angle: -120 }, { near: [4, 1], far: [11, 4], angle: 0 }, { near: [4, 4], far: [-1, 4], angle: 40 }],
  mago: [{ near: [1, 0], far: [-1, 4], angle: -110 }, { near: [2, 2], far: [-1, 2], angle: -30 }, { near: [2, 3], far: [-1, 4], angle: -65 }],
  arqueiro: [{ near: [5, 1], far: [4, 1], angle: -90 }, { near: [5, 1], far: [-1, 1], angle: -90 }, { near: [3, 3], far: [-1, 4], angle: -90 }],
  escudeiro: [{ near: [0, 3], far: [-1, 4], angle: -90 }, { near: [6, 2], far: [-2, 3], angle: -90 }, { near: [3, 3], far: [-1, 4], angle: -90 }],
};

/** Nos tamanhos antigos, os ciclos mais longos do heroico repetem quadros. */
const SHORT_CYCLE: Partial<Record<Anim, number[]>> = { walk: [0, 1, 1, 2, 3, 3], attack: [0, 1, 2, 2], cast: [0, 1, 2, 2] };

/** Passo de 6 quadros do boneco da ilha: contato, apoio, passagem (e o mesmo com a outra perna). */
function miniWalk(f: number): Pose {
  const step: Leg[] = [{ dx: 4, lift: 0 }, { dx: 1.5, lift: 0 }, { dx: -1.5, lift: 0 }, { dx: -4, lift: 1.5 }, { dx: -1.5, lift: 4 }, { dx: 2, lift: 3 }];
  const near = step[f];
  const far = step[(f + 3) % 6];
  return { near: [1 - near.dx * 0.4, 6], far: [-1 - far.dx * 0.5, 6], angle: -90, bob: f % 3 === 0 ? 0 : 1, shift: 0, legs: [near, far] };
}

function poseOf(cls: HeroClass, anim: Anim, frame: number): Pose {
  const f = ((frame % FRAME_COUNT[anim]) + FRAME_COUNT[anim]) % FRAME_COUNT[anim];
  const rest = { near: [1, 5] as [number, number], far: [-1, 5] as [number, number], angle: -90 };
  switch (anim) {
    case 'idle':
      return { ...rest, bob: f === 1 || f === 2 ? 1 : 0, armBob: f >= 2 ? 1 : 0, shift: 0, legs: STAND };
    case 'walk': {
      const s = [2, 0, -2, 0][f];
      const legs: [Leg, Leg] = [
        [{ dx: 2.5, lift: 0 }, { dx: -2.5, lift: 1 }],
        [{ dx: 0, lift: 0 }, { dx: 0, lift: 2 }],
        [{ dx: -2.5, lift: 1 }, { dx: 2.5, lift: 0 }],
        [{ dx: 0, lift: 2 }, { dx: 0, lift: 0 }],
      ][f] as [Leg, Leg];
      return { near: [1 - s * 0.6, 5 - Math.abs(s) * 0.4], far: [-1 + s, 5 - Math.abs(s) * 0.4], angle: -90, bob: f % 2, shift: 0, legs };
    }
    case 'attack':
      return { ...ATTACK[cls][f], bob: 0, shift: [-1, -4, -2][f], legs: f === 1 ? LUNGE : [{ dx: 1, lift: 0 }, { dx: -1, lift: 0 }] };
    case 'guard':
      return { ...rest, near: [2, 3], far: [-1, 4], angle: -60, bob: f, shift: 0, legs: [{ dx: 1.5, lift: 0 }, { dx: -1.5, lift: 0 }] };
    case 'hit':
      return { ...rest, near: [3, 2], far: [-3, 2], angle: -60, bob: 0, shift: -2, legs: [{ dx: 2, lift: 0 }, { dx: 0, lift: 0 }] };
    case 'cast':
      return {
        near: ([[2, 0], [3, -4], [2, -5]] as [number, number][])[f], far: ([[-2, 0], [-3, -4], [-2, -5]] as [number, number][])[f],
        angle: -90, bob: f === 2 ? 1 : 0, shift: 0, legs: STAND,
      };
    case 'sit':
      return { near: [2, 4], far: [0, 4], angle: -90, bob: 0, shift: 0, legs: STAND };
  }
}

// ------------------------------------------------------------------ traçado

/** Linha grossa de letras. */
function stroke(g: Grid, x0: number, y0: number, x1: number, y1: number, thick: number, c: string) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    for (let k = 0; k < thick; k++) set(g, steep ? x + k : x, steep ? y : y + k, c);
  }
}

function disc(g: Grid, cx: number, cy: number, r: number, c: string) {
  for (let y = Math.ceil(cy - r); y <= cy + r; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++) if (Math.hypot(x - cx, y - cy) <= r + 0.2) set(g, x, y, c);
}

function drawLeg(g: Grid, x: number, hip: number, geo: Geo, leg: Leg, u: number, c: string, boot: string) {
  const end = geo.foot - Math.round(leg.lift * u);
  const dx = Math.round(leg.dx * u);
  const len = Math.max(1, geo.foot - hip);
  for (let y = hip; y <= end; y++) {
    const px = x + Math.round((dx * (y - hip)) / len);
    const isBoot = y > end - geo.bootH;
    const w = geo.legW + (isBoot && geo.legW > 2 && y > end - geo.bootH + (geo.legW > 3 ? 1 : 0) ? 1 : 0);
    for (let k = 0; k < w; k++) set(g, px + k, y, isBoot ? boot : c);
  }
}

/** Letras da arma: maiúsculas (básica) ou minúsculas (forjada). */
const letters = (forged: boolean) => (forged ? { w: 'w', v: 'v', g: 'g', k: 'k' } : { w: 'W', v: 'V', g: 'G', k: 'K' });

function drawBlade(g: Grid, hx: number, hy: number, deg: number, len: number, u: number, l: ReturnType<typeof letters>) {
  const a = (deg * Math.PI) / 180;
  const [cx, cy] = [Math.cos(a), Math.sin(a)];
  const thick = u >= 1 ? 2 : 1;
  const max = deg === -90 ? Math.max(3, Math.min(len * u, hy - 2 - 2 * u)) : len * u;
  const at = (d: number) => [hx + cx * d, hy + cy * d] as const;
  stroke(g, ...at(-1.5 * u), ...at(1.2 * u), thick, l.k);
  const base = 2 * u;
  const [bx, by] = at(base);
  stroke(g, bx, by, ...at(base + max), thick, l.w);
  // fio escuro de um lado e ponta fina
  if (thick === 2) {
    const [ex, ey] = at(base + max);
    const steep = Math.abs(cy) >= Math.abs(cx);
    stroke(g, bx + (steep ? 1 : 0), by + (steep ? 0 : 1), ex + (steep ? 1 : 0) - cx, ey + (steep ? 0 : 1) - cy, 1, l.v);
    set(g, Math.round(ex) + (steep ? 1 : 0), Math.round(ey) + (steep ? 0 : 1), '.');
  }
  const gw = 1.6 * u;
  stroke(g, bx - cy * gw, by + cx * gw, bx + cy * gw + (thick === 2 ? Math.abs(cy) : 0), by - cx * gw + (thick === 2 ? Math.abs(cx) : 0), 1, l.g);
}

/** Lança: haste longa que passa da mão para os dois lados, com ponta de ferro e borla. */
function drawSpear(g: Grid, hx: number, hy: number, deg: number, u: number, l: ReturnType<typeof letters>) {
  const a = (deg * Math.PI) / 180;
  const at = (d: number) => [hx + Math.cos(a) * d, hy + Math.sin(a) * d] as const;
  const up = Math.min(deg === -90 ? 14 * u : 12 * u, deg === -90 ? hy - 2 : deg === 0 ? g[0].length - 3 - hx : Infinity);
  stroke(g, ...at(-6 * u), ...at(up - 3 * u), u > 1 ? 2 : 1, l.k);
  stroke(g, ...at(up - 4 * u), ...at(up - 3 * u), u > 1 ? 3 : 1, l.g);
  stroke(g, ...at(up - 3 * u), ...at(up - u), u > 1 ? 2 : 1, l.w);
  stroke(g, ...at(up - u), ...at(up), 1, l.w);
}

function drawDagger(g: Grid, hx: number, hy: number, deg: number, len: number, u: number, l: ReturnType<typeof letters>) {
  const a = (deg * Math.PI) / 180;
  const at = (d: number) => [hx + Math.cos(a) * d, hy + Math.sin(a) * d] as const;
  stroke(g, ...at(-1 * u), ...at(1 * u), 1, l.k);
  stroke(g, ...at(1.5 * u), ...at((1.5 + len) * u), u >= 1 ? 2 : 1, l.w);
  if (u >= 1) stroke(g, ...at(1.5 * u), ...at((1.5 + len) * u), 1, l.v);
}

function drawStaff(g: Grid, hx: number, hy: number, deg: number, u: number, forged: boolean, l: ReturnType<typeof letters>) {
  const a = (deg * Math.PI) / 180;
  const at = (d: number) => [hx + Math.cos(a) * d, hy + Math.sin(a) * d] as const;
  const r = u < 1 ? 1 : 1.5 * u;
  const up = deg === -90 ? Math.min(13 * u, hy - r - 2) : 7.5 * u;
  stroke(g, ...at(deg === -90 ? -5 * u : -6 * u), ...at(up), u > 1 ? 2 : 1, l.k);
  const [ox, oy] = at(up);
  if (forged) {
    // cristal facetado com aro de runas
    disc(g, Math.round(ox), Math.round(oy), r + 0.6, l.g);
    disc(g, Math.round(ox), Math.round(oy), Math.max(0.5, r - 0.6), l.w);
  } else {
    disc(g, Math.round(ox), Math.round(oy), r, 'A');
    set(g, Math.round(ox), Math.round(oy) - (u < 1 ? 0 : 1), l.g);
  }
}

function drawBow(g: Grid, hx: number, hy: number, u: number, forged: boolean, pull: number, l: ReturnType<typeof letters>) {
  const h = Math.round((forged ? 7.5 : 6) * u);
  const depth = Math.max(1, Math.round(2.5 * u));
  const y0 = Math.min(Math.round(hy), 30 * u - h);
  let tipX = hx;
  for (let y = -h; y <= h; y++) {
    const x = Math.round(hx - depth * (y / h) ** 2);
    set(g, x, y0 + y, Math.abs(y) >= h - 1 && forged ? l.g : l.k);
    if (u >= 1 && Math.abs(y) < h * 0.7) set(g, x + 1, y0 + y, l.k);
    if (y === -h) tipX = x;
  }
  // corda: reta ou puxada até a mão de trás
  const back = tipX - 1 - pull;
  stroke(g, tipX - 1, y0 - h + 1, back, y0, 1, l.w);
  stroke(g, back, y0, tipX - 1, y0 + h - 1, 1, l.w);
  if (pull) {
    stroke(g, back, y0, hx + 3 * u, y0, 1, 'L');
    set(g, Math.round(hx + 3 * u) + 1, y0, 'W');
  }
}

function drawShield(g: Grid, hx: number, hy: number, u: number, forged: boolean, l: ReturnType<typeof letters>) {
  const w = Math.round((forged ? 9 : 7) * u);
  const h = Math.round((forged ? 12 : 9) * u);
  const x0 = Math.round(hx - w / 2);
  const y0 = Math.round(Math.min(hy - h / 2, 30 * u - h - 1));
  for (let y = 0; y < h; y++) {
    // base em ponta
    const cut = Math.max(0, Math.ceil((y - h * 0.65) * (forged ? 0.6 : 0.9)));
    for (let x = cut; x < w - cut; x++) {
      const rim = y === 0 || x === cut || x === w - 1 - cut || y === h - 1;
      const cross = Math.abs(x - (w - 1) / 2) < (u >= 1 ? 1 : 0.6) || Math.abs(y - h * 0.4) < (u >= 1 ? 1 : 0.6);
      set(g, x0 + x, y0 + y, forged ? (rim ? l.g : cross ? l.g : x > w * 0.6 ? l.v : l.w) : rim ? (x > w * 0.6 ? l.v : l.w) : cross ? l.g : 'A');
    }
  }
}

/** Cicatrizes no boneco: 1 ou 2 pixels cada, só por cima de pele, olho ou cabelo. */
function marks(g: Grid, scars: string | undefined, hx: number, hy: number, u: number, armY: number, armX: number) {
  if (!scars) return;
  const on = (x: number, y: number, c: string, over: string) => {
    const px = hx + Math.round(x * u);
    const py = hy + Math.round(y * u);
    if (!over.includes(g[py]?.[px] ?? '?')) return false;
    set(g, px, py, c);
    return true;
  };
  const skin = 'SsE';
  if (scars.includes('queimadura')) {
    // na bochecha; de máscara, entre os olhos
    if (on(6, 5, 'Q', skin)) on(5, 5, 'Q', skin);
    else on(5, 3, 'Q', skin);
  }
  if (scars.includes('corte_rosto')) { on(5, 4, 'r', skin); on(4, 5, 'r', skin); }
  if (scars.includes('olho')) { on(3, 3, 'q', skin); on(2, 3, 'q', skin); on(3, 4, 'q', skin); }
  if (scars.includes('cabelo_branco')) {
    // no topo; de chapéu ou elmo, na costeleta que aparece
    if (on(3, -1, 'z', 'Hh')) on(3, 0, 'z', 'Hh');
    else for (let y = 1, left = 2; y < 9 && left; y++) if (on(-1, y, 'z', 'Hh') || on(0, y, 'z', 'Hh')) left--;
  }
  if (scars.includes('braco')) for (let i = 0; i < Math.round(2 * u); i++) set(g, armX + i, armY + Math.round(2 * u), 'z');
}

// ------------------------------------------------------------------ montagem

export function buildHeroGrid(a: Appearance, cls: HeroClass, spec: FrameSpec): string[][] {
  const cycle = FRAME_COUNT[spec.anim];
  const f = { ...spec, frame: ((spec.frame % cycle) + cycle) % cycle };
  if (f.size === 'heroic') return buildHeroicGrid(a, cls, f);
  const mini = f.size === 'heroic-mini';
  const size: Template = f.size === 'heroic-mini' ? 16 : f.size;
  const geo = GEO[f.size];
  const u = size / 24;
  const g: Grid = Array.from({ length: mini ? 24 : size }, () => Array<string>(size).fill('.'));
  const frame = SHORT_CYCLE[f.anim]?.[f.frame % FRAME_COUNT[f.anim]] ?? f.frame;
  const p = mini && f.anim === 'walk' ? miniWalk(f.frame % 6) : poseOf(cls, f.anim, frame);
  const forged = isForgedLook(cls, f.gear?.weapon);
  const l = letters(forged);
  const sit = f.anim === 'sit';
  const shift = Math.round(p.shift * u);
  const drop = sit ? Math.round(3.5 * u) : 0;
  const dy = drop - p.bob;
  /** Os templates de 16 px ficam 1 linha mais abaixo no boneco da ilha. */
  const top = mini ? dy + 1 : dy;
  const [bx, by, bw, bh] = [geo.body[0] + shift, geo.body[1] + dy, geo.body[2], geo.body[3]];
  const armY = geo.body[1] + drop - (p.armBob ?? p.bob) + (size > 16 ? 1 : 0);
  const nearS = [bx + bw, armY] as const;
  const farS = [bx - geo.armW, armY] as const;
  const nearH = [Math.round(nearS[0] + p.near[0] * u), Math.round(nearS[1] + p.near[1] * u)] as const;
  const farH = [Math.round(farS[0] + p.far[0] * u), Math.round(farS[1] + p.far[1] * u)] as const;
  const dark = cls === 'assassino';

  const arm = (s: readonly [number, number], h: readonly [number, number], cloth: string, skin: string) => {
    stroke(g, s[0], s[1], h[0], h[1], geo.armW, cloth);
    for (let j = 0; j < geo.armW; j++) for (let i = 0; i < geo.armW; i++) set(g, h[0] + i, h[1] + j - geo.armW + 1, skin);
  };

  if (mini) {
    // capa curta: abre para trás e balança no passo
    const end = geo.foot - 3 + drop / 2;
    const sway = f.calm ? 1 : f.anim === 'walk' ? [2, 1, 2, 3, 2, 1][f.frame % 6] : f.anim === 'idle' ? [0, 0, 1, 1][f.frame % 4] : 2;
    for (let y = by; y <= end; y++) {
      const x0 = bx - 1 - Math.round(((y - by) / (end - by)) * (1 + sway * 0.6));
      for (let x = x0; x < bx + bw; x++) set(g, x, y, x === x0 ? 'x' : x % 3 === 0 ? 'y' : 'X');
    }
  }

  // braço de trás (e segunda adaga)
  if (cls === 'assassino') drawDagger(g, farH[0], farH[1], p.angle === -90 ? -100 : p.angle, forged ? 6 : 4, u, l);
  arm(farS, farH, 'd', 's');

  // pernas
  const hip = by + bh;
  if (sit) {
    const y = geo.foot - geo.bootH;
    for (let j = 0; j <= geo.bootH; j++) for (let x = bx; x < bx + bw + Math.round(4 * u); x++) set(g, x, y + j, x >= bx + bw + Math.round(2 * u) ? 'B' : j ? 'D' : 'd');
    for (let y2 = hip; y2 < y; y2++) for (let x = bx; x < bx + bw; x++) set(g, x, y2, 'D');
  } else {
    drawLeg(g, bx, hip, geo, p.legs[1], u, 'd', 'B');
    drawLeg(g, bx + bw - geo.legW, hip, geo, p.legs[0], u, 'D', 'B');
  }
  if (cls === 'mago') {
    // túnica até os pés, a barra acompanha o passo
    const end = sit ? geo.foot - geo.bootH : geo.foot - geo.bootH;
    const sway = Math.round((p.legs[0].dx * u) / 2);
    for (let y = hip; y <= end; y++) {
      const t = (y - hip) / Math.max(1, end - hip);
      const grow = Math.round(t * 1.5 * u);
      const off = Math.round(sway * t);
      for (let x = bx - grow; x < bx + bw + grow; x++) {
        const k = x - bx + grow;
        const c = y === end ? 'A' : k < 1 + u ? 'c' : k >= bw + 2 * grow - 2 ? 'D' : (k + (y > hip + 2 ? 0 : 1)) % Math.round(4 * u + 1) === 0 ? 'D' : 'C';
        set(g, x + off, y, c);
      }
    }
  }

  const torso = TORSO[size][cls] ?? TORSO[size].base;
  overlay(g, mini ? [torso[0], torso[1], torso[1], torso[2], torso[3], torso[3]] : torso, by, bx);

  // cabeça, cabelo e chapéu
  const face = HEAD[size].map((r) => r);
  if (f.blink) {
    const eyes = face.map((r, i) => (r.includes('E') ? i : -1)).filter((i) => i >= 0);
    eyes.forEach((i, k) => (face[i] = face[i].replace(/[Ee]/g, k === eyes.length - 1 ? 's' : 'S')));
  }
  overlay(g, face, geo.head[1] + dy, geo.head[0] + shift);
  const hat = HAT[size][cls];
  const hair = HAIR[size];
  const rows = hair.styles[a.hairStyle % hair.styles.length].map((r, i) => (hat && hair.y + i < hat.crop ? '.' : r));
  overlay(g, rows, hair.y + top, hair.x + shift);
  if (hat) overlay(g, hat.rows, hat.y + top, hat.x + shift);

  marks(g, f.gear?.scars, geo.head[0] + shift, geo.head[1] + dy, u, armY, farS[0]);

  // ombreiras: do Guerreiro (detalhe) ou da Armadura de Placas
  const plate = f.gear?.armor === 'placas';
  if (plate || cls === 'guerreiro') {
    const c = plate ? 'P' : 'A';
    const w = geo.armW + (size > 16 ? 1 : 0);
    for (let j = 0; j < Math.max(1, Math.round(2 * u)); j++) {
      for (let i = 0; i < w; i++) {
        set(g, bx - geo.armW + i, armY - 1 + j, c);
        set(g, bx + bw + geo.armW - 1 - i, armY - 1 + j, c);
      }
    }
  }

  // braço da frente e arma
  const sleeve = dark ? 'D' : 'C';
  const [hx, hy] = nearH;
  const mid = hx + (geo.armW - 1) / 2;
  if (cls === 'escudeiro') {
    arm(nearS, nearH, sleeve, 'S');
    drawShield(g, mid + u, hy - u, u, forged, l);
    return g;
  }
  if (cls === 'arqueiro') {
    drawBow(g, mid + 2 * u, hy, u, forged, f.anim === 'attack' && frame === 0 ? Math.round(3 * u) : 0, l);
    arm(nearS, nearH, sleeve, 'S');
    return g;
  }
  arm(nearS, nearH, sleeve, 'S');
  if (cls === 'guerreiro' && forged && f.gear?.weapon === 'freixo') drawSpear(g, mid + (p.angle === -90 ? u : 0), hy, p.angle, u, l);
  else if (cls === 'guerreiro') drawBlade(g, mid + (p.angle === -90 ? u : 0), hy, p.angle, forged ? 12 : 9, u, l);
  else if (cls === 'mago') drawStaff(g, Math.round(mid + (p.angle === -90 ? u : 0)), hy, p.angle, u, forged, l);
  else drawDagger(g, mid, hy, p.angle === -90 ? -70 : p.angle, forged ? 6 : 4, u, l);
  // a mão fecha sobre o cabo
  for (let i = 0; i < geo.armW; i++) set(g, hx + i, hy, 'S');
  return g;
}
