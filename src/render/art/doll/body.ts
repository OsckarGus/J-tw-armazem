import { mix, rgba, shade } from '../../palette';
import { cel, celLimb, flat, inkOf, inside, line, outline, oval, round, shape, type Ctx } from '../brush';
import type { Look } from '../look';
import type { Dims } from './skeleton';

/** Cores da roupa por classe, a partir das cores do herói. */
export function clothes(l: Look) {
  const { main, accent, metal, armor } = l.outfit;
  const plated = armor === 'placas' || armor === 'escamas' || ((l.cls === 'guerreiro' || l.cls === 'escudeiro') && l.rarity >= 3);
  const plate = l.rarity >= 7 ? '#f3e3a1' : l.rarity === 6 ? '#b94a55' : l.rarity === 5 && !armor ? '#d9bb72' : metal;
  const dark = l.cls === 'assassino';
  const cloth = dark ? mix(main, '#1b1a2b', 0.55) : main;
  return {
    plated, plate, cloth, accent,
    sleeve: l.cls === 'mago' ? cloth : dark ? mix(cloth, '#0f0e18', 0.25) : mix(cloth, '#f1e7d8', l.cls === 'arqueiro' ? 0.55 : 0.12),
    pants: l.cls === 'mago' ? shade(cloth, -0.5) : mix(shade(cloth, -0.55), '#3a3342', 0.55),
    leather: ['#6b4630', '#4d3a33', '#7d5836'][l.outfit.boots],
    glove: plated ? plate : ['#5b4030', '#7a5638', '#3d3540'][l.outfit.trim % 3],
    gold: l.rarity >= 5 ? '#f6cf63' : accent,
  };
}

