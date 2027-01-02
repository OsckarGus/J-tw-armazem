import { floorMode } from '../data/floorModes';
import { CHAPTER_ELITE, CHAPTER_MONSTERS } from '../data/monsters';
import type { BattlePlan, FlankKind, GameState, TacticResult } from '../types';
import { simulateBattle, type BattleOptions } from './battle/engine';
import { forecastPanic } from './battleOptions';
import { partneredInParty } from './bonds';
import { addLog } from './jarvis';
import { mulberry32, pick, randInt } from './rng';
import { MAX_PARTY, canJoin, floorScale, startExpedition, type FloorConfig } from './tower';
import { chapterIndexOf, isBossFloor } from './towerLore';
import { guidedClimb } from './tutorial';

/** Operação Dividida (V9.0): um segundo grupo luta fora da tela enquanto o principal sobe. */
export const FLANK = { min: 2, scale: 0.8, seed: 0x5f1a };
export const FLANK_INFO: Record<FlankKind, { name: string; win: string; lose: string }> = {
  flanco: { name: 'Segurar o Flanco', win: 'quando o flanco vencer, o grupo principal ganha +10% de ATQ', lose: 'uma onda extra de inimigos entra na luta principal' },
  suprimentos: { name: 'Escoltar Suprimentos', win: 'quando o comboio chegar, o grupo principal recupera 25% da vida', lose: 'uma onda extra de inimigos entra na luta principal' },
};

/** Frente do segundo grupo neste andar, ou null onde não há Operação Dividida. */
export function flankKind(floor: number): FlankKind | null {
  const mode = floorMode(floor);
  if (mode === 'escolta') return 'suprimentos';
  return mode === 'cerco' || isBossFloor(floor) ? 'flanco' : null;
}

/** Duas ondas do capítulo e um elite, mais leves que o andar. */
export function flankConfig(floor: number): FloorConfig {
  const rng = mulberry32((floor * 7919 + 13) ^ FLANK.seed);
  const chapter = chapterIndexOf(floor);
  const wave = () => Array.from({ length: Math.min(5, randInt(rng, 2, 3) + Math.floor(floor / 4)) }, () => pick(rng, CHAPTER_MONSTERS[chapter]));
  return { floor, waves: [wave(), wave()], final: { kind: CHAPTER_ELITE[chapter], boss: false }, scale: floorScale(floor) * FLANK.scale, chapter };
}

export function flankOptions(state: GameState, floor: number, ids: string[]): BattleOptions {
  const party = state.heroes.filter((h) => ids.includes(h.id));
  const { heroId } = state.lobby.captain;
  return {
    wear: true, config: flankConfig(floor), difficulty: state.settings.difficulty, partnered: partneredInParty(state, ids),
    sanity: Object.fromEntries(party.map((h) => [h.id, h.sanity])),
    ...(heroId && ids.includes(heroId) ? { captain: true } : {}),
    ...forecastPanic(state, ids, floor),
  };
}

/** Por que este segundo grupo não pode partir, ou null. */
export function flankError(state: GameState, floor: number, mainIds: string[], ids: string[]): string | null {
  if (!flankKind(floor)) return 'Só andares de Chefe, Cerco e Escolta têm Operação Dividida.';
  if (guidedClimb(state, floor)) return 'A Isel só cuida de um grupo por vez.';
  if (ids.length < FLANK.min || ids.length > MAX_PARTY) return `O segundo grupo leva de ${FLANK.min} a ${MAX_PARTY} heróis.`;
  if (new Set(ids).size !== ids.length || ids.some((id) => mainIds.includes(id))) return 'Ninguém luta nas duas frentes.';
  for (const id of ids) {
    const h = state.heroes.find((x) => x.id === id);
    const why = h ? canJoin(h, state) : 'Herói desconhecido';
    if (why) return h ? `${h.name}: ${why}.` : why;
  }
  return null;
}

/** Parte com as duas frentes. A do flanco se decide já, com semente própria, e a luta principal sente o resultado na hora certa. */
export function startSplit(state: GameState, floor: number, heroIds: string[], flankIds: string[], tactic?: TacticResult, now = Date.now(), plan?: BattlePlan): GameState {
  if (flankError(state, floor, heroIds, flankIds)) return state;
  const s = startExpedition(state, floor, heroIds, tactic, now, plan);
  if (s === state || !s.expedition) return state;
  const kind = flankKind(floor)!;
  const party = flankIds.map((id) => state.heroes.find((h) => h.id === id)!);
  const r = simulateBattle(party, floor, (s.expedition.seed ^ FLANK.seed) >>> 0, flankOptions(state, floor, flankIds));
  const phase = r.phase === 'victory' || r.phase === 'defeat' ? r.phase : 'fled';
  return addLog(
    { ...s, expedition: { ...s.expedition, flank: { heroIds: [...flankIds], kind, result: { phase, deadIds: r.deadIds, time: r.time, lowHpIds: r.lowHpIds, report: r.report } } } },
    `Operação Dividida: ${party.map((h) => h.name).join(', ')} ${kind === 'flanco' ? 'seguram o flanco' : 'escoltam os suprimentos'}.`, 'warn', now,
  );
}
