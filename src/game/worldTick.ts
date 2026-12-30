import type { GameState } from '../types';
import { ensureDailyMissions } from './missions';
import { closeDays } from './discipline';
import { autoResolveInvasion, checkInvasion, finishRepairs } from './invasion/invasion';

/** Rotinas do relógio do mundo (a cada tick e ao abrir o jogo), depois de `advanceTime`. */
export function worldTick(state: GameState, now = Date.now()): GameState {
  let s = ensureDailyMissions(state, now);
  s = closeDays(s, now);
  s = finishRepairs(s, now);
  s = autoResolveInvasion(s, now);
  s = checkInvasion(s, now);
  return s;
}
