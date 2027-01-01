import type { GameState, Hero, Rarity, Stats } from '../types';
import { MAX_RARITY, RARITY_INFO } from '../data/heroData';
import { masterTitleMod } from '../data/titles';
import { awayText } from './availability';
import { addFeat } from './feats';
import { heroLevelCap, promoteLevel } from './heroes';
import { itemCount, spend, type Cost } from './inventory';
import { addLog } from './jarvis';
import { recoverMemory } from './potential';

/** Pedras de Promoção para sair de cada estrela. */
export const PROMOTE_STONES: Record<number, number> = { 1: 2, 2: 4, 3: 6, 4: 9, 5: 14, 6: 20 };
export const promoteGold = (rarity: number) => Math.round(400 * Math.pow(rarity, 1.5));
/** Custo da Câmara; com `state`, aplica o desconto do título Sem Penalidade. */
export const promoteCost = (rarity: number, state?: GameState): Cost => {
  const k = 1 + (state ? masterTitleMod(state, 'promotion') : 0);
  return { pedra_promocao: Math.ceil((PROMOTE_STONES[rarity] ?? Infinity) * k), gold: Math.round(promoteGold(rarity) * k) };
};

/** Chegou ao nível máximo da estrela atual e ainda pode subir. */
export const readyToPromote = (h: Hero) => h.alive && h.rarity < MAX_RARITY && h.level >= promoteLevel(h);

/** Situação do herói diante da promoção. Saves antigos podem ter um teto maior que o nível de promoção. */
export function promoteLabel(h: Hero): string {
  if (h.rarity >= MAX_RARITY) return 'No topo';
  const at = promoteLevel(h);
  return h.level >= at ? `Pronto para promover (Nv.${h.level}/${Math.max(h.levelCap, at)})` : `Promove a partir do Nv.${at}`;
}

/** O herói uma estrela acima: atributos × razão da raridade e teto novo. */
export function promoted(h: Hero): Hero {
  const to = (h.rarity + 1) as Rarity;
  const k = RARITY_INFO[to].mult / RARITY_INFO[h.rarity].mult;
  const stats = Object.fromEntries(Object.entries(h.stats).map(([s, v]) => [s, v * k])) as unknown as Stats;
  return { ...h, rarity: to, stats, potentialRevealed: true, levelCap: Math.max(h.levelCap, heroLevelCap({ ...h, rarity: to })) };
}

export function promoteError(state: GameState, heroId: string): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h || !h.alive) return 'Escolha um herói vivo.';
  const away = awayText(state, h);
  if (away) return away;
  if (h.rarity >= MAX_RARITY) return `Já está em ${MAX_RARITY}★.`;
  if (!readyToPromote(h)) return `${h.name} precisa chegar ao Nv.${promoteLevel(h)} (máximo de ${h.rarity}★) antes de promover.`;
  const { pedra_promocao: stones = 0, gold = 0 } = promoteCost(h.rarity, state);
  if (itemCount(state, 'pedra_promocao') < stones) return `Pedras de Promoção insuficientes: precisa de ${stones}.`;
  if (state.currency.gold < gold) return `Ouro insuficiente (${gold}).`;
  return null;
}

/** Câmara de Promoção: sobe 1★ com Pedras e Ouro. Ninguém é sacrificado. */
export function promote(state: GameState, heroId: string, now = Date.now()): GameState {
  if (promoteError(state, heroId)) return state;
  return raise(spend(state, promoteCost(state.heroes.find((x) => x.id === heroId)!.rarity, state))!, heroId, now);
}

/** Sobe a estrela sem cobrar. */
function raise(state: GameState, heroId: string, now: number): GameState {
  const h = state.heroes.find((x) => x.id === heroId)!;
  const up = promoted(h);
  const next = addFeat(up, { at: now, kind: 'promovido', text: `Ascendeu para ${up.rarity}★.` });
  const s = { ...state, heroes: state.heroes.map((x) => (x.id === heroId ? next : x)) };
  return addLog(s, `Câmara de Promoção: ${h.name} ascendeu para ${up.rarity}★ ${RARITY_INFO[up.rarity].label}! Novo nível máximo: ${up.levelCap}.`, 'success', now);
}

/** Vitória na Prova (o custo foi pago na entrada): sobe a estrela e recupera uma memória do mundo natal. */
export function ascend(state: GameState, heroId: string, now = Date.now()): GameState {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h || !readyToPromote(h)) return state;
  const s = raise(state, heroId, now);
  return { ...s, heroes: s.heroes.map((h) => (h.id === heroId ? recoverMemory(h, now) : h)) };
}
