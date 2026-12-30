import type { Appearance, Hero, HeroClass, ItemQuality, WeaponStyle } from '../types';
import { HAIRS, OUTFITS, SKINS, gray, mix, shade } from './palette';
import { outline, paint } from './pixel';
import { FRAME_COUNT, buildHeroGrid, isForgedLook, type Anim, type SpriteSize } from './sprites/heroGrid';

export { FRAME_COUNT, type Anim, type SpriteSize };

export interface Gear {
  weapon?: WeaponStyle;
  armor?: WeaponStyle;
  quality?: ItemQuality;
}

export interface SpriteOpts {
  size: SpriteSize;
  anim?: Anim;
  frame?: number;
  blink?: boolean;
  gray?: boolean;
  gear?: Gear;
}

/** Visual do equipamento atual do herói (itens forjados). */
export const gearOf = (h: Pick<Hero, 'equipment'>): Gear => ({ weapon: h.equipment.weapon.style, armor: h.equipment.armor.style });

const STYLE_COLORS: Partial<Record<WeaponStyle, { w: string; g: string; k: string }>> = {
  aco: { w: '#bfdbfe', g: '#475569', k: '#3f2a1d' },
  runico: { w: '#ecfeff', g: '#22d3ee', k: '#4c1d95' },
  pesado: { w: '#4b5563', g: '#9ca3af', k: '#4b5563' },
  longo: { w: '#a5f3fc', g: '#fbbf24', k: '#92400e' },
};

/** Cor do rastro do golpe: estilo da arma forjada; Lendária deixa rastro dourado. */
export function trailColor(cls: HeroClass, gear?: Gear): string {
  if (gear?.quality === 'lendaria') return '#fde047';
  if (gear?.weapon && isForgedLook(cls, gear.weapon)) {
    const c = STYLE_COLORS[gear.weapon]!;
    return gear.weapon === 'aco' ? c.w : c.g;
  }
  return cls === 'mago' ? '#d8b4fe' : '#e2e8f0';
}

function colorsFor(a: Appearance, isGray: boolean, gear?: Gear): Record<string, string> {
  const skin = SKINS[a.skin % SKINS.length];
  const hair = HAIRS[a.hairColor % HAIRS.length];
  let outfit = OUTFITS[a.outfit % OUTFITS.length];
  // Armaduras forjadas mudam a cor da roupa: placas acinzentadas, manto com brilho de cristal.
  if (gear?.armor === 'placas') outfit = mix(outfit, '#9ca3af', 0.6);
  else if (gear?.armor === 'manto') outfit = mix(outfit, '#67e8f9', 0.45);
  const accent = shade(OUTFITS[a.accent % OUTFITS.length], 0.35);
  const map: Record<string, string> = {
    S: skin, s: shade(skin, -0.22), E: '#14141f', e: '#ffffff', H: hair, h: shade(hair, 0.3),
    C: outfit, c: shade(outfit, 0.25), D: shade(outfit, -0.35), d: shade(outfit, -0.55), A: accent,
    L: '#5c3d2e', B: '#3b2a20', W: '#d6dbe3', V: '#94a3b8', G: '#fbbf24', K: '#8b5a2b', P: '#d1d5db', O: '#0b0b12',
  };
  const st = gear?.weapon && STYLE_COLORS[gear.weapon];
  if (st) Object.assign(map, st, { v: shade(st.w, -0.3) });
  if (isGray) for (const k of Object.keys(map)) if (k !== 'O') map[k] = gray(map[k]);
  return map;
}

/** Frame do golpe conforme `attackT` do motor (vai de 0,25 s a 0): preparo, golpe, recuperação. */
export const attackFrame = (attackT: number) => (attackT > 0.19 ? 0 : attackT > 0.08 ? 1 : 2);
/** Frame da conjuração conforme `castT` (0,45 s nos heróis). */
export const castFrame = (castT: number) => (castT > 0.33 ? 0 : castT > 0.18 ? 1 : 2);

const cache = new Map<string, HTMLCanvasElement>();

/** Sprite do herói (canvas em cache, 1 px = 1 pixel lógico). */
export function heroSprite(a: Appearance, cls: HeroClass, o: SpriteOpts): HTMLCanvasElement {
  const anim = o.anim ?? 'idle';
  const frame = (o.frame ?? 0) % FRAME_COUNT[anim];
  const key = [
    a.skin, a.hairStyle, a.hairColor, a.outfit, a.accent, cls, o.size, anim, frame, o.blink ? 1 : 0, o.gray ? 1 : 0,
    o.gear?.weapon ?? '', o.gear?.armor ?? '', o.gear?.quality ?? '',
  ].join('|');
  let c = cache.get(key);
  if (!c) {
    c = paint(outline(buildHeroGrid(a, cls, { size: o.size, anim, frame, blink: o.blink, gear: o.gear })), colorsFor(a, !!o.gray, o.gear));
    cache.set(key, c);
  }
  return c;
}
