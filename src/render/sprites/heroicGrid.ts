import type { Appearance, HeroClass } from '../../types';
import { overlay, set, type Grid } from '../pixel';
import { spriteHairBack, spriteHairFront, spriteHairOver, spriteHead } from '../face/head';
import { faceOf } from '../face/traits';
import { FRAME_COUNT, isForgedLook, type Anim, type FrameSpec } from './heroGrid';

/**
 * Boneco heroico 32×48 (proporção SNES: cabeça ~1/4 da altura), como grade de letras, sem DOM.
 * Cabeça, cabelo, chapéu e tronco são templates; capa, pernas e braços são traçados com articulação
 * (joelho e cotovelo calculados a partir do quadril/pé e ombro/mão), então cada pose só diz onde vão mãos e pés.
 */
export const HEROIC_W = 32;
export const HEROIC_H = 48;
const FLOOR = 46;
type Pt = readonly [number, number];
/** Material em 3 tons: luz, base, sombra. */
type Tone = readonly [string, string, string];

const SKIN: Tone = ['i', 'S', 's'];
const CLOTH: Tone = ['c', 'C', 'D'];
const DARK: Tone = ['C', 'D', 'd'];
const STEEL: Tone = ['e', 'W', 'V'];
const LEATHER: Tone = ['l', 'L', 'B'];
const BOOT: Tone = ['l', 'B', 'B'];

// ------------------------------------------------------------------ templates

const HEAD = [
  '.iSSSSSSS.', 'iiSSSSSSSS', 'iSSSSSSSSS', 'iSSSSSSSSS', 'sSSjjSSSjj', 'sSSeESSSeE',
  'sSSeESSSeE', 'ssSSSSSiSS', 'ssSSSSSSSS', '.ssSSSmmS.', '..ssSSSS..',
];

const CROWN = ['....hhhhHH....', '..hhhhHHHHHH..', '.hhhHHHHHHHHH.', '.hhHHHHHHHHHj.', '.hHHHHHHHHHjj.', '.HHHjHHHjHHHj.'];
/** Cabelos (14 de largura), a partir de 2 px à esquerda e 3 px acima da cabeça. Ordem = `appearance.hairStyle`. */
const HAIR: string[][] = [
  [...CROWN, '.HHj......jHj.', '.Hj........jj.', '.Hj.........j.'],
  [
    '..h...hh..H...', '..hh.hhH.HH.H.', '.hhhhhHHHHHHH.', 'hhhHHHHHHHHHj.', '.hHHHHHHHHHHjj', '.HHjHHjHHjHHj.',
    '.Hj.Hj..j.jHj.', '.Hj........jj.', '.j..........j.',
  ],
  [
    ...CROWN, '.HHHj....jHHj.', '.hHj......HHj.', '.hHj......hHj.', '.hHj......hHj.', '.hHj......hHj.', '.hHj......hHj.',
    '.hHHj....jHHj.', '.hHHj....jHHj.', '.hHHj....jHHj.', '..hHHj..jHHj..', '..hHj....jHj..', '...jj.....j...',
  ],
  [
    '....hhhhhH....', '..hhhhhhHHHH..', '.hhhhhHHHHHHH.', '.hhhHHHHHHHHj.', '.hhHHHHHHHHHj.', '.hHHHHHHHHHjj.',
    '.HHHHHHHj..Hj.', '.HHHHHHj....j.', '.HHHHHj.....j.', '.HHHHj........', '.HHj..........', '.jj...........',
  ],
  ['..............', '..............', '....hhHHHH....', '..hhHHHHHHHH..', '..hHHHHHHHHj..', '..jHjHjHjHjj..', '..j........j..'],
  [
    ...CROWN.slice(0, 5), 'AHHjHHHjHHHHj.', 'AAj.......jHj.', 'hHHj.......jj.', 'hHHj..........', 'hHHj..........', 'hHHj..........',
    'hHj...........', 'hHj...........', '.Hj...........', '.j............',
  ],
];

/** Chapéus por classe (x, y na grade). `crop`: acima dessa linha o cabelo some. */
const HAT: Partial<Record<HeroClass, { x: number; y: number; crop: number; rows: string[] }>> = {
  mago: {
    x: 5, y: 0, crop: 8,
    rows: [
      '............CCCD....', '.........ccCCCDDd...', '........cCCCCDd.....', '.......cCCCCCDD.....', '......cCCCCCCCDD....', '......cCCCCCCCDDd...',
      '.....AAAAAGGAAAAA...', '..ccCCCCCCCCCCCCDDD.', '.dDDDDDDDDDDDDDDDddd',
    ],
  },
  escudeiro: {
    x: 8, y: 1, crop: 9,
    rows: [
      '...AAAA.......', '..AAAAAAA.....', '....eeWWWA....', '..eeeWWWWWVV..', '.eeWWWWWWWWVV.', '.eWWWWWWWWWVV.', '.eWWWWWWWWVVV.',
      '.GGGGGGGGGGGG.', '.WWV......VVV.', '.WV.........V.', '.WV.........V.', '.WV.........V.', '.WWV.......VV.', '..WV.......V..',
    ],
  },
  assassino: {
    x: 7, y: 3, crop: 9,
    rows: [
      '.....DDDDDD.....', '...DDCCDDDDdd...', '..DDCCDDDDDDdd..', '..DCCDDDDDDDDd..', '.DDCDDDDDDDDDdd.', '.DDDDDDDDDDDDdd.', '.DDDd......dDdd.',
      '.DDd.........dd.', '.DDd.........dd.', '.DDd.........dd.', '.DDd.........dd.', '.DDAAAAAAAAAAdd.', '..DDAAAAAAAAdd..', '...DDAAAAAAdd...',
    ],
  },
  arqueiro: {
    x: 4, y: 0, crop: 0,
    rows: ['.eW.............', '.eWW............', '..eWA...........', '..WWA...........', '...WA...........', '...WWA..........', '....WA..........', '.....AAAAAAAAAAA', '......A.........'],
  },
};

