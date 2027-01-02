import type { BuildingId, GameState, Hero } from '../types';

/** Onde o herói está quando não está no Lobby. */
export type AwayReason = 'torre' | 'operacao';

/** Todos os que estão na Torre agora: o grupo principal e o do flanco. */
export const expeditionIds = (state: Pick<GameState, 'expedition'>): string[] => [...(state.expedition?.heroIds ?? []), ...(state.expedition?.flank?.heroIds ?? [])];

export function awayReason(state: GameState, heroId: string): AwayReason | null {
  if (expeditionIds(state).includes(heroId)) return 'torre';
  if (state.operations.active.some((o) => o.heroIds.includes(heroId))) return 'operacao';
  return null;
}

export const isAway = (state: GameState, heroId: string) => awayReason(state, heroId) !== null;

/** Únicas tarefas de quem cumpre Trabalhos Pesados (V8.0). */
export const LABOR_TASKS: BuildingId[] = ['forge', 'kitchen', 'carpentry'];

/** Por que o herói não pode sair do Lobby nem entrar no Esquadrão: réu ou cumprindo pena. */
export function heldReason(state: GameState, hero: Hero): string | null {
  if (state.lobby.trial?.heroId === hero.id) return 'Em julgamento';
  return hero.laborUntil ? 'Trabalhos Pesados' : null;
}

/** Heróis vivos e presentes no Lobby (fora da Torre e de Operações). */
export function onIsland(state: GameState): Hero[] {
  return state.heroes.filter((h) => h.alive && !isAway(state, h.id));
}

/** Frase pronta para recusar uma ação com o herói ausente, ou null se ele está no Lobby. */
export function awayText(state: GameState, hero: Hero): string | null {
  const r = awayReason(state, hero.id);
  return r ? `${hero.name} está ${r === 'torre' ? 'na Torre' : 'em operação'}.` : null;
}
