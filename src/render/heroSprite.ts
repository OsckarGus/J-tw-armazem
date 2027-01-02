import { isBroken } from '../game/durability';
import type { Appearance, Hero, HeroClass, HomeWorldId, ItemQuality, ScarKind, WeaponStyle } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { expressionOf, type Expression } from './face/expression';
import { IRISES, faceOf } from './face/traits';
import { armColors, startTier } from './face/weapons';
import { prefersReducedMotion } from './lighting';
import { HAIRS, OUTFITS, SKINS, gray, mix, shade } from './palette';
import { outline, paint } from './pixel';
import { FRAME_COUNT, buildHeroGrid, isForgedLook, type Anim, type SpriteSize } from './sprites/heroGrid';

import { buildPortraitGrid } from './sprites/portraitGrid';

export { FRAME_COUNT, type Anim, type SpriteSize };

export interface Gear {
  weapon?: WeaponStyle;
  armor?: WeaponStyle;
  quality?: ItemQuality;
  /** Cicatrizes do herói (tipos separados por vírgula). */
  scars?: string;
  /** Dono do rosto. Sem ele, sai o boneco genérico (ecos e testes antigos). */
  id?: string;
  home?: HomeWorldId;
  expr?: Expression;
  /** Arma quebrada: nada na mão. */
  bare?: boolean;
  /** Estrelas da arma inicial (0 a 6). */
  tier?: number;
}

export interface SpriteOpts {
  size: SpriteSize;
  anim?: Anim;
  frame?: number;
  blink?: boolean;
  gray?: boolean;
  gear?: Gear;
}

type Look = Pick<Hero, 'id' | 'homeWorld' | 'heroClass' | 'marks' | 'alive' | 'equipment' | 'scars'>;
/** Visual atual do herói: rosto, expressão, equipamento e cicatrizes. */
export const gearOf = (h: Look, expr: Expression = expressionOf(h)): Gear => ({
  id: h.id,
  home: h.homeWorld,
  expr,
  tier: startTier(h),
  bare: isBroken(h.equipment.weapon),
  weapon: isBroken(h.equipment.weapon) ? undefined : h.equipment.weapon.style,
  armor: h.equipment.armor.style,
  quality: isBroken(h.equipment.weapon) ? undefined : h.equipment.weapon.quality,
  scars: h.scars.map((s) => s.kind).join(),
});

/** Tudo que muda o desenho, para as chaves de cache e os efeitos do React. */
export const gearKey = (g: Gear = {}) => [g.id, g.expr, g.tier, g.weapon, g.armor, g.quality, g.scars, g.bare ? 1 : 0].map((v) => v ?? '').join('|');

const STYLE_COLORS: Partial<Record<WeaponStyle, { w: string; g: string; k: string }>> = {
  aco: { w: '#bfdbfe', g: '#475569', k: '#3f2a1d' },
  runico: { w: '#ecfeff', g: '#22d3ee', k: '#4c1d95' },
  pesado: { w: '#4b5563', g: '#9ca3af', k: '#4b5563' },
  longo: { w: '#a5f3fc', g: '#fbbf24', k: '#92400e' },
  composto: { w: '#fef3c7', g: '#65a30d', k: '#5b3a1e' },
  freixo: { w: '#e2e8f0', g: '#b91c1c', k: '#c89058' },
  carvalho: { w: '#8f6032', g: '#cbd5e1', k: '#6b4423' },
  damasco: { w: '#cbd5e1', g: '#64748b', k: '#7f1d1d' },
  obsidiana: { w: '#312e81', g: '#f97316', k: '#1c1917' },
  teixo: { w: '#fef9c3', g: '#b45309', k: '#7c2d12' },
  cerne: { w: '#7c2d12', g: '#fbbf24', k: '#431407' },
};

/** Cor do rastro do golpe: estilo da arma forjada; Lendária deixa rastro dourado. */
export function trailColor(cls: HeroClass, gear?: Gear): string {
  if (gear?.quality === 'mitica') return '#f0abfc';
  if (gear?.quality === 'lendaria') return '#fde047';
  if (gear?.weapon && isForgedLook(cls, gear.weapon)) {
    const c = STYLE_COLORS[gear.weapon]!;
    return gear.weapon === 'aco' ? c.w : c.g;
  }
  return cls === 'mago' ? '#d8b4fe' : '#e2e8f0';
}

