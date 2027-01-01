import type { GameState } from '../types';
import { LORE_MAX_FLOOR } from './towerLore';

/** Torre Infinita: os andares depois do 100, com o placar dos dez mais altos. */
export const INFINITE_RECORDS = 10;
export const infiniteOpen = (state: Pick<GameState, 'tower'>) => state.tower.bestCleared >= LORE_MAX_FLOOR;

/** Anota a vitória no placar. Empate fica com quem chegou antes. */
export function recordInfinite(state: GameState, floor: number, heroNames: string[], at: number): GameState {
  if (floor <= LORE_MAX_FLOOR) return state;
  const records = [...state.infinite.records, { floor, at, heroNames }].sort((a, b) => b.floor - a.floor || a.at - b.at).slice(0, INFINITE_RECORDS);
  return { ...state, infinite: { best: Math.max(state.infinite.best, floor), records } };
}
