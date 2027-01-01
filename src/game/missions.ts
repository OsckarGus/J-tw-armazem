import type { GameState, Mission, Pillar } from '../types';
import { MISSION_TEMPLATES, type MissionTemplate } from '../data/missions';
import { PILLARS } from '../data/pillars';
import { hashString, mulberry32, pick, shuffle } from './rng';
import { addLog, jarvis } from './jarvis';
import { gainMasterXp } from './master';
import { grantDailyEnergy } from './personal';
import { JARVIS_META, JARVIS_META_NAME, JARVIS_MIN_DONE, recordDone } from './discipline';
import { addRewards } from './inventory';

export function dayKey(t = Date.now()): string {
  const d = new Date(t);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12).getTime());
}

function rewardFor(tpl: MissionTemplate, critical: boolean) {
  const mult = critical ? 1.5 : 1;
  return {
    gold: Math.round((60 + 40 * tpl.difficulty) * mult),
    gems: Math.round((3 + 3 * tpl.difficulty) * mult),
    xp: Math.round((20 + 15 * tpl.difficulty) * mult),
  };
}

/** Gera as 4 missões do dia: 2 da 1ª fraqueza, 1 da 2ª e 1 de outro pilar. Determinístico por data. */
export function generateDailyMissions(day: string, weaknesses: Pillar[]): Mission[] {
  const rng = mulberry32(hashString(`${day}|${weaknesses.join(',')}`));
  const [w1, w2] = weaknesses.length >= 2 ? weaknesses : shuffle(rng, PILLARS).slice(0, 2);
  const others = PILLARS.filter((p) => p !== w1 && p !== w2);
  const plan: Pillar[] = [w1, w1, w2, pick(rng, others)];
  const used = new Set<string>();

  return plan.map((pillar, i) => {
    const pool = shuffle(rng, MISSION_TEMPLATES.filter((t) => t.pillar === pillar && !used.has(t.id)));
    const tpl = pool[0];
    used.add(tpl.id);
    const critical = pillar === w1 || pillar === w2;
    return {
      id: `${day}-${i}`,
      templateId: tpl.id,
      pillar,
      title: tpl.title,
      description: tpl.description,
      minutes: tpl.minutes,
      reward: rewardFor(tpl, critical),
      critical,
      status: 'pending',
      timerStartedAt: null,
      timerElapsed: 0,
      completedAt: null,
    };
  });
}

export function ensureDailyMissions(state: GameState, now = Date.now()): GameState {
  if (!state.master.diagnosedAt) return state;
  const day = dayKey(now);
  if (state.missions.day === day && state.missions.list.length > 0) return state;
  const list = generateDailyMissions(day, state.master.weaknesses);
  return addLog({ ...state, missions: { day, list } }, jarvis.newDay(state.master.weaknesses), 'system', now);
}

export const timerElapsed = (m: Pick<Mission, 'timerElapsed' | 'timerStartedAt'>, now = Date.now()) =>
  m.timerElapsed + (m.timerStartedAt ? now - m.timerStartedAt : 0);

export const timerComplete = (m: Mission, now = Date.now()) => timerElapsed(m, now) >= m.minutes * 60_000;

function updateMission(state: GameState, id: string, fn: (m: Mission) => Mission): GameState {
  return { ...state, missions: { ...state.missions, list: state.missions.list.map((m) => (m.id === id ? fn(m) : m)) } };
}

export function startTimer(state: GameState, id: string, now = Date.now()): GameState {
  const m = state.missions.list.find((x) => x.id === id);
  if (!m || m.status === 'done' || m.timerStartedAt) return state;
  const s = updateMission(state, id, (x) => ({ ...x, timerStartedAt: now }));
  return m.timerElapsed === 0 ? addLog(s, jarvis.timerStart(m.title), 'info', now) : s;
}

export function pauseTimer(state: GameState, id: string, now = Date.now()): GameState {
  return updateMission(state, id, (m) =>
    m.timerStartedAt ? { ...m, timerElapsed: timerElapsed(m, now), timerStartedAt: null } : m,
  );
}

export function resetTimer(state: GameState, id: string): GameState {
  return updateMission(state, id, (m) => ({ ...m, timerElapsed: 0, timerStartedAt: null }));
}

export function completeMission(state: GameState, id: string, now = Date.now()): GameState {
  const m = state.missions.list.find((x) => x.id === id);
  if (!m || m.status === 'done') return state;
  const bonus = timerComplete(m, now) ? 1.2 : 1;
  const gold = Math.round(m.reward.gold * bonus);
  const gems = Math.round(m.reward.gems * bonus);
  const xp = Math.round(m.reward.xp * bonus);

  let s = updateMission(state, id, (x) => ({
    ...x,
    status: 'done',
    completedAt: now,
    timerElapsed: timerElapsed(x, now),
    timerStartedAt: null,
  }));

  const today = dayKey(now);
  const { lastMissionDay, streak } = s.master;
  const newStreak = lastMissionDay === today ? streak : lastMissionDay === previousDay(today) ? streak + 1 : 1;
  const attributes = { ...s.master.attributes, [m.pillar]: Math.min(100, s.master.attributes[m.pillar] + 1) };

  s = {
    // Cada missão real também rende 1 Minério de Ferro, para a Forja funcionar antes da Torre.
    ...addRewards(s, { gold, gems, items: { minerio_ferro: 1 } }),
    master: { ...s.master, attributes, missionsCompleted: s.master.missionsCompleted + 1, streak: newStreak, lastMissionDay: today },
  };
  const pending = s.missions.list.filter((x) => x.status === 'pending').length;
  s = addLog(s, jarvis.missionDone(m.title, m.critical, pending), 'success', now);
  s = addLog(s, `+${gold} Ouro · +${gems} Gemas · +1 Minério de Ferro · +${xp} XP${bonus > 1 ? ' (bônus de cronômetro +20%)' : ''}`, 'info', now);
  if (newStreak > streak && newStreak > 1) s = addLog(s, jarvis.streak(newStreak), 'success', now);
  const doneCount = s.missions.list.length - pending;
  if (doneCount >= JARVIS_MIN_DONE) s = recordDone(s, JARVIS_META, JARVIS_META_NAME, now);
  if (pending === 0) {
    s = grantDailyEnergy(s);
    s = addLog(s, 'Quadro do dia completo: +1 Energia do Mestre para usar em Ordens na Torre.', 'success', now);
  }
  return gainMasterXp(s, xp, now);
}
