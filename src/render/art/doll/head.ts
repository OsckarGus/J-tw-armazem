import { mix, rgba, shade } from '../../palette';
import { cel, flat, inkOf, inside, line, outline, oval, shape, type Ctx, type Seg } from '../brush';
import type { HairCut, Look } from '../look';
import type { BodySize, Eyes } from './skeleton';

export type Mood = 'normal' | 'feliz' | 'cansado' | 'ferido' | 'panico' | 'determinado' | 'bravo' | 'triste';
export const MOODS: Mood[] = ['normal', 'feliz', 'cansado', 'ferido', 'panico', 'determinado', 'bravo', 'triste'];

// A cabeça tem 100 de altura, com o pescoço em (0, 0) e o rosto voltado um pouco para a direita.

/** Contorno do crânio e da mandíbula. */
function skull(l: Look): Path2D {
  const man = l.sex === 'masculino';
  const s = l.face.shape;
  const jaw = man ? { fino: 27, angular: 31, quadrado: 35, jovem: 28, marcado: 33 }[s] : { fino: 20, angular: 23, quadrado: 26, jovem: 23, marcado: 24 }[s];
  const low = man ? -15 : -19;
  const chin = man ? { fino: 5, angular: 6, quadrado: 11, jovem: 6, marcado: 9 }[s] : 3.5;
  return shape([0, -97], [30, -97, 45, -76, 45, -50], [45, -40, 43, -30, 8 + jaw, low], [8 + jaw * 0.7, -3, 8 + chin, 0], [8 - chin, 0], [8 - jaw * 0.9, -4, 6 - jaw, low], [-38, -30, -45, -40, -45, -52], [-45, -78, -30, -97, 0, -97]);
}

/** Cabeça careca: orelha, pele e pelos do rosto. O rosto (olhos e boca) é outra peça. */
export function drawHead(ctx: Ctx, l: Look) {
  const man = l.sex === 'masculino';
  const p = skull(l);
  cel(ctx, oval(-37, -40, 7.5, 11, -0.15), l.skin, { shade: 3, rim: 0 });
  cel(ctx, p, l.skin, { shade: 7, rim: 2 });
  ctx.strokeStyle = shade(l.skin, -0.3);
  ctx.lineWidth = 1.6;
  ctx.stroke(line([-39, -45], [-34, -42, -37, -34]));
  inside(ctx, p, () => {
    // sombra da franja na testa
    flat(ctx, shape([-46, -62], [0, -50, 46, -60], [46, -100], [-46, -100]), rgba(shade(l.skin, -0.4), 0.32));
    const hair = mix(l.hair.color, '#1c1420', 0.25);
    const f = l.face.facial;
    if (f === 'barba') flat(ctx, shape([-40, -38], [-34, -18, -8, -22], [10, -27, 24, -23], [38, -24, 46, -40], [44, 6], [-38, 6]), hair);
    if (f === 'por_fazer') flat(ctx, shape([-38, -34], [-28, -16, -6, -21], [10, -27, 24, -21], [38, -20, 44, -36], [44, 6], [-38, 6]), rgba(hair, 0.3));
    if (f === 'cavanhaque') flat(ctx, shape([0, -9], [11, -11, 21, -9], [22, 0, 11, 4], [0, 2, 0, -9]), hair);
  });
  if (f3(l)) flat(ctx, shape([-4, -18], [4, -24, 11, -21], [18, -24, 25, -18], [18, -17, 11, -18], [3, -16, -4, -18]), mix(l.hair.color, '#1c1420', 0.25));
  if (l.face.facial === 'barba') outline(ctx, p, inkOf(l.skin), 2.4);
  if (l.face.earring && (l.face.earring < 0 || man)) {
    flat(ctx, oval(-38, -27, 2.8), '#fbbf24');
    outline(ctx, oval(-38, -27, 2.8), '#5b3a06', 1);
  }
}
const f3 = (l: Look) => l.face.facial === 'bigode' || l.face.facial === 'barba' || l.face.facial === 'cavanhaque';