function colorsFor(a: Appearance, cls: HeroClass, isGray: boolean, gear?: Gear): Record<string, string> {
  const skin = SKINS[a.skin % SKINS.length];
  const hair = HAIRS[a.hairColor % HAIRS.length];
  let outfit = OUTFITS[a.outfit % OUTFITS.length];
  // Armaduras forjadas mudam a cor da roupa: placas acinzentadas, manto com brilho de cristal.
  if (gear?.armor === 'placas') outfit = mix(outfit, '#9ca3af', 0.6);
  else if (gear?.armor === 'escamas') outfit = mix(outfit, '#4d7c6f', 0.6);
  else if (gear?.armor === 'manto') outfit = mix(outfit, '#67e8f9', 0.45);
  const accent = shade(OUTFITS[a.accent % OUTFITS.length], 0.35);
  const cloak = shade(OUTFITS[a.accent % OUTFITS.length], -0.12);
  const map: Record<string, string> = {
    S: skin, s: shade(skin, -0.22), E: '#14141f', e: '#ffffff', H: hair, h: shade(hair, 0.3),
    C: outfit, c: shade(outfit, 0.25), D: shade(outfit, -0.35), d: shade(outfit, -0.55), A: accent,
    L: '#5c3d2e', B: '#3b2a20', W: '#d6dbe3', V: '#94a3b8', G: '#fbbf24', K: '#8b5a2b', P: '#d1d5db', O: '#0b0b12',
    r: mix(skin, '#fff1f2', 0.6), q: '#1c1917', Q: mix(skin, '#b91c1c', 0.42), z: '#f5f5f4',
    // capa: detalhe da roupa escurecido, para não brigar com o tronco
    X: cloak, x: shade(cloak, 0.25), y: shade(cloak, -0.4),
    l: '#8a6248', a: shade(accent, 0.3), u: shade(accent, -0.35),
    // pele clara, cabelo escuro, íris (só no retrato) e boca
    i: shade(skin, 0.2), j: shade(hair, -0.35), I: mix(accent, '#1e293b', 0.3), m: mix(skin, '#7f1d1d', 0.5),
  };
  if (gear?.id) {
    const f = faceOf(gear.id);
    Object.assign(map, { I: IRISES[f.iris], 1: IRISES[f.iris2 ?? f.iris], 2: gear.home ? HOME_WORLDS[gear.home].color : accent, 3: '#7dd3fc', 4: '#b91c1c' });
  }
  if (gear?.tier !== undefined) Object.assign(map, armColors(cls, gear.tier));
  const st = gear?.weapon && STYLE_COLORS[gear.weapon];
  if (st) {
    // Lendária: lâmina banhada em ouro. Mítica: lâmina de luz lilás
    const w = gear?.quality === 'mitica' ? mix(st.w, '#f5d0fe', 0.7) : gear?.quality === 'lendaria' ? mix(st.w, '#fde047', 0.55) : st.w;
    Object.assign(map, st, { w, v: shade(w, -0.3) });
  }
  if (isGray) for (const k of Object.keys(map)) if (k !== 'O') map[k] = gray(map[k]);
  return map;
}

/** Frame do golpe conforme `attackT` do motor (vai de 0,25 s a 0): preparo, golpe, acompanhamento, recuperação. */
export const attackFrame = (attackT: number) => (attackT > 0.19 ? 0 : attackT > 0.1 ? 1 : attackT > 0.045 ? 2 : 3);
/** Frame da conjuração conforme `castT` (0,45 s nos heróis). */
export const castFrame = (castT: number) => (castT > 0.34 ? 0 : castT > 0.2 ? 1 : castT > 0.08 ? 2 : 3);

const portraits = new Map<string, HTMLCanvasElement>();
/** Busto 48×48 em cache; `frame` vem de `portraitFrame`. */
export function heroPortrait(a: Appearance, cls: HeroClass, gear: Gear, frame: number, isGray = false): HTMLCanvasElement {
  const key = [a.skin, a.hairStyle, a.hairColor, a.outfit, a.accent, cls, frame, isGray ? 1 : 0, gearKey(gear)].join('|');
  let c = portraits.get(key);
  if (!c) {
    const scars = (gear.scars ? gear.scars.split(',') : []) as ScarKind[];
    c = paint(outline(buildPortraitGrid(a, cls, gear, frame, scars)), colorsFor(a, cls, isGray, gear));
    portraits.set(key, c);
  }
  return c;
}

const cache = new Map<string, HTMLCanvasElement>();
/** Pixels da lâmina de cada sprite com arma forjada (para os brilhos de qualidade). */
const blades = new WeakMap<HTMLCanvasElement, { x: number; y: number }[]>();

