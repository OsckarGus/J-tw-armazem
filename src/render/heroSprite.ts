import type { Appearance, Hero, HeroClass, WeaponStyle } from '../types';
import { HAIRS, OUTFITS, SKINS, gray, mix, shade } from './palette';
import { gridFrom, outline, overlay, paint, type Grid } from './pixel';

export type Pose = 'stand' | 'walk' | 'attack' | 'sit';

export interface Gear {
  weapon?: WeaponStyle;
  armor?: WeaponStyle;
}

export interface SpriteOpts {
  size: 12 | 16;
  pose?: Pose;
  blink?: boolean;
  gray?: boolean;
  gear?: Gear;
}

/** Visual do equipamento atual do herói (itens forjados). */
export const gearOf = (h: Pick<Hero, 'equipment'>): Gear => ({ weapon: h.equipment.weapon.style, armor: h.equipment.armor.style });

type WeaponDef = [number, number, string[]];

/** Armas forjadas: formato próprio, com letras minúsculas (w lâmina, g detalhe, k cabo). */
const FORGED16: Partial<Record<WeaponStyle, Partial<Record<HeroClass, WeaponDef>>>> = {
  aco: {
    guerreiro: [12, 0, ['.w.', '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', 'ggg', '.k.']],
    assassino: [1, 8, ['ww..........ww', '.w..........w.', '.k..........k.']],
  },
  runico: { mago: [12, 0, ['.g.', 'gwg', '.g.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.', '.k.']] },
  pesado: { escudeiro: [0, 7, ['wwwww', 'wgggw', 'wgwgw', 'wgggw', 'wgggw', '.www.']] },
  longo: { arqueiro: [1, 3, ['.k.', 'k.w', 'k.w', 'k.w', 'k.w', 'k.w', 'k.w', 'k.w', 'k.w', 'k.w', '.k.']] },
};

const FORGED12: Partial<Record<WeaponStyle, Partial<Record<HeroClass, { weapon: WeaponDef; attack: WeaponDef }>>>> = {
  aco: {
    guerreiro: { weapon: [10, 0, ['w', 'w', 'w', 'w', 'w', 'g', 'k']], attack: [9, 5, ['..w', 'gww']] },
    assassino: { weapon: [10, 5, ['w', 'w', 'w']], attack: [9, 6, ['wwww']] },
  },
  runico: { mago: { weapon: [10, 0, ['g', 'w', 'k', 'k', 'k', 'k', 'k', 'k', 'k', 'k']], attack: [9, 2, ['gw', 'kg']] } },
  pesado: { escudeiro: { weapon: [0, 4, ['www', 'wgw', 'wgw', 'www']], attack: [9, 4, ['ww', 'wg', 'wg', 'ww']] } },
  longo: { arqueiro: { weapon: [2, 3, ['k', 'k', 'k', 'k', 'k', 'k']], attack: [9, 3, ['k..', 'kww', 'k..', 'k..']] } },
};

const STYLE_COLORS: Partial<Record<WeaponStyle, { w: string; g: string; k: string }>> = {
  aco: { w: '#bfdbfe', g: '#475569', k: '#3f2a1d' },
  runico: { w: '#ecfeff', g: '#22d3ee', k: '#4c1d95' },
  pesado: { w: '#4b5563', g: '#9ca3af', k: '#4b5563' },
  longo: { w: '#a5f3fc', g: '#fbbf24', k: '#92400e' },
};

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

function colorsFor(a: Appearance, isGray: boolean, gear?: Gear): Record<string, string> {
  const skin = SKINS[a.skin % SKINS.length];
  const hair = HAIRS[a.hairColor % HAIRS.length];
  let outfit = OUTFITS[a.outfit % OUTFITS.length];
  // Armaduras forjadas mudam a cor da roupa: placas acinzentadas, manto com brilho de cristal.
  if (gear?.armor === 'placas') outfit = mix(outfit, '#9ca3af', 0.6);
  else if (gear?.armor === 'manto') outfit = mix(outfit, '#67e8f9', 0.45);
  const accent = shade(OUTFITS[a.accent % OUTFITS.length], 0.35);
  const map: Record<string, string> = {
    S: skin, E: '#14141f', H: hair, C: outfit, D: shade(outfit, -0.45), A: accent,
    L: '#5c3d2e', B: '#2e2018', W: '#d6dbe3', G: '#fbbf24', K: '#8b5a2b', O: '#0b0b12',
    ...(gear?.weapon ? STYLE_COLORS[gear.weapon] : undefined),
  };
  if (gear?.armor === 'placas') map.P = '#d1d5db';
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
  if (o.gear?.armor === 'placas') overlay(g, ['....P......P....'], 8);
  const forged = o.gear?.weapon ? FORGED16[o.gear.weapon]?.[cls] : undefined;
  const [wx, wy, rows] = forged ?? c.weapon;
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
  if (o.gear?.armor === 'placas') overlay(g, ['...P...P....'], 5);
  const forged = o.gear?.weapon ? FORGED12[o.gear.weapon]?.[cls] : undefined;
  const [wx, wy, rows] = pose === 'attack' ? (forged?.attack ?? c.attack) : (forged?.weapon ?? c.weapon);
  overlay(g, rows, wy, wx);
  return g;
}

const cache = new Map<string, HTMLCanvasElement>();

/** Sprite do herói (canvas em cache, 1 px = 1 pixel lógico). */
export function heroSprite(a: Appearance, cls: HeroClass, o: SpriteOpts): HTMLCanvasElement {
  const key = `${a.skin}${a.hairStyle}${a.hairColor}${a.outfit}${a.accent}|${cls}|${o.size}|${o.pose ?? 's'}|${o.blink ? 1 : 0}|${o.gray ? 1 : 0}|${o.gear?.weapon ?? ''}${o.gear?.armor ?? ''}`;
  let c = cache.get(key);
  if (!c) {
    const g = o.size === 16 ? build16(a, cls, o) : build12(a, cls, o);
    c = paint(outline(g), colorsFor(a, !!o.gray, o.gear));
    cache.set(key, c);
  }
  return c;
}