/** Tronco com pescoço. A junta é o quadril; o corpo sobe. */
export function drawTorso(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const T = d.torso;
  const big = d.size === 'normal';
  const man = l.sex === 'masculino';
  const nw = (big ? 13 : 12) * l.frame.neck;
  // pescoço
  cel(ctx, shape([-nw, -T + 6], [-nw * 0.9, -T - d.neck - 8], [nw * 1.05, -T - d.neck - 8], [nw * 1.1, -T + 6]), shade(l.skin, -0.12), { shade: 5, rim: 0 });
  const s = d.shoulder;
  const ch = d.chest;
  const w = d.waist;
  const h = d.hip;
  const slope = man ? 0.07 : 0.1;
  const body = shape(
    [-nw * 1.3, -T - (big ? 5 : 1)], [0, -T + 2, nw * 1.35, -T - (big ? 5 : 1)], [s * 0.75, -T + T * slope * 0.3, s, -T + T * slope + 4],
    [s * 1.02, -T * 0.8, ch, -T * 0.66], [w * (man ? 1.12 : 0.98), -T * 0.44, w, -T * 0.3], [w * 1.04, -T * 0.14, h, 2], [0, d.legW * 0.34, -h, 2],
    [-w * 1.04, -T * 0.14, -w, -T * 0.3], [-w * (man ? 1.12 : 0.98), -T * 0.44, -ch, -T * 0.66], [-s * 1.02, -T * 0.8, -s, -T + T * slope + 4], [-s * 0.75, -T + T * slope * 0.3, -nw * 1.3, -T - (big ? 5 : 1)],
  );
  const sh = big ? 11 : 7;
  cel(ctx, body, c.cloth, { shade: sh, rim: 2.2 });
  inside(ctx, body, () => {
    const cx = s * 0.14;
    if (l.cls === 'mago') {
      // manto cruzado com barra
      flat(ctx, shape([cx - nw * 1.2, -T - 6], [cx + nw * 1.3, -T - 6], [cx + 3, -T * 0.42]), mix(c.cloth, '#f5efe2', 0.72));
      outline(ctx, line([cx - nw * 1.5, -T - 4], [cx + 3, -T * 0.4], [cx + nw * 1.6, -T - 4]), c.gold, big ? 6 : 5);
      outline(ctx, line([cx + 3, -T * 0.4], [cx + 2, 6]), c.gold, big ? 4 : 3.4);
    } else if (l.cls === 'arqueiro') {
      flat(ctx, shape([-s, -T * 0.78], [-s * 0.5, -T * 1.02], [s * 0.5, -T * 1.02], [s, -T * 0.78], [ch, -T * 0.2], [-ch, -T * 0.2]), c.leather);
      outline(ctx, line([cx, -T], [cx, -T * 0.2]), inkOf(c.leather), 2);
      for (const y of [0.86, 0.7, 0.54, 0.38]) outline(ctx, line([cx - 5, -T * y], [cx + 5, -T * (y - 0.05)]), c.accent, 1.9);
      outline(ctx, line([-s * 0.9, -T * 0.98], [w, -T * 0.25]), shade(c.leather, -0.45), big ? 7 : 5.5);
    } else if (l.cls === 'assassino') {
      outline(ctx, line([-s, -T * 0.95], [w, -T * 0.25]), c.leather, big ? 8 : 6);
      outline(ctx, line([s, -T * 0.95], [-w, -T * 0.25]), c.leather, big ? 8 : 6);
      flat(ctx, oval(cx * 0.4, -T * 0.62, big ? 7 : 5), c.gold);
    } else if (!c.plated) {
      // gibão acolchoado
      for (const x of [-0.5, 0.15, 0.75]) outline(ctx, line([s * x, -T], [w * x * 1.1, 0]), rgba(shade(c.cloth, -0.5), 0.7), 1.8);
      flat(ctx, shape([cx - nw, -T - 5], [cx + nw, -T - 5], [cx, -T * 0.72]), mix(c.cloth, '#f5efe2', 0.65));
    }
    if (c.plated) {
      const low = man ? 0.36 : 0.4;
      const plate = shape([-s * 0.8, -T * 0.96], [0, -T * 0.86, s * 0.84, -T * 0.96], [ch * 1.1, -T * 0.66], [w * 1.05, -T * low], [cx, -T * (low - 0.08), -w * 1.05, -T * low], [-ch * 1.1, -T * 0.66]);
      cel(ctx, plate, c.plate, { shade: sh * 0.8, rim: 2.6, ink: 2, depth: 0.32 });
      outline(ctx, line([cx, -T * 0.88], [cx + 2, -T * (low - 0.02)]), rgba(shade(c.plate, -0.5), 0.8), 1.8);
      if (l.outfit.armor === 'escamas') inside(ctx, plate, () => { for (let y = 0; y < 5; y++) for (let x = -4; x < 5; x++) outline(ctx, line([x * 13 + (y % 2) * 6.5 - 6, -T * 0.86 + y * T * 0.1], [x * 13 + (y % 2) * 6.5, -T * 0.86 + y * T * 0.1 + 9, x * 13 + (y % 2) * 6.5 + 6, -T * 0.86 + y * T * 0.1]), rgba(shade(c.plate, -0.5), 0.7), 1.6); });
      const gem = shape([cx, -T * 0.78], [cx + (big ? 7 : 5), -T * 0.7], [cx, -T * 0.6], [cx - (big ? 7 : 5), -T * 0.7]);
      cel(ctx, gem, c.gold, { shade: 2, rim: 1, ink: 1.6 });
    }
    // peito: só uma curva de sombra, igual por cima de pano ou de placa
    if (!man) outline(ctx, line([-ch * 0.72, -T * 0.66], [-ch * 0.34, -T * 0.55, cx, -T * 0.62], [ch * 0.52, -T * 0.54, ch * 0.86, -T * 0.66]), rgba(shade(c.plated ? c.plate : c.cloth, -0.55), 0.5), big ? 2.6 : 2);
    else if (big) outline(ctx, line([-ch * 0.7, -T * 0.6], [-ch * 0.1, -T * 0.52, cx, -T * 0.6], [ch * 0.4, -T * 0.52, ch * 0.8, -T * 0.61]), rgba(shade(c.plated ? c.plate : c.cloth, -0.55), 0.42), 2.4);
  });
  // cinto
  const by = -T * 0.16;
  const bw = w * 1.07;
  const belt = shape([-bw, by - (big ? 7 : 5)], [0, by, bw, by - (big ? 7 : 5)], [bw * 1.05, by + (big ? 7 : 5)], [0, by + (big ? 14 : 10), -bw * 1.05, by + (big ? 7 : 5)]);
  cel(ctx, belt, l.cls === 'mago' ? c.gold : c.leather, { shade: 3, rim: 1, ink: 2 });
  const bx = w * 0.16;
  if (l.outfit.belt !== 2) cel(ctx, round(bx - 7, by - 4, 14, big ? 15 : 12, 3), c.gold, { shade: 2, rim: 1, ink: 1.7 });
  if (l.outfit.belt === 1) cel(ctx, round(-bw * 0.9, by + 2, big ? 17 : 12, big ? 21 : 14, 4), shade(c.leather, 0.12), { shade: 3, rim: 1, ink: 1.8 });
  drawCollar(ctx, l, d, nw);
}

