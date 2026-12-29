import type { BuildingId, ExpeditionResult, GameState, Hero, SummonSource } from '../types';
import { applyDiagnosis, type Answers } from '../game/master';
import { completeMission, ensureDailyMissions, pauseTimer, resetTimer, startTimer } from '../game/missions';
import { applySummon } from '../game/gacha';
import { advanceTime, assignTask, cancelTask, feedHero, readTome } from '../game/simulation';
import { resolveExpedition, setExpeditionPhase, startExpedition } from '../game/tower';
import { addLog } from '../game/jarvis';
import { createInitialState } from '../game/state';

export type Action =
  | { type: 'LOAD'; state: GameState }
  | { type: 'TICK'; now: number }
  | { type: 'DIAGNOSE'; answers: Answers }
  | { type: 'RENAME'; name: string }
  | { type: 'TIMER_START' | 'TIMER_PAUSE' | 'TIMER_RESET' | 'MISSION_COMPLETE'; id: string }
  | { type: 'SUMMON'; source: SummonSource; hero: Hero }
  | { type: 'ASSIGN'; heroId: string; building: BuildingId; ms: number }
  | { type: 'CANCEL_TASK' | 'USE_TOME' | 'FEED'; heroId: string }
  | { type: 'START_EXPEDITION'; floor: number; heroIds: string[] }
  | { type: 'EXPEDITION_BATTLE' }
  | { type: 'RESOLVE_EXPEDITION'; outcome: ExpeditionResult['outcome']; deadIds: string[] }
  | { type: 'CLEAR_RESULT' }
  | { type: 'RESET' };

export function reducer(state: GameState | null, action: Action): GameState | null {
  if (action.type === 'LOAD') return action.state;
  if (!state) return state;
  const now = Date.now();
  switch (action.type) {
    case 'TICK':
      return ensureDailyMissions(advanceTime(state, action.now).state, action.now);
    case 'DIAGNOSE':
      return ensureDailyMissions(applyDiagnosis(state, action.answers, now), now);
    case 'RENAME':
      return { ...state, master: { ...state.master, name: action.name.trim().slice(0, 24) || 'Mestre' } };
    case 'TIMER_START':
      return startTimer(state, action.id, now);
    case 'TIMER_PAUSE':
      return pauseTimer(state, action.id, now);
    case 'TIMER_RESET':
      return resetTimer(state, action.id);
    case 'MISSION_COMPLETE':
      return completeMission(state, action.id, now);
    case 'SUMMON':
      return applySummon(state, action.source, action.hero, now);
    case 'ASSIGN':
      return assignTask(state, action.heroId, action.building, action.ms, now);
    case 'CANCEL_TASK':
      return cancelTask(state, action.heroId);
    case 'USE_TOME':
      return readTome(state, action.heroId, now);
    case 'FEED':
      return feedHero(state, action.heroId);
    case 'START_EXPEDITION':
      return startExpedition(state, action.floor, action.heroIds, now);
    case 'EXPEDITION_BATTLE':
      return setExpeditionPhase(state, 'battle');
    case 'RESOLVE_EXPEDITION':
      return resolveExpedition(state, action.outcome, action.deadIds, false, now);
    case 'CLEAR_RESULT':
      return { ...state, lastResult: null };
    case 'RESET':
      return addLog(createInitialState(now), 'Save apagado. Sistema reiniciado do zero.', 'system', now);
    default:
      return state;
  }
}
