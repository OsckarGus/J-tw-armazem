import type { GameState, MemorialEntry, Relic } from '../types';
import { applyGrief, arePartners } from './bonds';
import { makeRelic } from './forge';
import { addLog } from './jarvis';
import { mournLobby } from './lobby';
import { SANITY, affectSanity } from './sanity';

export interface DeathPlace {
  /** Andar da queda; fora da Torre, o andar atual (define o capítulo da Vontade Herdada). */
  floor: number;
  /** Lugar fora da Torre (ex.: "Provação Solitária: Neve"). */
  name?: string;
  /** Companheiros que viram a queda. */
  witnessIds?: string[];
}

/** Morte permanente, na Torre ou em Operação: Memorial, Relíquia e luto dos Parceiros. */
export function killHeroes(state: GameState, ids: string[], place: DeathPlace, now: number): GameState {
  const dead = new Set(ids);
  const memorial: MemorialEntry[] = [];
  const relics: Relic[] = [];
  const at = place.name ? { place: place.name } : {};
  const heroes = state.heroes.map((h) => {
    if (!dead.has(h.id) || !h.alive) return h;
    memorial.push({
      heroId: h.id, name: h.name, level: h.level, rarity: h.rarity, heroClass: h.heroClass,
      appearance: h.appearance, traits: h.traits, floor: place.floor, diedAt: now, ...at, ...(h.sex ? { sex: h.sex } : {}),
    });
    relics.push({ ...makeRelic(h, place.floor, now), ...at });
    // A relíquia que o herói carregava volta para o cofre do Lobby.
    if (h.equipment.relic) relics.push(h.equipment.relic);
    return { ...h, alive: false, diedAt: now, task: null, energy: 0, equipment: { ...h.equipment, relic: null } };
  });
  if (!memorial.length) return state;
  let s: GameState = { ...state, heroes, memorial: [...state.memorial, ...memorial], relics: [...state.relics, ...relics] };
  const where = place.name ? `em ${place.name}` : `no Andar ${place.floor}`;
  for (const m of memorial) s = addLog(s, `${m.name} (Nv. ${m.level}) caiu ${where}. Seu nome foi gravado no Memorial e deixou uma Relíquia.`, 'danger', now);
  s = applyGrief(s, memorial.map((m) => m.heroId), place.witnessIds ?? [], place.floor, now);
  s = mournLobby(s, memorial.map((m) => m.heroId), now);
  return shake(s, memorial.map((m) => m.heroId), place.witnessIds ?? [], now);
}

/** Quem viu a queda perde Sanidade; o Parceiro de quem caiu perde mais, mesmo que estivesse no Lobby. */
function shake(state: GameState, deadIds: string[], witnessIds: string[], now: number): GameState {
  let s = state;
  for (const h of state.heroes) {
    if (!h.alive) continue;
    const loss = deadIds.reduce((n, d) => n + (arePartners(state, h.id, d) ? SANITY.partnerDeath : witnessIds.includes(h.id) ? SANITY.allyDeath : 0), 0);
    if (loss) s = affectSanity(s, h.id, loss, now);
  }
  return s;
}
