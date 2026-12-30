import type { GameState } from '../types';
import { ensureDailyMissions } from './missions';
import { closeDays } from './discipline';
import { resolveOperations } from './operations/operations';

/** Rotinas do relógio do mundo (a cada tick e ao abrir o jogo), depois de `advanceTime`. */
export function worldTick(state: GameState, now = Date.now()): GameState {
  let s = resolveOperations(state, now);
  s = ensureDailyMissions(s, now);
  s = closeDays(s, now);
  return s;
}
