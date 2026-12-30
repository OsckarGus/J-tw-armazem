import type { Hero, HeroClass, Stats, TacticResult } from '../../types';
import { DIFFICULTIES, type Difficulty } from '../../data/difficulty';
import { effectiveStats } from '../heroes';
import { clamp, mulberry32, randRange } from '../rng';
import { floorScale } from '../tower';

export type SiegeRole = 'defesa' | 'area' | 'suporte';
export const SIEGE_WAVES = 3;
/** Ninguém morre no cerco: a perda nunca passa disto. */
export const MAX_SIEGE_LOSS = 0.6;

export interface SiegeHero extends Stats {
  heroId: string;
  heroClass: HeroClass;
}
export const siegeSnapshot = (heroes: Hero[]): SiegeHero[] => heroes.map((h) => ({ heroId: h.id, heroClass: h.heroClass, ...effectiveStats(h) }));

/** Função sugerida pela classe. */
export const defaultRole = (c: HeroClass): SiegeRole => (c === 'guerreiro' || c === 'escudeiro' ? 'defesa' : c === 'assassino' ? 'suporte' : 'area');

export function roleForce(h: SiegeHero, role: SiegeRole): number {
  if (role === 'defesa') return h.def * 2 + h.hp / 20;
  if (role === 'area') return (h.atk + h.int) * (h.heroClass === 'mago' || h.heroClass === 'arqueiro' ? 1.3 : 1);
  return h.int + h.agi;
}

export function siegeForces(roles: Record<string, SiegeRole>, snapshot: SiegeHero[]) {
  const f = { defesa: 0, area: 0, suporte: 0 };
  for (const h of snapshot) {
    const r = roles[h.heroId] ?? defaultRole(h.heroClass);
    f[r] += roleForce(h, r);
  }
  return f;
}

/** Ameaça média de cada onda, antes da variação de ±10%. */
export function siegeThreats(floor: number, difficulty: Difficulty = 'normal'): number[] {
  const base = 91 * Math.pow(floorScale(floor), 0.62) * Math.sqrt(DIFFICULTIES[difficulty].hp * DIFFICULTIES[difficulty].atk);
  return [1, 1.35, 1.75].map((k) => base * k);
}

export interface SiegeWave {
  threat: number;
  won: boolean;
  /** Fração de vida perdida acumulada por herói, já com a cura do suporte. */
  loss: Record<string, number>;
}
export interface SiegeResult {
  /** Ondas repelidas em sequência (a primeira derrota encerra o cerco). */
  repelled: number;
  hpLoss: Record<string, number>;
  waves: SiegeWave[];
}

export function simulateSiege(roles: Record<string, SiegeRole>, snapshot: SiegeHero[], floor: number, seed: number, difficulty: Difficulty = 'normal'): SiegeResult {
  const rng = mulberry32(seed);
  const f = siegeForces(roles, snapshot);
  const power = f.defesa > 0 ? f.defesa + f.area : 0;
  const loss: Record<string, number> = Object.fromEntries(snapshot.map((h) => [h.heroId, 0]));
  const waves: SiegeWave[] = [];
  let repelled = 0;
  for (const mean of siegeThreats(floor, difficulty)) {
    const threat = mean * randRange(rng, 0.9, 1.1);
    const won = power > threat;
    // linha de defesa fina deixa passar mais dano; quem a segura apanha mais
    const hit = (won ? 0.1 : 0.22) * clamp(threat / (f.defesa * 2 + 1), 0.4, 2);
    for (const h of snapshot) {
      const role = roles[h.heroId] ?? defaultRole(h.heroClass);
      loss[h.heroId] = Math.min(MAX_SIEGE_LOSS, loss[h.heroId] + hit * (role === 'defesa' ? 1.25 : role === 'area' ? 0.9 : 0.7));
    }
    // cura entre as ondas
    const heal = (0.7 * f.suporte) / (f.suporte + threat * 0.6);
    for (const id of Object.keys(loss)) loss[id] *= 1 - heal;
    waves.push({ threat, won, loss: { ...loss } });
    if (!won) break;
    repelled++;
  }
  return { repelled, hpLoss: { ...loss }, waves };
}

export function siegeTactic(r: SiegeResult): TacticResult {
  return { kind: 'cerco', skipWaves: r.repelled, startHp: Object.fromEntries(Object.entries(r.hpLoss).map(([id, l]) => [id, 1 - l])) };
}
