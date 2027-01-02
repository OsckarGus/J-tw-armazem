import type { AlchemyJob, GameState } from '../types';
import { ALL_BREWS, ALCHEMY_YIELD } from '../data/alchemy';
import { ITEMS, type ItemId } from '../data/items';
import { craftLock, craftMargin, rareRefused } from './craft';
import { QUALITY_NAME, qualityFromStrikes, type StrikeResult } from './forgeQuality';
import { addItems, canSpend, scaleBag, spend } from './inventory';
import { addLog } from './jarvis';
import { NOTES } from './minigames/rhythm';

export const alchemyRecipe = (id: string) => ALL_BREWS.find((r) => r.id === id);

export function brewError(state: GameState, id: ItemId): string | null {
  const r = alchemyRecipe(id);
  if (!r) return 'Receita desconhecida.';
  if (state.alchemy?.job) return 'Os caldeirões já estão ocupados.';
  return craftLock(state, r.minCraft) ?? (canSpend(state, r.cost) ? null : 'Faltam ingredientes.');
}

/** Começa um preparo: paga os ingredientes; o alquimista designado faz o resto. */
export function startBrew(state: GameState, id: ItemId, strikes: StrikeResult[], now = Date.now()): GameState {
  if (brewError(state, id) || rareRefused(state, alchemyRecipe(id)!.minCraft, strikes)) return state;
  const job: AlchemyJob = { recipeId: id, progress: 0, quality: qualityFromStrikes(strikes, NOTES, craftMargin(state)) };
  const manned = state.heroes.some((h) => h.alive && h.task?.building === 'alchemy');
  const s = { ...spend(state, alchemyRecipe(id)!.cost)!, alchemy: { job } };
  return addLog(s, `Preparo no Laboratório: ${ITEMS[id].name} (${QUALITY_NAME[job.quality]}).${manned ? '' : ' Designe um herói para o Laboratório para começar.'}`, 'info', now);
}

/** Desiste do preparo e recupera metade dos ingredientes. */
export function cancelBrew(state: GameState): GameState {
  const r = state.alchemy?.job && alchemyRecipe(state.alchemy.job.recipeId);
  if (!r) return state;
  const half = Object.fromEntries(Object.entries(scaleBag(r.cost, 1)).map(([id, n]) => [id, Math.floor(n / 2)]));
  return { ...addItems(state, half), alchemy: { job: null } };
}

/** Chamado pela simulação com os minutos de trabalho dos alquimistas. */
export function advanceAlchemy(state: GameState, work: number, now: number): GameState {
  const job = state.alchemy?.job;
  if (!job || work <= 0) return state;
  const r = alchemyRecipe(job.recipeId);
  if (!r) return { ...state, alchemy: { job: null } };
  const progress = job.progress + work;
  if (progress < r.work) return { ...state, alchemy: { job: { ...job, progress } } };
  const n = ALCHEMY_YIELD[job.quality];
  const s = { ...addItems(state, { [r.id]: n }), alchemy: { job: null } };
  return addLog(s, `O Laboratório terminou: ${n} ${ITEMS[r.id].name} (${QUALITY_NAME[job.quality]}).`, 'success', now);
}
