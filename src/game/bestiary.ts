import type { GameState } from '../types';
import { ALL_CHAPTERS, chapterIndexOf, isBossFloor, type ChapterBossKind } from './towerLore';
import { addLog } from './jarvis';

export type ManualLevel = 1 | 2 | 3;
export const MAX_MANUAL = 3;
/** Minutos de trabalho na Biblioteca para escrever cada nível. */
export const MANUAL_WORK = [90, 180, 360];
/** Dano extra contra o chefe, por nível. Cada nível também tira 1/3 do medo diante dele. */
export const MANUAL_DAMAGE = 0.05;

/** Parte do medo que ainda sobra com um manual deste nível (1 = sem manual). */
export const fearLeft = (level = 0) => 1 - level / 3;

export const bossOf = (floor: number): ChapterBossKind => ALL_CHAPTERS[chapterIndexOf(floor)].boss;
export const bossTitleOf = (kind: ChapterBossKind) => ALL_CHAPTERS.find((c) => c.boss === kind)?.bossName ?? kind;

export const manualLevel = (state: GameState, kind: ChapterBossKind): 0 | ManualLevel => state.bestiary.manuals[kind] ?? 0;

/** Chefes que um save antigo já enfrentou. */
export const seenUpTo = (bestCleared: number): ChapterBossKind[] => ALL_CHAPTERS.filter((c) => c.floors[1] <= bestCleared).map((c) => c.boss);

/** Uma batalha contra o chefe do andar começou. */
export function markBossSeen(state: GameState, floor: number): GameState {
  const kind = bossOf(floor);
  if (!isBossFloor(floor) || state.bestiary.seen.includes(kind)) return state;
  return { ...state, bestiary: { ...state.bestiary, seen: [...state.bestiary.seen, kind] } };
}

export function manualError(state: GameState, kind: ChapterBossKind): string | null {
  if (!state.bestiary.seen.includes(kind)) return 'Ninguém enfrentou este chefe ainda.';
  if (state.library.project) return 'Já há um manual sendo escrito.';
  return manualLevel(state, kind) >= MAX_MANUAL ? 'Manual completo.' : null;
}

/** Começa um manual. Quem estuda na Biblioteca passa a dividir o tempo com ele. */
export function startManual(state: GameState, kind: ChapterBossKind, now = Date.now()): GameState {
  if (manualError(state, kind)) return state;
  const manned = state.heroes.some((h) => h.alive && h.task?.building === 'library');
  return addLog({ ...state, library: { project: { boss: kind, progress: 0 } } },
    `Manual Tático em andamento: ${bossTitleOf(kind)}, nível ${manualLevel(state, kind) + 1}.${manned ? '' : ' Designe um herói para a Biblioteca para começar.'}`, 'info', now);
}

export const cancelManual = (state: GameState): GameState => (state.library.project ? { ...state, library: { project: null } } : state);

/** Chamado pela simulação com os minutos de trabalho na Biblioteca. */
export function advanceManual(state: GameState, work: number, now: number): GameState {
  const p = state.library.project;
  if (!p || work <= 0) return state;
  const level = manualLevel(state, p.boss);
  const progress = p.progress + work;
  if (progress < MANUAL_WORK[level]) return { ...state, library: { project: { ...p, progress } } };
  const next = (level + 1) as ManualLevel;
  const s = { ...state, library: { project: null }, bestiary: { ...state.bestiary, manuals: { ...state.bestiary.manuals, [p.boss]: next } } };
  return addLog(s, `Manual Tático pronto: ${bossTitleOf(p.boss)}, nível ${next}. +${next * 5}% de dano contra ele.`, 'success', now);
}
