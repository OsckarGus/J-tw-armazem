import type { GameState, HeroRequest } from '../types';
import { ITEMS, type ItemId } from '../data/items';
import { onIsland } from './availability';
import { itemCount, spend } from './inventory';
import { addLog } from './jarvis';
import { FAITH, addFaith } from './lobby';
import { LOYALTY, addLoyalty } from './loyalty';
import { dayKey } from './missions';
import { hashString, mulberry32, shuffle } from './rng';
import { affectSanity } from './sanity';

export const MAX_REQUESTS = 2;
export const REQUEST_SANITY = 10;
export const EXPIRED_SANITY = -3;
export const REST_MS = 2 * 3600_000;
const WISHES: ItemId[] = ['livro_habilidade', 'racao', 'pocao', 'pergaminho'];

/** Pedidos do dia (0 a 2): os mesmos para o mesmo dia e o mesmo Lobby. */
export function dailyRequests(state: GameState, day: string): HeroRequest[] {
  const rng = mulberry32(hashString(`${day}|pedidos|${state.createdAt}`));
  const n = Math.floor(rng() * (MAX_REQUESTS + 1));
  const people = shuffle(rng, onIsland(state).map((h) => h.id).sort());
  return people.slice(0, n).map((heroId, i): HeroRequest => {
    const base = { id: `${day}:${i}`, day, heroId, done: false };
    const kind = Math.floor(rng() * 3);
    const other = people.find((id) => id !== heroId);
    if (kind === 2 && other) return { ...base, kind: 'treino', otherId: other };
    if (kind === 1) return { ...base, kind: 'folga', freeSince: null };
    return { ...base, kind: 'item', item: WISHES[Math.floor(rng() * WISHES.length)] };
  });
}

export function requestText(state: GameState, r: HeroRequest): string {
  if (r.kind === 'item') return `Quero 1 ${ITEMS[r.item].name}.`;
  if (r.kind === 'folga') return 'Quero 2 h sem tarefa.';
  return `Quero treinar com ${state.heroes.find((h) => h.id === r.otherId)?.name ?? 'alguém'}.`;
}

function satisfy(state: GameState, r: HeroRequest, now: number): GameState {
  const s = { ...state, lobby: { ...state.lobby, requests: state.lobby.requests.map((x) => (x.id === r.id ? { ...x, done: true } : x)) } };
  const name = s.heroes.find((h) => h.id === r.heroId)?.name ?? '?';
  return addLog(affectSanity(addLoyalty(addFaith(s, FAITH.request), [r.heroId], LOYALTY.request), r.heroId, REQUEST_SANITY, now), `Pedido de ${name} atendido: +${FAITH.request} de Fé, +${REQUEST_SANITY} de sanidade.`, 'success', now);
}

/** Entrega o item pedido, direto da mochila. */
export function deliverRequest(state: GameState, id: string, now = Date.now()): GameState {
  const r = state.lobby.requests.find((x) => x.id === id);
  if (!r || r.done || r.kind !== 'item' || itemCount(state, r.item) < 1) return state;
  return satisfy(spend(state, { [r.item]: 1 })!, r, now);
}

/** Relógio dos pedidos: expira os de ontem, cria os de hoje e cumpre sozinho folga e treino. */
export function tickRequests(state: GameState, now: number): GameState {
  const today = dayKey(now);
  let s = state;
  if (s.lobby.requestsDay !== today) {
    for (const r of s.lobby.requests) {
      const h = s.heroes.find((x) => x.id === r.heroId);
      if (r.done || !h?.alive) continue;
      s = addLog(affectSanity(addLoyalty(s, [r.heroId], LOYALTY.forgotten), r.heroId, EXPIRED_SANITY, now), `O pedido de ${h.name} foi esquecido (${EXPIRED_SANITY} de sanidade).`, 'warn', now);
    }
    const requests = dailyRequests(s, today);
    s = { ...s, lobby: { ...s.lobby, requests, requestsDay: today } };
    for (const r of requests) s = addLog(s, `${s.heroes.find((h) => h.id === r.heroId)!.name}: “${requestText(s, r)}”`, 'info', now);
  }
  const home = new Map(onIsland(s).map((h) => [h.id, h]));
  for (const r of s.lobby.requests) {
    if (r.done || r.kind === 'item') continue;
    const h = home.get(r.heroId);
    if (r.kind === 'treino') {
      if (h?.task?.building === 'training' && home.get(r.otherId)?.task?.building === 'training') s = satisfy(s, r, now);
      continue;
    }
    const freeSince = !h || h.task ? null : (r.freeSince ?? now);
    if (freeSince !== null && now - freeSince >= REST_MS) s = satisfy(s, r, now);
    else if (freeSince !== r.freeSince) s = { ...s, lobby: { ...s.lobby, requests: s.lobby.requests.map((x) => (x.id === r.id ? { ...r, freeSince } : x)) } };
  }
  return s;
}
