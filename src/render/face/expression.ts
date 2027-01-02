import type { Hero } from '../../types';

export type Expression = 'normal' | 'ferido' | 'panico' | 'determinado';

/** O que está acontecendo com o herói agora. Fora da luta, tudo fica vazio. */
export interface Moment {
  /** Fração de vida na luta (0 a 1). */
  hp?: number;
  panic?: boolean;
  /** Quebra de Limite em curso, Capitão em luta ou o momento do Despertar. */
  resolve?: boolean;
  now?: number;
}

/** Expressão do rosto. O Pânico vence a dor, que vence a determinação. */
export function expressionOf(hero: Pick<Hero, 'marks' | 'alive'>, m: Moment = {}): Expression {
  if (!hero.alive) return 'normal';
  if (m.panic) return 'panico';
  const now = m.now ?? Date.now();
  if ((m.hp !== undefined && m.hp < 0.3) || hero.marks.some((k) => k.kind === 'ferida' && k.until > now)) return 'ferido';
  return m.resolve ? 'determinado' : 'normal';
}
