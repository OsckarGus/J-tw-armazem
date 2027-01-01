import type { BuildingId, GameState, ItemQuality, LobbyRank } from '../types';
import { rankAtLeast } from './lobby';
import { forgeUnlocked } from './forge';
import { QUALITY_MULT, QUALITY_NAME, qualityFromStrikes, qualityRank, type StrikeResult } from './forgeQuality';
import { canSpend, itemCount, spend, type Cost } from './inventory';
import { addLog } from './jarvis';
import { NOTES } from './minigames/rhythm';
import { onIsland } from './availability';
import { clamp } from './rng';
import { SANITY, affectSanity } from './sanity';
import { BUILDING_INFO, buildingLevel } from './simulation';
import { MAX_BUILDING_LEVEL } from './tower';

/** Patente que libera a obra dos prédios novos. */
export const BUILDING_RANK: Partial<Record<BuildingId, LobbyRank>> = { carpentry: 'E', mansion: 'D', maze: 'C' };

/** Ouro e minério para sair de cada nível (0 a 4). Construir custa o mesmo que ir do 1 para o 2. */
export const evolveCost = (from: number): Cost => costAt(Math.max(1, from));
const costAt = (level: number): Cost => ({ gold: Math.round(600 * Math.pow(level, 1.5)), minerio_ferro: 6 * level, minerio_cristal: 3 * (level - 1) });

export function evolveError(state: GameState, b: BuildingId): string | null {
  const level = buildingLevel(state, b);
  if (b === 'forge' && !forgeUnlocked(state)) return 'A Forja ainda está em ruínas.';
  const rank = BUILDING_RANK[b];
  if (!level && rank && !rankAtLeast(state.lobby.rank, rank)) return `Libera na Patente ${rank}.`;
  if (level >= MAX_BUILDING_LEVEL) return 'Já está no nível máximo.';
  return canSpend(state, evolveCost(level)) ? null : 'Faltam Ouro ou Minério.';
}

const better = (a: ItemQuality | undefined, b: ItemQuality) => (a && qualityRank(a) >= qualityRank(b) ? a : b);

/** Evolui um prédio pagando; o alinhamento define a qualidade da obra (a melhor fica). */
export function evolveBuilding(state: GameState, b: BuildingId, strikes: StrikeResult[], now = Date.now()): GameState {
  if (evolveError(state, b)) return state;
  const level = buildingLevel(state, b);
  const s = spend(state, evolveCost(level))!;
  const quality = better(s.island.quality?.[b], qualityFromStrikes(strikes));
  return addLog(
    { ...s, island: { ...s.island, buildings: { ...s.island.buildings, [b]: level + 1 }, quality: { ...s.island.quality, [b]: quality } } },
    level ? `${BUILDING_INFO[b].name} subiu para o nível ${level + 1}. Obra ${QUALITY_NAME[quality]}.` : `Obra concluída: ${BUILDING_INFO[b].name} (${QUALITY_NAME[quality]}).`, 'success', now,
  );
}

// ---------------------------------------------------------------- Banquete

export const BANQUET_RATIONS = 4;
export const BANQUET_SATIETY = 30;
export const banquetSanity = (q: ItemQuality) => Math.round(SANITY.banquet * QUALITY_MULT[q]);

export function prepareBanquet(state: GameState, strikes: StrikeResult[], now = Date.now()): GameState {
  const paid = spend(state, { racao: BANQUET_RATIONS });
  if (!paid) return state;
  const q = qualityFromStrikes(strikes, NOTES);
  const s = { ...paid, inventory: { ...paid.inventory, banquete: itemCount(paid, 'banquete') + 1 }, island: { ...paid.island, banquets: [...(paid.island.banquets ?? []), q] } };
  return addLog(s, `A Cozinha preparou um Banquete (${QUALITY_NAME[q]}). Sirva quando quiser.`, 'success', now);
}

/** O melhor Banquete guardado, que será servido primeiro. */
export const bestBanquet = (state: GameState): ItemQuality | null =>
  itemCount(state, 'banquete') < 1 ? null : (state.island.banquets ?? []).reduce<ItemQuality>((a, q) => better(a, q), 'comum');

/** Serve o melhor Banquete a todos na ilha. */
export function serveBanquet(state: GameState, now = Date.now()): GameState {
  const q = bestBanquet(state);
  const guests = new Set(onIsland(state).map((h) => h.id));
  if (!q || !guests.size) return state;
  const banquets = [...(state.island.banquets ?? [])];
  if (banquets.includes(q)) banquets.splice(banquets.indexOf(q), 1);
  const paid = spend(state, { banquete: 1 })!;
  let s: GameState = {
    ...paid,
    island: { ...paid.island, banquets },
    heroes: paid.heroes.map((h) => (guests.has(h.id) ? { ...h, satiety: clamp(h.satiety + BANQUET_SATIETY, 0, 100) } : h)),
  };
  for (const id of guests) s = affectSanity(s, id, banquetSanity(q), now);
  return addLog(s, `Banquete ${QUALITY_NAME[q]} na ilha: +${BANQUET_SATIETY} de saciedade e +${banquetSanity(q)} de sanidade para ${guests.size} ${guests.size > 1 ? 'heróis' : 'herói'}.`, 'success', now);
}