function drawCollar(ctx: Ctx, l: Look, d: Dims, nw: number) {
  const c = clothes(l);
  const T = d.torso;
  const big = d.size === 'normal';
  if (l.cls === 'assassino') {
    // cachecol que cobre o pescoço
    const p = shape([-nw * 1.9, -T + 8], [-nw * 2.1, -T - d.neck - 2, 0, -T - d.neck - 3], [nw * 2.2, -T - d.neck - 2, nw * 2, -T + 8], [0, -T + 20, -nw * 1.9, -T + 8]);
    return cel(ctx, p, c.accent, { shade: 5, rim: 1.6 });
  }
  if (l.outfit.collar === 0 && l.cls !== 'mago') return;
  const up = l.outfit.collar === 2 || l.cls === 'mago' ? (big ? 11 : 6) : 3;
  for (const k of [-1, 1]) {
    const p = shape([k * nw * 0.2, -T + 12], [k * nw * 1.9, -T + 7], [k * nw * 1.6, -T - up], [k * nw * 0.8, -T - 1]);
    cel(ctx, p, l.cls === 'mago' ? shade(c.cloth, -0.2) : c.accent, { shade: 3, rim: 1, ink: 2 });
  }
}

/** Barra da roupa, do quadril às coxas. */
export function drawSkirt(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const big = d.size === 'normal';
  const h = d.hip;
  const len = d.legU * { guerreiro: 0.52, escudeiro: 0.6, arqueiro: 0.44, mago: 0.98, assassino: 0.4 }[l.cls] + (big ? 0 : 6);
  const flare = { guerreiro: 1.14, escudeiro: 1.16, arqueiro: 1.16, mago: 1.5, assassino: 1.06 }[l.cls] * h;
  const top = -d.torso * 0.13;
  const p = shape([-d.waist * 1.02, top], [0, top + 9, d.waist * 1.02, top], [h * 1.14, len * 0.34, flare, len], [flare * 0.4, len + 9, 4, len - (l.cls === 'mago' ? -6 : 3)], [-flare * 0.5, len + 9, -flare, len], [-h * 1.14, len * 0.34, -d.waist * 1.02, top]);
  cel(ctx, p, c.cloth, { shade: big ? 10 : 7, rim: 2 });
  inside(ctx, p, () => {
    for (const x of [-0.45, 0.45]) outline(ctx, line([d.waist * x, top + 8], [flare * x, len + 4]), rgba(shade(c.cloth, -0.5), 0.6), 1.8);
    if (l.cls === 'mago' || l.outfit.trim > 1) outline(ctx, line([-flare, len - 2], [0, len + 7, flare, len - 2]), c.gold, big ? 7 : 6);
    if (l.cls === 'escudeiro' || (l.cls === 'guerreiro' && l.outfit.trim % 2)) {
      const t = shape([-h * 0.34, top], [h * 0.5, top], [h * 0.58, len + 10], [-h * 0.42, len + 10]);
      cel(ctx, t, c.accent, { shade: 5, rim: 1.4, ink: 2 });
    }
  });
  if (c.plated) for (const k of [-1, 1]) {
    const t = shape([k * h * 0.55, top + 4], [k * h * 1.15, top + 6], [k * h * 1.36, len * 0.62], [k * h * 0.86, len * 0.72], [k * h * 0.5, len * 0.5]);
    cel(ctx, t, c.plate, { shade: 4, rim: 2, ink: 2.1, depth: 0.32 });
  }
}

