import { settleAwakened } from './personalSkill';
import type { GameState, Hero, OperationReport } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { addChronicle } from './chronicle';
import { addFeat } from './feats';
import { maxLevelCap } from './heroes';
import { addLog } from './jarvis';
import { LOYALTY, loyaltyOf, withLoyalty } from './loyalty';
import { recoverMemory } from './potential';

/** História Pessoal (V8.0, com este nome desde a V9.0): o que o herói precisa ter para voltar para casa. */
export const HOME_NEEDS = { rarity: 7, level: 80, loyalty: 80, memories: 4 };
export const HOME_RETRY_MS = 7 * 24 * 3600_000;

export function homeError(h: Hero, now = Date.now()): string | null {
  if (!h.alive) return `${h.name} não está vivo.`;
  if (h.awakened) return `${h.name} já salvou o próprio mundo.`;
  if (h.rarity < HOME_NEEDS.rarity) return `${h.name} precisa de ${HOME_NEEDS.rarity}★.`;
  if (h.level < HOME_NEEDS.level) return `${h.name} precisa chegar ao Nv.${HOME_NEEDS.level}.`;
  if (h.memories < HOME_NEEDS.memories) return `${h.name} precisa de ${HOME_NEEDS.memories} memórias.`;
  if (loyaltyOf(h) < HOME_NEEDS.loyalty) return `${h.name} precisa de Lealdade ${HOME_NEEDS.loyalty}.`;
  const wait = (h.homeReturnAt ?? 0) - now;
  return wait > 0 ? `${h.name} só pode tentar de novo em ${Math.ceil(wait / 86_400_000)} dia(s).` : null;
}

/** A história termina bem quando quem voltou para casa sobrevive com mais da metade do grupo. */
export const homeOutcome = (heroId: string, survivorIds: string[], all: string[]): NonNullable<OperationReport['home']>['outcome'] =>
  !survivorIds.includes(heroId) ? 'caiu' : survivorIds.length * 2 > all.length ? 'desperto' : 'falhou';

/** Despertar Definitivo: teto 100, +10% em tudo, as memórias que faltavam e o título. */
export function awaken(hero: Hero, now: number): Hero {
  const world = HOME_WORLDS[hero.homeWorld];
  let h = hero;
  while (h.memories < world.fragments.length) h = recoverMemory(h, now);
  h = { ...h, awakened: true, levelCap: maxLevelCap({ awakened: true }), titles: { equipped: h.titles?.equipped ?? 'salvador', unlocked: [...new Set([...(h.titles?.unlocked ?? []), 'salvador' as const])] } };
  return addFeat(h, { at: now, kind: 'desperto', text: `Voltou para casa e salvou o que restava ${world.of}. Despertar Definitivo.` });
}

export function finishHomecoming(state: GameState, home: NonNullable<OperationReport['home']>, now: number): GameState {
  const h = state.heroes.find((x) => x.id === home.heroId);
  if (!h || home.outcome === 'caiu') return state;
  const world = HOME_WORLDS[h.homeWorld];
  const set = (next: Hero): GameState => ({ ...state, heroes: state.heroes.map((x) => (x.id === h.id ? next : x)) });
  if (home.outcome === 'falhou') {
    return addLog(set({ ...withLoyalty(h, LOYALTY.rescueFailed), homeReturnAt: now + HOME_RETRY_MS }), `${h.name} voltou ${world.of} sem salvar ninguém. Vai precisar de 7 dias antes de tentar de novo.`, 'danger', now);
  }
  const s = addChronicle(settleAwakened(set(awaken(h, now)), h.id, now), 'desperto', `${h.name} voltou para casa, salvou o que restava ${world.of} e escolheu regressar ao Lobby.`, now);
  return addLog(s, `DESPERTAR DEFINITIVO! ${h.name} é Salvador ${world.of}: teto de nível 100 e +10% em todos os atributos.`, 'success', now);
}