interface Brow { y: number; tilt: number }
const BROWS: Record<Mood, Brow> = {
  normal: { y: 0, tilt: 0 }, feliz: { y: -3, tilt: -2 }, cansado: { y: 1, tilt: -4 }, ferido: { y: 2, tilt: 4 }, panico: { y: -5, tilt: -8 },
  determinado: { y: 3, tilt: 6 }, bravo: { y: 4, tilt: 9 }, triste: { y: 0, tilt: -8 },
};

/** Olhos, sobrancelhas, nariz e boca. */
export function drawFace(ctx: Ctx, l: Look, mood: Mood, eyes: Eyes, size: BodySize) {
  const man = l.sex === 'masculino';
  const ink = '#1d1422';
  const k = (size === 'mini' ? 1.14 : 0.86) * (man ? 0.9 : 1.04);
  const f = l.face;
  const eyeY = size === 'mini' ? -36 : -41;
  const open = mood === 'panico' ? 1.12 : mood === 'cansado' || eyes === 'meio' ? 0.56 : mood === 'feliz' ? 0.94 : f.eyes === 'frio' ? 0.78 : f.eyes === 'cansado' ? 0.72 : f.eyes === 'arregalado' ? 1.06 : 0.9;
  const shut = eyes === 'fechados';
  const glee = mood === 'feliz' && !shut;
  const one = (x: number, w: number, iris: string, side: 1 | -1) => {
    if (f.wear === 'tapa_olho' && side === l.hair.side) {
      const patch = shape([x - w * 1.25, eyeY - 12], [x, eyeY - 17, x + w * 1.25, eyeY - 12], [x + w * 0.9, eyeY + 12, x, eyeY + 14], [x - w * 1.1, eyeY + 10, x - w * 1.25, eyeY - 12]);
      outline(ctx, line([-44, -62], [44, -48]), ink, 2.6);
      cel(ctx, patch, '#2a2433', { shade: 3, rim: 1, ink: 1.8 });
      return;
    }
    const h = 15 * k * open;
    const rx = w * k;
    if (shut || (glee && open > 0.9 && f.mouth === 1)) {
      const up = shut ? 1 : -1;
      outline(ctx, line([x - rx, eyeY + 2], [x, eyeY + 2 + up * 7 * k, x + rx, eyeY + 2]), ink, man ? 2.6 : 3);
      if (f.lashes) for (const d of [-1, 1]) outline(ctx, line([x + d * rx, eyeY + 2], [x + d * (rx + 3.4), eyeY + 2 + up * 2.6]), ink, 1.8);
      return;
    }
    const white = shape([x - rx, eyeY - h * 0.1], [x - rx * 0.7, eyeY - h * 1.02, x + rx * 0.7, eyeY - h * 1.02, x + rx, eyeY - h * 0.15], [x + rx * 0.85, eyeY + h * 0.8, x + rx * 0.1, eyeY + h * 0.86], [x - rx * 0.75, eyeY + h * 0.8, x - rx, eyeY - h * 0.1]);
    flat(ctx, white, '#fdfcff');
    inside(ctx, white, () => {
      const ix = x + 1.4;
      const ry = 12.5 * k;
      const ir = (mood === 'panico' ? 0.56 : 0.74) * rx;
      const g = ctx.createLinearGradient(0, eyeY - ry, 0, eyeY + ry);
      g.addColorStop(0, shade(iris, -0.55));
      g.addColorStop(0.55, iris);
      g.addColorStop(1, shade(iris, 0.5));
      const eye = oval(ix, eyeY, ir, mood === 'panico' ? ry * 0.72 : ry);
      ctx.fillStyle = g;
      ctx.fill(eye);
      outline(ctx, eye, shade(iris, -0.68), 1.3);
      flat(ctx, oval(ix, eyeY - 0.5, ir * 0.42, ry * 0.48), '#120c1c');
      flat(ctx, shape([x - rx - 2, eyeY - h * 1.1], [x + rx + 2, eyeY - h * 1.1], [x + rx + 2, eyeY - h * 0.55], [x, eyeY - h * 0.85, x - rx - 2, eyeY - h * 0.45]), 'rgba(58,38,92,0.34)');
      flat(ctx, oval(ix - ir * 0.36, eyeY - ry * 0.42, ir * 0.34, ry * 0.25), '#ffffff');
      flat(ctx, oval(ix + ir * 0.4, eyeY + ry * 0.42, ir * 0.19, ry * 0.14), 'rgba(255,255,255,0.85)');
    });
    // pálpebra de cima grossa, como cílio; a de baixo só insinuada
    outline(ctx, line([x - rx * 1.05, eyeY - h * 0.05], [x - rx * 0.7, eyeY - h * 1.04, x + rx * 0.7, eyeY - h * 1.04, x + rx * 1.05, eyeY - h * 0.12]), ink, man ? 2.8 : 3.6);
    outline(ctx, line([x - rx * 0.45, eyeY + h * 0.85], [x + rx * 0.1, eyeY + h * 0.93, x + rx * 0.6, eyeY + h * 0.7]), rgba(ink, 0.55), 1.2);
    if (f.lashes) {
      const o = side * rx;
      outline(ctx, line([x + o * 1.02, eyeY - h * 0.15], [x + o * 1.34, eyeY - h * 0.46]), ink, 2);
      outline(ctx, line([x + o * 0.86, eyeY - h * 0.56], [x + o * 1.16, eyeY - h * 0.94]), ink, 1.7);
    }
  };
  const nearX = -10;
  const farX = 27;
  const swap = l.hair.side > 0;
  one(nearX, 10.5, swap ? (f.iris2 ?? f.iris) : f.iris, -1);
  one(farX, 8.8, swap ? f.iris : (f.iris2 ?? f.iris), 1);

  const b = BROWS[mood];
  const by = eyeY - 17 * k + b.y + (size === 'mini' ? 0 : 1);
  const tilt = b.tilt + f.tilt * 1.6;
  const brow = mix(l.hair.color, '#1c1420', 0.5);
  for (const [x, w, d] of [[nearX, 11, 1], [farX, 9, -1]] as const) {
    if (f.wear === 'tapa_olho' && (d < 0 ? 1 : -1) === l.hair.side) continue;
    // a ponta de dentro desce quando o rosto fecha
    outline(ctx, line([x - d * w, by - tilt * 0.35], [x, by - 3.4 * f.arch - tilt * 0.05, x + d * w, by + tilt * 0.6]), brow, 1.5 + f.brow * 1.15);
  }

  const line2 = shade(l.skin, -0.48);
  const ny = size === 'mini' ? -24 : -27;
  if (man) outline(ctx, f.nose % 2 ? line([14, ny - 4], [18.5, ny + 1], [13, ny + 3]) : line([15, ny - 7], [19, ny + 1, 13, ny + 2]), line2, 1.9);
  else outline(ctx, line([14, ny], [16, ny + 1.6, 13.4, ny + 2.2]), line2, 1.4);

  drawMouth(ctx, l, mood, shut);
  if (mood === 'feliz' || (!man && mood === 'normal')) for (const x of [-22, 34]) flat(ctx, oval(x, -22, 6, 3.2), rgba('#f2606a', mood === 'feliz' ? 0.36 : 0.18));
  if (mood === 'panico') flat(ctx, shape([-33, -62], [-39, -50, -33, -48], [-28, -50, -33, -62]), '#9bdcff');
  if (mood === 'cansado') for (const x of [nearX, farX]) outline(ctx, line([x - 7, eyeY + 15 * k], [x, eyeY + 18 * k, x + 6, eyeY + 14.5 * k]), rgba('#5b3a78', 0.5), 1.8);
  if (mood === 'triste' && !shut) flat(ctx, oval(farX + 4, -22, 2.2, 3.4), '#a9e1ff');
  if (f.freckles) for (const [x, y] of [[-22, -25], [-16, -22], [-26, -20], [31, -24], [36, -21], [27, -20]]) flat(ctx, oval(x, y, 1.3), rgba(shade(l.skin, -0.5), 0.55));
  if (f.mark !== null) drawMark(ctx, f.mark, f.markColor);
  drawScars(ctx, l);
  if (l.hurt) drawBandage(ctx);
}