/** Sprite do herói (canvas em cache, 1 px = 1 pixel lógico). */
export function heroSprite(a: Appearance, cls: HeroClass, o: SpriteOpts): HTMLCanvasElement {
  const anim = o.anim ?? 'idle';
  // o primeiro quadro da tela pode vir com tempo um pouco negativo: o resto nunca pode sair negativo
  const n = FRAME_COUNT[anim];
  const frame = (((o.frame ?? 0) % n) + n) % n;
  const calm = prefersReducedMotion();
  const key = [
    a.skin, a.hairStyle, a.hairColor, a.outfit, a.accent, cls, o.size, anim, frame, o.blink ? 1 : 0, o.gray ? 1 : 0,
    gearKey(o.gear), calm ? 1 : 0,
  ].join('|');
  let c = cache.get(key);
  if (!c) {
    const built = buildHeroGrid(a, cls, { size: o.size, anim, frame, blink: o.blink, gear: o.gear, calm });
    // letras da arma, básica ou forjada
    const grid = o.gear?.bare ? built.map((row) => row.map((ch) => ('WVGKwvgk'.includes(ch) ? '.' : ch))) : built;
    c = paint(outline(grid), colorsFor(a, cls, !!o.gray, o.gear));
    if (o.gear?.quality === 'obra_prima' || o.gear?.quality === 'lendaria' || o.gear?.quality === 'mitica') {
      blades.set(c, grid.flatMap((row, y) => row.flatMap((ch, x) => (ch === 'w' ? [{ x, y }] : []))));
    }
    cache.set(key, c);
  }
  return c;
}

const PRISM = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#a78bfa'];

/**
 * Brilho da arma por cima do sprite já desenhado em (x, y), na mesma transformação.
 * Obra-Prima: 1 pixel piscando que corre pela lâmina. Lendária: brilho dourado e 2 faíscas em órbita.
 * Mítica: o halo e as faíscas percorrem o arco-íris.
 */
export function drawWeaponQuality(ctx: CanvasRenderingContext2D, spr: HTMLCanvasElement, quality: ItemQuality | undefined, x: number, y: number, t: number, scale = 1) {
  const cells = blades.get(spr);
  if (!cells?.length) return;
  const dot = (cx: number, cy: number, c: string, s = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + Math.round(cx) * scale, y + Math.round(cy) * scale, s * scale, s * scale);
  };
  const beat = t * 1.6;
  const lit = cells[Math.abs(Math.floor(beat) * 7) % cells.length];
  if (beat - Math.floor(beat) < 0.35) dot(lit.x, lit.y, '#ffffff');
  const mythic = quality === 'mitica';
  if (!mythic && quality !== 'lendaria') return;
  // halo de 1 px que acompanha o contorno da lâmina
  const own = new Set(cells.map((c) => c.y * 64 + c.x));
  const halo = new Set<number>();
  for (const c of cells) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const k = (c.y + dy) * 64 + c.x + dx;
    if (!own.has(k)) halo.add(k);
  }
  const glow = `rgba(253,224,71,${0.34 + 0.16 * Math.sin(t * 4)})`;
  const hue = (v: number) => PRISM[((Math.floor(v) % PRISM.length) + PRISM.length) % PRISM.length];
  for (const k of halo) {
    const hx = ((k % 64) + 64) % 64;
    const hy = Math.floor(k / 64);
    dot(hx, hy, mythic ? hue((hx + hy) / 3 + t * 3) + '99' : glow);
  }
  if (mythic) for (const c of cells) if ((c.x + c.y) % 2 === 0) dot(c.x, c.y, hue((c.x + c.y) / 3 - t * 3) + 'aa');
  const cx = cells.reduce((s, c) => s + c.x, 0) / cells.length;
  const cy = cells.reduce((s, c) => s + c.y, 0) / cells.length;
  const r = spr.width * 0.26;
  for (const o of mythic ? [0, Math.PI * 0.67, Math.PI * 1.33] : [0, Math.PI]) dot(cx + Math.cos(t * 4 + o) * r, cy + Math.sin(t * 4 + o) * r * 0.8, mythic ? hue(o * 2 + t * 2) : o ? '#fffbeb' : '#fde047', spr.width > 16 ? 2 : 1);
}

/** Escala lógica do sprite heroico num canvas 3×: cada pixel do sprite vira 2 px reais, sem borrar. */
export const HEROIC_SCALE = 2 / 3;
/** Linha do chão dentro do sprite (medida de baixo para cima): 1,5 px de folga para o contorno da bota. */
export const FOOT = 1.5;

const dark = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Silhueta preta do sprite, para escurecer quem está ao fundo sem usar `ctx.filter` (lento no celular). */
export function silhouette(spr: HTMLCanvasElement): HTMLCanvasElement {
  let c = dark.get(spr);
  if (!c) {
    c = document.createElement('canvas');
    c.width = spr.width;
    c.height = spr.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(spr, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, c.width, c.height);
    dark.set(spr, c);
  }
  return c;
}
