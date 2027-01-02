import type { HeroClass } from '../../../types';
import { mix, rgba, shade } from '../../palette';
import { cel, flat, inkOf, line, outline, oval, pen, round, shape, type Ctx } from '../brush';
import { dollOf, type Costume } from '../doll/doll';
import { poseOf, type PoseId } from '../doll/poses';
import { solve, type Joint } from '../doll/skeleton';
import type { Frame, Look } from '../look';
import type { Part, Puppet } from '../puppet';
import { HEADS, type HeadId } from './heads';

/** O que um monstro sabe fazer em cena. */
export type Act = 'parado' | 'andar' | 'guarda' | 'atacar' | 'conjurar' | 'ferido' | 'cair';
/** Um corpo que se mexe: monstro de qualquer forma. */
export interface Foe {
  puppet: Puppet;
  joints(act: Act, t: number, k?: number): Record<string, Joint>;
  hidden(id: string): boolean;
}

export type Arm = 'espada' | 'espadao' | 'clava' | 'cajado' | 'picareta' | 'lanca' | 'arco' | 'pena' | 'tesoura' | 'balanca' | 'livro' | 'carta' | 'machado';
type Extra = 'asas' | 'cubos' | 'cristais' | 'cartas' | 'bracos' | 'fios' | 'paginas' | 'ossos';
export interface Figure {
  head: HeadId;
  color: string;
  trim: string;
  glow: string;
  skin?: string;
  cls: HeroClass;
  frame: Frame;
  height: number;
  plated?: boolean;
  cape?: string;
  arm: Arm | null;
  extra?: Extra[];
  /** Sem barra de roupa: corpo de osso ou de pele. */
  bare?: boolean;
}

const BIG: Frame = { shoulder: 1.45, chest: 1.4, waist: 1.3, hip: 1.15, neck: 1.4, arm: 1.5, leg: 1.35, hand: 1.5 };
const WAR: Frame = { shoulder: 1.25, chest: 1.16, waist: 1, hip: 0.98, neck: 1.2, arm: 1.2, leg: 1.1, hand: 1.15 };
const ROBE: Frame = { shoulder: 1.05, chest: 0.98, waist: 0.92, hip: 1.05, neck: 0.9, arm: 0.9, leg: 0.9, hand: 1 };
const THIN: Frame = { shoulder: 0.84, chest: 0.72, waist: 0.5, hip: 0.72, neck: 0.7, arm: 0.52, leg: 0.5, hand: 0.95 };
const LADY: Frame = { shoulder: 0.95, chest: 0.94, waist: 0.74, hip: 1.05, neck: 0.85, arm: 0.88, leg: 0.98, hand: 0.9 };

