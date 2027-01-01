import type { PotentialRank } from '../types';

/** Potencial Oculto (V7.0): multiplica o crescimento por nível e aumenta o teto da estrela. `D` é neutro. */
export const POTENTIAL: Record<PotentialRank, { name: string; growth: number; capBonus: number; color: string; weight: number }> = {
  F: { name: 'F', growth: 0.8, capBonus: 0, color: '#6b7280', weight: 10 },
  E: { name: 'E', growth: 0.9, capBonus: 0, color: '#a8a29e', weight: 15 },
  D: { name: 'D', growth: 1.0, capBonus: 0, color: '#22c55e', weight: 25 },
  C: { name: 'C', growth: 1.1, capBonus: 3, color: '#38bdf8', weight: 22 },
  B: { name: 'B', growth: 1.25, capBonus: 6, color: '#818cf8', weight: 15 },
  A: { name: 'A', growth: 1.4, capBonus: 10, color: '#c084fc', weight: 8 },
  S: { name: 'S', growth: 1.6, capBonus: 15, color: '#f59e0b', weight: 4 },
  U: { name: 'Único', growth: 1.85, capBonus: 20, color: '#f43f5e', weight: 1 },
};
export const POTENTIAL_RANKS = Object.keys(POTENTIAL) as PotentialRank[];
/** Nível em que o Rank se revela sozinho. */
export const REVEAL_LEVEL = 20;
