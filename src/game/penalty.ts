import type { GameState, Penalty } from '../types';
import { PENALTIES } from '../data/penalty';
import { addLog } from './jarvis';
import { timerElapsed } from './missions';
import { grantDailyEnergy } from './personal';
import { hashString } from './rng';

/** Quanto Treino e Biblioteca perdem enquanto a penalidade não é cumprida. */
export const PENALTY_DEBUFF = 0.25;

export const activePenalty = (state: Pick<GameState, 'penalty'>): Penalty | null => (state.penalty && !state.penalty.cleared ? state.penalty : null);

/** Alguma missão real (do quadro ou pessoal) foi concluída neste dia? */
export const didAnything = (state: GameState, day: string) =>
  state.master.lastMissionDay === day || Object.values(state.discipline.log).some((days) => days[day] === 'c');

/** Penalidade do dia, sorteada pela data. Troca a anterior: nunca há mais de uma. */
export function applyPenalty(state: GameState, day: string): GameState {
  const { id, title, description, minutes } = PENALTIES[hashString(day) % PENALTIES.length];
  return { ...state, penalty: { day, cleared: false, mission: { id, title, description, minutes, timerStartedAt: null, timerElapsed: 0 } } };
}

export type PenaltyStep = 'start' | 'pause' | 'reset' | 'clear';

/** Cronômetro e conclusão da missão de penalidade. */
export function stepPenalty(state: GameState, step: PenaltyStep, now = Date.now()): GameState {
  const p = activePenalty(state);
  if (!p) return state;
  const m = p.mission;
  if (step === 'start') return m.timerStartedAt ? state : { ...state, penalty: { ...p, mission: { ...m, timerStartedAt: now } } };
  if (step === 'reset') return { ...state, penalty: { ...p, mission: { ...m, timerStartedAt: null, timerElapsed: 0 } } };
  const stopped = { ...p, mission: { ...m, timerStartedAt: null, timerElapsed: timerElapsed(m, now) } };
  if (step === 'pause') return { ...state, penalty: stopped };
  const s = grantDailyEnergy({ ...state, penalty: { ...stopped, cleared: true } });
  return addLog(s, `Penalidade cumprida: ${m.title}. Treino e Biblioteca voltaram ao normal. +${s.master.energy - state.master.energy} Energia do Mestre.`, 'success', now);
}

export const penaltyNotice = (state: GameState) => {
  const p = activePenalty(state);
  return p ? `ZONA DE PENALIDADE. Um dia fechou sem nenhuma missão real. Cumpra: ${p.mission.title}. Até lá, Treino e Biblioteca rendem ${PENALTY_DEBUFF * 100}% menos.` : '';
};
