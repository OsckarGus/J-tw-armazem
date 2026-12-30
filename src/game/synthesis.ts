import type { GameState, Hero, Rarity, Stats, TraitId } from '../types';
import { addFeat } from './feats';
import { MAX_RARITY, RARITY_INFO, TRAITS } from '../data/heroData';
import { SKILLS } from '../data/skills';
import { baseLevelCap } from './heroes';
import { itemCount, spend } from './inventory';
import { addLog } from './jarvis';
import { awayText, isAway } from './availability';

/** V3.0: duas operações. Promover estrela (no nível máximo) e Transferir (com chance). */
export type SynthOp = { kind: 'promote' } | { kind: 'transfer'; skill?: string; trait?: TraitId; replace?: 0 | 1 };

export const MAX_FODDER = 5;

/** Essência necessária para subir da estrela atual para a próxima. */
export const PROMOTE_ESSENCE: Record<number, number> = { 1: 2, 2: 4, 3: 6, 4: 9, 5: 14, 6: 20 };
export const promoteGold = (rarity: number) => Math.round(400 * Math.pow(rarity, 1.5));

/** Essência de um sacrifício: a raridade, +1 se for "repetido" (mesma classe do principal). */
export const essenceOf = (fodder: Hero, main: Hero) => fodder.rarity + (fodder.heroClass === main.heroClass ? 1 : 0);
export const totalEssence = (fodder: Hero[], main: Hero) => fodder.reduce((s, f) => s + essenceOf(f, main), 0);

export function opCost(op: SynthOp, main: Hero): { essence: number; gold: number; fodder?: number } {
  return op.kind === 'promote'
    ? { essence: PROMOTE_ESSENCE[main.rarity] ?? Infinity, gold: promoteGold(main.rarity) }
    : { essence: 0, gold: 300 + 100 * main.rarity, fodder: 1 };
}

/** Quanto da Essência de Estrela (moeda) será usada para completar o custo. */
export function essenceFromBank(state: GameState, main: Hero, fodder: Hero[]): number {
  const need = Math.max(0, (PROMOTE_ESSENCE[main.rarity] ?? 0) - totalEssence(fodder, main));
  return Math.min(need, itemCount(state, 'pedra_promocao'));
}

/** Chance de sucesso da transferência (%). Doadores de mais estrelas e da mesma classe transferem melhor. */
export function transferChance(main: Hero, donor: Hero, op: SynthOp): number {
  if (op.kind !== 'transfer') return 100;
  let c = 35 + 12 * donor.rarity + (donor.heroClass === main.heroClass ? 10 : 0);
  if (op.skill && SKILLS[op.skill]?.study !== undefined) c += 10; // magias da Biblioteca são mais fáceis de ensinar
  if (op.trait) c -= 10;
  c -= Math.max(0, main.rarity - donor.rarity) * 5;
  return Math.max(10, Math.min(95, c));
}

export function synthError(state: GameState, mainId: string, fodderIds: string[], op: SynthOp): string | null {
  const main = state.heroes.find((h) => h.id === mainId);
  if (!main || !main.alive) return 'Escolha um herói principal vivo.';
  if (isAway(state, mainId)) return awayText(state, main);
  const fodder = fodderIds.map((id) => state.heroes.find((h) => h.id === id));
  if (fodder.length > MAX_FODDER) return `No máximo ${MAX_FODDER} sacrifícios por ritual.`;
  if (fodder.some((f) => !f || !f.alive || f.id === mainId || isAway(state, f.id))) return 'Sacrifícios precisam estar vivos e na ilha.';
  const list = fodder as Hero[];
  const cost = opCost(op, main);
  if (state.currency.gold < cost.gold) return `Ouro insuficiente (${cost.gold}).`;

  if (op.kind === 'promote') {
    if (main.rarity >= MAX_RARITY) return `Já está em ${MAX_RARITY}★.`;
    const cap = baseLevelCap(main.rarity);
    if (main.level < cap) return `${main.name} precisa chegar ao Nv.${cap} (máximo de ${main.rarity}★) antes de promover.`;
    if (totalEssence(list, main) + itemCount(state, 'pedra_promocao') < cost.essence) return `Pedras de Promoção insuficientes: precisa de ${cost.essence}.`;
    return null;
  }
  if (list.length !== 1) return 'A transferência usa exatamente 1 herói doador.';
  const f = list[0];
  if (op.skill) {
    if (!f.skills.includes(op.skill)) return 'O doador não conhece essa habilidade.';
    if (main.skills.includes(op.skill)) return 'O receptor já conhece essa habilidade.';
  } else if (op.trait) {
    if (!f.traits.includes(op.trait)) return 'O doador não tem esse traço.';
    if (main.traits.includes(op.trait)) return 'O receptor já tem esse traço.';
    if (op.replace === undefined) return 'Escolha qual traço substituir.';
  } else return 'Escolha uma habilidade ou um traço.';
  return null;
}

