import { feastRivalry } from './rivalry';
import type { BuildingId, GameState, ItemQuality, LobbyRank } from '../types';
import { rankAtLeast } from './lobby';
import { forgeUnlocked } from './forge';
import { craftMargin, rareRefused } from './craft';
import { LOYALTY, withLoyalty } from './loyalty';
import { QUALITY_MULT, QUALITY_NAME, STRIKES, qualityFromStrikes, qualityRank, type StrikeResult } from './forgeQuality';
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
  const quality = better(s.island.quality?.[b], qualityFromStrikes(strikes, STRIKES, craftMargin(state)));
  return addLog(
    { ...s, island: { ...s.island, buildings: { ...s.island.buildings, [b]: level + 1 }, quality: { ...s.island.quality, [b]: quality } } },
    level ? `${BUILDING_INFO[b].name} subiu para o nível ${level + 1}. Obra ${QUALITY_NAME[quality]}.` : `Obra concluída: ${BUILDING_INFO[b].name} (${QUALITY_NAME[quality]}).`, 'success', now,
  );
}

// ---------------------------------------------------------------- Banquete

export const BANQUET_RATIONS = 4;
export const BANQUET_SATIETY = 30;
export const banquetSanity = (q: ItemQuality) => Math.round(SANITY.banquet * QUALITY_MULT[q]);

/** Banquete do Mestre (V9.0): além do efeito comum, Sanidade e Lealdade para todos. */
export const MASTER_BANQUET = { minCraft: 6, rations: 8, sanity: 5 };

export function prepareBanquet(state: GameState, strikes: StrikeResult[], now = Date.now(), master = false): GameState {
  if (master && rareRefused(state, MASTER_BANQUET.minCraft, strikes)) return state;
  const paid = spend(state, { racao: master ? MASTER_BANQUET.rations : BANQUET_RATIONS });
  if (!paid) return state;
  const q = qualityFromStrikes(strikes, NOTES, craftMargin(state));
  if (master) return addLog({ ...paid, island: { ...paid.island, masterBanquets: [...(paid.island.masterBanquets ?? []), q] } }, `O Banquete do Mestre está na mesa (${QUALITY_NAME[q]}). Sirva quando quiser.`, 'success', now);
  const s = { ...paid, inventory: { ...paid.inventory, banquete: itemCount(paid, 'banquete') + 1 }, island: { ...paid.island, banquets: [...(paid.island.banquets ?? []), q] } };
  return addLog(s, `O Restaurante preparou um Banquete (${QUALITY_NAME[q]}). Sirva quando quiser.`, 'success', now);
}

/** O próximo Banquete a servir: os do Mestre primeiro, depois o melhor dos comuns. */
export const bestBanquet = (state: GameState): ItemQuality | null =>
  state.island.masterBanquets?.length ? state.island.masterBanquets.reduce(better) : itemCount(state, 'banquete') < 1 ? null : (state.island.banquets ?? []).reduce<ItemQuality>((a, q) => better(a, q), 'comum');

/** Serve o melhor Banquete a todos no Lobby. */
export function serveBanquet(state: GameState, now = Date.now()): GameState {
  const q = bestBanquet(state);
  const guests = new Set(onIsland(state).map((h) => h.id));
  if (!q || !guests.size) return state;
  const feast = !!state.island.masterBanquets?.length;
  const stock = feast ? 'masterBanquets' as const : 'banquets' as const;
  const banquets = [...(state.island[stock] ?? [])];
  if (banquets.includes(q)) banquets.splice(banquets.indexOf(q), 1);
  const paid = feast ? state : spend(state, { banquete: 1 })!;
  let s: GameState = {
    ...paid,
    island: { ...paid.island, [stock]: banquets },
    heroes: paid.heroes.map((h) => (guests.has(h.id) ? { ...(feast ? withLoyalty(h, LOYALTY.masterBanquet) : h), satiety: clamp(h.satiety + BANQUET_SATIETY, 0, 100) } : h)),
  };
  if (feast) s = feastRivalry(s, now);
  const sanity = banquetSanity(q) + (feast ? MASTER_BANQUET.sanity : 0);
  for (const id of guests) s = affectSanity(s, id, sanity, now);
  return addLog(s, `Banquete ${feast ? 'do Mestre ' : ''}${QUALITY_NAME[q]} no Lobby: +${BANQUET_SATIETY} de saciedade${feast ? `, +${LOYALTY.masterBanquet} de Lealdade` : ''} e +${sanity} de sanidade para ${guests.size} ${guests.size > 1 ? 'heróis' : 'herói'}.`, 'success', now);
}
