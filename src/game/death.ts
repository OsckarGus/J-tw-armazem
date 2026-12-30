import type { GameState, MemorialEntry, Relic } from '../types';
import { applyGrief } from './bonds';
import { makeRelic } from './forge';
import { addLog } from './jarvis';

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
      appearance: h.appearance, traits: h.traits, floor: place.floor, diedAt: now, ...at,
    });
    relics.push({ ...makeRelic(h, place.floor, now), ...at });
    // A relíquia que o herói carregava volta para o cofre da ilha.
    if (h.equipment.relic) relics.push(h.equipment.relic);
    return { ...h, alive: false, diedAt: now, task: null, energy: 0, equipment: { ...h.equipment, relic: null } };
  });
  if (!memorial.length) return state;
  let s: GameState = { ...state, heroes, memorial: [...state.memorial, ...memorial], relics: [...state.relics, ...relics] };
  const where = place.name ? `em ${place.name}` : `no Andar ${place.floor}`;
  for (const m of memorial) s = addLog(s, `${m.name} (Nv. ${m.level}) caiu ${where}. Seu nome foi gravado no Memorial e deixou uma Relíquia.`, 'danger', now);
  return applyGrief(s, memorial.map((m) => m.heroId), place.witnessIds ?? [], place.floor, now);
}