export function drawUpperArm(ctx: Ctx, l: Look, d: Dims, near: boolean) {
  const c = clothes(l);
  const w = d.armW;
  const bare = l.cls === 'guerreiro' && l.outfit.pauldron === 2 && !l.outfit.armor;
  celLimb(ctx, d.armU, w * 1.08, w * 0.88, bare ? l.skin : c.sleeve, { shade: w * 0.24, rim: 1.8, top: true });
  const big = d.size === 'normal';
  if (l.cls === 'mago') return;
  if (c.plated || l.outfit.pauldron === 1) {
    const k = l.cls === 'escudeiro' ? 1.24 : 1;
    const p = shape([-w * 0.86 * k, w * 0.44 * k], [-w * 0.98 * k, -w * 0.78 * k, 0, -w * 0.84 * k], [w * 0.98 * k, -w * 0.78 * k, w * 0.86 * k, w * 0.44 * k], [0, w * 0.86 * k, -w * 0.86 * k, w * 0.44 * k]);
    cel(ctx, p, c.plated ? c.plate : c.leather, { shade: w * 0.24, rim: 2.2, depth: 0.32 });
    outline(ctx, line([-w * 0.68 * k, w * 0.28 * k], [0, w * 0.62 * k, w * 0.68 * k, w * 0.28 * k]), c.gold, big ? 3 : 2.6);
    if (near && l.outfit.trim === 3) flat(ctx, oval(0, -w * 0.12, w * 0.19), c.gold);
  }
}

export function drawForearm(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const w = d.armW;
  const len = d.armL;
  if (l.cls === 'mago') {
    // manga larga
    cel(ctx, shape([-w * 0.5, -w * 0.2], [0, -w * 0.5, w * 0.5, -w * 0.2], [w * 0.86, len * 0.9], [0, len * 1.06, -w * 0.98, len * 0.9]), c.sleeve, { shade: w * 0.3, rim: 1.8 });
    return outline(ctx, line([-w * 0.9, len * 0.86], [0, len * 1.01, w * 0.8, len * 0.86]), c.gold, d.size === 'normal' ? 5 : 4);
  }
  celLimb(ctx, len, w * 0.88, w * 0.68, l.cls === 'arqueiro' || l.cls === 'assassino' ? c.sleeve : l.skin, { shade: w * 0.22, rim: 1.6 });
  const g = shape([-w * 0.49, len * 0.3], [0, len * 0.38, w * 0.49, len * 0.3], [w * 0.42, len * 1.02], [0, len * 1.08, -w * 0.42, len * 1.02]);
  cel(ctx, g, c.glove, { shade: w * 0.2, rim: 1.8, ink: 2.1 });
  outline(ctx, line([-w * 0.45, len * 0.44], [0, len * 0.52, w * 0.45, len * 0.44]), c.accent, 2.2);
}

