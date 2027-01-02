import type { Frame, Look } from '../look';

/** Mini (chibi, no Lobby e nas listas) ou Normal (na missão e na ficha). */
export type BodySize = 'mini' | 'normal';

/**
 * Medidas em unidades de cabeça: a cabeça tem 100 de altura.
 * O herói olha para a direita, em três quartos: "N" é o lado de perto (esquerda da tela), "F" o de longe.
 */
export interface Dims {
  size: BodySize;
  head: number;
  neck: number;
  torso: number;
  shoulder: number;
  chest: number;
  waist: number;
  hip: number;
  armU: number;
  armL: number;
  armW: number;
  hand: number;
  legU: number;
  legL: number;
  legW: number;
  foot: number;
  /** Altura em pé, do chão ao topo da cabeça. */
  tall: number;
}

const BASE: Record<BodySize, Omit<Dims, 'size' | 'tall'>> = {
  mini: { head: 1, neck: 3, torso: 56, shoulder: 25, chest: 25, waist: 21, hip: 21, armU: 27, armL: 25, armW: 17, hand: 10, legU: 31, legL: 31, legW: 22, foot: 15 },
  normal: { head: 0.94, neck: 15, torso: 158, shoulder: 47, chest: 42, waist: 33, hip: 33, armU: 84, armL: 78, armW: 25, hand: 14, legU: 128, legL: 122, legW: 37, foot: 21 },
};

/** O chibi exagera menos o porte: a cabeça domina. */
const soften = (v: number, size: BodySize) => (size === 'mini' ? 1 + (v - 1) * 0.55 : v);

export function dimsOf(look: Pick<Look, 'frame' | 'height'>, size: BodySize): Dims {
  const b = BASE[size];
  const f = Object.fromEntries(Object.entries(look.frame).map(([k, v]) => [k, soften(v, size)])) as unknown as Frame;
  // a altura muda o corpo, não a cabeça
  const h = size === 'mini' ? 1 + (look.height - 1) * 0.7 : look.height;
  const d = {
    size, head: b.head, neck: b.neck * h, torso: b.torso * h,
    shoulder: b.shoulder * f.shoulder, chest: b.chest * f.chest, waist: b.waist * f.waist, hip: b.hip * f.hip,
    armU: b.armU * h, armL: b.armL * h, armW: b.armW * f.arm, hand: b.hand * f.hand,
    legU: b.legU * h, legL: b.legL * h, legW: b.legW * f.leg, foot: b.foot,
  };
  return { ...d, tall: d.legU + d.legL + d.foot + d.torso + d.neck + 100 * d.head };
}

export const BONES = ['hip', 'torso', 'head', 'armNU', 'armNL', 'handN', 'armFU', 'armFL', 'handF', 'legNU', 'legNL', 'footN', 'legFU', 'legFL', 'footF', 'skirt', 'cape', 'hair'] as const;
export type Bone = (typeof BONES)[number];
export interface Joint { x: number; y: number; r: number; /** Achatar e esticar (só os monstros moles). */ sx?: number; sy?: number }
export type Joints<B extends string = Bone> = Record<B, Joint>;

/** Parte de cima, parte de baixo e mão ou pé. Graus; positivo = para a frente. */
export type Limb = readonly [number, number, number];
export type Eyes = 'abertos' | 'meio' | 'fechados';
export type Prop = 'arma' | 'martelo' | 'livro' | 'colher' | 'concha' | 'serra' | 'caneca' | 'pao' | 'vassoura' | null;

export interface Pose {
  hip: number;
  torso: number;
  head: number;
  armN: Limb;
  armF: Limb;
  legN: Limb;
  legF: Limb;
  /** Balanço do cabelo e da capa. */
  sway: number;
  /** Altura extra (pulo) e deslocamento. */
  lift: number;
  dx: number;
  /** Pé plantado no chão, qualquer que seja a perna. */
  flat: boolean;
  /** De costas para quem olha. */
  away: boolean;
  eyes: Eyes;
  hold: Prop;
}

/** Até onde cada osso gira, em graus. */
export const LIMITS: { hip: [number, number]; torso: [number, number]; head: [number, number]; arm: [number, number][]; leg: [number, number][]; sway: [number, number] } = {
  hip: [-95, 95], torso: [-50, 70], head: [-45, 45],
  arm: [[-155, 200], [-5, 150], [-95, 95]],
  leg: [[-65, 130], [-150, 5], [-50, 60]],
  sway: [-45, 45],
};

