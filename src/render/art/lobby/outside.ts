import type { IslandTheme } from '../../../types';
import { YARD } from '../../../data/lobbyHall';
import { mix, rgba, shade } from '../../palette';
import { cel, flat, inside, line, outline, oval, round, shape, type Ctx } from '../brush';
import { banner, blob, block, bricks, crate, barrel, dice, poly, torch, bench } from './props';
import type { HallTheme } from './theme';

/** Céu por hora: [topo, meio, horizonte]. A cor passa pelas janelas do prédio, que são vãos de verdade. */
const SKIES: [number, string, string, string][] = [
  [0, '#0a1030', '#151d4a', '#2a2f63'], [5, '#141a45', '#3a3470', '#8a5a80'], [6.3, '#4a5fa0', '#c98aa0', '#ffc79a'], [8, '#4f93d8', '#8fc4ea', '#dbeef5'],
  [16, '#4a8bd0', '#92c2e4', '#f0e6c9'], [18, '#4b4d92', '#d9785f', '#ffc06a'], [19.6, '#1c1f55', '#5b3a78', '#b5607a'], [21, '#0a1030', '#151d4a', '#2a2f63'], [24, '#0a1030', '#151d4a', '#2a2f63'],
];
export function skyAt(hour: number, gloomy = false): [string, string, string] {
  const i = Math.max(1, SKIES.findIndex((k) => k[0] > hour));
  const a = SKIES[i - 1];
  const b = SKIES[i];
  const t = (hour - a[0]) / (b[0] - a[0]);
  const c = [1, 2, 3].map((k) => mix(a[k] as string, b[k] as string, t)) as [string, string, string];
  return gloomy ? (c.map((x) => mix(x, '#5b6478', 0.5)) as [string, string, string]) : c;
}

/** Horizonte: serras e a Torre, que some nas nuvens. */
export function paintHorizon(c: Ctx, w: number, h: number, theme: IslandTheme) {
  const far = theme === 'niflheim' ? '#8b98bb' : theme === 'eldorado' ? '#c9a06a' : '#7c8fb0';
  for (let l = 0; l < 3; l++) {
    const col = rgba(shade(mix(far, '#3c4566', l * 0.3), -l * 0.08), 0.55 + l * 0.15);
    const pts: [number, number][] = [[0, h]];
    for (let i = 0; i <= 26; i++) pts.push([(w * i) / 26, h - 40 - l * -14 - dice(i * 3.1 + l * 40) * (110 - l * 34)]);
    flat(c, shape(...pts, [w, h]), col);
  }
  const x = w * 0.3;
  const dark = mix(far, '#2b2f4c', 0.55);
  const tower = shape([x - 46, h - 20], [x - 30, 0], [x + 30, 0], [x + 46, h - 20]);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(dark, 0));
  g.addColorStop(0.28, rgba(dark, 0.75));
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.fill(tower);
  inside(c, tower, () => {
    for (let y = 60; y < h; y += 34) { c.fillStyle = 'rgba(10,8,30,.22)'; c.fillRect(x - 60, y, 120, 4); for (let i = -2; i <= 2; i++) if (dice(y + i) > 0.45) { c.fillStyle = 'rgba(255,214,140,.55)'; c.fillRect(x + i * 11 - 1.5, y + 13, 3, 7); } }
  });
}

