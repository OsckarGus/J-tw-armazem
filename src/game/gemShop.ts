// Onde as Gemas da vida real valem (V9.0): cura na hora e Bênção do Mestre nas Operações. Nada aqui alcança um morto.
import type { GameState, Hero } from '../types';
import { isAway } from './availability';
import { spend } from './inventory';
import { addLog } from './jarvis';
import { wounded } from './sanity';

export type GemCure = 'ferida' | 'energia';
export const GEM_CURE: Record<GemCure, number> = { ferida: 15, energia: 5 };
/** Bênção do Mestre: presente avançado, paga em Gemas. */
export const BLESSING_COST = 20;

/** Motivo pelo qual a cura não pode ser feita, ou null. */
export function gemCureError(state: GameState, heroId: string, kind: GemCure): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return 'Gemas não alcançam os mortos.';
  if (isAway(state, heroId)) return 'Só na Ilha.';
  if (kind === 'ferida' && !wounded(h)) return 'Sem Ferida Grave.';
  if (kind === 'energia' && h.energy >= 100) return 'A energia já está cheia.';
  return state.currency.gems < GEM_CURE[kind] ? `Faltam Gemas (${GEM_CURE[kind]}).` : null;
}

export function gemCure(state: GameState, heroId: string, kind: GemCure, now = Date.now()): GameState {
  if (gemCureError(state, heroId, kind)) return state;
  const cure = (h: Hero): Hero => (kind === 'energia' ? { ...h, energy: 100 } : { ...h, marks: h.marks.filter((m) => m.kind !== 'ferida') });
  const s = spend(state, { gems: GEM_CURE[kind] })!;
  const name = state.heroes.find((h) => h.id === heroId)!.name;
  return addLog(
    { ...s, heroes: s.heroes.map((h) => (h.id === heroId ? cure(h) : h)) },
    kind === 'energia' ? `${name} recuperou toda a energia por ${GEM_CURE.energia} Gemas.` : `A Ferida Grave de ${name} fechou por ${GEM_CURE.ferida} Gemas. Já pode lutar.`, 'success', now,
  );
}