export const FIGURES = {
  goblin: { head: 'goblin', color: '#7a5230', trim: '#c9a227', glow: '#fde047', skin: '#65a30d', cls: 'assassino', frame: { ...ROBE, shoulder: 0.95, arm: 0.95, leg: 0.95, hand: 1.3 }, height: 0.72, arm: 'machado' },
  skeleton: { head: 'caveira', color: '#4b4038', trim: '#8b5a2b', glow: '#f87171', skin: '#e7e5e4', cls: 'arqueiro', frame: THIN, height: 0.94, arm: 'arco', bare: true, extra: ['ossos'] },
  ogro: { head: 'ogro', color: '#5b4630', trim: '#a16207', glow: '#fde047', skin: '#7c9a3a', cls: 'guerreiro', frame: BIG, height: 1.02, arm: 'clava' },
  lich: { head: 'lich', color: '#5b21b6', trim: '#fbbf24', glow: '#67e8f9', cls: 'mago', frame: ROBE, height: 1.02, arm: 'cajado', cape: '#2e1065' },
  cavaleiro: { head: 'cavaleiro', color: '#2b3342', trim: '#b91c1c', glow: '#ef4444', cls: 'guerreiro', frame: WAR, height: 1.06, plated: true, arm: 'espadao', cape: '#4c0519' },
  sentinela: { head: 'sentinela', color: '#8b6b4a', trim: '#c2763a', glow: '#fb923c', cls: 'escudeiro', frame: BIG, height: 1, plated: true, arm: null },
  capataz: { head: 'capataz', color: '#6f7c8d', trim: '#67e8f9', glow: '#67e8f9', cls: 'guerreiro', frame: { ...BIG, waist: 1.15 }, height: 1, plated: true, arm: 'picareta', extra: ['cristais'] },
  vane: { head: 'vane', color: '#4b5563', trim: '#fbbf24', glow: '#fb923c', cls: 'guerreiro', frame: WAR, height: 1.06, plated: true, arm: 'espadao', cape: '#991b1b' },
  arcebispo: { head: 'arcebispo', color: '#57534e', trim: '#d97706', glow: '#fb923c', cls: 'mago', frame: ROBE, height: 1.04, arm: 'cajado', cape: '#292524' },
  soberano: { head: 'soberano', color: '#3f3f5a', trim: '#b08d3c', glow: '#c084fc', cls: 'guerreiro', frame: { ...WAR, shoulder: 1.36, arm: 1.3 }, height: 1.1, plated: true, arm: 'espadao', cape: '#3b0764' },
  arquivista: { head: 'arquivista', color: '#57534e', trim: '#fde68a', glow: '#fde68a', cls: 'mago', frame: ROBE, height: 1.04, arm: 'livro', extra: ['paginas'] },
  reflexo: { head: 'reflexo', color: '#6366f1', trim: '#e0e7ff', glow: '#a5f3fc', cls: 'assassino', frame: WAR, height: 1.04, plated: true, arm: 'espada', cape: '#312e81' },
  comandante: { head: 'comandante', color: '#7f1d1d', trim: '#fbbf24', glow: '#fde047', cls: 'guerreiro', frame: WAR, height: 1.08, plated: true, arm: 'espadao', cape: '#1f2937' },
  valquiria: { head: 'valquiria', color: '#e5e7eb', trim: '#f1c75b', glow: '#38bdf8', skin: '#f0d5bd', cls: 'guerreiro', frame: LADY, height: 1.04, plated: true, arm: 'lanca', extra: ['asas'] },
  arquiteto: { head: 'arquiteto', color: '#15233d', trim: '#22d3ee', glow: '#22d3ee', cls: 'mago', frame: ROBE, height: 1.08, arm: null, extra: ['cubos'] },
  crupie: { head: 'crupie', color: '#0f766e', trim: '#fcd34d', glow: '#fcd34d', skin: '#f5f0e6', cls: 'mago', frame: ROBE, height: 1.06, arm: 'carta', extra: ['bracos', 'cartas'] },
  tecela: { head: 'tecela', color: '#9d174d', trim: '#f9a8d4', glow: '#f472b6', skin: '#f3e6ea', cls: 'mago', frame: LADY, height: 1.06, arm: 'tesoura', extra: ['bracos', 'fios'] },
  mestre_caido: { head: 'mestre_caido', color: '#334155', trim: '#94a3b8', glow: '#7dd3fc', cls: 'mago', frame: WAR, height: 1.06, arm: 'espada', cape: '#0f172a' },
  juiz: { head: 'juiz', color: '#6b625c', trim: '#fbbf24', glow: '#fde68a', cls: 'mago', frame: { ...BIG, arm: 1.15, leg: 1.1 }, height: 1.06, arm: 'balanca', cape: '#1c1917' },
  escriba: { head: 'escriba', color: '#9a3412', trim: '#fbbf24', glow: '#fdba74', cls: 'mago', frame: ROBE, height: 1.06, arm: 'pena', extra: ['paginas'] },
  gemeos: { head: 'gemeos', color: '#475569', trim: '#e2e8f0', glow: '#38bdf8', cls: 'guerreiro', frame: WAR, height: 1.04, plated: true, arm: 'espada', cape: '#1e293b' },
  primeiro: { head: 'primeiro', color: '#e7e5e4', trim: '#fbbf24', glow: '#fbbf24', skin: '#e7e5e4', cls: 'mago', frame: { ...WAR, arm: 1 }, height: 1.12, arm: 'cajado', cape: '#d6c28a', extra: ['asas'] },
} satisfies Record<string, Figure>;
export type FigureId = keyof typeof FIGURES;

