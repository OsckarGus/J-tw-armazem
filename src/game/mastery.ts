import type { GameState } from '../types';
import { addLog } from './jarvis';

export type MasteryId = 'treino' | 'estudo' | 'vigor' | 'banquete' | 'forja' | 'fortificacoes' | 'comando' | 'tatica';

export interface MasteryNode {
  id: MasteryId;
  name: string;
  branch: 'Lobby' | 'Ofícios' | 'Comando';
  desc: (rank: number) => string;
  maxRank: number;
  perRank: number;
  requires?: { id: MasteryId; rank: number };
}

export const MASTERY: MasteryNode[] = [
  { id: 'treino', name: 'Treino Intenso', branch: 'Lobby', maxRank: 3, perRank: 0.1, desc: (r) => `+${r * 10}% ganhos no Centro de Treino` },
  { id: 'estudo', name: 'Biblioteca Arcana', branch: 'Lobby', maxRank: 3, perRank: 0.1, requires: { id: 'treino', rank: 2 }, desc: (r) => `+${r * 10}% ganhos na Biblioteca` },
  { id: 'vigor', name: 'Vigor do Lobby', branch: 'Lobby', maxRank: 3, perRank: 0.15, requires: { id: 'estudo', rank: 1 }, desc: (r) => `+${r * 15}% recuperação de energia` },
  { id: 'banquete', name: 'Banquete', branch: 'Ofícios', maxRank: 3, perRank: 0.15, desc: (r) => `+${r * 15}% efeito das refeições` },
  { id: 'forja', name: 'Forja Rápida', branch: 'Ofícios', maxRank: 3, perRank: 0.15, requires: { id: 'banquete', rank: 2 }, desc: (r) => `+${r * 15}% velocidade da Oficina` },
  { id: 'fortificacoes', name: 'Saqueador', branch: 'Ofícios', maxRank: 3, perRank: 0.2, requires: { id: 'forja', rank: 1 }, desc: (r) => `+${r * 20}% itens nas Masmorras Diárias` },
  { id: 'comando', name: 'Comando', branch: 'Comando', maxRank: 2, perRank: 2, desc: (r) => `+${r * 2} Energia do Mestre máxima` },
  { id: 'tatica', name: 'Tática', branch: 'Comando', maxRank: 2, perRank: 1, requires: { id: 'comando', rank: 1 }, desc: (r) => `−${r} s de recarga nas Ordens do Mestre` },
];

export const RESPEC_GOLD = 500;

export const masteryRank = (state: GameState, id: MasteryId) => state.master.mastery[id] ?? 0;
/** Valor acumulado do nó (ex.: 0,2 = +20%). */
export const masteryBonus = (state: GameState, id: MasteryId) => masteryRank(state, id) * (MASTERY.find((n) => n.id === id)?.perRank ?? 0);

/** 1 ponto por nível do Mestre acima do 1. */
export const masteryPoints = (state: GameState) => {
  const spent = Object.values(state.master.mastery).reduce<number>((a, b) => a + (b ?? 0), 0);
  return Math.max(0, state.master.level - 1 - spent);
};

export function masteryError(state: GameState, id: MasteryId): string | null {
  const n = MASTERY.find((x) => x.id === id);
  if (!n) return 'Nó desconhecido.';
  if (masteryRank(state, id) >= n.maxRank) return 'Nível máximo.';
  if (masteryPoints(state) < 1) return 'Sem pontos. Suba o nível do Mestre cumprindo missões.';
  if (n.requires && masteryRank(state, n.requires.id) < n.requires.rank) {
    const req = MASTERY.find((x) => x.id === n.requires!.id)!;
    return `Requer ${req.name} nível ${n.requires.rank}.`;
  }
  return null;
}

export function investMastery(state: GameState, id: MasteryId, now = Date.now()): GameState {
  if (masteryError(state, id)) return state;
  const rank = masteryRank(state, id) + 1;
  const n = MASTERY.find((x) => x.id === id)!;
  const s = { ...state, master: { ...state.master, mastery: { ...state.master.mastery, [id]: rank } } };
  return addLog(s, `Maestria: ${n.name} nível ${rank} (${n.desc(rank)}).`, 'success', now);
}

export function respecMastery(state: GameState, now = Date.now()): GameState {
  if (state.currency.gold < RESPEC_GOLD || !Object.keys(state.master.mastery).length) return state;
  const s = { ...state, currency: { ...state.currency, gold: state.currency.gold - RESPEC_GOLD }, master: { ...state.master, mastery: {} } };
  return addLog(s, 'Árvore de Maestria redistribuída. Pontos devolvidos.', 'info', now);
}
