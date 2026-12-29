import type { Appearance, HeroClass } from '../types';
import { HAIRS, OUTFITS, SKINS, gray, shade } from './palette';
import { gridFrom, outline, overlay, paint, type Grid } from './pixel';

export type Pose = 'stand' | 'walk' | 'attack' | 'sit';

export interface SpriteOpts {
  size: 12 | 16;
  pose?: Pose;
  blink?: boolean;
  gray?: boolean;
}

// ---------------------------------------------------------------- 16x16 (retrato)
const BODY16 = [
  '................',
  '................',
  '................',
  '.....SSSSSS.....',
  '.....SSSSSS.....',
  '.....SESSES.....',
  '.....SSSSSS.....',
  '......SSSS......',
  '.....CCCCCC.....',
  '....SCCAACCS....',
  '....SCCCCCCS....',
  '.....LLGLLL.....',
  '.....CCCCCC.....',
  '.....DD..DD.....',
  '.....DD..DD.....',
  '.....BB..BB.....',
];

const HAIR16: string[][] = [
  ['................', '................', '.....HHHHHH.....', '....HHHHHHHH....', '....H......H....'],
  ['................', '....H..H..H.....', '....HHHHHHHH....', '....HHHHHHHH....', '....H......H....'],
  ['................', '................', '.....HHHHHH.....', '....HHHHHHHH....', '....HH....HH....', '....H......H....', '....H......H....', '....H......H....', '....H......H....'],
  ['................', '................', '.....HHHHHH.....', '....HHHHHHHH....', '....HHHH...H....', '....HH..........'],
  ['................', '................', '.....HHHHHH.....'],
  ['................', '......HHH.......', '.....HHHHHH.....', '....HHHHHHHH....', '....H......HH...', '...........HH...', '............H...'],
];

