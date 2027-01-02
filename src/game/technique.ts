import { RANK_STEPS, TECHNIQUES, TECHNIQUE_BONUS, TECHNIQUE_RANKS, UNARMED, techniqueMinutesFor } from '../data/techniques';
import type { Hero } from '../types';

const LAST = TECHNIQUE_RANKS.length * RANK_STEPS - 1;
type Trained = Pick<Hero, 'training' | 'studied' | 'heroClass'>;

/** Minutos que contam para a técnica: Treino e Labirinto; para Magos, também a Biblioteca. */
export const techniqueMinutes = (h: Trained) => (h.training ?? 0) + (h.heroClass === 'mago' ? (h.studied ?? 0) : 0);

/** Níveis ganhos desde a Básica Nvl. 1 (0 a 19) com estes minutos. */
function stepAt(min: number): number {
  let n = 0;
  while (n < LAST && min >= techniqueMinutesFor(n + 1)) n++;
  return n;
}
export const techniqueStep = (h: Trained) => stepAt(techniqueMinutes(h));

/** Nível total de Luta Desarmada: 0 para quem nunca entrou no Labirinto, 20 no topo. */
export const unarmedLevel = (h: Pick<Hero, 'unarmed'>) => (h.unarmed ? stepAt(h.unarmed) + 1 : 0);
/** ATQ de quem luta sem arma. */
export const unarmedMult = (h: Pick<Hero, 'unarmed'>) => UNARMED.base + UNARMED.perLevel * unarmedLevel(h);

export const techniqueBonus = (h: Trained) => techniqueStep(h) * TECHNIQUE_BONUS;

/** Nome como no manhwa ("Esgrima Intermediária Nvl. 1") e quanto falta para o próximo nível. */
function ladder(name: string, min: number) {
  const n = stepAt(min);
  const from = techniqueMinutesFor(n);
  const to = n < LAST ? techniqueMinutesFor(n + 1) : null;
  return { label: `${name} ${TECHNIQUE_RANKS[Math.floor(n / RANK_STEPS)]} Nvl. ${(n % RANK_STEPS) + 1}`, done: min - from, need: to === null ? null : to - from };
}
export const techniqueInfo = (h: Trained) => ({
  ...ladder(TECHNIQUES[h.heroClass], techniqueMinutes(h)),
  bonus: techniqueBonus(h), stat: h.heroClass === 'mago' ? 'INT' as const : 'ATQ' as const,
});
export const unarmedInfo = (h: Pick<Hero, 'unarmed'>) => ({ ...ladder(UNARMED.name, h.unarmed ?? 0), mult: unarmedMult(h) });
