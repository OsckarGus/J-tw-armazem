import { nounOf } from './sex';
import type { GameState, Hero } from '../types';
import { HOME_WORLDS } from '../data/memories';
import { awayText, heldReason } from './availability';
import { arePartners } from './bonds';
import { addChronicle } from './chronicle';
import { leaveIsland } from './departure';
import { addItems, canSpend, spend, type Cost } from './inventory';
import { addLog } from './jarvis';
import { addFaith } from './lobby';
import { dayKey } from './missions';
import { recoverMemory } from './potential';
import { affectSanity } from './sanity';

/** Pedras de Alma (V8.0): Decompor, fabricar Pedra de Promoção e o Ritual de Recordação. */
export const STONE_COST: Cost = { pedra_alma: 6, gold: 200 };
export const RECALL_COST: Cost = { pedra_alma: 10, gold: 1000 };
export const RECALL_RARITY = 5;
/** Decompor um veterano pesa na Fé; os Parceiros dele perdem Sanidade sempre. */
export const DECOMPOSE = { veteranLevel: 20, faith: -2, partnerSanity: -10 };

export const soulStones = (h: Pick<Hero, 'rarity' | 'level'>) => h.rarity ** 2 + Math.floor(h.level / 10);
/** Heróis valiosos só somem depois de digitar o nome. */
export const needsName = (h: Pick<Hero, 'rarity' | 'level'>) => h.rarity >= 4 || h.level >= 30;
/** O nome digitado confere? Maiúsculas e espaços nas pontas não importam. */
export const nameMatches = (h: Pick<Hero, 'name'>, typed: string) => typed.trim().toLocaleLowerCase('pt-BR') === h.name.toLocaleLowerCase('pt-BR');

export function decomposeError(state: GameState, heroId: string): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return 'Escolha um herói vivo.';
  const away = awayText(state, h);
  if (away) return away;
  const held = heldReason(state, h);
  if (held) return `${h.name}: ${held}.`;
  if (h.task) return `${h.name} está ocupado com uma tarefa.`;
  if (state.lobby.captain.heroId === heroId) return 'O Capitão não pode ser decomposto.';
  if (state.lobby.squad.includes(heroId)) return 'Titulares da Mansão não podem ser decompostos.';
  return state.heroes.filter((x) => x.alive).length < 2 ? 'É o último herói vivo.' : null;
}

/** O herói vira Pedras de Alma. Sai do Lobby, não vai ao Memorial, e só as Crônicas lembram. */
export function decompose(state: GameState, heroId: string, now = Date.now()): GameState {
  if (decomposeError(state, heroId)) return state;
  const h = state.heroes.find((x) => x.id === heroId)!;
  const n = soulStones(h);
  let s = addItems(leaveIsland(state, heroId), { pedra_alma: n });
  for (const p of s.heroes) if (p.alive && arePartners(state, p.id, heroId)) s = affectSanity(s, p.id, DECOMPOSE.partnerSanity, now);
  if (h.level >= DECOMPOSE.veteranLevel) s = addFaith(s, DECOMPOSE.faith);
  s = addChronicle(s, 'decomposto', `${h.name} foi ${nounOf(h, 'decomposto')} em ${n} ${n > 1 ? 'Pedras' : 'Pedra'} de Alma.`, now);
  return addLog(s, `${h.name} se desfez em luz: +${n} ${n > 1 ? 'Pedras' : 'Pedra'} de Alma.`, 'warn', now);
}

export function craftPromotionStone(state: GameState, now = Date.now()): GameState {
  const paid = spend(state, STONE_COST);
  return paid ? addLog(addItems(paid, { pedra_promocao: 1 }), 'Seis Pedras de Alma viraram 1 Pedra de Promoção.', 'success', now) : state;
}

export function recallError(state: GameState, heroId: string, now = Date.now()): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return 'Escolha um herói vivo.';
  const away = awayText(state, h);
  if (away) return away;
  if (h.rarity < RECALL_RARITY) return `Só heróis de ${RECALL_RARITY}★ ou mais aguentam o ritual.`;
  if (h.memories >= HOME_WORLDS[h.homeWorld].fragments.length) return `${h.name} já se lembra de tudo.`;
  if (state.lobby.recallDay === dayKey(now)) return 'O ritual só pode ser feito uma vez por dia.';
  return canSpend(state, RECALL_COST) ? null : 'Faltam Pedras de Alma ou Ouro.';
}

/** Ritual de Recordação: devolve uma memória, uma vez por dia. */
export function recall(state: GameState, heroId: string, now = Date.now()): GameState {
  if (recallError(state, heroId, now)) return state;
  const paid = spend(state, RECALL_COST)!;
  const s = { ...paid, lobby: { ...paid.lobby, recallDay: dayKey(now) }, heroes: paid.heroes.map((h) => (h.id === heroId ? recoverMemory(h, now) : h)) };
  return addLog(s, `Ritual de Recordação: ${s.heroes.find((h) => h.id === heroId)!.name} recuperou uma memória.`, 'success', now);
}
