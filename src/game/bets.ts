import { BET_CHANCE, BET_FLOOR, BET_IDS, type BetId } from '../data/bets';
import { floorMode } from '../data/floorModes';
import type { Expedition, Rewards } from '../types';
import { hashString, mulberry32, pick, shuffle } from './rng';
import { isBossFloor } from './towerLore';

/** Aposta dos Administradores para esta tentativa, ou undefined. Depende só do andar e da semente. */
export function betFor(floor: number, seed: number): BetId | undefined {
  if (floor < BET_FLOOR) return undefined;
  const rng = mulberry32(hashString(`aposta|${floor}|${seed}`));
  const roll = rng();
  return isBossFloor(floor) || roll < BET_CHANCE ? pick(rng, BET_IDS) : undefined;
}

/** Aposta da expedição atual. Masmorra, Prova e Investigação sem luta não têm. */
export function expeditionBet(e: Pick<Expedition, 'floor' | 'seed' | 'dungeon' | 'trial' | 'ambush'>): BetId | undefined {
  if (e.dungeon || e.trial || (floorMode(e.floor) === 'investigacao' && !e.ambush)) return undefined;
  return betFor(e.floor, e.seed);
}

/** Apostas que um chefe escreve durante a luta: `n` diferentes, na vez `turn`. */
export const writtenBets = (seed: number, turn: number, n: number): BetId[] => shuffle(mulberry32(hashString(`escrita|${seed}|${turn}`)), BET_IDS).slice(0, n);

/** Vencer sob uma Aposta paga mais. */
export function betRewards(r: Rewards, floor: number): Rewards {
  const add = (id: 'pedra_alma' | 'minerio_mitico', n: number) => (r.items[id] ?? 0) + n;
  return {
    ...r,
    gold: Math.round(r.gold * 1.5),
    gems: r.gems + 20 + Math.floor(floor / 2),
    items: { ...r.items, pedra_alma: add('pedra_alma', 2), ...(isBossFloor(floor) ? { minerio_mitico: add('minerio_mitico', 1) } : {}) },
  };
}