/** Terra, lajes do pátio, muro e o arco do Portão. `x` vai de 0 (esquerda) a w; o chão é y = h. */
export function paintYard(c: Ctx, w: number, h: number, t: HallTheme, flag: string, boat: boolean, trophies: number) {
  c.save();
  c.translate(0, h);
  // muro baixo no fundo
  for (let i = 0; i < w; i += 1) { if (i % 30 === 0) block(c, i, -52, 18, 10, t.brick); }
  bricks(c, 0, -44, w, 30, t, 91);
  block(c, 0, -46, w, 4, t.trim, 0);
  flat(c, round(0, -18, w, 18, 0), t.ground);
  for (let i = 0; i * 17 < w; i++) for (const y of [0, 1]) { const d = dice(i * 5 + y); cel(c, oval(i * 17 + y * 8 + d * 4, -13 + y * 8, 7 + d * 2, 2.9), shade(t.ground, d * 0.24 - 0.06), { ink: 0.7, shade: 1, rim: 0.5 }); }
  for (let i = 0; i < 26; i++) { const x = dice(i + 400) * w; for (const k of [-2, 0, 2]) outline(c, line([x + k, -17], [x + k * 2, -22 - dice(i + k) * 4]), t.grass, 1.4); }
  // estandartes de chefes vencidos ao longo do muro
  for (let i = 0; i < Math.min(8, trophies); i++) banner(c, w * 0.26 + i * 30, -84, 12, 32, i % 2 ? flag : shade(flag, -0.25), i % 2 === 0);
  // Portão: duas torres e o arco, que o vórtice preenche por trás
  const g = YARD.gate * w;
  for (const k of [-1, 1]) {
    bricks(c, g + k * 46 - 13, -122, 26, 106, t, 7 + k);
    outline(c, round(g + k * 46 - 13, -122, 26, 106, 1), shade(t.mortar, -0.5), 1.6);
    for (const n of [-10, 2]) block(c, g + k * 46 + n, -132, 9, 11, t.trim);
    block(c, g + k * 46 - 16, -122, 32, 5, t.trim);
    torch(c, g + k * 46, -84, t);
  }
  cel(c, shape([g - 36, -62], [g - 34, -112, g, -113], [g + 34, -112, g + 36, -62], [g + 30, -62], [g + 27, -98, g, -99], [g - 27, -98, g - 30, -62]), t.trim, { ink: 1.5, shade: 3, rim: 1 });
  for (const k of [-1, 1]) block(c, g + k * 33 - 3.5, -64, 7, 48, t.trim);
  blob(c, g, -107, 7, 7, '#7c3aed');
  // fogueira
  const f = YARD.fire * w;
  for (const [dx, r] of [[-13, 4], [-7, 4.6], [0, 4.2], [7, 4.6], [13, 4]]) blob(c, f + dx, -4 + Math.abs(dx) * -0.12, r, r * 0.7, '#8d8797');
  for (const k of [-1, 1]) cel(c, shape([f - k * 11, -5], [f + k * 7, -13], [f + k * 9, -10], [f - k * 9, -2]), '#6b4a33', { ink: 1, shade: 1.6, rim: 0.6 });
  for (const s of [0.49, 0.65]) bench(c, s * w, -6, 26, t);
  // carroça do Mercador, quando veio
  const m = YARD.cart * w;
  if (boat) {
    block(c, m - 32, -34, 64, 20, t.wood);
    cel(c, shape([m - 35, -33], [m - 36, -76, m, -76], [m + 36, -76, m + 35, -33]), '#e7d7b0', { ink: 1.5, shade: 4, rim: 1.2 });
    for (const k of [-20, 0, 20]) outline(c, line([m + k, -34], [m + k * 0.96, -66]), 'rgba(120,80,40,.35)', 1.4);
    for (const k of [-20, 20]) { blob(c, m + k, -10, 10, 10, t.woodDark); blob(c, m + k, -10, 3, 3, t.metal); for (let i = 0; i < 6; i++) outline(c, line([m + k, -10], [m + k + Math.cos(i * 1.05) * 8.6, -10 + Math.sin(i * 1.05) * 8.6]), t.wood, 1.5); }
    crate(c, m - 54, -2, 17, t);
  } else { barrel(c, m - 10, -3, 8, t); crate(c, m + 4, -3, 15, t); }
  c.restore();
}