/** Faixa na testa e esparadrapo no rosto de quem voltou com Ferida Grave. */
function drawBandage(ctx: Ctx) {
  cel(ctx, shape([-46, -66], [0, -56, 48, -64], [48, -53], [0, -45, -46, -55]), '#f4efe4', { ink: 1.7, shade: 3, rim: 1 });
  flat(ctx, oval(22, -56, 5.5, 3.6), 'rgba(190,40,50,.75)');
  for (const r of [0.7, -0.8]) { ctx.save(); ctx.translate(-27, -20); ctx.rotate(r); cel(ctx, shape([-8, -2.6], [8, -2.6], [8, 2.6], [-8, 2.6]), '#f4efe4', { ink: 1.2, shade: 1.4, rim: 0 }); ctx.restore(); }
}

function drawMouth(ctx: Ctx, l: Look, mood: Mood, asleep: boolean) {
  const man = l.sex === 'masculino';
  const x = 11;
  const y = -12;
  const dark = mix(shade(l.skin, -0.6), '#5b1626', 0.4);
  const lip = mix(l.skin, '#c2344d', 0.55);
  const w = man ? 1.9 : 1.6;
  if (asleep) return outline(ctx, line([x - 4, y], [x, y + 2, x + 4, y]), dark, w);
  if (mood === 'feliz') {
    const m = shape([x - 9, y - 3], [x, y - 0.5, x + 9, y - 4], [x + 6, y + 9, x, y + 8], [x - 7, y + 7, x - 9, y - 3]);
    flat(ctx, m, '#7a1f33');
    inside(ctx, m, () => { flat(ctx, oval(x + 1, y + 8, 6, 4), '#f2788a'); flat(ctx, shape([x - 9, y - 5], [x + 10, y - 5], [x + 9, y - 1.4], [x - 8, y - 0.6]), '#ffffff'); });
    return outline(ctx, m, dark, 1.5);
  }
  if (mood === 'panico' || mood === 'bravo') {
    const open = mood === 'panico' ? 8 : 5;
    const m = shape([x - 8, y + open * 0.4], [x - 5, y - 4, x, y - 3.4], [x + 6, y - 4, x + 8, y + open * 0.2], [x + 5, y + open, x, y + open], [x - 6, y + open, x - 8, y + open * 0.4]);
    flat(ctx, m, '#6b1a2c');
    inside(ctx, m, () => flat(ctx, shape([x - 9, y - 5], [x + 9, y - 5], [x + 9, y - 0.8], [x - 9, y - 0.8]), '#ffffff'));
    return outline(ctx, m, dark, 1.5);
  }
  const bend = { normal: [1.4, 3, 0.4, 2][l.face.mouth], cansado: -1.5, ferido: -3, determinado: -1, triste: -4.5 }[mood as 'normal'];
  const wide = man ? 7.5 : 5.5;
  if (!man) flat(ctx, shape([x - wide * 0.7, y + 0.6], [x, y - 1.8, x + wide * 0.7, y + 0.4], [x, y + 5, x - wide * 0.7, y + 0.6]), rgba(lip, 0.75));
  outline(ctx, line([x - wide, y - bend * 0.3], [x, y + bend * 1.2, x + wide, y - bend * 0.45]), dark, w);
  if (mood === 'ferido') outline(ctx, line([x + wide - 1, y + 1], [x + wide, y + 8]), '#b91c1c', 1.8);
}

