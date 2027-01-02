import type { Hero, HeroClass } from '../../types';
import { WEAPONS } from '../../data/heroData';

/** Cores da arma inicial: lâmina, sombra, guarda e cabo. */
export interface ArmColors { w: string; v: string; g: string; k: string }

const TIERS: ArmColors[] = [
  { w: '#a0633a', v: '#6b3a1f', g: '#4b3621', k: '#3f2c1c' },
  { w: '#b6bec9', v: '#7b8594', g: '#6b7280', k: '#6b4423' },
  { w: '#e5edf7', v: '#94a3b8', g: '#fbbf24', k: '#7c2d12' },
  { w: '#c7d2fe', v: '#6366f1', g: '#22d3ee', k: '#312e81' },
  { w: '#fde68a', v: '#f59e0b', g: '#fff7cc', k: '#92400e' },
  { w: '#f87171', v: '#991b1b', g: '#fecaca', k: '#2a1216' },
  { w: '#f5d0fe', v: '#67e8f9', g: '#fde047', k: '#a78bfa' },
];
const SPECIAL: Partial<Record<HeroClass, Record<number, ArmColors>>> = {
  arqueiro: { 0: { w: '#84a84a', v: '#4d6b25', g: '#84a84a', k: '#6b4a2b' }, 1: { w: '#a9743f', v: '#6b4423', g: '#d6b98c', k: '#8b5a2b' }, 2: { w: '#c89058', v: '#7c4a21', g: '#cbd5e1', k: '#5b2f17' }, 3: { w: '#bbf7d0', v: '#16a34a', g: '#fbbf24', k: '#3f7d4f' }, 4: { w: '#bae6fd', v: '#0ea5e9', g: '#fde047', k: '#1e3a8a' } },
  mago: { 0: { w: '#8b6a48', v: '#5b4028', g: '#5b4028', k: '#6b4a2b' }, 1: { w: '#65a30d', v: '#3f6212', g: '#a9743f', k: '#8f6032' }, 2: { w: '#a5f3fc', v: '#0891b2', g: '#cbd5e1', k: '#64748b' }, 3: { w: '#ddd6fe', v: '#7c3aed', g: '#fbbf24', k: '#3b2f6b' }, 4: { w: '#1e1033', v: '#7e22ce', g: '#c084fc', k: '#2e1065' } },
  escudeiro: { 0: { w: '#a9743f', v: '#6b4423', g: '#4b3621', k: '#6b4423' }, 1: { w: '#d99a5b', v: '#8f5524', g: '#f3c98b', k: '#7c2d12' } },
  assassino: { 0: { w: '#8f9299', v: '#5a5d66', g: '#4b3621', k: '#3f2c1c' }, 2: { w: '#a78bfa', v: '#4c1d95', g: '#1e1b2e', k: '#1e1b2e' }, 3: { w: '#d9f99d', v: '#4d7c0f', g: '#365314', k: '#1a2e05' }, 4: { w: '#fdba74', v: '#1c1917', g: '#f97316', k: '#1c1917' } },
};
export const armColors = (cls: HeroClass, tier: number) => SPECIAL[cls]?.[tier] ?? TIERS[tier] ?? TIERS[1];

/** Estrelas (0 a 6) da arma inicial pelo nome. Arma forjada não tem. */
export function startTier(h: Pick<Hero, 'heroClass' | 'equipment'>): number | undefined {
  const i = h.equipment.weapon.style ? -1 : WEAPONS[h.heroClass].indexOf(h.equipment.weapon.name);
  return i < 0 ? undefined : i;
}
