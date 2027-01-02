import type { ItemQuality, Stats } from '../types';

/** Resultado de uma martelada do minigame de têmpera. */
export interface StrikeResult {
  hit: boolean;
  perfect: boolean;
}

export const STRIKES = 3;

/** Da pior para a melhor. */
export const QUALITIES: ItemQuality[] = ['comum', 'refinada', 'obra_prima', 'lendaria', 'mitica'];

export const QUALITY_NAME: Record<ItemQuality, string> = { comum: 'Comum', refinada: 'Refinada', obra_prima: 'Obra-Prima', lendaria: 'Lendária', mitica: 'Mítica' };
export const QUALITY_COLOR: Record<ItemQuality, string> = { comum: '#94a3b8', refinada: '#4ade80', obra_prima: '#c084fc', lendaria: '#fde047', mitica: '#f0abfc' };

export const QUALITY_MULT: Record<ItemQuality, number> = { comum: 1, refinada: 1.2, obra_prima: 1.45, lendaria: 1.75, mitica: 2.1 };

/** Atributos somados além do multiplicador (agilidade também dá crítico). */
export const QUALITY_EXTRA: Record<ItemQuality, Partial<Stats>> = {
  comum: {},
  refinada: {},
  obra_prima: { hp: 10 },
  lendaria: { hp: 25, agi: 3 },
  mitica: { hp: 40, agi: 5 },
};

export const qualityRank = (q: ItemQuality | undefined) => QUALITIES.indexOf(q ?? 'comum');

/** Nunca devolve Mítica: ela nasce só do batismo (`startForgeJob`).
 * `margin` (Proficiência do Mestre): 1 perdoa um erro; 2 também sobe um acerto a perfeito.
 * Dois terços de acertos: refinada · todos: obra-prima · todos perfeitos: lendária · menos que isso: comum. */
export function qualityFromStrikes(s: StrikeResult[], total = STRIKES, margin = 0): ItemQuality {
  const counted = s.slice(0, total);
  let hits = counted.filter((x) => x.hit).length;
  let perfects = counted.filter((x) => x.hit && x.perfect).length;
  if (margin >= 1 && hits < counted.length) hits++;
  if (margin >= 2 && perfects < hits) perfects++;
  if (hits * 3 < total * 2) return 'comum';
  if (hits < total) return 'refinada';
  return perfects === hits ? 'lendaria' : 'obra_prima';
}

export function applyQuality(bonus: Partial<Stats>, q: ItemQuality): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const k of Object.keys(bonus) as (keyof Stats)[]) out[k] = Math.round((bonus[k] ?? 0) * QUALITY_MULT[q]);
  for (const k of Object.keys(QUALITY_EXTRA[q]) as (keyof Stats)[]) out[k] = (out[k] ?? 0) + QUALITY_EXTRA[q][k]!;
  return out;
}

/** Capricho do Mestre: +1% por nível de Proficiência, com uma casa decimal. */
export function applyCraft(bonus: Partial<Stats>, level = 0): Partial<Stats> {
  if (!level) return bonus;
  return Object.fromEntries(Object.entries(bonus).map(([k, v]) => [k, Math.round(v * (1 + level / 100) * 10) / 10]));
}

/** Desfaz `applyQuality` (itens cuja receita não existe mais). */
export function stripQuality(bonus: Partial<Stats>, q: ItemQuality): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const k of Object.keys(bonus) as (keyof Stats)[]) {
    const v = Math.round(((bonus[k] ?? 0) - (QUALITY_EXTRA[q][k] ?? 0)) / QUALITY_MULT[q]);
    if (v > 0) out[k] = v;
  }
  return out;
}
