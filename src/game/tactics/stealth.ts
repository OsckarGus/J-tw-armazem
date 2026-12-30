import type { Hero, TacticResult } from '../../types';
import { effectiveStats } from '../heroes';
import { clamp, mulberry32, randRange } from '../rng';
import { floorScale } from '../tower';

export type StealthChoice = 'sombras' | 'distracao' | 'avancar';
export const STEALTH_ZONES = 5;
export const MAX_ALERT = 100;
/**
 * A guarda já começa desconfiada. Sem isto, "Avançar" cinco vezes (5 × 18 = 90) passaria sempre, sem nenhum risco:
 * com 12, é preciso arriscar ao menos um teste.
 */
export const START_ALERT = 12;
export const RUSH_ALERT = 18;

export interface StealthStep {
  choice: StealthChoice;
  success: boolean;
  /** Alerta somado nesta zona. */
  alert: number;
}
export interface StealthRun {
  seed: number;
  floor: number;
  /** Melhor AGI e melhor INT do grupo. */
  agi: number;
  int: number;
  alert: number;
  steps: StealthStep[];
  detected: boolean;
  done: boolean;
}

export function startStealth(heroes: Hero[], floor: number, seed: number): StealthRun {
  const st = heroes.map(effectiveStats);
  return {
    seed: seed >>> 0, floor,
    agi: Math.max(0, ...st.map((s) => s.agi)), int: Math.max(0, ...st.map((s) => s.int)),
    alert: START_ALERT, steps: [], detected: false, done: false,
  };
}

/** Chance de passar sem levantar suspeita, mostrada antes da escolha (avançar não tem teste). */
export function stealthChance(run: StealthRun, choice: StealthChoice): number {
  if (choice === 'avancar') return 1;
  const stat = choice === 'sombras' ? run.agi : run.int;
  return clamp(0.35 + stat / (stat + 40 * floorScale(run.floor)), 0.1, 0.92);
}

/** Resolve uma zona. Determinístico: a zona tem semente própria. */
export function stealthStep(run: StealthRun, choice: StealthChoice): StealthRun {
  if (run.done) return run;
  const rng = mulberry32((run.seed + run.steps.length) >>> 0);
  const success = rng() < stealthChance(run, choice);
  const add = choice === 'avancar' ? RUSH_ALERT : Math.round(success ? randRange(rng, 5, 10) : randRange(rng, 25, 40));
  const alert = Math.min(MAX_ALERT, run.alert + add);
  const steps = [...run.steps, { choice, success, alert: add }];
  const detected = alert >= MAX_ALERT;
  return { ...run, alert, steps, detected, done: detected || steps.length >= STEALTH_ZONES };
}

export const STEALTH_DETECTED: TacticResult = { kind: 'furtivo', bossAtkMult: 1.1 };

export function stealthResult(run: StealthRun): TacticResult | null {
  if (!run.done) return null;
  return run.detected ? STEALTH_DETECTED : { kind: 'furtivo', bossHpMult: 0.85, firstStrike: true };
}
