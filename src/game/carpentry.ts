import type { GameState, ItemQuality } from '../types';
import { recipeById } from '../data/forge';
import { deliverItem, makeItem } from './forge';
import { craftLock, craftMargin, craftMark, rareRefused } from './craft';
import { QUALITY_NAME, STRIKES, qualityFromStrikes, type StrikeResult } from './forgeQuality';
import { addItems, canSpend, scaleBag, spend } from './inventory';
import { addLog } from './jarvis';
import { buildingLevel } from './simulation';

/** Minutos de trabalho por Madeira, sem encomenda. */
export const WOOD_WORK = 20;

const woodRecipe = (id: string) => {
  const r = recipeById(id);
  return r?.workshop === 'marcenaria' ? r : undefined;
};

export function carpentryError(state: GameState, recipeId: string): string | null {
  const r = woodRecipe(recipeId);
  if (!r) return 'Receita desconhecida.';
  if (buildingLevel(state, 'carpentry') < 1) return 'A Marcenaria ainda não foi construída.';
  if (state.carpentry.job) return 'A bancada já está ocupada.';
  return craftLock(state, r.minCraft) ?? (canSpend(state, r.cost) ? null : 'Faltam materiais.');
}

/** Encomenda uma arma de madeira. A qualidade vem do minigame de construção. */
export function startCarpentry(state: GameState, recipeId: string, forHeroId: string | null, strikes: StrikeResult[], now = Date.now()): GameState {
  if (carpentryError(state, recipeId)) return state;
  const r = woodRecipe(recipeId)!;
  if (rareRefused(state, r.minCraft, strikes)) return state;
  const quality: ItemQuality = qualityFromStrikes(strikes, STRIKES, craftMargin(state));
  const manned = state.heroes.some((h) => h.alive && h.task?.building === 'carpentry');
  const s = { ...spend(state, r.cost)!, carpentry: { ...state.carpentry, job: { recipeId, progress: 0, forHeroId, quality, ...craftMark(state, strikes) } } };
  return addLog(s, `Encomenda na Marcenaria: ${r.name} (${QUALITY_NAME[quality]}).${manned ? '' : ' Designe um herói para a Marcenaria para começar.'}`, 'info', now);
}

/** Desiste da encomenda e recupera metade do que foi pago. */
export function cancelCarpentry(state: GameState): GameState {
  const r = state.carpentry.job && woodRecipe(state.carpentry.job.recipeId);
  if (!r) return state;
  const { gold, ...bag } = r.cost;
  const half = Object.fromEntries(Object.entries(scaleBag(bag, 1)).map(([id, n]) => [id, Math.floor(n / 2)]));
  const paid = { ...state, currency: { ...state.currency, gold: state.currency.gold + Math.floor(gold / 2) } };
  return { ...addItems(paid, half), carpentry: { ...state.carpentry, job: null } };
}

/** Chamado pela simulação com os minutos de trabalho na Marcenaria. */
export function advanceCarpentry(state: GameState, work: number, now: number): GameState {
  if (work <= 0) return state;
  const { job } = state.carpentry;
  if (!job) {
    const sum = (state.carpentry.wood ?? 0) + work;
    const n = Math.floor(sum / WOOD_WORK);
    return { ...addItems(state, { madeira: n }), carpentry: { job: null, wood: sum - n * WOOD_WORK } };
  }
  const r = woodRecipe(job.recipeId);
  if (!r) return { ...state, carpentry: { ...state.carpentry, job: null } };
  const progress = job.progress + work;
  if (progress < r.work) return { ...state, carpentry: { ...state.carpentry, job: { ...job, progress } } };
  return deliverItem({ ...state, carpentry: { ...state.carpentry, job: null } }, makeItem(r, job.quality, undefined, job.craft), job.forHeroId, 'Marcenaria', now);
}
