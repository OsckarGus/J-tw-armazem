import type { HeroClass, ItemQuality, WeaponStyle } from '../../../types';
import { armColors } from '../../face/weapons';
import { mix, shade } from '../../palette';
import { cel, flat, inside, line, outline, oval, round, shape, type Ctx } from '../brush';
import type { Look } from '../look';
import type { Prop } from './skeleton';

// Na mão, o objeto cresce para +x: com o antebraço na horizontal, +x aponta para cima.

/** Lâmina, guarda e cabo de cada arma forjada. */
const STYLES: Partial<Record<WeaponStyle, [string, string, string]>> = {
  aco: ['#cfe2f7', '#56657c', '#4a3326'], runico: ['#e3fdff', '#22d3ee', '#4c1d95'], pesado: ['#77839a', '#b6bfcc', '#4b5563'],
  longo: ['#a5f3fc', '#fbbf24', '#92400e'], composto: ['#fdf0bf', '#65a30d', '#5b3a1e'], freixo: ['#e2e8f0', '#b91c1c', '#c89058'],
  carvalho: ['#a06d3a', '#cbd5e1', '#6b4423'], damasco: ['#cbd5e1', '#64748b', '#7f1d1d'], obsidiana: ['#40389c', '#f97316', '#1c1917'],
  teixo: ['#fdf6b0', '#b45309', '#7c2d12'], cerne: ['#96401f', '#fbbf24', '#431407'],
};

function colors(l: Look) {
  const s = l.weapon.style && STYLES[l.weapon.style];
  const a = armColors(l.cls, l.weapon.tier);
  let [blade, guard, grip] = s || [a.w, a.g, a.k];
  if (l.weapon.quality === 'mitica') blade = mix(blade, '#f5d0fe', 0.6);
  if (l.weapon.quality === 'lendaria') blade = mix(blade, '#fde047', 0.5);
  return { blade, guard, grip };
}
/** Brilho em volta da arma pelas qualidades altas. */
export const GLOW: Partial<Record<ItemQuality, string>> = { obra_prima: '#ffffff', lendaria: '#fde047', mitica: '#f0abfc' };

/** Tamanho da arma: o chibi usa armas menores que o corpo inteiro pede. */
export const reach = (cls: HeroClass, k: number) => k * { guerreiro: 128, arqueiro: 96, mago: 140, escudeiro: 78, assassino: 62 }[cls];

/** Arma na mão de perto (a do arqueiro vai na mão de longe). */
export function drawWeapon(ctx: Ctx, l: Look, k: number) {
  const { blade, guard, grip } = colors(l);
  const L = reach(l.cls, k);
  const style = l.weapon.style;
  const halo = l.weapon.quality && GLOW[l.weapon.quality];
  ctx.save();
  if (halo) {
    ctx.shadowColor = halo;
    ctx.shadowBlur = 14;
  }
  const dark = { shade: 2.6 * k, rim: 2 * k, ink: 2.2 };
  if (l.cls === 'arqueiro') {
    const w = (style === 'longo' || style === 'teixo' ? 1.16 : 1) * L;
    const wood = style ? guard : grip;
    outline(ctx, line([w * 0.96, -w * 0.3], [-w * 0.96, -w * 0.3]), '#f8fafc', 1.4);
    const arc = shape([w, -w * 0.32], [w * 0.62, w * 0.16, 0, w * 0.1], [-w * 0.62, w * 0.16, -w, -w * 0.32], [-w * 0.5, 0, 0, -3 * k], [w * 0.5, 0, w, -w * 0.32]);
    cel(ctx, arc, style ? blade : wood, dark);
    cel(ctx, round(-11 * k, -5 * k, 22 * k, 15 * k, 4), grip, dark);
  } else if (l.cls === 'mago') {
    cel(ctx, round(-L * 0.62, -3.6 * k, L * 1.46, 7.2 * k, 3), grip, dark);
    const x = L * 0.9;
    if (l.weapon.tier >= 2 || style) {
      for (const s of [-1, 1]) cel(ctx, shape([x - 12 * k, 0], [x - 4 * k, s * 22 * k, x + 22 * k, s * 15 * k], [x + 4 * k, s * 11 * k, x - 4 * k, 0]), guard, dark);
    }
    const orb = l.weapon.tier === 0 && !style ? shape([x - 6, -8 * k], [x + 15 * k, -17 * k, x + 18 * k, 2], [x + 10 * k, 10 * k, x - 2, 6 * k]) : oval(x + 9 * k, 0, 11.5 * k);
    cel(ctx, orb, blade, { ...dark, rim: 3.4 * k });
    flat(ctx, oval(x + 12 * k, -4 * k, 3 * k), 'rgba(255,255,255,0.9)');
  } else if (l.cls === 'escudeiro') {
    // maça curta
    cel(ctx, round(-16 * k, -4 * k, L * 0.85, 8 * k, 3), grip, dark);
    for (const s of [-1, 1]) cel(ctx, shape([L * 0.58, 0], [L * 0.62, s * 17 * k], [L * 0.98, s * 17 * k], [L * 1.06, 0]), guard, dark);
    cel(ctx, round(L * 0.58, -8 * k, L * 0.46, 16 * k, 5), blade, dark);
  } else {
    const small = l.cls === 'assassino';
    const heavy = style === 'pesado' || style === 'obsidiana' || l.weapon.tier >= 4;
    const w = (small ? 8.5 : heavy ? 14 : 10.5) * k;
    const hook = small && l.weapon.tier >= 2 ? 0.34 * L : 0;
    const b = small
      ? shape([8 * k, -w], [L * 0.6, -w * 1.15 - hook * 0.2], [L, -hook], [L * 0.6, w * 0.9, 8 * k, w * 0.85])
      : shape([10 * k, -w], [L * 0.86, -w * (heavy ? 1.12 : 0.9)], [L + 12 * k, 0], [L * 0.86, w * (heavy ? 1.12 : 0.9)], [10 * k, w]);
    cel(ctx, b, blade, { ...dark, shade: w * 0.5 });
    if (!small) outline(ctx, line([14 * k, 0], [L * 0.8, 0]), shade(blade, -0.28), 2.4 * k);
    if (style === 'runico' || style === 'cerne') for (const x of [0.3, 0.48, 0.66]) flat(ctx, oval(L * x, 0, 3 * k), guard);
    cel(ctx, round(-15 * k, -4.6 * k, 25 * k, 9.2 * k, 3), grip, dark);
    cel(ctx, round(5 * k, -(small ? 12 : 21) * k, 8 * k, (small ? 24 : 42) * k, 4), guard, dark);
    if (!small) cel(ctx, oval(-16 * k, 0, 5.6 * k), guard, dark);
  }
  ctx.restore();
}

