import { WEAPONS } from '../../data/heroData';
import { HOME_WORLDS } from '../../data/memories';
import { isBroken } from '../../game/durability';
import { hashString, mulberry32 } from '../../game/rng';
import { heroSex } from '../../game/sex';
import type { Hero, HeroClass, ItemQuality, MemorialEntry, Rarity, ScarKind, Sex, WeaponStyle } from '../../types';
import { IRISES, faceOf, type EyeType, type FaceShape } from '../face/traits';
import { HAIRS, OUTFITS, SKINS, mix, shade } from '../palette';

export type Build = 'atletico' | 'robusto' | 'pesado' | 'esguio' | 'forte';
export type HairCut = 'curto' | 'raspado' | 'espetado' | 'topete' | 'ondulado' | 'rabo' | 'coque' | 'longo' | 'tranca' | 'franja' | 'chanel' | 'meio_preso';
export type FacialHair = 'barba' | 'cavanhaque' | 'bigode' | 'por_fazer';

/** Medidas do corpo, em relação ao corpo-base (1). */
export interface Frame {
  shoulder: number;
  chest: number;
  waist: number;
  hip: number;
  neck: number;
  arm: number;
  leg: number;
  hand: number;
}

/** Tudo que o desenho de um herói precisa saber. Mini e Normal saem daqui. */
export interface Look {
  id: string;
  sex: Sex;
  cls: HeroClass;
  rarity: Rarity;
  build: Build;
  frame: Frame;
  /** 1 = altura-base. */
  height: number;
  skin: string;
  hair: { cut: HairCut; color: string; /** Mechas da testa (0 a 4). */ bangs: number; side: 1 | -1 };
  face: {
    shape: FaceShape; eyes: EyeType; iris: string; iris2: string | null; lashes: boolean;
    /** Espessura e curva da sobrancelha (0 reta, 1 arqueada). */
    brow: number; arch: number; tilt: number; nose: number; mouth: number; facial: FacialHair | null;
    wear: 'tapa_olho' | 'bandana' | null; earring: 1 | -1 | null; freckles: boolean; mark: number | null; markColor: string;
  };
  outfit: {
    main: string; accent: string; cloak: string; metal: string;
    armor: WeaponStyle | null;
    /** Recortes por hash: gola, ombreira, cinto, botas, enfeite. */
    collar: number; pauldron: number; belt: number; boots: number; trim: number; cape: boolean;
  };
  weapon: { style: WeaponStyle | null; quality: ItemQuality | null; /** Estrelas da arma inicial (0 a 6). */ tier: number; bare: boolean };
  scars: ScarKind[];
  /** Com Ferida Grave: curativo na testa e no rosto. */
  hurt: boolean;
  /** Intervalo entre piscadas, em segundos. */
  blink: number;
}

export const BODIES: Record<Build, { label: string; sex: Sex; frame: Frame }> = {
  atletico: { label: 'atlético', sex: 'masculino', frame: { shoulder: 1.1, chest: 1.06, waist: 0.9, hip: 0.9, neck: 1.1, arm: 1.05, leg: 1.02, hand: 1.1 } },
  robusto: { label: 'robusto', sex: 'masculino', frame: { shoulder: 1.22, chest: 1.18, waist: 0.98, hip: 0.95, neck: 1.25, arm: 1.22, leg: 1.12, hand: 1.18 } },
  pesado: { label: 'pesado', sex: 'masculino', frame: { shoulder: 1.3, chest: 1.3, waist: 1.18, hip: 1.05, neck: 1.35, arm: 1.34, leg: 1.24, hand: 1.24 } },
  esguio: { label: 'esguio', sex: 'feminino', frame: { shoulder: 0.84, chest: 0.84, waist: 0.68, hip: 0.96, neck: 0.78, arm: 0.78, leg: 0.88, hand: 0.86 } },
  forte: { label: 'forte', sex: 'feminino', frame: { shoulder: 0.98, chest: 0.98, waist: 0.82, hip: 1.08, neck: 0.9, arm: 0.98, leg: 1.06, hand: 0.94 } },
};
/** O porte do meio das mulheres: atlético no nome, com medidas próprias. */
const ATHLETIC_F: Frame = { shoulder: 0.91, chest: 0.91, waist: 0.74, hip: 1.02, neck: 0.84, arm: 0.87, leg: 0.97, hand: 0.9 };

const BULKY: HeroClass[] = ['guerreiro', 'escudeiro'];
/** Peso de cada corte por sexo. Rabo de cavalo, coque, longo e curto existem nos dois. */
export const CUTS: Record<Sex, [HairCut, number][]> = {
  masculino: [['curto', 5], ['raspado', 4], ['espetado', 5], ['topete', 3], ['ondulado', 2], ['rabo', 2], ['coque', 1], ['longo', 1]],
  feminino: [['longo', 5], ['tranca', 4], ['franja', 4], ['chanel', 3], ['rabo', 3], ['meio_preso', 3], ['coque', 2], ['ondulado', 2], ['curto', 1]],
};

