import type { IslandTheme } from '../../types';
import { rgb } from './pix';

/** Tons da Ilha (V9.0). A geometria é a mesma em todo tema: só o material e a luz mudam. */
export interface Skin {
  grass: string[];
  /** Puxa a cor das copas: tom e quanto. */
  leaf: [string, number];
  stone: string[];
  joint: string;
  /** Multiplica a cor do mar e do rio. */
  water: [number, number, number];
  /** Chama de lampiões e tochas: miolo, corpo e halo. */
  torch: [string, string, string];
  /** Véu de cor sobre a ilha inteira. */
  grade: { color: string; alpha: number };
  /** Cor única dos estandartes; null = cada prédio tem a sua (ou a do Mestre). */
  flag: string | null;
  /** Telhado comum a todos os prédios, com um resto da cor de cada um. */
  roof: { base: string[]; shadow: string; keep: number } | null;
}

export const SKINS: Record<IslandTheme, Skin> = {
  livre: {
    grass: ['#2f7a34', '#37883a', '#3f9640', '#4aa548', '#5bb553'], leaf: ['#ffffff', 0], stone: ['#8b8f98', '#979ba4', '#a4a8b0', '#b1b5bc'], joint: '#6d6a5e',
    water: [1, 1, 1], torch: ['#fde68a', '#fbbf24', '#fbbf24'], grade: { color: '#ffffff', alpha: 0 }, flag: null, roof: null,
  },
  niflheim: {
    grass: ['#2b4d49', '#325852', '#3a645b', '#447166', '#568377'], leaf: ['#2c4a5c', 0.45], stone: ['#3d434f', '#484f5c', '#545c6a', '#626b7a'], joint: '#272b34',
    water: [0.5, 0.6, 0.74], torch: ['#ddd6fe', '#818cf8', '#7c6cf6'], grade: { color: '#1e2a55', alpha: 0.13 }, flag: '#a5b4fc',
    roof: { base: ['#1d222d', '#262c39', '#323a49'], shadow: '#10131a', keep: 0.2 },
  },
  eldorado: {
    grass: ['#4d7f2e', '#5a8f34', '#699e3a', '#7bad43', '#91bd52'], leaf: ['#c9a227', 0.22], stone: ['#d3c8ae', '#ded4bc', '#e9e0ca', '#f4eddb'], joint: '#a8905c',
    water: [1.06, 1.05, 0.98], torch: ['#fff7d6', '#fcd34d', '#fbbf24'], grade: { color: '#ffb04a', alpha: 0.1 }, flag: '#fbbf24',
    roof: { base: ['#b7791f', '#d39a2c', '#edc04a'], shadow: '#7a4f12', keep: 0.1 },
  },
};

const GOLDS = new Set(['#fbbf24', '#fde68a', '#fde047'].map(rgb));
type Tone = (c: number) => number;
const same: Tone = (c) => c;

/** Matiz em graus, saturação, brilho e pureza da cor (0 = cinza) de 0 a 1. */
function hsl(c: number): [number, number, number, number] {
  const [r, g, b] = [c & 255, (c >> 8) & 255, (c >> 16) & 255].map((v) => v / 255);
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  const l = (hi + lo) / 2;
  const d = hi - lo;
  if (!d) return [0, 0, l, 0];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l, d];
}

function fromHsl(h: number, s: number, l: number): number {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * Math.max(0, Math.min(1, l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))));
  };
  return (0xff000000 | (f(4) << 16) | (f(8) << 8) | f(0)) >>> 0;
}

/** Troca o material: pedra e madeira viram pedra negra e aço, ou mármore e ouro. Vidro, flores e runas ficam. */
function toneOf(theme: IslandTheme): Tone {
  if (theme === 'livre') return same;
  const nif = theme === 'niflheim';
  const memo = new Map<number, number>();
  const make: Tone = (c) => {
    if (GOLDS.has(c)) return nif ? rgb('#b9c5d8') : c;
    const [h, s, l, pure] = hsl(c);
    if (pure < 0.16) return nif ? fromHsl(222, 0.15, 0.07 + l * 0.36) : fromHsl(42, 0.3, Math.min(0.96, 0.42 + l * 0.62));
    if (h > 8 && h < 50 && s < 0.85) return nif ? fromHsl(214, 0.13, 0.07 + l * 0.5) : fromHsl(41, l < 0.34 ? 0.62 : 0.5, 0.24 + l * 0.66);
    return c;
  };
  return (c) => {
    if (!c) return 0;
    let v = memo.get(c);
    if (v === undefined) memo.set(c, (v = make(c)));
    return v;
  };
}
const TONES: Record<IslandTheme, Tone> = { livre: same, niflheim: toneOf('niflheim'), eldorado: toneOf('eldorado') };

let current: IslandTheme = 'livre';
export const currentTheme = () => current;
export const currentTone = () => TONES[current];

/** Tudo que for modelado dentro de `make` sai com o material do tema. */
export function inTheme<R>(theme: IslandTheme, make: () => R): R {
  const before = current;
  current = theme;
  try {
    return make();
  } finally {
    current = before;
  }
}