function promote(main: Hero): Hero {
  const to = (main.rarity + 1) as Rarity;
  const k = RARITY_INFO[to].mult / RARITY_INFO[main.rarity].mult;
  const stats = Object.fromEntries(Object.entries(main.stats).map(([s, v]) => [s, v * k])) as unknown as Stats;
  return { ...main, rarity: to, stats, levelCap: Math.max(main.levelCap, baseLevelCap(to)) };
}

/**
 * Executa o ritual. `roll` (0–1) decide a transferência; a UI sorteia e passa,
 * para que o reducer continue puro e testável.
 */
export function synthesize(state: GameState, mainId: string, fodderIds: string[], op: SynthOp, now = Date.now(), roll = 0): GameState {
  if (synthError(state, mainId, fodderIds, op)) return state;
  const main = state.heroes.find((h) => h.id === mainId)!;
  const fodder = state.heroes.filter((h) => fodderIds.includes(h.id));
  const cost = opCost(op, main);
  let bank = 0;
  let next: Hero = main;
  let text = '';
  let tone: 'success' | 'warn' = 'success';

  if (op.kind === 'promote') {
    bank = essenceFromBank(state, main, fodder);
    next = promote(main);
    next = addFeat(next, { at: now, kind: 'promovido', text: `Ascendeu para ${next.rarity}★.` });
    text = `${main.name} ascendeu para ${next.rarity}★ ${RARITY_INFO[next.rarity].label}! Novo nível máximo: ${next.levelCap}.`;
  } else {
    const chance = transferChance(main, fodder[0], op);
    if (roll * 100 >= chance) {
      text = `A transferência de ${fodder[0].name} para ${main.name} falhou (${chance}% de chance). O doador se perdeu no ritual.`;
      tone = 'warn';
    } else if (op.skill) {
      next = { ...main, skills: [...main.skills, op.skill] };
      text = `${main.name} aprendeu ${SKILLS[op.skill]?.name ?? op.skill} com ${fodder[0].name}.`;
    } else if (op.trait) {
      const traits = [...main.traits] as [TraitId, TraitId];
      const old = traits[op.replace!];
      traits[op.replace!] = op.trait;
      next = { ...main, traits };
      text = `${main.name} trocou ${TRAITS[old].name} por ${TRAITS[op.trait].name}.`;
    }
  }

  const items = [...state.items, ...fodder.flatMap((f) => [f.equipment.weapon, f.equipment.armor].filter((i) => i.id))];
  const relics = [...state.relics, ...fodder.flatMap((f) => (f.equipment.relic ? [f.equipment.relic] : []))];
  const gone = new Set(fodderIds);
  let s: GameState = {
    ...spend(state, { gold: cost.gold, pedra_promocao: bank })!,
    heroes: state.heroes.filter((h) => !gone.has(h.id)).map((h) => (h.id === mainId ? next : h)),
    items,
    relics,
  };
  s = addLog(s, `Ritual de Síntese: ${text}`, tone, now);
  return s;
}
