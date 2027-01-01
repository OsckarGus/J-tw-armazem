import type { GameState } from '../types';
import { heldReason } from './availability';
import { addLog } from './jarvis';
import { buildingLevel, cancelTask } from './simulation';

/** Titulares do 1º Esquadrão, os únicos que entram na Mansão. */
export const SQUAD_SIZE = 5;

/** Põe ou tira um titular. Quem sai do esquadrão também sai da Mansão. */
export function toggleSquad(state: GameState, heroId: string, now = Date.now()): GameState {
  const { squad } = state.lobby;
  const h = state.heroes.find((x) => x.id === heroId && x.alive);
  if (squad.includes(heroId)) {
    const s = { ...state, lobby: { ...state.lobby, squad: squad.filter((id) => id !== heroId) } };
    return h?.task?.building === 'mansion' ? cancelTask(s, heroId) : s;
  }
  if (!h || heldReason(state, h) || squad.length >= SQUAD_SIZE || buildingLevel(state, 'mansion') < 1) return state;
  return addLog({ ...state, lobby: { ...state.lobby, squad: [...squad, heroId] } }, `${h.name} agora é titular do 1º Esquadrão.`, 'info', now);
}
