import type { GameState } from '../types';
import { LOBBY_TIME_SCALE, buildingLevel } from './simulation';
import { addLog } from './jarvis';
import type { StrikeResult } from './forgeQuality';
import { REFLEX_PASS } from './minigames/reflex';

/** A sessão guiada dura 1 h de Lobby. */
export const SESSION_MS = 3600_000 / LOBBY_TIME_SCALE;
/** Ganho extra no Labirinto: quem passa no minigame dobra o que renderia sem ele. */
export const SESSION_BONUS = { pass: 0.5, plain: 0.25 };

export const sessionBonus = (strikes: StrikeResult[]) => (strikes.filter((s) => s.hit).length >= REFLEX_PASS ? SESSION_BONUS.pass : SESSION_BONUS.plain);
export const sessionLeft = (state: GameState, now: number) => Math.max(0, (state.maze?.until ?? 0) - now);

/** Sessão guiada: por 1 h de Lobby, quem treina no Labirinto ganha mais. */
export function startSession(state: GameState, strikes: StrikeResult[], now = Date.now()): GameState {
  if (buildingLevel(state, 'maze') < 1 || sessionLeft(state, now)) return state;
  const bonus = sessionBonus(strikes);
  return addLog({ ...state, maze: { until: now + SESSION_MS, bonus } }, `Sessão no Labirinto: +${Math.round(bonus * 100)}% de ganho por 1 h no Lobby.`, 'success', now);
}
