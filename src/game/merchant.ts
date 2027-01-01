import type { GameState, LobbyRank } from '../types';
import { ITEMS, type ItemId } from '../data/items';
import { RANK_ORDER } from '../data/monuments';
import { addItems, spend } from './inventory';
import { addLog } from './jarvis';
import { rankAtLeast } from './lobby';
import { dayKey } from './missions';
import { hashString, mulberry32, shuffle } from './rng';

export interface Offer {
  id: string;
  item: ItemId;
  qty: number;
  gold: number;
}

const STOCK: { item: ItemId; qty: number; gold: number; rank: LobbyRank }[] = [
  { item: 'racao', qty: 8, gold: 120, rank: 'F' },
  { item: 'minerio_ferro', qty: 8, gold: 200, rank: 'F' },
  { item: 'pocao', qty: 2, gold: 250, rank: 'F' },
  { item: 'livro_habilidade', qty: 2, gold: 300, rank: 'F' },
  { item: 'elixir_sanidade', qty: 1, gold: 400, rank: 'F' },
  { item: 'madeira', qty: 10, gold: 150, rank: 'E' },
  { item: 'pergaminho', qty: 1, gold: 280, rank: 'E' },
  { item: 'minerio_cristal', qty: 6, gold: 350, rank: 'E' },
  { item: 'pedra_promocao', qty: 2, gold: 900, rank: 'C' },
  { item: 'minerio_mitico', qty: 1, gold: 4000, rank: 'S' },
];
export const OFFERS = 4;

/** O barco atraca um dia sim, outro não. */
export const boatIsIn = (day: string) => hashString(day) % 2 === 0;

/** Estoque do dia: o mesmo para o mesmo dia e patente. Patentes altas trazem mais itens pelo mesmo preço. */
export function merchantOffers(day: string, rank: LobbyRank): Offer[] {
  if (!boatIsIn(day)) return [];
  const rng = mulberry32(hashString(`${day}|barco`));
  const bonus = 1 + 0.15 * RANK_ORDER.indexOf(rank);
  return shuffle(rng, STOCK.filter((o) => rankAtLeast(rank, o.rank)))
    .slice(0, OFFERS)
    .map((o) => ({ id: `${day}:${o.item}`, item: o.item, qty: Math.max(o.qty, Math.floor(o.qty * bonus)), gold: o.gold }));
}

export const offerSold = (state: GameState, offer: Offer) => state.lobby.merchant.bought.includes(offer.id);

/** Compra com Ouro, uma vez por oferta. */
export function buyOffer(state: GameState, offerId: string, now = Date.now()): GameState {
  const day = dayKey(now);
  const offer = merchantOffers(day, state.lobby.rank).find((o) => o.id === offerId);
  if (!offer || offerSold(state, offer)) return state;
  const paid = spend(state, { gold: offer.gold });
  if (!paid) return state;
  const old = state.lobby.merchant.day === day ? state.lobby.merchant.bought : [];
  const s = addItems({ ...paid, lobby: { ...paid.lobby, merchant: { day, bought: [...old, offer.id] } } }, { [offer.item]: offer.qty });
  return addLog(s, `Barco Mercador: ${offer.qty} ${ITEMS[offer.item].name} por ${offer.gold} Ouro.`, 'success', now);
}