/** Escudo do escudeiro, virado para quem olha. */
export function drawShield(ctx: Ctx, l: Look, k: number) {
  const { blade, guard } = colors(l);
  const w = 42 * k;
  const h = 56 * k;
  const tower = l.weapon.tier >= 2 || l.weapon.style === 'pesado';
  const p = tower
    ? shape([-w, -h], [0, -h * 1.16, w, -h], [w * 1.04, h * 0.5], [w * 0.6, h * 1.05, 0, h * 1.3], [-w * 0.6, h * 1.05, -w * 1.04, h * 0.5])
    : oval(0, 0, w * 1.02, w * 1.06);
  const halo = l.weapon.quality && GLOW[l.weapon.quality];
  ctx.save();
  if (halo) { ctx.shadowColor = halo; ctx.shadowBlur = 14; }
  cel(ctx, p, guard, { shade: 5 * k, rim: 3 * k });
  ctx.restore();
  ctx.save();
  ctx.scale(0.8, 0.82);
  cel(ctx, p, blade, { shade: 9 * k, rim: 3 * k, ink: 2 });
  inside(ctx, p, () => {
    outline(ctx, line([0, -h * 1.3], [0, h * 1.4]), shade(blade, -0.3), 4 * k);
    outline(ctx, line([-w * 1.2, -h * 0.1], [w * 1.2, -h * 0.1]), shade(blade, -0.3), 4 * k);
  });
  ctx.restore();
  cel(ctx, oval(0, -h * 0.08, 12 * k), l.rarity >= 5 ? '#f6cf63' : guard, { shade: 3 * k, rim: 2 * k, ink: 2 });
}

/** Ferramentas e comida que o herói segura no Lobby. */
export function drawProp(ctx: Ctx, prop: Exclude<Prop, null | 'arma'>, k: number) {
  const o = { shade: 2.4 * k, rim: 1.6 * k, ink: 2.2 };
  const wood = '#9a6a3c';
  const iron = '#aeb9c9';
  const stick = (from: number, to: number, w = 6) => cel(ctx, round(from * k, (-w / 2) * k, (to - from) * k, w * k, 3), wood, o);
  if (prop === 'martelo') {
    stick(-14, 46);
    cel(ctx, round(38 * k, -18 * k, 20 * k, 36 * k, 4), iron, o);
  } else if (prop === 'colher' || prop === 'concha') {
    const L = prop === 'concha' ? 52 : 26;
    cel(ctx, round(-8 * k, -2.4 * k, L * k, 4.8 * k, 2), prop === 'concha' ? wood : iron, o);
    cel(ctx, oval((L - 2) * k, 0, 10 * k, 7.5 * k), prop === 'concha' ? wood : iron, o);
  } else if (prop === 'vassoura') {
    // pá comprida do caldeirão: aponta para baixo
    stick(-78, 42, 7);
    cel(ctx, round(-96 * k, -10 * k, 26 * k, 20 * k, 6), shade(wood, -0.15), o);
  } else if (prop === 'serra') {
    cel(ctx, shape([-4 * k, 10 * k], [6 * k, 8 * k], [4 * k, 74 * k], [-4 * k, 74 * k]), iron, o);
    cel(ctx, round(-12 * k, -6 * k, 24 * k, 16 * k, 6), wood, o);
  } else if (prop === 'caneca') {
    outline(ctx, oval(12 * k, 17 * k, 9 * k, 8 * k), shade(wood, -0.5), 4.5 * k);
    cel(ctx, round(-4 * k, -2 * k, 28 * k, 20 * k, 4), wood, o);
    cel(ctx, round(20 * k, -3 * k, 8 * k, 22 * k, 4), '#fdf6e3', o);
  } else if (prop === 'livro') {
    cel(ctx, shape([-24 * k, 2 * k], [0, 8 * k], [0, 30 * k], [-26 * k, 24 * k]), '#8b3a4a', o);
    cel(ctx, shape([24 * k, 2 * k], [0, 8 * k], [0, 30 * k], [26 * k, 24 * k]), '#a64a5b', o);
    flat(ctx, shape([-21 * k, 1 * k], [0, 6 * k], [21 * k, 1 * k], [21 * k, 7 * k], [0, 12 * k], [-21 * k, 7 * k]), '#fdf6e3');
  } else {
    cel(ctx, oval(8 * k, 6 * k, 17 * k, 11 * k), '#d99a4e', o);
    for (const x of [0, 8, 16]) outline(ctx, line([(x - 2) * k, 0], [(x + 3) * k, 9 * k]), '#8a5520', 2);
  }
}