const TORSO: Record<HeroClass, string[]> = {
  mago: [
    '..cCCCCCCD..', '.cCCAAAACCD.', 'cCCCCAACCCDD', 'cCCCCAACCCDD', 'cCCCCAACCCDD', '.cCCCAACCDD.', '.cCCCAACCDD.', '.cCCCAACCDD.',
    '.lLLLGGLLLB.', '.cCCCCCCCDD.', '.cCCCDDCCDD.',
  ],
  guerreiro: [
    '..cAAAAAAD..', '.cCCAAAACCD.', 'cCCCCAACCCDD', 'cLCCCCCCCLDD', 'cCLCCCCCLCDD', '.cCLCCCLCDD.', '.cCCLLLCCDD.', '.cCCCDCCCDD.',
    '.lLLLGGLLLB.', '.cCCCDDCCDD.', '.cCCD..DCDD.',
  ],
  escudeiro: [
    '..eWWWWWWV..', '.eWWWWWWWVV.', 'eeWWWAAWWWVV', 'eWWWAAAAWWVV', 'WWWWWAAWWVVV', '.WWWWAAWWVV.', '.VWWWWWWVVV.', '.eWWWWWWWVV.',
    '.lLLLGGLLLB.', '.WWVCCCCWVV.', '.WVCCCCDDVV.',
  ],
  arqueiro: [
    '..LcCCCCCD..', '.cLLCCCCCCD.', 'cCCLLCCCCCDD', 'cCCCLLCCCCDD', 'cCCCCLLCCCDD', '.cCCCCLLCDD.', '.cCCCCCLLDD.', '.cCCCCCCLLD.',
    '.lLLLGGLLLB.', '.cCCCCCCCDD.', '.cCDCCCDCDD.',
  ],
  assassino: [
    '..DDdLLdDd..', '.CDLDDDDLDd.', 'CDDDLDDLDDdd', 'CDDDDLLDDDdd', 'CDDDLDDLDDdd', '.CDLDDDDLdd.', '.DDDLDDLDdd.', '.DDDDLLDDdd.',
    '.lLLLGGLLLB.', '.DDDDDDDddd.', '.DDD.DD.ddd.',
  ],
};
const PLATE = ['..zPPPPPPV..', '.zPPPPPPPVV.', 'zPPPPVPPPPVV', 'PPPPPVPPPPVV', 'PPPPPVPPPVVV', '.PPPPVPPPVV.', '.VVPPVPPVVV.', '.zPPPPPPPVV.'];

// ------------------------------------------------------------------ poses

interface Pose {
  /** Corpo inteiro desce (joelhos dobram); `lean` empurra ombros e cabeça para a frente. */
  drop: number;
  lean: number;
  shift: number;
  /** Mãos em relação ao ombro; pés em relação ao centro (y negativo = levantado). */
  near: Pt;
  far: Pt;
  /** Ângulo da arma em graus: -90 = para cima, 0 = para a frente. */
  angle: number;
  feet: readonly [near: Pt, far: Pt];
  /** Balanço da barra da capa (px para trás) e fase das dobras. */
  cape: number;
  /** Corda do arco puxada (0 a 1). */
  pull?: number;
}

const STAND: Pose['feet'] = [[3, 0], [-4, 0]];
const WIDE: Pose['feet'] = [[7, 0], [-7, 0]];
const LUNGE: Pose['feet'] = [[10, 0], [-6, 0]];
const BRACE: Pose['feet'] = [[4, 0], [-6, 0]];

/** Ciclo do pé: contato, apoio, passagem para trás, impulso, balanço, alcance. O outro pé vai meio ciclo atrás. */
const STEP: Pt[] = [[7, 0], [3, 0], [-2, 0], [-7, -2], [-3, -5], [4, -4]];

type Strike = { near: Pt; far: Pt; angle: number; pull?: number };
/** Preparo, golpe, acompanhamento e recuperação de cada classe. */
const ATTACK: Record<HeroClass, [Strike, Strike, Strike, Strike]> = {
  guerreiro: [{ near: [-1, -6], far: [3, 1], angle: -145 }, { near: [3, 2], far: [-3, 7], angle: 0 }, { near: [5, 8], far: [-4, 7], angle: 50 }, { near: [5, 7], far: [-2, 9], angle: -35 }],
  assassino: [{ near: [1, 2], far: [-4, 4], angle: -130 }, { near: [9, 2], far: [-4, 5], angle: 0 }, { near: [5, 8], far: [16, 3], angle: 45 }, { near: [4, 7], far: [0, 8], angle: -50 }],
  mago: [{ near: [3, 0], far: [-3, 8], angle: -115 }, { near: [7, 2], far: [-4, 5], angle: -25 }, { near: [6, 4], far: [-3, 7], angle: -50 }, { near: [4, 7], far: [-2, 9], angle: -80 }],
  arqueiro: [{ near: [10, 1], far: [12, 2], angle: -90, pull: 1 }, { near: [10, 1], far: [2, 1], angle: -90 }, { near: [9, 3], far: [-2, 4], angle: -90 }, { near: [6, 7], far: [-2, 9], angle: -90 }],
  escudeiro: [{ near: [1, 6], far: [-4, 3], angle: -90 }, { near: [10, 4], far: [-5, 5], angle: -90 }, { near: [8, 5], far: [-3, 2], angle: -90 }, { near: [5, 7], far: [-2, 8], angle: -90 }],
};