function drawArm(ctx: Ctx, arm: Arm, color: string, trim: string, glow: string) {
  const wood = '#6b4a2f';
  const iron = mix('#c3ccd8', color, 0.2);
  const o = { shade: 4, rim: 2.4, ink: 2.6 };
  const pole = (a: number, b: number, w = 9, c = wood) => cel(ctx, round(a, -w / 2, b - a, w, 4), c, o);
  const blade = (L: number, w: number) => {
    cel(ctx, shape([10, -w], [L * 0.84, -w * 1.15], [L, 0], [L * 0.84, w * 1.15], [10, w]), iron, { ...o, shade: w * 0.6 });
    outline(ctx, line([18, 0], [L * 0.8, 0]), glow, 2.6);
    pole(-24, 12, 10);
    cel(ctx, round(6, -27, 11, 54, 5), trim, o);
  };
  switch (arm) {
    case 'espada': return blade(138, 11);
    case 'espadao': return blade(186, 18);
    case 'clava': pole(-26, 70, 15); cel(ctx, shape([56, -18], [90, -38, 148, -30], [170, 0, 148, 30], [90, 38, 56, 18]), wood, { ...o, shade: 9 }); for (const [x, y] of [[92, -28], [124, -32], [148, -22], [96, 28], [130, 31]]) cel(ctx, shape([x - 8, y * 0.8], [x + 2, y * 1.7], [x + 9, y * 0.8]), iron, o); return;
    case 'cajado': pole(-96, 118); cel(ctx, shape([104, 0], [112, -34, 150, -30], [132, -14, 134, 0], [132, 14, 150, 30], [112, 34, 104, 0]), trim, o); ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 20; cel(ctx, oval(146, 0, 15), glow, o); ctx.restore(); return;
    case 'picareta': pole(-40, 118, 12); cel(ctx, shape([100, -10], [110, -52, 82, -86], [134, -58, 128, 0], [134, 58, 82, 86], [110, 52, 100, 10]), '#9fe9fb', { ...o, shade: 7 }); return;
    case 'lanca': pole(-110, 150, 8, trim); cel(ctx, shape([146, -14], [176, -18, 216, 0], [176, 18, 146, 14]), iron, o); return;
    case 'machado': pole(-22, 78); cel(ctx, shape([50, 4], [44, 34, 34, 42], [66, 54, 92, 42], [80, 30, 76, 4]), iron, o); return;
    case 'arco': outline(ctx, line([98, -32], [-98, -32]), '#e7e5e4', 2); cel(ctx, shape([100, -34], [62, 18, 0, 12], [-62, 18, -100, -34], [-50, 2, 0, -2], [50, 2, 100, -34]), wood, o); return;
    case 'pena': cel(ctx, shape([-30, 0], [10, -22, 96, -44], [150, -34, 168, 4], [120, 18, 60, 12], [10, 8, -30, 0]), '#fdf6e3', { ...o, shade: 8 }); outline(ctx, line([-40, 2], [60, -8, 160, 2]), shade(color, -0.3), 4); return;
    case 'tesoura': for (const s of [-1, 1]) { cel(ctx, shape([10, 0], [70, s * 26], [150, s * 10], [70, s * 8]), iron, o); outline(ctx, oval(-16, s * 15, 15, 12), trim, 7); } return;
    case 'balanca': pole(-40, 96, 9, trim); cel(ctx, round(88, -74, 10, 148, 5), trim, o); for (const s of [-1, 1]) { outline(ctx, line([92, s * 70], [40, s * 88]), trim, 2.4); outline(ctx, line([92, s * 70], [40, s * 48]), trim, 2.4); cel(ctx, shape([42, s * 44], [18, s * 68, 42, s * 92]), trim, o); } return;
    case 'livro': cel(ctx, round(-34, 0, 76, 20, 4), color, o); cel(ctx, shape([-30, 0], [4, -12, 4, 4], [4, -12, 40, 0], [40, 10], [-30, 10]), '#fdf6e3', o); return;
    case 'carta': for (const a of [-0.5, -0.16, 0.18, 0.52]) { ctx.save(); ctx.rotate(a); cel(ctx, round(8, -14, 48, 28, 5), '#fffaf0', { ...o, shade: 3 }); flat(ctx, shape([32, -8], [40, 0], [32, 8], [24, 0]), a > 0 ? '#111827' : '#dc2626'); ctx.restore(); } return;
  }
}