type Source = Pick<Hero, 'id' | 'sex' | 'heroClass' | 'rarity' | 'appearance' | 'homeWorld' | 'equipment' | 'scars'> & Partial<Pick<Hero, 'marks'>>;

const METAL: Partial<Record<WeaponStyle, string>> = { placas: '#9aa7b8', escamas: '#6f9a86', manto: '#7fd6e6' };

/** Aparência do herói. Só depende dele: o mesmo herói tem o mesmo desenho em qualquer tela e em qualquer save. */
export function lookOf(h: Source): Look {
  const sex = heroSex(h);
  const man = sex === 'masculino';
  const r = mulberry32(hashString(`visual:${h.id}`));
  const int = (n: number) => Math.floor(r() * n);
  const face = faceOf(h.id);
  const bulk = BULKY.includes(h.heroClass) ? 0.12 : 0.5;
  const size = r();
  const build: Build = size < bulk ? (man ? 'atletico' : 'esguio') : size < bulk + (1 - bulk) * 0.55 ? (man ? 'robusto' : 'atletico') : man ? 'pesado' : 'forte';
  const cuts = CUTS[sex];
  let roll = r() * cuts.reduce((n, [, w]) => n + w, 0);
  const cut = (cuts.find(([, w]) => (roll -= w) < 0) ?? cuts[0])[0];
  const tall = r();
  const beard = r();
  const a = h.appearance;
  const main = OUTFITS[a.outfit % OUTFITS.length];
  const accent = OUTFITS[a.accent % OUTFITS.length];
  const arm = h.equipment.weapon;
  const armor = h.equipment.armor.style ?? null;
  const metal = METAL[armor as WeaponStyle];
  const start = WEAPONS[h.heroClass].indexOf(arm.name);
  return {
    id: h.id, sex, cls: h.heroClass, rarity: h.rarity, build,
    frame: !man && build === 'atletico' ? ATHLETIC_F : BODIES[build].frame,
    height: man ? 1 + tall * 0.08 : 0.92 + tall * 0.08,
    skin: SKINS[a.skin % SKINS.length],
    hair: { cut, color: HAIRS[a.hairColor % HAIRS.length], bangs: int(5), side: face.side },
    face: {
      shape: face.shape, eyes: face.eyes, iris: IRISES[face.iris], iris2: face.iris2 === null ? null : IRISES[face.iris2],
      lashes: !man, brow: man ? 1.5 + face.browThick * 0.35 : 0.7 + face.browThick * 0.2, arch: man ? 0.15 : 0.9, tilt: face.brow,
      nose: face.nose, mouth: face.mouth,
      facial: man && beard < 0.35 ? (['barba', 'cavanhaque', 'bigode', 'por_fazer'] as const)[Math.floor((beard / 0.35) * 4)] : null,
      wear: face.wear, earring: face.earring && (face.earring === 'direito' ? 1 : -1), freckles: face.freckles, mark: face.mark, markColor: HOME_WORLDS[h.homeWorld].color,
    },
    outfit: {
      main: metal ? mix(main, metal, 0.45) : main, accent: shade(accent, 0.3), cloak: shade(accent, -0.12), metal: metal ?? '#b8c2d0', armor,
      collar: int(3), pauldron: int(3), belt: int(3), boots: int(3), trim: int(4), cape: h.rarity >= 4 || r() < 0.3,
    },
    weapon: { style: arm.style ?? null, quality: arm.quality ?? null, tier: start < 0 ? 1 : start, bare: isBroken(arm) },
    scars: h.scars.map((s) => s.kind), hurt: !!h.marks?.some((m) => m.kind === 'ferida'),
    blink: 2.4 + r() * 2.8,
  };
}

/** Herói do Memorial como fonte de desenho: o que o registro não guarda vira o básico. */
export const lookOfFallen = (m: MemorialEntry, hero?: Hero): Look =>
  lookOf(hero ?? {
    id: m.heroId, sex: m.sex, heroClass: m.heroClass, rarity: m.rarity, appearance: m.appearance, homeWorld: 'reino_caido', scars: [],
    equipment: { weapon: { name: WEAPONS[m.heroClass][m.rarity - 1], bonus: {} }, armor: { name: '', bonus: {} }, relic: null },
  });

/** Tudo do visual que muda o desenho, para as chaves de textura. */
export const lookKey = (l: Look) => hashString(JSON.stringify(l)).toString(36);
/** A combinação de peças (sem o id), para medir quantos heróis saem iguais. */
export const partsKey = ({ id: _id, blink: _blink, ...parts }: Look) => JSON.stringify(parts);