/** Postura de cada classe, somada à pose: é ela que dá a silhueta. Só para quem tem rosto próprio. */
const STANCE: Record<HeroClass, { drop: number; lean: number; near: Pt; far: Pt; feet: Pose['feet']; angle: number }> = {
  guerreiro: { drop: 1, lean: 0, near: [2, -1], far: [-2, 0], feet: [[6, 0], [-6, 0]], angle: -90 },
  escudeiro: { drop: 1, lean: 1, near: [-1, -4], far: [-1, 0], feet: [[5, 0], [-7, 0]], angle: -90 },
  arqueiro: { drop: 0, lean: -1, near: [4, -3], far: [1, -2], feet: [[2, 0], [-2, 0]], angle: -90 },
  mago: { drop: 0, lean: 0, near: [3, -5], far: [1, -3], feet: [[3, 0], [-3, 0]], angle: -90 },
  assassino: { drop: 4, lean: 3, near: [-3, -2], far: [0, -2], feet: [[8, 0], [-6, 0]], angle: -62 },
};
function stand(p: Pose, cls: HeroClass, anim: Anim): Pose {
  if (anim !== 'idle' && anim !== 'walk') return p;
  const s = STANCE[cls];
  const walk = anim === 'walk';
  return {
    ...p, drop: p.drop + Math.round(s.drop * (walk ? 0.6 : 1)), lean: p.lean + s.lean,
    near: [p.near[0] + s.near[0], p.near[1] + s.near[1]], far: [p.far[0] + s.far[0], p.far[1] + s.far[1]],
    feet: walk ? p.feet : s.feet, angle: cls === 'assassino' ? s.angle : p.angle,
  };
}

function poseOf(cls: HeroClass, anim: Anim, frame: number, calm: boolean): Pose {
  const n = FRAME_COUNT[anim];
  const f = ((frame % n) + n) % n;
  const rest: Pose = { drop: 0, lean: 0, shift: 0, near: [3, 11], far: [-2, 11], angle: -90, feet: STAND, cape: 0 };
  switch (anim) {
    case 'idle':
      return { ...rest, drop: [0, 1, 1, 0][f], near: [3, [11, 10, 11, 12][f]], far: [-2, [11, 10, 11, 12][f]], cape: calm ? 0 : [0, 0, 1, 1][f] };
    case 'walk': {
      const far = STEP[(f + 3) % 6];
      const near = STEP[f];
      return {
        ...rest, lean: 1, drop: [1, 0, 0, 1, 0, 0][f], feet: [near, far],
        near: [3 - near[0] * 0.45, 10 - Math.abs(near[0]) * 0.15], far: [-1 - far[0] * 0.6, 10 - Math.abs(far[0]) * 0.15],
        cape: calm ? 2 : [3, 2, 3, 4, 3, 2][f],
      };
    }
    case 'guard':
      return {
        ...rest, drop: 3 + f, lean: 1, near: cls === 'escudeiro' ? [7, 6] : cls === 'arqueiro' ? [8, 6] : [5, 7 - f], far: cls === 'arqueiro' ? [6, 7] : [-2, 7],
        angle: cls === 'arqueiro' || cls === 'mago' ? -80 : -55, feet: WIDE, cape: 1 + (calm ? 0 : f),
      };
    case 'attack':
      return { ...rest, ...ATTACK[cls][f], drop: [2, 4, 4, 2][f], lean: [-2, 3, 3, 1][f], shift: [-2, -8, -7, -3][f], feet: [BRACE, LUNGE, LUNGE, WIDE][f], cape: [0, 5, 4, 2][f] };
    case 'cast':
      return {
        ...rest, near: ([[4, 4], [3, -7], [8, -2], [4, 8]] as Pt[])[f], far: ([[3, 5], [-4, -6], [-4, 1], [-2, 9]] as Pt[])[f],
        angle: [-90, -90, -60, -90][f], drop: [2, 0, 1, 0][f], lean: [1, -1, 2, 0][f], shift: [0, 0, -3, -1][f], feet: f ? BRACE : WIDE, cape: [1, 3, 5, 2][f],
      };
    case 'hit':
      return { ...rest, drop: 2, lean: -4, shift: 1, near: [7, 5], far: [-6, 4], angle: -40, feet: [[6, 0], [-2, 0]], cape: 3 };
    case 'sit':
      return { ...rest, drop: 9, lean: 1, near: [7, 6], far: [4, 8], angle: -90, feet: [[10, 0], [6, 0]], cape: 1 };
  }
}

// ------------------------------------------------------------------ traçado

const blank = (): Grid => Array.from({ length: HEROIC_H }, () => Array<string>(HEROIC_W).fill('.'));

