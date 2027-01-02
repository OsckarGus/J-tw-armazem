import { rivalryDay } from './rivalry';
import { tutorialTick } from './tutorial';
import type { GameState } from '../types';
import { ensureDailyMissions } from './missions';
import { dailyUpkeep, loyaltyDay } from './lobby';
import { judgmentTick } from './judgment';
import { tickRequests } from './requests';
import { checkTitles } from './titles';
import { expireMarks } from './sanity';
import { closeDays } from './discipline';
import { forcedTick } from './forced';
import { resolveOperations } from './operations/operations';

/** Rotinas do relógio do mundo (a cada tick e ao abrir o jogo), depois de `advanceTime`. */
export function worldTick(state: GameState, now = Date.now()): GameState {
  let s = expireMarks(resolveOperations(state, now), now);
  s = ensureDailyMissions(s, now);
  s = closeDays(s, now);
  s = judgmentTick(tickRequests(dailyUpkeep(s, now, (x, fed) => rivalryDay(loyaltyDay(x, fed), now)), now), now);
  s = forcedTick(s, now);
  return tutorialTick(checkTitles(s, now));
}