export function drawHand(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const h = d.hand;
  const covered = c.plated || l.cls === 'assassino';
  const color = covered ? mix(c.glove, '#2b2633', 0.25) : l.skin;
  const p = shape([-h * 0.72, h * 0.1], [-h * 0.9, h * 1.5, 0, h * 1.6], [h * 0.95, h * 1.5, h * 0.82, h * 0.1], [0, -h * 0.5, -h * 0.72, h * 0.1]);
  cel(ctx, p, color, { shade: h * 0.28, rim: 1.4, ink: 2.1 });
  outline(ctx, line([h * 0.2, h * 1.1], [h * 0.62, h * 0.9, h * 0.66, h * 0.4]), inkOf(color), 1.5);
}

export function drawThigh(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  celLimb(ctx, d.legU, d.legW * (l.sex === 'feminino' ? 1.08 : 1), d.legW * 0.74, c.pants, { shade: d.legW * 0.24, rim: 1.8 });
}

export function drawShin(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const w = d.legW;
  const len = d.legL;
  const top = [0.14, 0.34, 0.5][l.outfit.boots] * len;
  celLimb(ctx, len, w * 0.76, w * 0.56, c.pants, { shade: w * 0.2, rim: 1.6 });
  const boot = shape([-w * 0.46, top], [0, top + 6, w * 0.46, top], [w * 0.42, len * 0.6, w * 0.34, len + 4], [0, len + 12, -w * 0.36, len + 4], [-w * 0.46, len * 0.6, -w * 0.46, top]);
  cel(ctx, boot, c.plated ? c.plate : c.leather, { shade: w * 0.2, rim: 1.8, ink: 2.2 });
  outline(ctx, line([-w * 0.42, top + 3], [0, top + 9, w * 0.42, top + 3]), c.accent, 2.6);
  if (c.plated) cel(ctx, oval(w * 0.06, 0, w * 0.34, w * 0.36), c.plate, { shade: 3, rim: 1.8, ink: 2 });
}

export function drawFoot(ctx: Ctx, l: Look, d: Dims) {
  const c = clothes(l);
  const f = d.foot;
  const w = d.legW;
  const p = shape([-w * 0.38, -f * 0.3], [w * 0.36, -f * 0.3], [w * 0.5, f * 0.1, w * 0.5 + f * 0.9, f * 0.44], [w * 0.52 + f * 1.05, f, w * 0.4 + f * 0.6, f], [-w * 0.42, f], [-w * 0.6, f * 0.5, -w * 0.38, -f * 0.3]);
  cel(ctx, p, c.plated ? shade(c.plate, -0.1) : c.leather, { shade: f * 0.24, rim: 1.6, ink: 2.2 });
  outline(ctx, line([-w * 0.4, f * 0.86], [w * 0.4 + f * 0.7, f * 0.86]), '#1d1620', 2.2);
}

/** Capa. A junta fica na nuca. */
export function drawCape(ctx: Ctx, l: Look, d: Dims) {
  const big = d.size === 'normal';
  const len = d.torso + d.legU * (big ? 0.95 : 0.7);
  const s = d.shoulder;
  const c = l.outfit.cloak;
  const p = shape([-s * 0.8, 0], [0, -8, s * 0.8, 0], [s * 1.25, len * 0.5, s * 1.3, len], [s * 0.8, len + 10, s * 0.4, len - 3], [0, len + 12, -s * 0.5, len - 2], [-s, len + 12, -s * 1.55, len], [-s * 1.3, len * 0.5, -s * 0.8, 0]);
  cel(ctx, p, c, { shade: big ? 13 : 8, rim: 2.2, depth: 0.34 });
  inside(ctx, p, () => {
    for (const x of [-0.9, -0.3, 0.4, 0.9]) outline(ctx, line([s * x * 0.5, 4], [s * x, len * 0.5, s * x * 1.25, len + 8]), rgba(shade(c, -0.5), 0.55), 2.2);
    if (l.rarity >= 5) outline(ctx, line([-s * 1.55, len - 6], [0, len + 2, s * 1.3, len - 6]), '#f6cf63', 5);
  });
}