/** Cola uma parte por cima; onde ela encosta no que já existe, o vizinho vira o tom escuro (contorno colorido interno). */
function stamp(base: Grid, part: Grid, edge: string | null) {
  if (edge) for (let y = 0; y < HEROIC_H; y++) for (let x = 0; x < HEROIC_W; x++) {
    if (part[y][x] !== '.' || base[y][x] === '.') continue;
    if ([part[y - 1]?.[x], part[y + 1]?.[x], part[y][x - 1], part[y][x + 1]].some((c) => c && c !== '.')) base[y][x] = edge;
  }
  for (let y = 0; y < HEROIC_H; y++) for (let x = 0; x < HEROIC_W; x++) if (part[y][x] !== '.') base[y][x] = part[y][x];
}

/** Segmento grosso com 3 tons: luz do lado de cima/esquerda, sombra do outro. */
function limb(g: Grid, [x0, y0]: Pt, [x1, y1]: Pt, w0: number, w1: number, [hi, mid, lo]: Tone) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0) * 0.8;
  for (let i = 0; i <= n; i++) {
    const w = Math.round(w0 + ((w1 - w0) * i) / n);
    const x = Math.round(x0 + ((x1 - x0) * i) / n - (steep ? (w - 1) / 2 : 0));
    const y = Math.round(y0 + ((y1 - y0) * i) / n - (steep ? 0 : (w - 1) / 2));
    for (let k = 0; k < w; k++) set(g, steep ? x + k : x, steep ? y : y + k, k === 0 ? hi : k === w - 1 ? lo : mid);
  }
}

/** Articulação entre `a` e `b` com ossos de tamanho `l`. `bend` = para que lado dobra. */
function joint([ax, ay]: Pt, [bx, by]: Pt, l: number, bend: number): Pt {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.max(0.01, Math.hypot(dx, dy));
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * bend;
  return [ax + dx / 2 + (dy / d) * h, ay + dy / 2 - (dx / d) * h];
}

function leg(g: Grid, hip: Pt, foot: Pt, cloth: Tone, boot: Tone) {
  const part = blank();
  const ankle: Pt = [foot[0], foot[1] - 2];
  const knee = joint(hip, ankle, 7.75, 1);
  limb(part, hip, knee, 5, 4, cloth);
  limb(part, knee, ankle, 4, 4, cloth);
  // bota: cano na metade de baixo da canela e pé para a frente
  const top: Pt = [knee[0] + (ankle[0] - knee[0]) * 0.35, knee[1] + (ankle[1] - knee[1]) * 0.35];
  limb(part, top, ankle, 4, 4, boot);
  const x = Math.round(foot[0] - 1.5);
  const y = Math.round(foot[1]);
  for (let i = 0; i < 6; i++) {
    if (i < 5) set(part, x + i, y - 1, i ? boot[1] : boot[0]);
    set(part, x + i, y, boot[2]);
  }
  // dobra do cano
  for (let i = 0; i < 4; i++) set(part, Math.round(top[0] - 1.5) + i, Math.round(top[1]), boot === STEEL ? 'G' : 'L');
  stamp(g, part, cloth[2]);
}

function arm(g: Grid, shoulder: Pt, hand: Pt, sleeve: Tone, fore: Tone, glove: Tone, weapon?: (part: Grid) => void, edge: string | null = 'd') {
  const part = blank();
  const elbow = joint(shoulder, hand, 6.2, -1);
  limb(part, shoulder, elbow, 4, 4, sleeve);
  limb(part, elbow, hand, 4, 3, fore);
  stamp(g, part, sleeve[2]);
  if (weapon) {
    const w = blank();
    weapon(w);
    stamp(g, w, edge);
  }
  const [hx, hy] = [Math.round(hand[0]), Math.round(hand[1])];
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) set(g, hx + i, hy + j, i < 0 || j < 0 ? glove[0] : i + j > 1 ? glove[2] : glove[1]);
}

/** Capa atrás do corpo: presa nos ombros, abre para trás e ondula na barra. */
function cape(g: Grid, sx: number, sy: number, end: number, sway: number) {
  const n = end - sy;
  for (let y = sy; y <= end; y++) {
    const k = (y - sy) / n;
    const wave = Math.round(Math.sin(k * 5 + sway) * k);
    const x0 = Math.round(sx - 7 - k * (4 + sway) + wave);
    const x1 = Math.round(sx + 5 - k * (1 + sway * 0.4));
    for (let x = x0; x <= x1; x++) {
      if (y === end && (x + sway) % 3 === 0) continue;
      const fold = (x - Math.round(wave - k * sway) + 40) % 5;
      set(g, x, y, x === x0 ? 'x' : fold === 0 ? 'y' : fold === 1 && k > 0.3 ? 'x' : 'X');
    }
  }
}

// ------------------------------------------------------------------ armas

/** Letras da arma: maiúsculas (básica) ou minúsculas (forjada). */
type Metal = { w: string; v: string; g: string; k: string };
const BASIC: Metal = { w: 'W', v: 'V', g: 'G', k: 'K' };
const FORGED: Metal = { w: 'w', v: 'v', g: 'g', k: 'k' };

const along = ([hx, hy]: Pt, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return (d: number, side = 0): Pt => [hx + Math.cos(a) * d - Math.sin(a) * side, hy + Math.sin(a) * d + Math.cos(a) * side];
};

