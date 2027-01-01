import type { GameState, PersonalMission, Pillar } from '../types';
import { masterTitleMod } from '../data/titles';
import { addLog } from './jarvis';
import { gainMasterXp } from './master';
import { dayKey } from './missions';
import { uid } from './rng';
import { masteryBonus } from './mastery';
import { recordDone } from './discipline';

export const MAX_PERSONAL = 8;
export const MAX_MASTER_ENERGY = 10;
/** Teto real de energia, com o nó Comando da Maestria. */
export const maxMasterEnergy = (state: GameState) => MAX_MASTER_ENERGY + masteryBonus(state, 'comando') + masterTitleMod(state, 'energy');

/** Recompensa de uma missão pessoal. Hábitos em pilares fracos rendem +50%, como as do Jarvis. */
export function personalReward(m: Pick<PersonalMission, 'difficulty' | 'pillar'>, weaknesses: Pillar[]) {
  const mult = weaknesses.includes(m.pillar) ? 1.5 : 1;
  return {
    gold: Math.round((50 + 35 * m.difficulty) * mult),
    gems: Math.round((2 + 2 * m.difficulty) * mult),
    xp: Math.round((15 + 12 * m.difficulty) * mult),
    energy: m.difficulty === 3 ? 2 : 1,
  };
}

export function addPersonalMission(
  state: GameState,
  input: { title: string; description?: string; pillar: Pillar; difficulty: 1 | 2 | 3 },
  now = Date.now(),
): GameState {
  const title = input.title.trim().slice(0, 60);
  if (!title || state.personalMissions.length >= MAX_PERSONAL) return state;
  const m: PersonalMission = {
    id: uid('pm'), title, description: (input.description ?? '').trim().slice(0, 140),
    pillar: input.pillar, difficulty: input.difficulty, createdAt: now, lastDoneDay: null, timesDone: 0,
  };
  const withName = { ...state, discipline: { ...state.discipline, names: { ...state.discipline.names, [m.id]: title } } };
  return addLog({ ...withName, personalMissions: [...state.personalMissions, m] }, `Nova missão pessoal registrada: "${title}". Vou cobrar diariamente.`, 'system', now);
}

export function removePersonalMission(state: GameState, id: string): GameState {
  return { ...state, personalMissions: state.personalMissions.filter((m) => m.id !== id) };
}

export const doneToday = (m: PersonalMission, now = Date.now()) => m.lastDoneDay === dayKey(now);

/** Conclui o hábito do dia (1x por dia): Ouro, Gemas, XP e Energia do Mestre. */
export function completePersonalMission(state: GameState, id: string, now = Date.now()): GameState {
  const m = state.personalMissions.find((x) => x.id === id);
  if (!m || doneToday(m, now)) return state;
  const r = personalReward(m, state.master.weaknesses);
  const energy = Math.min(maxMasterEnergy(state), state.master.energy + r.energy);
  let s: GameState = {
    ...state,
    personalMissions: state.personalMissions.map((x) => (x.id === id ? { ...x, lastDoneDay: dayKey(now), timesDone: x.timesDone + 1 } : x)),
    currency: { ...state.currency, gold: state.currency.gold + r.gold, gems: state.currency.gems + r.gems },
    master: {
      ...state.master,
      energy,
      attributes: { ...state.master.attributes, [m.pillar]: Math.min(100, state.master.attributes[m.pillar] + 1) },
      missionsCompleted: state.master.missionsCompleted + 1,
    },
  };
  s = addLog(s, `Hábito "${m.title}" cumprido (${m.timesDone + 1}x). +${r.gold} Ouro · +${r.gems} Gemas · +${energy - state.master.energy} Energia do Mestre.`, 'success', now);
  s = recordDone(s, m.id, m.title, now);
  return gainMasterXp(s, r.xp, now);
}

export function spendMasterEnergy(state: GameState, amount = 1): GameState {
  if (state.master.energy < amount) return state;
  return { ...state, master: { ...state.master, energy: state.master.energy - amount } };
}

/** Bônus: completar as 4 missões do Jarvis no dia rende +1 Energia do Mestre. */
export function grantDailyEnergy(state: GameState): GameState {
  return { ...state, master: { ...state.master, energy: Math.min(maxMasterEnergy(state), state.master.energy + 1) } };
}