function drawMark(ctx: Ctx, mark: number, color: string) {
  const c = rgba(color, 0.9);
  if (mark === 0) for (const y of [-27, -21]) outline(ctx, line([-31, y], [-20, y + 2]), c, 2.4);
  else if (mark === 1) flat(ctx, shape([-25, -29], [-20, -22], [-25, -15], [-30, -22]), c);
  else if (mark === 2) flat(ctx, shape([-31, -28], [-18, -28], [-24.5, -14]), c);
  else { outline(ctx, oval(8, -69, 4.6), c, 2); flat(ctx, oval(8, -69, 1.6), c); }
}

function drawScars(ctx: Ctx, l: Look) {
  const tone = mix(l.skin, '#a8324a', 0.5);
  const cut = (...s: Seg[]) => { outline(ctx, line(...s), tone, 2.8); outline(ctx, line(...s), mix(l.skin, '#ffffff', 0.45), 1); };
  if (l.scars.includes('corte_rosto')) cut([-30, -30], [-10, -16]);
  if (l.scars.includes('olho')) cut([30, -62], [26, -24]);
  if (l.scars.includes('queimadura')) { flat(ctx, shape([-44, -44], [-26, -38, -28, -24], [-32, -10, -38, -20], [-44, -30, -44, -44]), rgba(tone, 0.6)); flat(ctx, oval(-35, -28, 4, 6), rgba('#7f1d1d', 0.35)); }
}