const CLASS16: Record<HeroClass, { head?: string[]; body?: [number, string[]]; weapon: [number, number, string[]] }> = {
  guerreiro: {
    body: [8, ['....AC....CA....']],
    weapon: [12, 2, ['.W.', '.W.', '.W.', '.W.', '.W.', '.W.', '.W.', '.W.', 'GGG', '.K.']],
  },
  arqueiro: {
    head: ['................', '...........A....', '.....HHHHHHA....'],
    weapon: [1, 6, ['.K.', 'K.W', 'K.W', 'K.W', 'K.W', 'K.W', 'K.W', '.K.']],
  },
  mago: {
    head: ['.......CC.......', '......CCCC......', '.....CCCCCC.....', '...AAAAAAAAAA...'],
    body: [12, ['.....CCCCCC.....', '....CCCCCCCC....', '....CCCCCCCC....']],
    weapon: [12, 2, ['AGA', 'AAA', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.']],
  },
  escudeiro: {
    head: ['................', '................', '.....WWWWWW.....', '....WWWWWWWW....'],
    weapon: [1, 8, ['WWWW', 'WAAW', 'WAGW', 'WAAW', '.WW.']],
  },
  assassino: {
    head: ['................', '................', '.....DDDDDD.....', '....DDDDDDDD....', '....DD....DD....', '................', '.....DDDDDD.....'],
    weapon: [2, 9, ['W..........W', '.W........W.']],
  },
};

// ---------------------------------------------------------------- 12x12 (ilha)
const BODY12 = [
  '............',
  '............',
  '....SSSSS...',
  '....SESES...',
  '....SSSSS...',
  '....CCCCC...',
  '...SCCACCS..',
  '....CLLLC...',
  '....CCCCC...',
  '....DD.DD...',
  '....BB.BB...',
  '............',
];

const LEGS12: Record<Pose, string[]> = {
  stand: ['....DD.DD...', '....BB.BB...'],
  walk: ['....DDDD....', '.....BB.....'],
  attack: ['...DD..DD...', '...BB..BB...'],
  sit: ['...DDDDDD...', '............'],
};

const HAIR12: string[][] = [
  ['............', '....HHHHH...', '....H...H...'],
  ['....H.H.H...', '....HHHHH...'],
  ['............', '....HHHHH...', '...H.....H..', '...H.....H..', '...H.....H..'],
  ['............', '....HHHHH...', '....HHH.H...'],
  ['............', '.....HHH....'],
  ['............', '....HHHHH...', '.........HH.', '..........H.'],
];

const CLASS12: Record<HeroClass, { head?: string[]; weapon: [number, number, string[]]; attack: [number, number, string[]] }> = {
  guerreiro: { weapon: [10, 2, ['W', 'W', 'W', 'G', 'K']], attack: [9, 5, ['.W.', 'GWW']] },
  arqueiro: { weapon: [2, 4, ['K', 'K', 'K', 'K', 'K']], attack: [9, 4, ['K..', 'KWW', 'K..']] },
  mago: { head: ['.....CC.....', '...CCCCCCC..'], weapon: [10, 0, ['A', 'A', 'K', 'K', 'K', 'K', 'K', 'K', 'K', 'K']], attack: [9, 3, ['AA', 'KA']] },
  escudeiro: { head: ['............', '....WWWWW...'], weapon: [1, 5, ['WWW', 'WAW', 'WWW']], attack: [9, 5, ['WW', 'WA', 'WW']] },
  assassino: { head: ['............', '....DDDDD...', '....D...D...'], weapon: [10, 6, ['W', 'W']], attack: [9, 6, ['WWW']] },
};

function colorsFor(a: Appearance, isGray: boolean): Record<string, string> {
  const skin = SKINS[a.skin % SKINS.length];
  const hair = HAIRS[a.hairColor % HAIRS.length];
  const outfit = OUTFITS[a.outfit % OUTFITS.length];
  const accent = shade(OUTFITS[a.accent % OUTFITS.length], 0.35);
  const map: Record<string, string> = {
    S: skin, E: '#14141f', H: hair, C: outfit, D: shade(outfit, -0.45), A: accent,
    L: '#5c3d2e', B: '#2e2018', W: '#d6dbe3', G: '#fbbf24', K: '#8b5a2b', O: '#0b0b12',
  };
  if (isGray) for (const k of Object.keys(map)) if (k !== 'O') map[k] = gray(map[k]);
  return map;
}

function build16(a: Appearance, cls: HeroClass, o: SpriteOpts): Grid {
  const g = gridFrom(BODY16);
  overlay(g, HAIR16[a.hairStyle % HAIR16.length]);
  const c = CLASS16[cls];
  if (c.head) overlay(g, c.head);
  if (c.body) overlay(g, c.body[1], c.body[0]);
  if (o.blink) overlay(g, ['.....SSSSSS.....'], 5);
  const [wx, wy, rows] = c.weapon;
  overlay(g, rows, wy, wx);
  return g;
}

function build12(a: Appearance, cls: HeroClass, o: SpriteOpts): Grid {
  const pose = o.pose ?? 'stand';
  const g = gridFrom(BODY12);
  overlay(g, LEGS12[pose], 9);
  overlay(g, HAIR12[a.hairStyle % HAIR12.length]);
  const c = CLASS12[cls];
  if (c.head) overlay(g, c.head);
  if (o.blink) overlay(g, ['....SSSSS...'], 3);
  const [wx, wy, rows] = pose === 'attack' ? c.attack : c.weapon;
  overlay(g, rows, wy, wx);
  return g;
}

const cache = new Map<string, HTMLCanvasElement>();

/** Sprite do herói (canvas em cache, 1 px = 1 pixel lógico). */
export function heroSprite(a: Appearance, cls: HeroClass, o: SpriteOpts): HTMLCanvasElement {
  const key = `${a.skin}${a.hairStyle}${a.hairColor}${a.outfit}${a.accent}|${cls}|${o.size}|${o.pose ?? 's'}|${o.blink ? 1 : 0}|${o.gray ? 1 : 0}`;
  let c = cache.get(key);
  if (!c) {
    const g = o.size === 16 ? build16(a, cls, o) : build12(a, cls, o);
    c = paint(outline(g), colorsFor(a, !!o.gray));
    cache.set(key, c);
  }
  return c;
}
