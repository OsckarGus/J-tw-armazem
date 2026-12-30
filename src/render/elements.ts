export type Element = 'fogo' | 'gelo' | 'arcano' | 'veneno' | 'sagrado' | 'físico';

/** Cor da habilidade → elemento. Habilidade nova com cor nova: acrescente aqui (há teste). */
const BY_COLOR: Record<string, Element> = {
  '#f97316': 'fogo', '#fb923c': 'fogo', '#ef4444': 'fogo',
  '#67e8f9': 'gelo', '#60a5fa': 'gelo', '#93c5fd': 'gelo', '#38bdf8': 'gelo', '#22d3ee': 'gelo',
  '#c084fc': 'arcano', '#a855f7': 'arcano', '#818cf8': 'arcano', '#a78bfa': 'arcano',
  '#84cc16': 'veneno', '#a3e635': 'veneno',
  '#4ade80': 'sagrado', '#fde047': 'sagrado', '#fbbf24': 'sagrado',
  '#facc15': 'físico', '#ffffff': 'físico',
};

export const elementOf = (color: string): Element | null => BY_COLOR[color.toLowerCase()] ?? null;

/** Como as partículas de cada elemento se comportam (gravidade negativa sobe). */
export const ELEMENT_FX: Record<Element, { colors: string[]; gravity: number; speed: number; life: number; size: number }> = {
  fogo: { colors: ['#fde047', '#f97316', '#ef4444', '#7c2d12'], gravity: -70, speed: 12, life: 0.5, size: 2 },
  gelo: { colors: ['#ecfeff', '#67e8f9', '#38bdf8'], gravity: 90, speed: 14, life: 0.55, size: 2 },
  arcano: { colors: ['#f5d0fe', '#c084fc', '#7c3aed'], gravity: 0, speed: 20, life: 0.45, size: 1 },
  veneno: { colors: ['#bef264', '#84cc16', '#3f6212'], gravity: 140, speed: 5, life: 0.6, size: 2 },
  sagrado: { colors: ['#ffffff', '#fef9c3', '#fde047'], gravity: -12, speed: 6, life: 0.8, size: 1 },
  físico: { colors: ['#ffffff', '#fde68a', '#d6d3d1'], gravity: 40, speed: 18, life: 0.3, size: 1 },
};
