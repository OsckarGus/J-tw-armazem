import { hashString, mulberry32 } from '../../game/rng';

export type FaceShape = 'fino' | 'angular' | 'quadrado' | 'jovem' | 'marcado';
export type EyeType = 'determinado' | 'frio' | 'cansado' | 'arregalado';
export type HairLayer = 'franja' | 'rabo' | 'tranca' | 'espetado' | 'longo' | 'coque' | 'raspado';

export interface Face {
  shape: FaceShape;
  eyes: EyeType;
  /** Inclinação de nascença da sobrancelha (-1 caída, 1 fechada) e espessura. */
  brow: -1 | 0 | 1;
  browThick: 1 | 2;
  nose: 0 | 1 | 2 | 3;
  mouth: 0 | 1 | 2 | 3;
  /** Índice em `IRISES`. `iris2` só existe na heterocromia. */
  iris: number;
  iris2: number | null;
  beard: 'barba' | 'cavanhaque' | 'bigode' | null;
  wear: 'tapa_olho' | 'bandana' | null;
  earring: 'esquerdo' | 'direito' | null;
  freckles: boolean;
  /** Marca de origem: desenho (0 a 3) na cor do mundo natal, ou nenhuma. */
  mark: 0 | 1 | 2 | 3 | null;
  hair: HairLayer | null;
  /** Lado para onde o cabelo cai. */
  side: 1 | -1;
  /** Semente dos detalhes miúdos (pontas da franja, sardas). */
  grain: number;
}

export const IRISES = ['#3b82f6', '#22a35a', '#d97706', '#7c4a21', '#8b9bb0', '#8b5cf6', '#dc2626', '#14b8a6'];

const SHAPES: FaceShape[] = ['fino', 'angular', 'quadrado', 'jovem', 'marcado'];
const EYES: EyeType[] = ['determinado', 'frio', 'cansado', 'arregalado'];
const LAYERS: (HairLayer | null)[] = ['franja', 'rabo', 'tranca', 'espetado', 'longo', 'coque', 'raspado', null, null];

const faces = new Map<string, Face>();
/** Rosto do herói. Só depende do id: o mesmo herói tem o mesmo rosto em qualquer save. */
export function faceOf(heroId: string): Face {
  let f = faces.get(heroId);
  if (f) return f;
  const r = mulberry32(hashString(`rosto:${heroId}`));
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)];
  const iris = Math.floor(r() * IRISES.length);
  f = {
    shape: pick(SHAPES), eyes: pick(EYES), brow: pick([-1, 0, 1] as const), browThick: pick([1, 2] as const), nose: pick([0, 1, 2, 3] as const), mouth: pick([0, 1, 2, 3] as const),
    iris,
    iris2: r() < 0.03 ? (iris + 1 + Math.floor(r() * (IRISES.length - 1))) % IRISES.length : null,
    beard: r() < 0.3 ? pick(['barba', 'cavanhaque', 'bigode'] as const) : null,
    wear: r() < 0.16 ? (r() < 0.3 ? 'tapa_olho' : 'bandana') : null,
    earring: r() < 0.28 ? pick(['esquerdo', 'direito'] as const) : null,
    freckles: r() < 0.25,
    mark: r() < 0.35 ? pick([0, 1, 2, 3] as const) : null,
    hair: pick(LAYERS),
    side: r() < 0.5 ? 1 : -1,
    grain: Math.floor(r() * 0x100000),
  };
  faces.set(heroId, f);
  return f;
}
