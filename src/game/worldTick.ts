import { tutorialTick } from './tutorial';
import type { GameState } from '../types';
import { ensureDailyMissions } from './missions';
import { dailyUpkeep } from './lobby';
import { tickRequests } from './requests';
import { checkTitles } from './titles';
import { expireMarks } from './sanity';
import { closeDays } from './discipline';
import { resolveOperations } from './operations/operations';

/** Rotinas do relógio do mundo (a cada tick e ao abrir o jogo), depois de `advanceTime`. */
export function worldTick(state: GameState, now = Date.now()): GameState {
  let s = expireMarks(resolveOperations(state, now), now);
  s = ensureDailyMissions(s, now);
  s = closeDays(s, now);
  s = tickRequests(dailyUpkeep(s, now), now);
  return tutorialTick(checkTitles(s, now));
}
