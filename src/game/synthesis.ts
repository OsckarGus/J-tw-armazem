import type { GameState, Hero, Rarity, Stats, TraitId } from '../types';
import { RARITY_INFO, TRAITS } from '../data/heroData';
import { SKILLS } from '../data/skills';
import { MAX_LEVEL_CAP } from './heroes';
import { addLog } from './jarvis';

export type SynthOp =
  | { kind: 'promote' }
  | { kind: 'limit' }
  | { kind: 'transfer'; skill?: string; trait?: TraitId; replace?: 0 | 1 };

export const MAX_FODDER = 5;
export const LIMIT_STEP = 5;
export const LIMIT_ESSENCE = 4;

/** Essência de um sacrifício: a raridade, +1 se for "repetido" (mesma classe do herói principal). */
export const essenceOf = (fodder: Hero, main: Hero) => fodder.rarity + (fodder.heroClass === main.heroClass ? 1 : 0);
export const totalEssence = (fodder: Hero[], main: Hero) => fodder.reduce((s, f) => s + essenceOf(f, main), 0);

export function opCost(op: SynthOp, main: Hero): { essence: number; gold: number; fodder?: number } {
  switch (op.kind) {
    case 'promote':
      return { essence: 3 * main.rarity, gold: 300 * main.rarity };
    case 'limit':
      return { essence: LIMIT_ESSENCE, gold: 200 };
    case 'transfer':
      return { essence: 0, gold: 400, fodder: 1 };
  }
}

/** Valida a síntese. Retorna o motivo do bloqueio ou null se pode prosseguir. */
export function synthError(state: GameState, mainId: string, fodderIds: string[], op: SynthOp): string | null {
  const away = new Set(state.expedition?.heroIds ?? []);
  const main = state.heroes.find((h) => h.id === mainId);
  if (!main || !main.alive) return 'Escolha um herói principal vivo.';
  if (away.has(mainId)) return 'O herói principal está na Torre.';
  const fodder = fodderIds.map((id) => state.heroes.find((h) => h.id === id));
  if (!fodder.length) return 'Escolha ao menos um herói para sacrificar.';
  if (fodder.length > MAX_FODDER) return `No máximo ${MAX_FODDER} sacrifícios por ritual.`;
  if (fodder.some((f) => !f || !f.alive || f.id === mainId || away.has(f.id))) return 'Sacrifícios precisam estar vivos e na ilha.';
  const cost = opCost(op, main);
  if (cost.fodder && fodder.length !== cost.fodder) return 'A transferência usa exatamente 1 herói.';
  if (state.currency.gold < cost.gold) return `Ouro insuficiente (${cost.gold}).`;
  if (totalEssence(fodder as Hero[], main) < cost.essence) return `Essência insuficiente: precisa de ${cost.essence}.`;
  if (op.kind === 'promote' && main.rarity >= 5) return 'Já está em 5★.';
  if (op.kind === 'limit' && main.levelCap >= MAX_LEVEL_CAP) return `Nível máximo já é ${MAX_LEVEL_CAP}.`;
  if (op.kind === 'transfer') {
    const f = fodder[0]!;
    if (op.skill) {
      if (!f.skills.includes(op.skill)) return 'O sacrifício não conhece essa habilidade.';
      if (main.skills.includes(op.skill)) return 'O herói já conhece essa habilidade.';
    } else if (op.trait) {
      if (!f.traits.includes(op.trait)) return 'O sacrifício não tem esse traço.';
      if (main.traits.includes(op.trait)) return 'O herói já tem esse traço.';
      if (op.replace === undefined) return 'Escolha qual traço substituir.';
    } else return 'Escolha uma habilidade ou um traço.';
  }
  return null;
}

function promote(main: Hero): Hero {
  const to = (main.rarity + 1) as Rarity;
  const k = RARITY_INFO[to].mult / RARITY_INFO[main.rarity].mult;
  const stats = Object.fromEntries(Object.entries(main.stats).map(([s, v]) => [s, v * k])) as unknown as Stats;
  return { ...main, rarity: to, stats, levelCap: Math.min(MAX_LEVEL_CAP, main.levelCap + 5) };
}

/** Executa o ritual: consome os sacrifícios, cobra o Ouro e aplica o efeito no herói principal. */
export function synthesize(state: GameState, mainId: string, fodderIds: string[], op: SynthOp, now = Date.now()): GameState {
  if (synthError(state, mainId, fodderIds, op)) return state;
  const main = state.heroes.find((h) => h.id === mainId)!;
  const fodder = state.heroes.filter((h) => fodderIds.includes(h.id));
  const cost = opCost(op, main);
  const essence = totalEssence(fodder, main);

  let next: Hero = main;
  let what = '';
  if (op.kind === 'promote') {
    next = promote(main);
    what = `subiu para ${next.rarity}★`;
  } else if (op.kind === 'limit') {
    const steps = Math.floor(essence / LIMIT_ESSENCE);
    next = { ...main, levelCap: Math.min(MAX_LEVEL_CAP, main.levelCap + LIMIT_STEP * steps) };
    what = `teve o nível máximo elevado para ${next.levelCap}`;
  } else if (op.skill) {
    next = { ...main, skills: [...main.skills, op.skill] };
    what = `aprendeu ${SKILLS[op.skill]?.name ?? op.skill}`;
  } else if (op.trait) {
    const traits = [...main.traits] as [TraitId, TraitId];
    const old = traits[op.replace!];
    traits[op.replace!] = op.trait;
    next = { ...main, traits };
    what = `trocou ${TRAITS[old].name} por ${TRAITS[op.trait].name}`;
  }

  // Equipamentos forjados e relíquias dos sacrificados voltam para o cofre.
  const items = [...state.items, ...fodder.flatMap((f) => [f.equipment.weapon, f.equipment.armor].filter((i) => i.id))];
  const relics = [...state.relics, ...fodder.flatMap((f) => (f.equipment.relic ? [f.equipment.relic] : []))];
  const gone = new Set(fodderIds);
  let s: GameState = {
    ...state,
    currency: { ...state.currency, gold: state.currency.gold - cost.gold },
    heroes: state.heroes.filter((h) => !gone.has(h.id)).map((h) => (h.id === mainId ? next : h)),
    items,
    relics,
  };
  s = addLog(s, `Ritual de Síntese: ${fodder.map((f) => f.name).join(', ')} se fundiu(ram) em ${main.name}, que ${what}.`, 'success', now);
  return s;
}