/** Peças a mais, presas ao tronco. `T` é a altura do tronco. */
function extras(kinds: Extra[], f: Figure, T: number, s: number): Part[] {
  const out: Part[] = [];
  const part = (id: string, bone: string, z: number, box: Part['box'], draw: (ctx: Ctx) => void) => out.push({ id, bone, z, box, draw: (ctx) => { pen.k = 1.15; draw(ctx); pen.k = 1; } });
  const o = { shade: 6, rim: 2.6, ink: 2.6 };
  for (const k of kinds) {
    if (k === 'asas') for (const side of [-1, 1]) part(`asa${side}`, side < 0 ? 'asaN' : 'asaF', side < 0 ? 3 : 1, [-260, -230, 520, 420], (ctx) => {
      ctx.scale(side < 0 ? 1 : -1, 1);
      for (let i = 5; i >= 0; i--) cel(ctx, shape([-4, 6 + i * 7], [-120 + i * 8, -96 + i * 30, -236 + i * 24, -110 + i * 52], [-168 + i * 18, -20 + i * 30, -10, 34 + i * 9]), i % 2 ? mix(f.color, '#ffffff', 0.55) : '#ffffff', o);
      cel(ctx, shape([6, -6], [-60, -74, -150, -92], [-84, -24, 0, 26]), mix(f.color, f.trim, 0.28), o);
    });
    if (k === 'bracos') for (const [i, a] of [[0, -0.7], [1, -1.25], [2, 0.75], [3, 1.3]]) part(`bracoX${i}`, `extra${i}`, 4, [-60, -40, 120, 250], (ctx) => {
      ctx.rotate(a > 0 ? -0.2 : 0.2);
      cel(ctx, shape([-11, 0], [0, -14, 11, 0], [14, 70, 20 * Math.sign(a), 104], [30 * Math.sign(a), 150, 8 * Math.sign(a), 176], [-10 + 12 * Math.sign(a), 170], [0, 100, -11, 0]), i < 2 ? f.color : shade(f.color, -0.2), o);
      cel(ctx, oval(6 * Math.sign(a), 184, 15, 17), f.skin ?? '#f5f0e6', o);
    });
    if (k === 'cubos') for (let i = 0; i < 5; i++) part(`cubo${i}`, `orbita${i}`, i % 2 ? 70 : 3, [-40, -40, 80, 80], (ctx) => {
      const r = 15 + (i % 3) * 5;
      cel(ctx, shape([0, -r], [r, -r * 0.5], [r, r * 0.6], [0, r * 1.1], [-r, r * 0.6], [-r, -r * 0.5]), f.color, { ...o, rim: 4 });
      for (const [x, y] of [[0, -r], [r, r * 0.6], [-r, r * 0.6]] as const) outline(ctx, line([0, 0], [x, y]), f.glow, 2.4);
    });
    if (k === 'paginas') for (let i = 0; i < 5; i++) part(`pagina${i}`, `orbita${i}`, i % 2 ? 70 : 3, [-30, -36, 60, 72], (ctx) => {
      cel(ctx, shape([-16, -22], [0, -28, 17, -20], [15, 20], [0, 14, -18, 22]), '#fdf6e3', { ...o, shade: 4 });
      for (const y of [-12, -4, 4, 11]) outline(ctx, line([-10, y], [9, y - 1]), rgba('#5b3a2a', 0.7), 1.6);
    });
    if (k === 'cartas') for (let i = 0; i < 5; i++) part(`carta${i}`, `orbita${i}`, i % 2 ? 70 : 3, [-30, -36, 60, 72], (ctx) => {
      cel(ctx, round(-15, -22, 30, 44, 5), '#fffaf0', { ...o, shade: 4 });
      flat(ctx, shape([0, -11], [8, 0], [0, 11], [-8, 0]), i % 2 ? '#dc2626' : '#111827');
    });
    if (k === 'cristais') part('cristais', 'torso', 47, [-s - 70, -T - 90, s * 2 + 140, 170], (ctx) => {
      for (const [x, h, a] of [[-s, 74, -0.55], [-s * 0.72, 92, -0.2], [s * 0.8, 84, 0.25], [s * 1.04, 60, 0.6]]) { ctx.save(); ctx.translate(x, -T + 10); ctx.rotate(a); cel(ctx, shape([-13, 8], [-15, -h * 0.6], [0, -h], [15, -h * 0.6], [13, 8]), '#8cecff', { ...o, rim: 5 }); ctx.restore(); }
    });
    if (k === 'fios') part('fios', 'torso', 1, [-190, -T - 190, 380, 260], (ctx) => { for (const [x, y] of [[-170, -120], [-110, -170], [-30, -186], [90, -176], [160, -120]]) outline(ctx, line([0, -T * 0.7], [x * 0.5, -T * 0.6 + y * 0.4, x, -T + y * 0.9 + 30]), rgba(f.trim, 0.85), 2.2); });
    if (k === 'ossos') part('costelas', 'torso', 34, [-s * 1.2, -T - 20, s * 2.4, T + 40], (ctx) => {
      const c = f.skin!;
      cel(ctx, round(-5, -T, 11, T, 4), c, o);
      for (let i = 0; i < 4; i++) outline(ctx, line([-s * 0.8, -T * (0.9 - i * 0.14)], [0, -T * (0.76 - i * 0.14), s * 0.84, -T * (0.9 - i * 0.14)]), inkOf(c), 11);
      for (let i = 0; i < 4; i++) outline(ctx, line([-s * 0.8, -T * (0.9 - i * 0.14)], [0, -T * (0.76 - i * 0.14), s * 0.84, -T * (0.9 - i * 0.14)]), c, 6.5);
      cel(ctx, shape([-s * 0.7, -T * 0.1], [0, -T * 0.24, s * 0.7, -T * 0.1], [s * 0.3, 12], [-s * 0.3, 12]), c, o);
    });
  }
  return out;
}

