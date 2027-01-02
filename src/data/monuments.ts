import type { LobbyRank, MonumentId } from '../types';
import type { Cost } from '../game/inventory';

export interface MonumentDef {
  id: MonumentId;
  name: string;
  desc: string;
  cost: Cost;
}

/** Monumentos da praça (V7.0): cada um dá +5 de Fé, uma vez só. */
export const MONUMENTS: MonumentDef[] = [
  { id: 'estatua', name: 'Estátua do Mestre', desc: 'Ninguém viu o seu rosto. Esculpiram o que esperam de você.', cost: { gold: 800, minerio_ferro: 15 } },
  { id: 'obelisco', name: 'Obelisco dos Caídos', desc: 'Os nomes vão de baixo para cima. Ainda há espaço.', cost: { gold: 1200, minerio_ferro: 25 } },
  { id: 'chama', name: 'Chama Eterna', desc: 'Não esquenta nem queima. Só lembra.', cost: { gold: 1800, minerio_ferro: 15, minerio_cristal: 12 } },
  { id: 'jardim', name: 'Jardim da Memória', desc: 'Uma flor de cada mundo natal. Nenhuma deveria crescer aqui.', cost: { gold: 2600, minerio_cristal: 22 } },
  { id: 'arco', name: 'Arco da Vitória', desc: 'Só passa por baixo quem voltou.', cost: { gold: 3800, minerio_ferro: 50, minerio_cristal: 15 } },
  { id: 'sino', name: 'Sino da Vigília', desc: 'Toca sozinho quando alguém demora a voltar.', cost: { gold: 5500, minerio_ferro: 60, minerio_cristal: 30 } },
];
export const monumentById = (id: string) => MONUMENTS.find((m) => m.id === id);
/** Fé de cada monumento erguido. */
export const MONUMENT_FAITH = 5;

/** Patente do Lobby: pontos que a liberam e vagas de Monumento. */
export const LOBBY_RANKS: Record<LobbyRank, { min: number; slots: number; color: string }> = {
  F: { min: 0, slots: 1, color: '#94a3b8' },
  E: { min: 30, slots: 2, color: '#a8a29e' },
  D: { min: 80, slots: 3, color: '#22c55e' },
  C: { min: 150, slots: 4, color: '#38bdf8' },
  B: { min: 260, slots: 5, color: '#818cf8' },
  A: { min: 400, slots: 6, color: '#c084fc' },
  S: { min: 600, slots: 6, color: '#f59e0b' },
};
export const RANK_ORDER = Object.keys(LOBBY_RANKS) as LobbyRank[];