/** Lâmina com fio claro, meio e sulco escuro, ponta fina, guarda e pomo. */
function blade(g: Grid, hand: Pt, deg: number, len: number, wide: number, m: Metal, t = -1) {
  const at = along(hand, deg);
  const sun = t === 4 ? 1.5 : 0;
  if (deg === -90) len = Math.min(len, Math.max(6, hand[1] - 5));
  for (let d = -4; d <= 2; d += 0.5) { const [x, y] = at(d); set(g, Math.round(x), Math.round(y), d < -3 ? m.g : m.k); }
  for (let d = 3; d <= 3 + len; d += 0.4) {
    const w = d > len ? Math.max(0, wide - 1) : wide;
    const n = Math.round(d);
    // 0: lascada; 2 e 5: fio ondulado ou serrilhado; 3: runas; 6: cores que correm
    const bend = t === 2 && wide < 2 ? Math.sin(d * 1.3) * 0.9 : t === 3 && wide < 2 ? (d / len) ** 2 * -2 : t === 4 && wide < 2 ? Math.sin((d / len) * 3) * -2 : 0;
    for (let s = 0; s <= w; s += 0.5) {
      if (t === 0 && s > w - 0.9 && n % 4 === 1) continue;
      const [x, y] = at(d, s - w / 2 + bend + (t === 5 && s > w - 0.6 && n % 3 === 0 ? 1 : 0));
      const edge = s < 0.6 && w;
      const rune = (t === 3 && n % 4 === 2 && !edge) || (t === 6 && n % 3 === 0);
      set(g, Math.round(x), Math.round(y), rune ? (t === 6 ? m.v : m.g) : edge ? (t === 0 ? m.v : 'e') : s > w - 0.6 && w > 1 ? m.v : m.w);
    }
  }
  for (let s = -wide - 0.5 - sun; s <= wide + 0.5 + sun; s += 0.5) { const [x, y] = at(3, s); set(g, Math.round(x), Math.round(y), m.g); }
}

/** Ponta de cada cajado inicial, do Torto ao Báculo Prismático (9 de largura). */
const STAFF_HEAD: string[][] = [
  ['.........', '...kkk...', '..kw.kk..', '.....kk..', '....wk...', '...kk....', '....k....', '....k....'],
  ['.........', '..ww.ww..', '.wvwwvw..', '..wgkgw..', '...kgk...', '..wkkk...', '...kk....', '....k....'],
  ['....e....', '...eww...', '...eww...', '..eewwv..', '..ewwvv..', '.g.wvv.g.', '.gg.v.gg.', '..ggggg..'],
  ['..g...g..', '.g..e..g.', 'g..eww..g', 'g.eewwv.g', 'g..wwv..g', '.g..v..g.', '..ggggg..', '....g....'],
  ['g.ggggg.g', '.gvvvvvg.', 'gvwwwwwvg', 'gvwwewwvg', 'gvwwwwwvg', '.gvvvvvg.', '..ggggg..', 'g...g...g'],
  ['.v..e..v.', '.vv.w.vv.', '..vewwv..', '..eewwv..', '..ewwvv..', '.gvwvvvg.', '..gg.gg..', '...ggg...'],
  ['....e....', 'g..www..g', '.gewwvvg.', 'eewwwvvvv', '.gwwvvvg.', 'g..vvv..g', '...gvg...', '....g....'],
];

function staff(g: Grid, hand: Pt, deg: number, forged: boolean, m: Metal, t = -1) {
  const at = along(hand, deg);
  const up = deg > -60 ? 8 : deg < -100 ? 11 : Math.min(19, Math.max(8, hand[1] - 6));
  for (let d = -13; d <= up; d += 0.5) {
    const [x, y] = at(d);
    if (y > FLOOR) continue;
    const warp = t === 0 ? Math.round(Math.sin(d * 0.55)) : 0;
    set(g, Math.round(x) + warp, Math.round(y), m.k);
    if (t >= 4) set(g, Math.round(x) + 1, Math.round(y), m.v);
    if (d % 6 === 0) set(g, Math.round(x), Math.round(y), 'L');
  }
  const [cx, cy] = at(up + 2).map(Math.round);
  const head = STAFF_HEAD[t];
  if (head) {
    const map: Record<string, string> = { w: m.w, v: m.v, g: m.g, k: m.k, e: 'e' };
    head.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && set(g, cx - 4 + i, cy - 5 + j, map[c])));
    return;
  }
  const r = forged ? 3 : 2.4;
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const d = Math.hypot(x, y);
    if (d <= r + 0.2) set(g, cx + x, cy + y, forged ? (x + y < -1 ? 'e' : m.w) : x + y < -2 ? 'e' : 'A');
    else if (d <= r + 1.1 && y > 0) set(g, cx + x, cy + y, m.g);
  }
  if (forged) for (const [x, y] of [[-4, -2], [4, -2], [0, -4]]) set(g, cx + x, cy + y, m.g);
}

