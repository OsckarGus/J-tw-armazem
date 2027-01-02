import type { GameState, LobbyState } from '../types';
import { heldReason } from './availability';
import { addLog } from './jarvis';
import { cancelTask } from './simulation';

export type SquadNumber = 1 | 2 | 3;
export const SQUAD_NUMBERS: SquadNumber[] = [1, 2, 3];
export const SQUAD_MAX = 5;
export const SQUAD_INFO: Record<SquadNumber, { name: string; role: string; desc: string; color: string }> = {
  1: { name: '1º Esquadrão', role: 'Vanguarda', desc: 'A elite. Só eles entram na Mansão.', color: '#fbbf24' },
  2: { name: '2º Esquadrão', role: 'Apoio', desc: 'Segura o flanco nas Operações Divididas da Torre.', color: '#7dd3fc' },
  3: { name: '3º Esquadrão', role: 'Novatos', desc: 'Coleta e Masmorras, até ganhar corpo.', color: '#86efac' },
};
/** O 1º é o `squad` dos titulares da Mansão, desde a V8.0. */
const KEY = { 1: 'squad', 2: 'squad2', 3: 'squad3' } as const;

export const squadIds = (state: Pick<GameState, 'lobby'>, n: SquadNumber): string[] => state.lobby[KEY[n]] ?? [];
export const squadOf = (state: Pick<GameState, 'lobby'>, heroId: string): SquadNumber | null => SQUAD_NUMBERS.find((n) => squadIds(state, n).includes(heroId)) ?? null;

/** Tira estes heróis de todos os esquadrões, sem mexer em quem não está neles. */
export function leaveSquads(lobby: LobbyState, ids: string[]): LobbyState {
  let out = lobby;
  for (const n of SQUAD_NUMBERS) if (out[KEY[n]]?.some((id) => ids.includes(id))) out = { ...out, [KEY[n]]: out[KEY[n]]!.filter((id) => !ids.includes(id)) };
  return out;
}

export function moveError(state: GameState, heroId: string, to: SquadNumber): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return 'Só heróis vivos entram num esquadrão.';
  if (squadIds(state, to).includes(heroId)) return 'Já está neste esquadrão.';
  const held = heldReason(state, h);
  if (held) return `${h.name}: ${held}.`;
  return squadIds(state, to).length >= SQUAD_MAX ? `O ${SQUAD_INFO[to].name} já tem ${SQUAD_MAX} heróis.` : null;
}

/** Põe o herói num esquadrão (saindo do anterior) ou, com null, o deixa sem esquadrão. Quem deixa o 1º sai da Mansão. */
export function moveToSquad(state: GameState, heroId: string, to: SquadNumber | null, now = Date.now()): GameState {
  const from = squadOf(state, heroId);
  if (to ? moveError(state, heroId, to) : !from) return state;
  const lobby = leaveSquads(state.lobby, [heroId]);
  let s: GameState = { ...state, lobby: to ? { ...lobby, [KEY[to]]: [...(lobby[KEY[to]] ?? []), heroId] } : lobby };
  const h = state.heroes.find((x) => x.id === heroId);
  if (from === 1 && h?.task?.building === 'mansion') s = cancelTask(s, heroId);
  return to ? addLog(s, `${h!.name} agora é ${to === 1 ? 'titular' : 'membro'} do ${SQUAD_INFO[to].name}.`, 'info', now) : s;
}