/** Ameias, telhado e estandartes do alto; a base é y = h. */
export function paintRoof(c: Ctx, w: number, h: number, t: HallTheme, flag: string) {
  c.save();
  c.translate(0, h);
  bricks(c, 6, -22, w - 12, 22, t, 3);
  outline(c, round(6, -22, w - 12, 22, 0), shade(t.mortar, -0.5), 1.8);
  for (let x = 6; x < w - 16; x += 34) block(c, x, -36, 20, 15, t.brick);
  for (const k of [0.16, 0.5, 0.84]) {
    const x = w * k;
    poly(c, t.roof, [x - 58, -20], [x - 34, -58], [x + 34, -58], [x + 58, -20]);
    for (const y of [-50, -40, -30]) outline(c, line([x - 58 + (-20 - y) * 0.63, y], [x + 58 - (-20 - y) * 0.63, y]), rgba(shade(t.roof, -0.5), 0.6), 1.2);
    block(c, x - 1.5, -104, 3, 48, t.woodDark);
    cel(c, shape([x + 1, -102], [x + 24, -106, x + 42, -98], [x + 26, -92], [x + 42, -84], [x + 22, -88, x + 1, -82]), flag, { ink: 1.3, shade: 3, rim: 1 });
  }
  c.restore();
}

/** Poço das escadas: um lance por andar. `floors` inclui o subsolo. */
export function paintStairs(c: Ctx, w: number, rowH: number, roomH: number, rows: number, t: HallTheme) {
  for (let r = 0; r < rows; r++) {
    const top = r * rowH;
    bricks(c, 0, top, w, roomH, t, 40 + r);
    flat(c, round(0, top + roomH - 17, w, 17, 0), shade(t.floor, -0.1));
    // degraus que sobem para o andar de cima
    if (r) {
      const n = 11;
      for (let i = 0; i < n; i++) block(c, 10 + i * 6.6, top + roomH - 12 - ((i + 1) * (roomH - 6)) / n, 13, 5, t.wood, 0.5);
      outline(c, line([12, top + roomH - 30], [w - 12, top - 8]), t.woodDark, 2.6);
      for (let i = 0; i < 6; i++) outline(c, line([14 + i * 13, top + roomH - 32 - i * 20], [14 + i * 13, top + roomH - 15 - i * 20]), t.woodDark, 1.6);
    }
    torch(c, w - 16, top + 40, t);
    block(c, 0, top, 8, roomH, t.trim, 0);
  }
}

/** Uma laje entre andares, com a borda de pedra aparente. */
export function paintSlab(c: Ctx, w: number, h: number, t: HallTheme) {
  flat(c, round(0, 0, w, h, 0), t.slab);
  for (let x = 0; x < w; x += 42) block(c, x + 0.5, 1, 41, h - 2, shade(t.slab, dice(x) * 0.14), 1);
}

/** Isel: pequena, luminosa e sem paciência. */
export function paintFairy(c: Ctx, wing: number) {
  for (const k of [-1, 1]) for (const [rx, a] of [[13, -0.5], [9, 0.5]]) { c.save(); c.translate(k * 2, -14); c.scale(k * wing, 1); c.rotate(a); flat(c, oval(rx, 0, rx, 4.6), 'rgba(190,255,230,.55)'); outline(c, oval(rx, 0, rx, 4.6), 'rgba(235,255,248,.9)', 0.8); c.restore(); }
  poly(c, '#3fbf8f', [-3, -17], [3, -17], [7, -4], [0, -2], [-7, -4]);
  for (const k of [-2, 2]) outline(c, line([k, -3], [k * 1.2, 3]), '#f5d6bd', 1.8);
  blob(c, 0, -23, 6.4, 6, '#f5d6bd');
  cel(c, shape([-7, -21], [-9, -32, 0, -31], [9, -32, 7, -21], [5, -26, 1, -27], [-4, -26, -7, -21]), '#f6e27a', { ink: 1, shade: 1.6, rim: 0.8 });
  for (const k of [-2.4, 2.4]) flat(c, oval(k, -22.4, 1, 1.5), '#1f3b33');
  outline(c, line([-3.6, -25], [-1, -24.3]), '#8a6a2a', 0.9);
  outline(c, line([3.6, -25], [1, -24.3]), '#8a6a2a', 0.9);
}