/** Pontas da franja, da esquerda para a direita: onde cada mecha termina. */
const BANGS: [number, number][][] = [
  [[-42, -36], [-25, -43], [-6, -49], [14, -50], [31, -48], [45, -40]],
  [[-44, -34], [-30, -40], [-12, -52], [12, -60], [34, -62], [47, -44]],
  [[-43, -38], [-20, -46], [2, -41], [20, -50], [36, -46], [47, -42]],
  [[-44, -32], [-33, -42], [-20, -58], [4, -44], [28, -58], [45, -36]],
  [[-43, -40], [-29, -52], [-13, -47], [6, -55], [25, -48], [45, -42]],
];
const ROWS: Partial<Record<HairCut, [number, number][]>> = {
  franja: [[-44, -38], [-30, -44], [-15, -45], [1, -46], [17, -46], [32, -45], [46, -38]],
  chanel: [[-44, -36], [-34, -43], [-18, -47], [0, -48], [18, -47], [34, -44], [47, -36]],
  raspado: [[-42, -66], [-26, -72], [-6, -70], [14, -72], [32, -68], [44, -62]],
  topete: [[-44, -50], [-32, -66], [-10, -76], [14, -74], [34, -66], [46, -52]],
};
/** Cada mecha desce em curva até a ponta e volta mais reta: é o corte "dente" do cabelo de anime. */
function fringe(tips: [number, number][]): Seg[] {
  const out: Seg[] = [];
  tips.forEach(([x, y], i) => {
    const px = i ? (tips[i - 1][0] + x) / 2 - 3 : x - 4;
    const top = Math.min(y, i ? tips[i - 1][1] : y) - 15;
    if (!i) out.push([x - 3, y - 14]);
    else out.push([px + 1, top + 4, px, top]);
    out.push([px + (x - px) * 0.25, y - 4, x, y]);
  });
  return out;
}
const OVER: Record<HairCut, number> = { curto: 3, raspado: 2, espetado: 4, topete: 4, ondulado: 7, rabo: 3, coque: 3, longo: 6, tranca: 4, franja: 7, chanel: 8, meio_preso: 5 };

const tone = (l: Look) => (l.scars.includes('cabelo_branco') ? mix(l.hair.color, '#f8fafc', 0.72) : l.hair.color);

