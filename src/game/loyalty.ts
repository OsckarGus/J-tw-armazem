import type { GameState, Hero } from '../types';
import { clamp } from './rng';

/** Lealdade (V8.0), de 0 a 100: não muda atributos, mas decide quem trai e quem pode voltar para casa. */
export const START_LOYALTY = 50;
/** Heróis de saves anteriores à V8.0 não têm o campo: são veteranos de confiança. */
export const VETERAN_LOYALTY = 60;
export const LOYALTY = {
  /** Banquete do Mestre (V9.0). */
  masterBanquet: 5,
  request: 5, meal: 1, win: 2, mansionPerHour: 1, pardon: 25,
  hungry: -3, forgotten: -3, demoted: -10, executed: -5, laborDay: 2, rescueFailed: -10,
};

export const loyaltyOf = (h: Pick<Hero, 'loyalty'>) => h.loyalty ?? VETERAN_LOYALTY;
export const withLoyalty = <T extends Pick<Hero, 'loyalty'>>(h: T, delta: number): T => ({ ...h, loyalty: clamp(loyaltyOf(h) + delta, 0, 100) });

/** Soma Lealdade aos heróis vivos da lista. */
export function addLoyalty(state: GameState, ids: string[], delta: number): GameState {
  if (!ids.length) return state;
  return { ...state, heroes: state.heroes.map((h) => (h.alive && ids.includes(h.id) ? withLoyalty(h, delta) : h)) };
}
