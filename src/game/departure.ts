import { leaveSquads } from './squads';
import type { GameState, Hero } from '../types';

/** Arma e armadura forjadas do herói; as iniciais (sem `id`) não valem nada na mochila. */
const forgedOf = (h: Hero) => [h.equipment.weapon, h.equipment.armor, ...(h.spare ? [h.spare] : [])].filter((i) => i.id);

/** Tira o herói dos postos do Lobby: Capitão, titular e pedidos do dia. */
export function vacatePosts(state: GameState, heroId: string): GameState {
  const { captain, requests } = state.lobby;
  return {
    ...state,
    lobby: {
      ...leaveSquads(state.lobby, [heroId]),
      captain: captain.heroId === heroId ? { heroId: null, proven: false, wins: 0 } : captain,
      requests: requests.filter((r) => r.heroId !== heroId && !(r.kind === 'treino' && r.otherId === heroId)),
    },
  };
}

/** Devolve ao cofre o que o herói carregava. */
export const returnGear = (state: GameState, h: Hero): GameState => ({
  ...state,
  items: [...state.items, ...forgedOf(h)],
  relics: h.equipment.relic ? [...state.relics, h.equipment.relic] : state.relics,
});

/** O herói deixa o Lobby vivo, para sempre: não vai ao Memorial e o equipamento fica. */
export function leaveIsland(state: GameState, heroId: string): GameState {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h) return state;
  const s = vacatePosts(returnGear(state, h), heroId);
  return { ...s, heroes: s.heroes.filter((x) => x.id !== heroId) };
}