const RAD = Math.PI / 180;
/** Ponto local (x, y) preso a uma junta. */
export const at = (j: Joint, x: number, y: number) => {
  const c = Math.cos(j.r);
  const s = Math.sin(j.r);
  return { x: j.x + x * c - y * s, y: j.y + x * s + y * c };
};

/** Resolve o esqueleto: posição e giro (radianos) de cada osso, com o chão em y = 0. */
export function solve(d: Dims, p: Pose): Joints {
  const j = {} as Joints;
  j.hip = { x: 0, y: 0, r: p.hip * RAD };
  j.torso = { x: 0, y: 0, r: j.hip.r + p.torso * RAD };
  const neck = at(j.torso, 0, -d.torso - d.neck * 0.6);
  j.head = { ...neck, r: j.torso.r + p.head * RAD };
  j.hair = { ...at(j.head, 0, -45 * d.head), r: j.head.r + p.sway * RAD };
  j.cape = { ...at(j.torso, 0, -d.torso * 0.94), r: j.torso.r * 0.4 + p.sway * RAD * 0.8 };
  const limb = (from: Joint, x: number, y: number, a: Limb, up: number, low: number): [Joint, Joint, Joint] => {
    const top = { ...at(from, x, y), r: from.r - a[0] * RAD };
    const mid = { ...at(top, 0, up), r: top.r - a[1] * RAD };
    return [top, mid, { ...at(mid, 0, low), r: mid.r - a[2] * RAD }];
  };
  const sx = d.shoulder - d.armW * 0.32;
  const sy = -d.torso + d.armW * 0.55;
  [j.armNU, j.armNL, j.handN] = limb(j.torso, -sx, sy, p.armN, d.armU, d.armL);
  [j.armFU, j.armFL, j.handF] = limb(j.torso, sx * 0.9, sy, p.armF, d.armU, d.armL);
  const hx = d.hip - d.legW * 0.42;
  [j.legNU, j.legNL, j.footN] = limb(j.hip, -hx, 0, p.legN, d.legU, d.legL);
  [j.legFU, j.legFL, j.footF] = limb(j.hip, hx, 0, p.legF, d.legU, d.legL);
  if (p.flat) {
    j.footN.r = -p.legN[2] * RAD;
    j.footF.r = -p.legF[2] * RAD;
  }
  // a barra da roupa acompanha as coxas: pela metade em pé, quase toda em quem está sentado
  const thighs = (p.legN[0] + p.legF[0]) / 2;
  j.skirt = { x: 0, y: 0, r: j.hip.r - thighs * (thighs > 60 ? 0.92 : 0.55) * RAD };
  // o ponto mais baixo encosta no chão
  const low = Math.max(
    d.hip * 0.9,
    at(j.footN, 0, d.foot).y, at(j.footF, 0, d.foot).y, at(j.footN, d.foot, d.foot).y, at(j.footF, d.foot, d.foot).y,
    j.legNL.y + d.legW * 0.4, j.legFL.y + d.legW * 0.4,
    at(j.head, 0, -50 * d.head).y + 36 * d.head,
  );
  for (const b of BONES) {
    j[b].y -= low + p.lift;
    j[b].x += p.dx;
  }
  return j;
}

const mid = (a: number, b: number, k: number) => a + (b - a) * k;
const mixLimb = (a: Limb, b: Limb, k: number): Limb => [mid(a[0], b[0], k), mid(a[1], b[1], k), mid(a[2], b[2], k)];
/** Caminho entre duas poses (k de 0 a 1), para ninguém trocar de pose num estalo. */
export function blend(a: Pose, b: Pose, k: number): Pose {
  if (k >= 1) return b;
  return {
    ...b, hip: mid(a.hip, b.hip, k), torso: mid(a.torso, b.torso, k), head: mid(a.head, b.head, k), sway: mid(a.sway, b.sway, k),
    lift: mid(a.lift, b.lift, k), dx: mid(a.dx, b.dx, k),
    armN: mixLimb(a.armN, b.armN, k), armF: mixLimb(a.armF, b.armF, k), legN: mixLimb(a.legN, b.legN, k), legF: mixLimb(a.legF, b.legF, k),
  };
}
