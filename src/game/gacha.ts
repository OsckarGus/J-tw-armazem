import { sexOf } from './sex';
import type { GameState, Hero, Rarity, SummonSource } from '../types';
import { addFeat } from './feats';
import { generateHero, heroLevelCap, lookKey } from './heroes';
import { spyOf } from './judgment';
import { rankAtLeast } from './lobby';
import { START_LOYALTY } from './loyalty';
import { addLog, jarvis } from './jarvis';
import { rollPotential } from './potential';
import type { Rng } from './rng';

export const SUMMON_COST: Record<SummonSource, number> = { gold: 300, gems: 30 };
export const PITY_LIMIT = 10;

/** Probabilidades por raridade (1★..5★), em porcentagem. */
/** 6★ e 7★ são raríssimos na roleta: o caminho normal é a promoção na Síntese. */
export const RATES: Record<SummonSource, number[]> = {
  gold: [50, 30, 15, 4.4, 0.55, 0.04, 0.01],
  gems: [20, 34, 30, 12, 3.4, 0.5, 0.1],
};

export function rollRarity(source: SummonSource, pityGem: number, rng: Rng): Rarity {
  const rates = RATES[source];
  let r = rng() * 100;
  let rarity: Rarity = 1;
  for (let i = 0; i < rates.length; i++) {
    if (r < rates[i]) {
      rarity = (i + 1) as Rarity;
      break;
    }
    r -= rates[i];
    rarity = (i + 1) as Rarity;
  }
  // Pity: a 10ª invocação com gemas sem 4★+ garante 4★ (ou mais).
  if (source === 'gems' && pityGem >= PITY_LIMIT - 1 && rarity < 4) return 4;
  return rarity;
}

export function canSummon(state: GameState, source: SummonSource): boolean {
  return (source === 'gold' ? state.currency.gold : state.currency.gems) >= SUMMON_COST[source];
}

/** Sorteia o herói sem alterar o estado (a UI precisa dele antes para montar a roleta). */
export function prepareSummon(state: GameState, source: SummonSource, rng: Rng, now = Date.now()): Hero | null {
  if (!canSummon(state, source)) return null;
  const rarity = rollRarity(source, state.gacha.pityGem, rng);
  // Zero repetidos: compara com todos os heróis do save, vivos, mortos e do Memorial.
  const names = new Set([...state.heroes.map((h) => h.name), ...state.memorial.map((m) => m.name)]);
  const looks = new Set([...state.heroes, ...state.memorial].map((h) => lookKey(h.appearance, h.heroClass)));
  const hero = generateHero(rng, rarity, names, now, undefined, looks);
  const potential = rollPotential(hero.id);
  const spy = rankAtLeast(state.lobby.rank, 'D') ? spyOf(hero.id) : undefined;
  return { ...hero, sex: sexOf(hero.id), potential, levelCap: heroLevelCap({ rarity, potential }), loyalty: START_LOYALTY, ...(spy ? { spy } : {}) };
}

export function summon(state: GameState, source: SummonSource, rng: Rng, now = Date.now()): { state: GameState; hero: Hero | null } {
  const hero = prepareSummon(state, source, rng, now);
  return hero ? { state: applySummon(state, source, hero, now), hero } : { state, hero: null };
}

/** Cobra o custo e adiciona o herói sorteado. Ignora se não houver saldo ou se o herói já existir. */
export function applySummon(state: GameState, source: SummonSource, hero: Hero, now = Date.now()): GameState {
  if (!canSummon(state, source) || state.heroes.some((h) => h.id === hero.id)) return state;
  const rarity = hero.rarity;
  const currency = { ...state.currency };
  if (source === 'gold') currency.gold -= SUMMON_COST.gold;
  else currency.gems -= SUMMON_COST.gems;
  const pityGem = source === 'gems' ? (rarity >= 4 ? 0 : state.gacha.pityGem + 1) : state.gacha.pityGem;
  const s: GameState = {
    ...state,
    currency,
    heroes: [...state.heroes, addFeat(hero, { at: now, kind: 'invocado', text: `Respondeu ao chamado do Altar com ${rarity}★.` })],
    gacha: { pulls: state.gacha.pulls + 1, pityGem },
  };
  return addLog(s, jarvis.summon(hero.name, rarity), rarity >= 4 ? 'success' : 'info', now);
}