/** Cabelo da frente: topo da cabeça, franja e mechas do lado. */
export function drawHairFront(ctx: Ctx, l: Look) {
  const { cut, bangs, side } = l.hair;
  const c = tone(l);
  const o = OVER[cut];
  const r = 46 + o;
  ctx.save();
  // a franja penteada para o outro lado
  const flip = side < 0 && cut !== 'topete';
  if (flip) ctx.scale(-1, 1);
  const tips = ROWS[cut] ?? BANGS[bangs];
  const low = fringe(tips);
  const top: Seg[] = cut === 'espetado' || (cut === 'topete' && l.sex === 'masculino')
    ? spikes(r, cut === 'topete')
    : cut === 'curto' || cut === 'ondulado' ? tufts(r, o)
      : [[r, -60], [r - 1, -86, 28, -101 - o, 6, -101 - o], [4, -109 - o, -4, -111 - o], [-5, -104 - o, -8, -101 - o], [-32, -98 - o, -r, -84, -r, -56]];
  const cap = shape(low[0], ...low.slice(1), ...top);
  if (cut === 'raspado') flat(ctx, shape([-46, -42], [-40, -38], [-36, -62], [-20, -78], [20, -78], [44, -60], [46, -66], [36, -98, 0, -98], [-46, -96, -46, -42]), rgba(shade(c, -0.25), 0.55));
  cel(ctx, cap, c, { shade: 7, rim: 2.4, depth: 0.3 });
  inside(ctx, cap, () => {
    // faixa de brilho do cabelo de anime
    flat(ctx, shape([-38, -80], [-12, -93, 14, -90], [30, -88, 40, -76], [24, -84, 8, -84], [-14, -86, -38, -73]), rgba(shade(c, 0.6), 0.6));
    ctx.globalAlpha = 0.45;
    // riscos que sobem de cada vão da franja
    for (let i = 1; i < tips.length; i++) {
      const x = (tips[i - 1][0] + tips[i][0]) / 2 - 3;
      const y = Math.min(tips[i][1], tips[i - 1][1]) - 15;
      outline(ctx, line([x, y], [x * 1.02, y - 12, x * 0.72 - 2, Math.max(-97, y - 27)]), shade(c, -0.45), 1.6);
    }
    ctx.globalAlpha = 1;
  });
  ctx.restore();
  locks(ctx, l, c);
  if (l.face.wear === 'bandana') {
    const band = shape([-48, -66], [-20, -78, 4, -76], [30, -76, 48, -64], [48, -54], [28, -66, 2, -66], [-22, -67, -48, -55]);
    cel(ctx, band, l.outfit.accent, { shade: 3, rim: 1.2, ink: 2 });
  }
}

/** Topo bagunçado: pontas curtas em volta do crânio. */
function tufts(r: number, o: number): Seg[] {
  return [
    [r + 1, -56], [r - 1, -66], [r + 5, -74], [r - 6, -80], [r - 4, -90], [26, -94 - o], [22, -105 - o], [6, -101 - o], [-4, -111 - o], [-12, -100 - o], [-28, -103 - o],
    [-30, -93 - o], [-42, -92], [-r + 3, -80], [-r - 6, -74], [-r + 1, -64], [-r - 4, -54],
  ];
}

function spikes(r: number, quiff: boolean): Seg[] {
  if (quiff) return [[r, -64], [r + 4, -96, 34, -112, 20, -114], [-6, -124, -36, -110, -40, -92], [-r - 2, -78, -r, -66, -r, -54]];
  const out: Seg[] = [[r, -62]];
  for (let i = 0; i <= 6; i++) {
    const a = (-12 - i * 26) * (Math.PI / 180);
    const b = a - 13 * (Math.PI / 180);
    const reach = r + 15 + (i % 2) * 5;
    out.push([Math.cos(a) * reach, -56 + Math.sin(a) * (reach - 2)], [Math.cos(b) * (r - 1), -56 + Math.sin(b) * (r - 3)]);
  }
  out.push([-r, -50]);
  return out;
}

/** Mechas ao lado do rosto, por cima da orelha. */
function locks(ctx: Ctx, l: Look, c: string) {
  const long: Partial<Record<HairCut, number>> = { longo: 14, chanel: -4, franja: -2, meio_preso: 10, tranca: -12, ondulado: -14, rabo: l.sex === 'feminino' ? -8 : -30, coque: l.sex === 'feminino' ? -10 : -32 };
  const end = long[l.hair.cut];
  if (end === undefined) {
    if (l.hair.cut !== 'raspado') cel(ctx, shape([-47, -60], [-34, -62], [-35, -44], [-40, -34], [-46, -42]), c, { shade: 2, rim: 0, ink: 2 });
    return;
  }
  const w = l.hair.cut === 'chanel' || l.hair.cut === 'longo' ? 15 : 11;
  const wave = l.hair.cut === 'ondulado' ? 6 : 0;
  cel(ctx, shape([-50, -64], [-36, -66], [-50 + w, -40, -50 + w + wave, end - 14], [-48 + w * 0.5, end - 2, -44, end], [-54 - wave, end - 20, -50, -64]), c, { shade: 3.5, rim: 1.4, ink: 2.2 });
  cel(ctx, shape([48, -62], [40, -64], [41, -40, 40, end - 22], [44, end - 12, 46, end - 10], [53, end - 30, 48, -62]), c, { shade: 2, rim: 1, ink: 2.2 });
}