function bow(g: Grid, [hx, hy]: Pt, forged: boolean, pull: number, m: Metal, t = -1) {
  const h = t >= 0 ? [10, 9, 12, 12, 12, 13, 13][t] : forged ? 13 : 11;
  const y0 = Math.min(Math.round(hy), FLOOR - h);
  const x0 = Math.round(hx);
  const xAt = (y: number) => {
    const k = Math.abs(y) / h;
    // galho torto, pontas recurvas, raio em zigue-zague
    const own = t === 0 ? Math.sin(y * 0.9) * 0.9 : t === 3 || t === 6 ? (k > 0.8 ? (k - 0.8) * 16 : 0) : t === 4 ? (Math.abs(y) % 4 < 2 ? 1 : -0.6) : 0;
    return Math.round(x0 + 1 - 5 * k ** 2 + own);
  };
  for (let y = -h; y <= h; y++) {
    const tip = Math.abs(y) >= h - 1;
    set(g, xAt(y), y0 + y, tip ? m.g : m.k);
    if (!tip) set(g, xAt(y) + 1, y0 + y, Math.abs(y) < 3 ? 'L' : forged ? m.w : 'L');
    if (tip) set(g, xAt(y) + 1, y0 + y - Math.sign(y), m.g);
    // folhas do galho, espinhos do arco sangrento e runas do élfico
    if ((t === 0 && (y === -6 || y === 5)) || (t === 5 && !tip && Math.abs(y) % 4 === 2)) { set(g, xAt(y) + 2, y0 + y, m.w); set(g, xAt(y) + 3, y0 + y - 1, m.w); }
    if (t >= 3 && !tip && Math.abs(y) % 5 === 3) set(g, xAt(y), y0 + y, m.g);
  }
  const tx = xAt(h) - 1;
  const back = tx - Math.round(pull * 6);
  for (let y = -h + 1; y < h; y++) set(g, Math.round(back + ((tx - back) * Math.abs(y)) / h), y0 + y, 'W');
  if (pull) {
    for (let x = back; x < x0 + 5; x++) set(g, x, y0, 'L');
    for (const [x, y] of [[5, 0], [6, 0], [4, -1], [4, 1]]) set(g, x0 + x, y0 + y, 'e');
    for (const y of [-1, 1]) set(g, back - 1, y0 + y, 'A');
  }
}

/** Escudos iniciais: tábuas, bronze redondo, torre, égide, asas, espinhos e prisma. */
function startShield(g: Grid, x0: number, y0: number, w: number, h: number, t: number, m: Metal) {
  const [mx, my] = [(w - 1) / 2, (h - 1) / 2];
  const round = (y: number) => mx - Math.sqrt(Math.max(0, 1 - ((y - my) / (my + 0.4)) ** 2)) * (mx + 0.3);
  const kite = (y: number) => Math.max(y === 0 ? 1 : 0, (y - h * 0.55) * 0.85);
  for (let y = 0; y < h; y++) {
    const cut = Math.ceil(t === 0 ? 0 : t === 1 ? round(y) : t === 2 ? (y === 0 || y === h - 1 ? 1 : 0) : t === 6 ? Math.max(0, Math.abs(y - my) - 4) : kite(y));
    for (let x = cut; x < w - cut; x++) {
      const [dx, dy] = [Math.abs(x - mx), Math.abs(y - h * (t === 1 ? 0.46 : 0.42))];
      const rim = x === cut || x === w - 1 - cut || y === 0 || y === h - 1;
      let c = x < w * 0.3 ? 'e' : x > w * 0.68 ? m.v : m.w;
      if (t === 0) { if (x % 4 === 3) continue; c = (y === 3 || y === h - 4) ? m.g : (x * 5 + y) % 7 === 0 ? m.v : m.w; if (y === 0 && x % 4 === 1) continue; }
      else if (t === 1) c = rim ? m.g : dx + dy < 2.4 ? 'e' : Math.hypot(dx, dy) > 3.6 && Math.hypot(dx, dy) < 4.6 ? m.v : c;
      else if (t === 2) c = rim ? m.v : y % 6 === 3 ? m.g : dx < 1 ? m.v : c;
      else if (t === 3) c = rim ? m.g : dx < 0.6 || (dx + dy > 3 && dx + dy < 4.2) ? m.g : c;
      else if (t === 4) c = rim ? 'e' : dx + dy < 2.6 ? 'e' : y > 2 && (y + Math.round(dx)) % 4 === 0 ? m.g : c;
      else if (t === 5) c = rim ? m.v : dx < 0.6 || Math.abs(dy - dx) < 0.7 ? m.g : c;
      else c = rim ? m.g : [m.w, m.v, m.g, m.k, 'e'][Math.floor((x + y) / 3) % 5];
      set(g, x0 + x, y0 + y, c);
    }
  }
  if (t === 4) for (const s of [-1, w]) for (let k = 0; k < 4; k++) set(g, x0 + s + (s < 0 ? -(k >> 1) : k >> 1), y0 + 1 + k, 'e');
  if (t === 5) for (const y of [2, 7]) for (const s of [-1, w]) { set(g, x0 + s, y0 + y, m.g); set(g, x0 + s, y0 + y + 1, m.v); }
}

