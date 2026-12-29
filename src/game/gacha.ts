import type { GameState, Hero, Rarity, SummonSource } from '../types';
import { generateHero } from './heroes';
import { addLog, jarvis } from './jarvis';
import type { Rng } from './rng';

export const SUMMON_COST: Record<SummonSource, number> = { gold: 300, gems: 30 };
export const PITY_LIMIT = 10;

/** Probabilidades por raridade (1★..5★), em porcentagem. */
export const RATES: Record<SummonSource, number[]> = {
  gold: [50, 30, 15, 4.5, 0.5],
  gems: [20, 35, 30, 12, 3],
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
  const taken = new Set(state.heroes.filter((h) => h.alive).map((h) => h.name));
  return generateHero(rng, rarity, taken, now);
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
    heroes: [...state.heroes, hero],
    gacha: { pulls: state.gacha.pulls + 1, pityGem },
  };
  return addLog(s, jarvis.summon(hero.name, rarity), rarity >= 4 ? 'success' : 'info', now);
}
