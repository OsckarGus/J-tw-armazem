import type { GameState, Hero, Stats, TraitId } from '../types';
import { TRAITS } from '../data/heroData';
import { SKILLS } from '../data/skills';
import { spend } from './inventory';
import { addLog } from './jarvis';
import { SANITY, affectSanity } from './sanity';
import { awayText, isAway } from './availability';

/** Câmara de Síntese (V6.0): as duas operações sacrificam heróis. Promover fica em `promotion.ts`. */
export type SynthOp = { kind: 'transfer'; skill?: string; trait?: TraitId; replace?: 0 | 1 } | { kind: 'infuse' };

export const MAX_FODDER = 5;
/** Doadores que um herói pode absorver na vida toda. */
export const MAX_INFUSIONS = 10;
/** Parte dos atributos base que cada doador passa, por estrela dele. */
export const INFUSE_SHARE = 0.02;

export const opCost = (op: SynthOp, main: Hero, donors = 1): { gold: number } => ({ gold: op.kind === 'infuse' ? 200 * donors : 300 + 100 * main.rarity });

/** Atributos que os doadores passam ao receptor. */
export function infusionGain(donors: Hero[]): Stats {
  const sum: Stats = { hp: 0, atk: 0, def: 0, agi: 0, int: 0 };
  for (const d of donors) for (const k of Object.keys(sum) as (keyof Stats)[]) sum[k] += d.stats[k] * INFUSE_SHARE * d.rarity;
  return sum;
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
  if ([main, ...fodder].some((h) => h && state.lobby.trial?.heroId === h.id)) return 'Quem espera julgamento não entra em ritual.';
  if (fodder.length > MAX_FODDER) return `No máximo ${MAX_FODDER} sacrifícios por ritual.`;
  if (fodder.some((f) => !f || !f.alive || f.id === mainId || isAway(state, f.id))) return 'Sacrifícios precisam estar vivos e no Lobby.';
  const list = fodder as Hero[];
  const cost = opCost(op, main, list.length);
  if (state.currency.gold < cost.gold) return `Ouro insuficiente (${cost.gold}).`;

  if (op.kind === 'infuse') {
    if (!list.length) return 'Escolha pelo menos 1 doador.';
    const left = MAX_INFUSIONS - main.infusions;
    if (list.length > left) return left ? `${main.name} só aguenta mais ${left} infusão(ões).` : `${main.name} já recebeu ${MAX_INFUSIONS} infusões.`;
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

/**
 * Executa o ritual. `roll` (0–1) decide a transferência; a UI sorteia e passa,
 * para que o reducer continue puro e testável.
 */
export function synthesize(state: GameState, mainId: string, fodderIds: string[], op: SynthOp, now = Date.now(), roll = 0): GameState {
  if (synthError(state, mainId, fodderIds, op)) return state;
  const main = state.heroes.find((h) => h.id === mainId)!;
  const fodder = state.heroes.filter((h) => fodderIds.includes(h.id));
  const cost = opCost(op, main, fodder.length);
  let next: Hero = main;
  let text = '';
  let tone: 'success' | 'warn' = 'success';

  if (op.kind === 'infuse') {
    const gain = infusionGain(fodder);
    const stats = { ...main.stats };
    for (const k of Object.keys(gain) as (keyof Stats)[]) stats[k] += gain[k];
    next = { ...main, stats, infusions: main.infusions + fodder.length };
    text = `${main.name} absorveu a força de ${fodder.map((f) => f.name).join(', ')} (infusões: ${next.infusions}/${MAX_INFUSIONS}).`;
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
    ...spend(state, cost)!,
    heroes: state.heroes.filter((h) => !gone.has(h.id)).map((h) => (h.id === mainId ? next : h)),
    items,
    relics,
  };
  s = addLog(s, `Ritual de Síntese: ${text}`, tone, now);
  return affectSanity(s, mainId, SANITY.synthesisMain, now);
}
