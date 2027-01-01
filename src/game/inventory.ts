import type { GameState, Rewards } from '../types';
import { ITEMS, ITEM_ORDER, type ItemId } from '../data/items';

export type ItemBag = Partial<Record<ItemId, number>>;
/** Preço em itens e moedas. */
export type Cost = ItemBag & { gold?: number; gems?: number };

/** Itens da V6.0. Os que chegaram depois só entram na mochila quando o primeiro aparece (ler por `itemCount`). */
const BASE_ITEMS: ItemId[] = ['pedra_promocao', 'livro_habilidade', 'racao', 'pocao', 'pergaminho', 'minerio_ferro', 'minerio_cristal'];
export const emptyInventory = () => Object.fromEntries(BASE_ITEMS.map((id) => [id, 0])) as GameState['inventory'];

export const itemCount = (state: GameState, id: ItemId) => state.inventory[id] ?? 0;

/** Entradas com quantidade, na ordem de exibição. */
export const bagEntries = (bag: ItemBag) => ITEM_ORDER.filter((id) => (bag[id] ?? 0) > 0).map((id) => [id, bag[id]!] as const);

export function addItems(state: GameState, bag: ItemBag): GameState {
  const list = bagEntries(bag);
  if (!list.length) return state;
  const inventory = { ...state.inventory };
  for (const [id, n] of list) inventory[id] = (inventory[id] ?? 0) + n;
  return { ...state, inventory };
}

/** Soma Ouro, Gemas e itens de uma recompensa (o XP é dos heróis e fica com quem chama). */
export function addRewards(state: GameState, r: Pick<Rewards, 'gold' | 'items'> & { gems?: number }): GameState {
  const s = { ...state, currency: { gold: state.currency.gold + r.gold, gems: state.currency.gems + (r.gems ?? 0) } };
  return addItems(s, r.items);
}

export const scaleBag = (bag: ItemBag, k: number): ItemBag => Object.fromEntries(bagEntries(bag).map(([id, n]) => [id, Math.round(n * k)]));
export const scaleRewards = (r: Rewards, k: number): Rewards =>
  ({ gold: Math.round(r.gold * k), gems: Math.round(r.gems * k), xp: Math.round(r.xp * k), items: scaleBag(r.items, k) });

export function canSpend(state: GameState, cost: Cost): boolean {
  const { gold = 0, gems = 0, ...bag } = cost;
  return state.currency.gold >= gold && state.currency.gems >= gems && bagEntries(bag).every(([id, n]) => itemCount(state, id) >= n);
}

/** Paga o preço, ou devolve null (sem mudar nada) se faltar alguma coisa. */
export function spend(state: GameState, cost: Cost): GameState | null {
  if (!canSpend(state, cost)) return null;
  const { gold = 0, gems = 0, ...bag } = cost;
  const inventory = { ...state.inventory };
  for (const [id, n] of bagEntries(bag)) inventory[id] = (inventory[id] ?? 0) - n;
  return { ...state, currency: { gold: state.currency.gold - gold, gems: state.currency.gems - gems }, inventory };
}

/** "+3 Minério de Ferro, +1 Poção de Cura" */
export const bagText = (bag: ItemBag) => bagEntries(bag).map(([id, n]) => `+${n} ${ITEMS[id].name}`).join(', ');

/** Recursos soltos dos saves até a v6 viram itens do inventário, nas mesmas quantidades. */
export function legacyRewardsToItems(old: Record<string, unknown> | undefined): ItemBag {
  const n = (k: string) => (typeof old?.[k] === 'number' ? (old[k] as number) : 0);
  return {
    pedra_promocao: n('essence'), livro_habilidade: n('tomes'), racao: n('ingredients'),
    minerio_ferro: n('ferro'), minerio_cristal: n('cristal'),
  };
}
