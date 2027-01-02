import type { BattleReport, EquipItem, GameState, Hero, ItemQuality } from '../types';
import { awayText } from './availability';
import { spend, type ItemBag } from './inventory';
import { addLog } from './jarvis';
import { itemName } from './mythic';
import { buildingLevel } from './simulation';

/** Durabilidade máxima pela qualidade (V9.0). Arma inicial não tem `quality`. */
export const DURABILITY: Record<ItemQuality | 'inicial', number> = { inicial: 40, comum: 60, refinada: 80, obra_prima: 100, lendaria: 130, mitica: 180 };
/** Desgaste por golpe. O aço melhor também gasta mais devagar; calibrado em `v90.wear.test.ts`. */
export const WEAR = {
  armored: 2, soft: 1, ranged: 0.5, heavy: 5, heavyHit: 0.1,
  quality: { inicial: 2.5, comum: 1.4, refinada: 0.85, obra_prima: 0.55, lendaria: 0.4, mitica: 0.23 } as Record<ItemQuality | 'inicial', number>,
};
/** Abaixo disto a barra fica vermelha. */
export const WORN = 0.25;

const gradeOf = (i: EquipItem) => i.quality ?? (i.id ? 'comum' : 'inicial');
export const maxDurability = (i: EquipItem) => DURABILITY[gradeOf(i)];
export const wearRate = (i: EquipItem) => WEAR.quality[gradeOf(i)];
/** Ausente = cheia. */
export const durabilityOf = (i: EquipItem) => Math.min(i.durability ?? Infinity, maxDurability(i));
export const isBroken = (i: EquipItem) => i.durability !== undefined && i.durability <= 0;

export function withDurability(item: EquipItem, left: number): EquipItem {
  const { durability: _, ...rest } = item;
  return left >= maxDurability(item) ? rest : { ...rest, durability: Math.max(0, Math.round(left * 10) / 10) };
}

// ------------------------------------------------------------------ onde a peça está

export type GearSlot = 'weapon' | 'armor' | 'spare';
export type GearRef = { heroId: string; slot: GearSlot } | { itemId: string };

const SLOTS: GearSlot[] = ['weapon', 'armor', 'spare'];
export const pieceOf = (h: Hero, slot: GearSlot): EquipItem | undefined => (slot === 'spare' ? h.spare : h.equipment[slot]);
export const setPiece = (h: Hero, slot: GearSlot, item: EquipItem): Hero => (slot === 'spare' ? { ...h, spare: item } : { ...h, equipment: { ...h.equipment, [slot]: item } });

/** Acha a peça no baú ou com um herói vivo. */
export function findGear(state: GameState, ref: GearRef): { item: EquipItem; hero: Hero | null; slot?: GearSlot } | null {
  if ('itemId' in ref) {
    const item = state.items.find((i) => i.id === ref.itemId);
    if (item) return { item, hero: null };
  }
  for (const hero of state.heroes) {
    if (!hero.alive || ('heroId' in ref && hero.id !== ref.heroId)) continue;
    const slot = 'heroId' in ref ? ref.slot : SLOTS.find((s) => pieceOf(hero, s)?.id === ref.itemId);
    const item = slot && pieceOf(hero, slot);
    if (item) return { item, hero, slot };
  }
  return null;
}

// ------------------------------------------------------------------ reparo

/** Consertar a peça inteira, do zero. */
const FULL_REPAIR: Record<ItemQuality | 'inicial', { gold: number; iron: number; crystal?: number }> = {
  inicial: { gold: 40, iron: 1 }, comum: { gold: 100, iron: 2 }, refinada: { gold: 180, iron: 3 }, obra_prima: { gold: 300, iron: 5 },
  lendaria: { gold: 500, iron: 7 }, mitica: { gold: 900, iron: 10, crystal: 3 },
};
/** Cada nível da Oficina acima do primeiro barateia o conserto. */
export const FORGE_DISCOUNT = 0.06;
export const TONIC_SHARE = 0.5;

export function repairCost(state: GameState, item: EquipItem): ItemBag & { gold: number } {
  const full = FULL_REPAIR[gradeOf(item)];
  const k = (1 - durabilityOf(item) / maxDurability(item)) * (1 - FORGE_DISCOUNT * Math.max(0, buildingLevel(state, 'forge') - 1));
  return { gold: Math.ceil(full.gold * k), minerio_ferro: Math.ceil(full.iron * k), ...(full.crystal ? { minerio_cristal: Math.ceil(full.crystal * k) } : {}) };
}

export function repairError(state: GameState, ref: GearRef, tonic = false): string | null {
  const found = findGear(state, ref);
  if (!found) return 'Peça não encontrada.';
  if (durabilityOf(found.item) >= maxDurability(found.item)) return 'Está como nova.';
  const away = found.hero && awayText(state, found.hero);
  if (away) return away;
  if (tonic) return spend(state, { tonico_reparo: 1 }) ? null : 'Falta Tônico de Reparo.';
  return spend(state, repairCost(state, found.item)) ? null : 'Faltam Ouro ou minério.';
}

/** Conserto na Oficina, na hora. Com o Tônico, devolve metade da durabilidade. */
export function repairItem(state: GameState, ref: GearRef, tonic = false, now = Date.now()): GameState {
  if (repairError(state, ref, tonic)) return state;
  const { item, hero, slot } = findGear(state, ref)!;
  const max = maxDurability(item);
  const fixed = withDurability(item, tonic ? durabilityOf(item) + max * TONIC_SHARE : max);
  const paid = spend(state, tonic ? { tonico_reparo: 1 } : repairCost(state, item))!;
  const s = hero
    ? { ...paid, heroes: paid.heroes.map((h) => (h.id === hero.id ? setPiece(h, slot!, fixed) : h)) }
    : { ...paid, items: paid.items.map((i) => (i.id === item.id ? fixed : i)) };
  return addLog(s, `${itemName(item)}${hero ? `, de ${hero.name},` : ''} ${tonic ? 'recebeu um Tônico de Reparo' : 'foi consertada na Oficina'} (${Math.ceil(durabilityOf(fixed))}/${max}).`, 'success', now);
}

// ------------------------------------------------------------------ depois da luta

/** Grava nas peças o que sobrou delas. Devolve também os avisos do que quebrou. */
export function applyGear(state: GameState, gear: BattleReport['gear'] | undefined): { state: GameState; broken: string[] } {
  const broken: string[] = [];
  if (!gear || !Object.keys(gear).length) return { state, broken };
  const heroes = state.heroes.map((h) => {
    let next = h;
    for (const slot of SLOTS) {
      const left = gear[h.id]?.[slot];
      const item = pieceOf(h, slot);
      if (left === undefined || !item) continue;
      next = setPiece(next, slot, withDurability(item, left));
      if (left <= 0 && !isBroken(item)) broken.push(`${itemName(item)}, de ${h.name}`);
    }
    return next;
  });
  return { state: { ...state, heroes }, broken };
}
