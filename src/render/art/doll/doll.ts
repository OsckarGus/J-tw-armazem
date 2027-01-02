import type { Ctx } from '../brush';
import { pen } from '../brush';
import { lookKey, type Look } from '../look';
import { byDepth, drawPuppet, type Part, type Puppet } from '../puppet';
import { drawCape, drawFoot, drawForearm, drawHand, drawShin, drawSkirt, drawThigh, drawTorso, drawUpperArm } from './body';
import { drawProp, drawShield, drawWeapon, reach } from './gear';
import { drawFace, drawHairBack, drawHairFront, drawHead, drawNape, type Mood } from './head';
import { dimsOf, solve, type Bone, type BodySize, type Dims, type Eyes, type Pose, type Prop } from './skeleton';

export const PROPS: Exclude<Prop, null | 'arma'>[] = ['martelo', 'livro', 'colher', 'concha', 'serra', 'caneca', 'pao', 'vassoura'];

export interface Doll extends Puppet {
  look: Look;
  dims: Dims;
  size: BodySize;
  /** O rosto é pintado à parte, um por expressão. */
  face(mood: Mood, eyes: Eyes): Part;
  prop(p: Exclude<Prop, null | 'arma'>): Part;
}

/** Peça do rosto (a única que troca de desenho) e as que só aparecem em algumas poses. */
export const FACE_Z = 52;

/** Trocas para quem não é herói: chefes e monstros de duas pernas usam o mesmo corpo. */
export interface Costume {
  key: string;
  /** Cabeça própria, no lugar de rosto e cabelo. */
  head?: (ctx: Ctx) => void;
  /** Arma própria na mão de perto (+x é para cima com o braço na horizontal). */
  weapon?: (ctx: Ctx) => void;
  /** Peças a mais: asas, cristais, braços. */
  extra?: Part[];
  /** Sem a barra de roupa. */
  bare?: boolean;
}

