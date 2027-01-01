import { startTutorial } from './tutorial';
import type { GameState, Pillar } from '../types';
import { PILLARS } from '../data/pillars';
import { QUESTIONS } from '../data/questions';
import { addLog, jarvis } from './jarvis';
import { addRewards } from './inventory';

export type Answers = Record<string, number>;

/** Converte respostas (1..5) em atributos 0..100 por pilar. */
export function scoreDiagnosis(answers: Answers): Record<Pillar, number> {
  const sums = Object.fromEntries(PILLARS.map((p) => [p, 0])) as Record<Pillar, number>;
  for (const q of QUESTIONS) {
    const a = answers[q.id];
    if (!a) throw new Error(`Pergunta sem resposta: ${q.id}`);
    sums[q.pillar] += q.reverse ? 6 - a : a;
  }
  const out = {} as Record<Pillar, number>;
  for (const p of PILLARS) out[p] = Math.round(((sums[p] - 10) / 40) * 100);
  return out;
}

/** Os 2 pilares de menor nota; empate segue a ordem fixa de PILLARS. */
export function findWeaknesses(attrs: Record<Pillar, number>): Pillar[] {
  return [...PILLARS].sort((a, b) => attrs[a] - attrs[b] || PILLARS.indexOf(a) - PILLARS.indexOf(b)).slice(0, 2);
}

export const xpToNext = (level: number) => Math.round(100 * Math.pow(level, 1.4));

export function applyDiagnosis(state: GameState, answers: Answers, now = Date.now()): GameState {
  const attributes = scoreDiagnosis(answers);
  const weaknesses = findWeaknesses(attributes);
  const first = state.master.diagnosedAt === null;
  let s: GameState = {
    ...state,
    master: { ...state.master, attributes, weaknesses, diagnosedAt: now, assessments: [...(state.master.assessments ?? []), { at: now, attributes }] },
  };
  if (first) {
    s = addRewards(s, { gold: 300, gems: 30, items: { minerio_ferro: 12 } });
    s = addLog(s, jarvis.boot(), 'system', now);
  }
  s = addLog(s, jarvis.diagnosis(weaknesses), 'warn', now);
  if (first) s = addLog(s, 'Bônus de ativação: +300 Ouro, +30 Gemas e +12 Minério de Ferro. Invoque heróis no Altar e forje uma arma antes de subir a Torre.', 'success', now);
  return first ? startTutorial(s) : s;
}

export function gainMasterXp(state: GameState, xp: number, now = Date.now()): GameState {
  let { level, xp: cur } = state.master;
  cur += xp;
  let s = state;
  while (cur >= xpToNext(level)) {
    cur -= xpToNext(level);
    level++;
    s = addLog(s, jarvis.levelUp(level), 'success', now);
  }
  return { ...s, master: { ...s.master, level, xp: cur } };
}