function shield(g: Grid, [hx, hy]: Pt, forged: boolean, m: Metal, t = -1) {
  const w = t >= 0 ? [11, 13, 11, 13, 13, 13, 13][t] : forged ? 13 : 11;
  const h = t >= 0 ? [14, 13, 19, 17, 17, 18, 17][t] : forged ? 18 : 15;
  const x0 = Math.round(hx - w / 2) + 1;
  const y0 = Math.min(Math.round(hy - h / 2), FLOOR - h);
  if (t >= 0) return startShield(g, x0, y0, w, h, t, m);
  for (let y = 0; y < h; y++) {
    const cut = Math.max(y === 0 ? 1 : 0, Math.ceil((y - h * 0.58) * 0.85));
    for (let x = cut; x < w - cut; x++) {
      const rim = y === 0 || x === cut || x === w - 1 - cut || y === h - 1;
      const dx = Math.abs(x - (w - 1) / 2);
      const dy = Math.abs(y - h * 0.4);
      // brasão: losango com cruz
      const crest = dx + dy < 3.4 ? (dx < 0.6 || dy < 0.6 ? 'e' : m.g) : null;
      const field = forged ? (x < w * 0.35 ? 'e' : x > w * 0.68 ? m.v : m.w) : x < w * 0.3 ? 'a' : x > w * 0.7 ? 'u' : 'A';
      set(g, x0 + x, y0 + y, rim ? (forged ? m.g : x < w / 2 ? 'e' : 'V') : crest ?? field);
    }
  }
}

// ------------------------------------------------------------------ cicatrizes

function marks(g: Grid, scars: string, hx: number, hy: number, forearm: Pt) {
  const on = (cells: number[][], c: string, over: string) => {
    let n = 0;
    for (const [x, y] of cells) if (over.includes(g[hy + y]?.[hx + x] ?? '?')) { set(g, hx + x, hy + y, c); n++; }
    return n;
  };
  const skin = 'SsieEm';
  if (scars.includes('queimadura') && !on([[7, 7], [8, 7], [8, 8], [9, 8], [7, 8]], 'Q', skin)) on([[5, 5], [6, 6]], 'Q', skin);
  if (scars.includes('corte_rosto')) on([[6, 4], [6, 5], [5, 6], [5, 7]], 'r', skin);
  if (scars.includes('olho')) on([[3, 5], [4, 5], [3, 6], [4, 6], [2, 4], [5, 4], [1, 3], [6, 3]], 'q', skin + 'j');
  if (scars.includes('cabelo_branco') && on([[3, -2], [3, -1], [4, -1], [4, 0], [3, 1]], 'z', 'Hhj') < 2) on([[-1, 3], [-1, 4], [-1, 5], [-1, 6]], 'z', 'Hhj');
  if (scars.includes('braco')) for (let i = -2; i < 3; i++) for (const j of [0, 2]) {
    const [x, y] = [Math.round(forearm[0]) + i, Math.round(forearm[1]) + j];
    if (g[y]?.[x] && g[y][x] !== '.') g[y][x] = 'z';
  }
}

// ------------------------------------------------------------------ montagem

const LIMBS: Record<HeroClass, { sleeve: Tone; fore: Tone; glove: Tone; pants: Tone; boot: Tone }> = {
  guerreiro: { sleeve: SKIN, fore: LEATHER, glove: SKIN, pants: DARK, boot: BOOT },
  escudeiro: { sleeve: STEEL, fore: STEEL, glove: LEATHER, pants: DARK, boot: STEEL },
  arqueiro: { sleeve: CLOTH, fore: LEATHER, glove: SKIN, pants: DARK, boot: BOOT },
  mago: { sleeve: CLOTH, fore: CLOTH, glove: SKIN, pants: DARK, boot: BOOT },
  assassino: { sleeve: DARK, fore: LEATHER, glove: LEATHER, pants: DARK, boot: BOOT },
};