/** Monta o herói a partir da aparência. Mini e Normal usam as mesmas peças, com outras medidas. */
export function dollOf(look: Look, size: BodySize, costume?: Costume): Doll {
  const d = dimsOf(look, size);
  const big = size === 'normal';
  const ink = big ? 1.15 : 1.55;
  const k = big ? 1 : 0.62;
  const H = d.head;
  const part = (id: string, bone: Bone, z: number, box: Part['box'], draw: (ctx: Ctx) => void): Part => ({ id, bone, z, box, draw: (ctx) => { pen.k = ink; draw(ctx); pen.k = 1; } });
  const onHead = (id: string, z: number, draw: (ctx: Ctx) => void): Part =>
    part(id, 'head', z, [-66 * H, -130 * H, 132 * H, 150 * H], (ctx) => { ctx.scale(H, H); draw(ctx); });
  const aw = d.armW;
  const lw = d.legW;
  const parts: Part[] = [
    ...(costume?.head
      ? [part('cabeca', 'head', 50, [-110 * H, -190 * H, 220 * H, 250 * H], (c) => { c.scale(H, H); costume.head!(c); })]
      : [
          onHead('cabeca', 50, (c) => drawHead(c, look)),
          onHead('cabelo', 54, (c) => drawHairFront(c, look)),
          onHead('nuca', 56, (c) => drawNape(c, look)),
          part('cabelo_tras', 'hair', 5, [-86 * H, -84 * H, 156 * H, 214 * H], (c) => { c.scale(H, H); drawHairBack(c, look); }),
        ]),
    part('tronco', 'torso', 30, [-d.shoulder * 1.3 - 8, -d.torso - d.neck - 26, d.shoulder * 2.6 + 16, d.torso + d.neck + lw * 0.5 + 40], (c) => drawTorso(c, look, d)),
    ...(costume?.bare ? [] : [part('barra', 'skirt', 32, [-d.hip * 1.75 - 8, -d.torso * 0.2 - 8, d.hip * 3.5 + 16, d.torso * 0.2 + d.legU + 36], (c) => drawSkirt(c, look, d))]),
    ...(['N', 'F'] as const).flatMap((s) => {
      const near = s === 'N';
      const z = near ? 0 : -50;
      return [
        part(`braco${s}`, `arm${s}U`, near ? 46 : 10, [-aw * 1.5 - 4, -aw * 1.3 - 4, aw * 3 + 8, d.armU + aw * 2.2 + 8], (c) => drawUpperArm(c, look, d, near)),
        part(`antebraco${s}`, `arm${s}L`, 60 + z + (near ? 0 : 2), [-aw * 1.2 - 4, -aw - 4, aw * 2.4 + 8, d.armL + aw * 1.8 + 8], (c) => drawForearm(c, look, d)),
        part(`mao${s}`, `hand${s}`, 63 + z + (near ? 0 : 2), [-d.hand * 1.3 - 3, -d.hand - 3, d.hand * 2.6 + 6, d.hand * 3 + 6], (c) => drawHand(c, look, d)),
        part(`coxa${s}`, `leg${s}U`, near ? 25 : 21, [-lw * 0.8 - 4, -lw * 0.8 - 4, lw * 1.6 + 8, d.legU + lw * 1.5 + 8], (c) => drawThigh(c, look, d)),
        part(`canela${s}`, `leg${s}L`, near ? 24 : 20, [-lw * 0.7 - 4, -lw * 0.7 - 4, lw * 1.4 + 8, d.legL + lw * 1.1 + 14], (c) => drawShin(c, look, d)),
        part(`pe${s}`, `foot${s}`, near ? 23 : 19, [-lw * 0.8 - 4, -d.foot * 0.6 - 4, lw * 1.5 + d.foot * 1.3 + 8, d.foot * 1.9 + 8], (c) => drawFoot(c, look, d)),
      ];
    }),
  ];
  if (look.outfit.cape) parts.push(part('capa', 'cape', 2, [-d.shoulder * 1.8 - 6, -16, d.shoulder * 3.4 + 12, d.torso + d.legU + 44], (c) => drawCape(c, look, d)));
  const wk = k * (big ? 1 : 0.94);
  if (costume) parts.push(...(costume.extra ?? []));
  if (costume?.weapon) parts.push(part('arma', 'handN', 61, [-170, -190, 400, 380], (c) => { c.translate(0, d.hand * 0.55); costume.weapon!(c); }));
  else if (!look.weapon.bare) {
    const L = reach(look.cls, wk) * 1.3 + 22;
    const grip = d.hand * 0.55;
    const held = (bone: Bone, id: string, z: number) => part(id, bone, z, [-L, -L * 0.5 - 20, L * 2, L + 40], (c) => { c.translate(0, grip); drawWeapon(c, look, wk); });
    if (look.cls === 'arqueiro') parts.push(held('handF', 'arma', 48));
    else parts.push(held('handN', 'arma', 61));
    if (look.cls === 'assassino') parts.push(held('handF', 'arma2', 11));
    if (look.cls === 'escudeiro') parts.push(part('escudo', 'handF', 47, [-80 * k, -92 * k, 160 * k, 190 * k], (c) => { c.rotate(1.25); drawShield(c, look, k * 1.06); }));
  }
  return {
    key: `${lookKey(look)}:${size}:${costume?.key ?? ''}`, parts: byDepth(parts), tall: d.tall, look, dims: d, size,
    face: (mood, eyes) => onHead('rosto', FACE_Z, (c) => drawFace(c, look, mood, eyes, size)),
    prop: (p) => part('objeto', 'handN', 61, [-110 * k, -40 * k, 200 * k, 130 * k], (c) => { c.translate(0, d.hand * 0.55); drawProp(c, p, k * 1.05); }),
  };
}

/** Peça que só aparece em algumas poses. */
export function hiddenIn(pose: Pose, id: string): boolean {
  if (id === 'nuca') return !pose.away;
  if (id === 'rosto') return pose.away;
  if (id === 'arma' || id === 'arma2' || id === 'escudo') return pose.hold !== 'arma';
  return false;
}

/** Uma foto do herói num canvas: o chão na origem, em unidades de cabeça. */
export function drawDoll(ctx: Ctx, doll: Doll, pose: Pose, mood: Mood = 'normal', eyes: Eyes = pose.eyes) {
  const parts = [...doll.parts, doll.face(mood, eyes)];
  if (pose.hold && pose.hold !== 'arma') parts.push(doll.prop(pose.hold));
  drawPuppet(ctx, { ...doll, parts: byDepth(parts) }, solve(doll.dims, pose), (id) => hiddenIn(pose, id));
}