/** Veste um corpo de gente com a pele de um monstro. */
export function figureFoe(id: FigureId, f: Figure, color: string, skin = f.skin ?? mix(color, '#2b2633', 0.5)): Foe {
  const bone = f.extra?.includes('ossos');
  const look: Look = {
    id, sex: 'masculino', cls: f.cls, rarity: f.plated ? 3 : 1, build: 'atletico', frame: f.frame, height: f.height, skin,
    hair: { cut: 'curto', color: '#000000', bangs: 0, side: 1 },
    face: { shape: 'fino', eyes: 'frio', iris: '#000000', iris2: null, lashes: false, brow: 1, arch: 0, tilt: 0, nose: 0, mouth: 0, facial: null, wear: null, earring: null, freckles: false, mark: null, markColor: '#000000' },
    outfit: { main: bone ? skin : color, accent: f.trim, cloak: f.cape ?? color, metal: color, armor: f.plated ? 'placas' : null, collar: f.cls === 'mago' ? 2 : 0, pauldron: f.plated ? 1 : 0, belt: 1, boots: 2, trim: 3, cape: !!f.cape },
    weapon: { style: null, quality: null, tier: 1, bare: true }, scars: [], hurt: false, blink: 4,
  };
  const key = `${id}:${color}`;
  const T = 158 * f.height;
  const costume: Costume = {
    key, bare: f.bare, head: (ctx) => HEADS[f.head](ctx, f.head === 'goblin' || f.head === 'ogro' || f.head === 'caveira' ? skin : color, f.glow),
    weapon: f.arm ? (ctx) => drawArm(ctx, f.arm!, color, f.trim, f.glow) : (ctx) => flat(ctx, oval(0, 0, 0.1), color),
    extra: extras(f.extra ?? [], f, T, 47 * f.frame.shoulder),
  };
  const doll = dollOf(look, 'normal', costume);
  // o arqueiro segura o arco com a mão de longe
  const parts = doll.parts.map((p) => (f.arm === 'arco' && p.id === 'arma' ? { ...p, bone: 'handF' } : p)).filter((p) => !bone || p.id !== 'tronco');
  return {
    puppet: { key, parts, tall: doll.tall },
    hidden: () => false,
    joints(act, t, k) {
      const pose = poseOf((act === 'parado' ? 'guarda' : act) as PoseId, { t, k, cls: f.arm === 'arco' ? 'arqueiro' : f.cls === 'mago' || f.arm === null ? 'mago' : 'guerreiro' });
      const j: Record<string, Joint> = solve(doll.dims, pose);
      const top = j.torso;
      const up = { x: top.x + Math.sin(top.r) * T * 0.8, y: top.y - Math.cos(top.r) * T * 0.8 };
      const flap = Math.sin(t * 3.4) * 0.2 - (act === 'atacar' ? 0.3 : 0);
      j.asaN = { ...up, r: top.r + flap };
      j.asaF = { ...up, r: top.r - flap };
      for (let i = 0; i < 4; i++) j[`extra${i}`] = { ...up, r: top.r + [2.1, 1.45, -2.1, -1.45][i] + Math.sin(t * 2 + i * 1.7) * 0.2 };
      for (let i = 0; i < 5; i++) { const a = t * 0.9 + (i / 5) * Math.PI * 2; j[`orbita${i}`] = { x: up.x + Math.cos(a) * 135, y: up.y - 10 + Math.sin(a) * 74, r: Math.sin(t + i) * 0.4 }; }
      return j;
    },
  };
}