export function buildHeroicGrid(a: Appearance, cls: HeroClass, f: FrameSpec): Grid {
  const g = blank();
  const own = f.gear?.id ? faceOf(f.gear.id) : null;
  const ex = f.gear?.expr ?? 'normal';
  const t = f.gear?.tier ?? -1;
  const p = own ? stand(poseOf(cls, f.anim, f.frame, !!f.calm), cls, f.anim) : poseOf(cls, f.anim, f.frame, !!f.calm);
  const m = LIMBS[cls];
  const forged = isForgedLook(cls, f.gear?.weapon);
  const metal = forged || t >= 0 ? FORGED : BASIC;
  const scars = f.gear?.scars ?? '';
  const cx = 14 + p.shift;
  const top = cx + p.lean;
  const y = p.drop;
  const nearS: Pt = [top + 6, 20 + y];
  const farS: Pt = [top - 5, 20 + y];
  const nearH: Pt = [nearS[0] + p.near[0], nearS[1] + p.near[1]];
  const farH: Pt = [farS[0] + p.far[0], farS[1] + p.far[1]];
  const hipY = Math.min(29 + y, 40);

  cape(g, top, 17 + y, Math.min(FLOOR - 2, 41 + y), p.cape);
  const drawn = f.anim !== 'sit';
  arm(g, farS, farH, [m.sleeve[1], m.sleeve[1], m.sleeve[2]], [m.fore[1], m.fore[1], m.fore[2]], m.glove, !drawn ? undefined : (w) => {
    // a Faca Cega vem sozinha: a outra mão fica vazia
    if (cls === 'assassino' && t !== 0) blade(w, farH, f.anim === 'attack' && f.frame % 4 === 2 ? 0 : p.angle === -90 ? 60 : own && p.angle === -62 ? 50 : p.angle, forged ? 9 : 7, 1, metal, t);
    if (cls === 'escudeiro') blade(w, farH, f.anim === 'idle' || f.anim === 'walk' ? 115 : -120, 11, 1, metal);
  });
  leg(g, [cx - 2, hipY], [cx + p.feet[1][0], FLOOR + p.feet[1][1]], [m.pants[1], m.pants[1], m.pants[2]], m.boot);
  leg(g, [cx + 3, hipY], [cx + p.feet[0][0], FLOOR + p.feet[0][1]], m.pants, m.boot);

  const body = blank();
  if (cls === 'mago' && f.anim !== 'sit') {
    // saia da túnica, aberta na frente, com barra bordada
    for (let r = 27 + y; r <= 41; r++) {
      const k = (r - 27 - y) / 14;
      const x0 = Math.round(cx - 5 + Math.min(0, p.feet[1][0] + 4) * k * 0.6 - k);
      const x1 = Math.round(cx + 6 + Math.max(0, p.feet[0][0] - 3) * k * 0.6 + k);
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0);
        set(body, x, r, r === 40 ? 'A' : x === x0 || x === x0 + 1 ? 'c' : t > 0.75 || (x - x0) % 4 === 3 ? 'D' : 'C');
      }
    }
  }
  const torso = TORSO[cls].map((r) => r);
  if (f.gear?.armor === 'placas') PLATE.forEach((r, i) => (torso[i] = r));
  // o tronco inclina com o ombro: as linhas de cima acompanham `lean`
  torso.forEach((r, i) => overlay(body, [r], 18 + y + i, Math.round(cx - 5 + p.lean * (1 - i / torso.length))));
  stamp(g, body, 'd');

  // pescoço, cabeça e cabelo
  const hx = Math.round(top - 4);
  const hy = 7 + y;
  if (own && cls !== 'assassino') {
    const back = blank();
    spriteHairBack(back, own, hx, hy, p.cape);
    if (HAT[cls]) for (let r = 0; r < HAT[cls]!.crop + y; r++) back[r]?.fill('.');
    stamp(g, back, 'j');
  }
  const face = blank();
  for (let i = 0; i < 5; i++) { set(face, hx + 3 + i, hy + 10, 's'); set(face, hx + 3 + i, hy + 11, 's'); }
  overlay(face, own ? spriteHead(own, ex, !!f.blink || f.anim === 'hit') : HEAD, hy, hx);
  if (!own && (f.blink || f.anim === 'hit')) for (const row of [5, 6]) for (let x = 0; x < 10; x++) if ('eE'.includes(HEAD[row][x])) set(face, hx + x, hy + row, row === 5 ? 'S' : 'E');
  stamp(g, face, 's');
  const hat = HAT[cls];
  const hair = blank();
  overlay(hair, HAIR[a.hairStyle % 6], hy - 3, hx - 2);
  if (own) spriteHairFront(hair, own, hx, hy);
  if (hat) for (let r = 0; r < hat.crop + y; r++) hair[r]?.fill('.');
  if (cls === 'assassino') for (const r of hair) r.fill('.');
  stamp(g, hair, 'j');
  if (hat) {
    const part = blank();
    overlay(part, hat.rows, hat.y + y, hat.x + hx - 10);
    stamp(g, part, cls === 'escudeiro' ? 'V' : 'd');
  }
  if (own && cls !== 'assassino') {
    const over = blank();
    spriteHairOver(over, own, hx, hy, cls);
    stamp(g, over, 'j');
  }

  // ombreiras: do Guerreiro, do Escudeiro ou da Armadura de Placas
  const plate = f.gear?.armor === 'placas';
  const pauldron = (x: number) => {
    if (!plate && cls !== 'guerreiro' && cls !== 'escudeiro') return;
    const part = blank();
    const [hi, mid, lo] = plate ? ['z', 'P', 'V'] : STEEL;
    overlay(part, [`.${hi}${mid}${mid}${mid}.`, `${hi}${hi}${mid}${mid}${mid}${lo}`, `${hi}${mid}${mid}${mid}${lo}${lo}`, plate ? 'GGGGGG' : `${mid}${lo}${lo}${lo}${lo}.`], Math.round(farS[1]) - 2, Math.round(x) - 2);
    stamp(g, part, 'V');
  };
  pauldron(farS[0] - 1);
  arm(g, nearS, nearH, m.sleeve, m.fore, m.glove, !drawn ? undefined : (w) => {
    if (cls === 'guerreiro') blade(w, nearH, p.angle, t >= 0 ? [14, 15, 18, 20, 19, 20, 20][t] : forged ? 20 : 17, t >= 0 ? [2, 2, 2, 4, 3, 3, 3][t] : forged ? 3 : 2, metal, t);
    else if (cls === 'mago') staff(w, nearH, p.angle, forged, metal, t);
    else if (cls === 'assassino') blade(w, nearH, p.angle === -90 ? -70 : p.angle, t >= 0 ? [7, 8, 10, 9, 10, 11, 11][t] : forged ? 10 : 8, 1, metal, t);
    else if (cls === 'arqueiro') bow(w, nearH, forged, p.pull ?? 0, metal, t);
  }, cls === 'arqueiro' ? null : 'd');
  pauldron(nearS[0] - 1);
  if (cls === 'escudeiro' && drawn) {
    const part = blank();
    shield(part, nearH, forged, metal, t);
    stamp(g, part, 'V');
  }
  if (scars) marks(g, scars, hx, hy, [farS[0] + p.far[0] * 0.4, farS[1] + 5]);
  return g;
}
