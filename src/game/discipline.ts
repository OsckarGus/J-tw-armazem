import type { GameState } from '../types';
import { addRewards, bagText } from './inventory';
import { addLog } from './jarvis';
import { dayKey } from './missions';
import { applyPenalty, didAnything, penaltyNotice } from './penalty';

/**
 * Histórico de Disciplina: por meta, por dia, "c" (concluído) ou "f" (falhado).
 * Só dados, sem imagens, para o save continuar leve (~10 bytes por dia por meta).
 */
export const JARVIS_META = 'jarvis';
export const JARVIS_META_NAME = 'Quadro do Jarvis (3 de 4 missões)';
export const JARVIS_MIN_DONE = 3;
export const MONTH_GOAL = 0.85;
export const MONTH_REWARD = { gems: 80, items: { pedra_promocao: 3 } };
const MAX_BACKFILL_DAYS = 400;

export type DayStatus = 'c' | 'f';

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12).getTime());
}

const setStatus = (state: GameState, meta: string, day: string, st: DayStatus, name?: string): GameState => ({
  ...state,
  discipline: {
    ...state.discipline,
    log: { ...state.discipline.log, [meta]: { ...state.discipline.log[meta], [day]: st } },
    names: name ? { ...state.discipline.names, [meta]: name } : state.discipline.names,
  },
});

/** Marca a meta como concluída hoje (chamado ao concluir hábito ou ao fechar 3/4 do quadro). */
export function recordDone(state: GameState, meta: string, name: string, now = Date.now()): GameState {
  return setStatus(state, meta, dayKey(now), 'c', name);
}

/**
 * Fecha os dias que já passaram: o que não foi concluído vira "falhado".
 * Na primeira vez só começa a contar (não inventa falhas antigas). Depois processa meses fechados.
 */
export function closeDays(state: GameState, now = Date.now()): GameState {
  if (!state.master.diagnosedAt) return state;
  const today = dayKey(now);
  const yesterday = addDays(today, -1);
  const d0 = state.discipline.lastClosedDay;
  if (!d0) return { ...state, discipline: { ...state.discipline, lastClosedDay: yesterday, penaltySince: today } };
  if (d0 >= yesterday) return state;

  let s = state;
  let day = addDays(d0, 1);
  let idle = false;
  for (let i = 0; day <= yesterday && i < MAX_BACKFILL_DAYS; i++, day = addDays(day, 1)) {
    if (!didAnything(s, day)) {
      s = applyPenalty(s, addDays(day, 1));
      idle = true;
    }
    if (!s.discipline.log[JARVIS_META]?.[day]) s = setStatus(s, JARVIS_META, day, 'f', JARVIS_META_NAME);
    for (const m of s.personalMissions) {
      if (dayKey(m.createdAt) > day) continue;
      if (!s.discipline.log[m.id]?.[day]) s = setStatus(s, m.id, day, 'f', m.title);
    }
  }
  s = { ...s, discipline: { ...s.discipline, lastClosedDay: yesterday } };
  if (idle) s = addLog(s, penaltyNotice(s), 'danger', now);
  return closeMonths(s, now);
}

/** Maior sequência de dias com algo concluído e nada falhado. */
export function longestGreenRun(state: GameState): number {
  const ok = new Map<string, boolean>();
  for (const days of Object.values(state.discipline.log)) for (const [day, st] of Object.entries(days)) ok.set(day, st === 'c' && ok.get(day) !== false);
  let best = 0;
  let run = 0;
  let expected = '';
  for (const day of [...ok.keys()].sort()) {
    run = ok.get(day) ? (day === expected ? run + 1 : 1) : 0;
    expected = addDays(day, 1);
    best = Math.max(best, run);
  }
  return best;
}

export interface DisciplineStats {
  done: number;
  failed: number;
  pct: number;
  days: { day: string; status: DayStatus | null }[];
}

/** Estatísticas de uma meta (ou "all") no mês ou ano de `now`. */
export function disciplineStats(state: GameState, meta: string | 'all', range: 'month' | 'year', now = Date.now()): DisciplineStats {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = d.getMonth();
  const first = range === 'month' ? new Date(year, month, 1, 12) : new Date(year, 0, 1, 12);
  const last = range === 'month' ? new Date(year, month + 1, 0, 12) : new Date(year, 11, 31, 12);
  const metas = meta === 'all' ? Object.keys(state.discipline.log) : [meta];
  const days: DisciplineStats['days'] = [];
  let done = 0;
  let failed = 0;
  for (let t = first.getTime(); t <= last.getTime(); t += 24 * 3600_000) {
    const day = dayKey(t);
    let c = 0;
    let f = 0;
    for (const m of metas) {
      const st = state.discipline.log[m]?.[day];
      if (st === 'c') c++;
      else if (st === 'f') f++;
    }
    done += c;
    failed += f;
    // Na visão "todas", o dia é verde só se nada falhou.
    days.push({ day, status: c + f === 0 ? null : f === 0 ? 'c' : 'f' });
  }
  const total = done + failed;
  return { done, failed, pct: total ? done / total : 0, days };
}

/** Mês fechado com ≥ 85% de consistência rende Gemas e Pedras de Promoção (uma vez por mês). */
export function closeMonths(state: GameState, now = Date.now()): GameState {
  const current = dayKey(now).slice(0, 7);
  const months = new Set<string>();
  for (const days of Object.values(state.discipline.log)) for (const day of Object.keys(days)) months.add(day.slice(0, 7));
  let s = state;
  for (const month of [...months].sort()) {
    if (month >= current || s.discipline.monthsClosed.includes(month)) continue;
    const [y, m] = month.split('-').map(Number);
    const st = disciplineStats(s, 'all', 'month', new Date(y, m - 1, 15, 12).getTime());
    const ok = st.done + st.failed >= 10 && st.pct >= MONTH_GOAL;
    s = { ...s, discipline: { ...s.discipline, monthsClosed: [...s.discipline.monthsClosed, month] } };
    if (ok) {
      s = addRewards(s, { gold: 0, ...MONTH_REWARD });
      s = addLog(s, `Mês ${month} fechado com ${Math.round(st.pct * 100)}% de consistência! +${MONTH_REWARD.gems} Gemas, ${bagText(MONTH_REWARD.items)}.`, 'success', now);
    } else if (st.done + st.failed > 0) {
      s = addLog(s, `Mês ${month} fechado com ${Math.round(st.pct * 100)}% de consistência. A meta é 85%.`, 'warn', now);
    }
  }
  return s;
}
