import type { GameState } from '../types';
import { buildingLevel } from './simulation';
import { SQUAD_MAX, moveToSquad, squadIds } from './squads';

/** Titulares do 1º Esquadrão, os únicos que entram na Mansão. */
export const SQUAD_SIZE = SQUAD_MAX;

/** Na Mansão: põe ou tira um titular. Quem sai do esquadrão também sai da Mansão. */
export function toggleSquad(state: GameState, heroId: string, now = Date.now()): GameState {
  if (squadIds(state, 1).includes(heroId)) return moveToSquad(state, heroId, null, now);
  return buildingLevel(state, 'mansion') < 1 ? state : moveToSquad(state, heroId, 1, now);
}