/** Cabelo de trás: fica atrás do corpo e balança. A junta está no centro da cabeça. */
export function drawHairBack(ctx: Ctx, l: Look) {
  const c = shade(tone(l), -0.14);
  const o: Parameters<typeof cel>[3] = { shade: 8, rim: 2, depth: 0.3 };
  const tie = (x: number, y: number) => { const p = oval(x, y, 6, 7); cel(ctx, p, l.outfit.accent, { shade: 2, rim: 1, ink: 2 }); };
  const long = l.sex === 'feminino';
  switch (l.hair.cut) {
    case 'longo':
    case 'meio_preso': {
      const end = l.hair.cut === 'longo' ? 104 : 72;
      cel(ctx, shape([-49, -14], [-58, 30, -52, end - 14], [-44, end - 2], [-34, end - 16], [-22, end + 4], [-8, end - 12], [6, end + 2], [18, end - 14], [32, end - 4], [44, end - 20], [54, 30, 48, -14], [0, -50, -49, -14]), c, o);
      if (l.hair.cut === 'meio_preso') { cel(ctx, oval(-38, -40, 15, 13), c, o); tie(-28, -32); }
      break;
    }
    case 'rabo':
      cel(ctx, shape([-34, -36], [-70, -44, -78, -4, -66, long ? 46 : 22], [-60, long ? 74 : 40], [-48, long ? 52 : 26], [-40, 20, -46, -2, -26, -18]), c, o);
      tie(-35, -27);
      break;
    case 'coque':
      cel(ctx, oval(-26, -58, 19, 17), c, o);
      outline(ctx, line([-38, -60], [-26, -70, -14, -58]), shade(c, -0.4), 1.8);
      tie(-20, -44);
      break;
    case 'tranca': {
      tie(-34, 0);
      for (let i = 0; i < 6; i++) cel(ctx, oval(-40 - Math.sin(i * 0.5) * 7, 8 + i * 15, 12 - i * 0.9, 10.5, i % 2 ? 0.5 : -0.5), c, { ...o, shade: 4 });
      tie(-43, 96);
      cel(ctx, shape([-50, 98], [-36, 98], [-40, 118], [-46, 112]), c, { ...o, shade: 3 });
      cel(ctx, oval(-24, -6, 26, 32), c, o);
      break;
    }
    case 'chanel':
    case 'franja':
      cel(ctx, shape([-53, -14], [-62, 18, -54, 36], [-30, 46, 0, 40], [30, 46, 50, 34], [60, 16, 52, -14], [0, -50, -53, -14]), c, o);
      break;
    case 'ondulado':
      cel(ctx, shape([-51, -14], [-66, 2, -54, 14], [-62, 26, -46, 34], [-32, 42, -18, 30], [4, 38, 20, 28], [42, 38, 48, 20], [62, 8, 50, -14], [0, -50, -51, -14]), c, o);
      break;
    default:
      cel(ctx, oval(-5, 4, 42, 32), c, o);
  }
}

/** A cabeça vista de costas. */
export function drawNape(ctx: Ctx, l: Look) {
  const c = tone(l);
  const p = shape([0, -101], [34, -101, 49, -78, 48, -50], [47, -24, 30, -12, 20, -10], [0, -4, -20, -10], [-32, -12, -48, -24, -48, -50], [-49, -78, -34, -101, 0, -101]);
  cel(ctx, p, c, { shade: 8, rim: 2.4, depth: 0.3 });
  inside(ctx, p, () => {
    flat(ctx, shape([-38, -74], [-8, -88, 36, -72], [30, -68, 20, -70], [-6, -80, -36, -66]), rgba(shade(c, 0.6), 0.5));
    for (const x of [-26, -10, 8, 24]) outline(ctx, line([x * 0.4, -96], [x, -60, x * 0.8, -14]), rgba(shade(c, -0.45), 0.5), 1.6);
  });
}
