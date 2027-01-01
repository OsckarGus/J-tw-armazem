import type { DoctrineId, Hero, IntelKind, InvestigationRun, InvestigationStep, Sector, SectorChoice } from '../../types';
import { effectiveStats, hasTrait } from '../heroes';
import { clamp, mulberry32, pick, randRange, type Rng } from '../rng';
import { floorScale } from '../tower';

/** Andar de Investigação: 6 setores, pistas e armadilhas, e um Alerta que não pode chegar a 100. */
export const SECTORS = 6;
export const INVESTIGATION = {
  start: 10, max: 100, rush: 15, success: [3, 8], fail: [18, 30], sentinel: 2,
  berserker: 5, crowd: 2, assassin: 1.15, coward: 5,
  doctrine: { emboscada: 0.8, falange: 1.2 } as Partial<Record<DoctrineId, number>>,
  /** Ouro de um andar vencido sem luta. */
  gold: 0.8,
};
/** Batalha quando o grupo é descoberto. */
export const AMBUSHED = { atk: 1.25, heroDelay: 1.5, lock: 10 };
export const INTEL: Record<IntelKind, { bossHpMult: number; dmgVsBoss: number; firstStrike: boolean }> = {
  parcial: { bossHpMult: 0.9, dmgVsBoss: 1.1, firstStrike: false },
  completo: { bossHpMult: 0.8, dmgVsBoss: 1.2, firstStrike: true },
};

const KINDS: Sector[] = ['patrulha', 'armadilha', 'arquivo', 'sentinela'];

/** Mapa do andar: sempre há 2 arquivos, 1 armadilha e 1 sentinela; o resto é sorte. */
export function sectorsOf(floor: number): Sector[] {
  const rng = mulberry32((floor * 15485863 + 77) >>> 0);
  const bag: Sector[] = ['arquivo', 'arquivo', 'armadilha', 'sentinela', pick(rng, KINDS), pick(rng, KINDS)];
  return shuffle(rng, bag);
}
function shuffle<T>(rng: Rng, list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Percepção de quem ainda não tem o atributo próprio. */
export const BASE_PERCEPTION = 10;

export function startInvestigation(heroes: Hero[], floor: number, seed: number, doctrine?: DoctrineId): InvestigationRun {
  const st = heroes.map(effectiveStats);
  const top = (v: number[]) => Math.max(0, ...v);
  const int = top(st.map((s) => s.int));
  const count = (t: 'medroso' | 'berserker') => heroes.filter((h) => hasTrait(h, t)).length;
  return {
    floor, seed: seed >>> 0, sectors: sectorsOf(floor),
    stealth: top(st.map((s) => s.agi)) * (heroes.some((h) => h.heroClass === 'assassino') ? INVESTIGATION.assassin : 1) + INVESTIGATION.coward * count('medroso'),
    perception: top(heroes.map((h) => h.perception ?? BASE_PERCEPTION)) + int * 0.25,
    int,
    noise: INVESTIGATION.berserker * count('berserker') + INVESTIGATION.crowd * Math.max(0, heroes.length - 3),
    alertMult: (doctrine && INVESTIGATION.doctrine[doctrine]) || 1,
    alert: INVESTIGATION.start, steps: [], clues: 0, traps: 0, detected: false, done: false,
  };
}

/** Ações possíveis num setor. */
export const choicesFor = (s: Sector): SectorChoice[] => ['esgueirar', ...(s === 'armadilha' ? ['desarmar' as const] : s === 'arquivo' ? ['investigar' as const] : []), 'avancar'];

/** Chance mostrada antes da escolha. Avançar não tem teste. */
export function sectorChance(run: InvestigationRun, choice: SectorChoice): number {
  if (choice === 'avancar') return 1;
  const stat = choice === 'esgueirar' ? run.stealth : choice === 'desarmar' ? run.perception : run.perception + run.int * 0.25;
  return clamp(0.35 + stat / (stat + 30 * floorScale(run.floor)), 0.1, 0.92);
}

/** Faixa de Alerta que a escolha pode somar neste setor, já com grupo e doutrina. */
export function alertRange(run: InvestigationRun, choice: SectorChoice, success: boolean): [number, number] {
  const mult = !success && run.sectors[run.steps.length] === 'sentinela' ? INVESTIGATION.sentinel : 1;
  const [a, b] = choice === 'avancar' ? [INVESTIGATION.rush, INVESTIGATION.rush] : success ? INVESTIGATION.success : INVESTIGATION.fail;
  return [Math.round((a * mult + run.noise) * run.alertMult), Math.round((b * mult + run.noise) * run.alertMult)];
}

/** Resolve um setor. Determinístico: cada setor tem semente própria. */
export function investigate(run: InvestigationRun, choice: SectorChoice): InvestigationRun {
  const sector = run.sectors[run.steps.length];
  if (run.done || !choicesFor(sector).includes(choice)) return run;
  const rng = mulberry32((run.seed + run.steps.length * 101) >>> 0);
  const success = rng() < sectorChance(run, choice);
  const [lo, hi] = alertRange(run, choice, success);
  const add = Math.round(randRange(rng, lo, hi));
  const step: InvestigationStep = { choice, success, alert: add };
  const alert = Math.min(INVESTIGATION.max, run.alert + add);
  const detected = alert >= INVESTIGATION.max;
  return {
    ...run, alert, detected,
    steps: [...run.steps, step],
    clues: run.clues + (success && choice === 'investigar' ? 1 : 0),
    traps: run.traps + (success && choice === 'desarmar' ? 1 : 0),
    done: detected || run.steps.length + 1 >= SECTORS,
  };
}

/** Dossiê que a investigação rende, ou null se ela falhou ou não acabou. */
export const intelOf = (run: InvestigationRun): IntelKind | null => (!run.done || run.detected ? null : run.clues >= 2 && run.traps >= 1 ? 'completo' : 'parcial');

export const intelText = (k: IntelKind): string => {
  const i = INTEL[k];
  return `chefe com ${i.bossHpMult * 100}% do HP e +${Math.round((i.dmgVsBoss - 1) * 100)}% de dano contra ele${i.firstStrike ? '; o grupo ataca primeiro' : ''}`;
};
