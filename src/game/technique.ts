import { RANK_STEPS, TECHNIQUES, TECHNIQUE_BONUS, TECHNIQUE_RANKS, techniqueMinutesFor } from '../data/techniques';
import type { Hero } from '../types';

const LAST = TECHNIQUE_RANKS.length * RANK_STEPS - 1;
type Trained = Pick<Hero, 'training' | 'studied' | 'heroClass'>;

/** Minutos que contam para a técnica: Treino e Labirinto; para Magos, também a Biblioteca. */
export const techniqueMinutes = (h: Trained) => (h.training ?? 0) + (h.heroClass === 'mago' ? (h.studied ?? 0) : 0);

/** Níveis ganhos desde a Básica Nvl. 1 (0 a 19). */
export function techniqueStep(h: Trained): number {
  const min = techniqueMinutes(h);
  let n = 0;
  while (n < LAST && min >= techniqueMinutesFor(n + 1)) n++;
  return n;
}

export const techniqueBonus = (h: Trained) => techniqueStep(h) * TECHNIQUE_BONUS;

/** Nome como no manhwa: "Esgrima Intermediária Nvl. 1". */
export function techniqueInfo(h: Trained) {
  const n = techniqueStep(h);
  const from = techniqueMinutesFor(n);
  const to = n < LAST ? techniqueMinutesFor(n + 1) : null;
  const min = techniqueMinutes(h);
  return {
    label: `${TECHNIQUES[h.heroClass]} ${TECHNIQUE_RANKS[Math.floor(n / RANK_STEPS)]} Nvl. ${(n % RANK_STEPS) + 1}`,
    bonus: techniqueBonus(h), stat: h.heroClass === 'mago' ? 'INT' as const : 'ATQ' as const,
    done: min - from, need: to === null ? null : to - from,
  };
}
