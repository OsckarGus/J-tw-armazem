import type { GameState, Hero, Operation } from '../types';
import { RIFT_ID } from '../data/operations';
import { onIsland } from './availability';
import { addLog } from './jarvis';
import { dayKey } from './missions';
import { chapterIndexOf } from './towerLore';
import { OPERATION_RISK, operationPower, snapshotOf } from './operations/operations';
import { hashString, mulberry32, pick, randRange } from './rng';
import { wounded } from './sanity';

/** Missão Forçada (V9.0): o Sistema arranca um herói do Lobby. Ninguém pergunta ao Mestre. */
export const FORCED = { chance: 0.2, everyMs: 7 * 24 * 3600_000, minAgeMs: 3 * 24 * 3600_000, minFloor: 10, power: [1, 1.3] as const, hours: [1, 2] as const };

/** Quem a Fenda pode puxar: está no Lobby, inteiro, e não deixa o Mestre sem ninguém. */
export function forcedTargets(state: GameState): Hero[] {
  if (state.heroes.filter((h) => h.alive).length < 2) return [];
  return onIsland(state).filter((h) => !wounded(h) && state.lobby.trial?.heroId !== h.id);
}

export function forcedReady(state: GameState, now: number): boolean {
  const last = state.forced.lastAt;
  return now - state.createdAt >= FORCED.minAgeMs && state.tutorial.done && state.tower.bestCleared >= FORCED.minFloor && (last === null || now - last >= FORCED.everyMs);
}

/** Abre a Fenda para este herói, com o perigo medido pelo próprio poder dele. */
export function openRift(state: GameState, hero: Hero, hours: number, strength: number, now: number): GameState {
  const snap = snapshotOf(hero);
  const op: Operation = {
    id: `op${now.toString(36)}_${RIFT_ID}`, templateId: RIFT_ID, heroIds: [hero.id], startedAt: now, endsAt: now + hours * 3600_000,
    seed: (now ^ hashString(`${RIFT_ID}:${hero.id}`)) >>> 0, difficulty: state.settings.difficulty, chapter: chapterIndexOf(Math.min(50, state.tower.unlocked)),
    snapshot: [snap], gifts: [], forced: true, power: (operationPower([snap]) * strength) / OPERATION_RISK[state.settings.difficulty],
  };
  const s: GameState = {
    ...state,
    forced: { lastAt: now },
    heroes: state.heroes.map((h) => (h.id === hero.id ? { ...h, task: null } : h)),
    operations: { ...state.operations, active: [...state.operations.active, op] },
  };
  return addLog(s, `O Sistema puxou ${hero.name} para uma Fenda. Não há como recusar nem chamar de volta.`, 'danger', now);
}

/** Uma chance por dia, pela semente do dia: o mesmo dia dá sempre o mesmo resultado. */
export function forcedTick(state: GameState, now: number): GameState {
  if (!forcedReady(state, now)) return state;
  const rng = mulberry32(hashString(`${dayKey(now)}|missao-forcada|${state.createdAt}`));
  if (rng() >= FORCED.chance) return state;
  const targets = forcedTargets(state);
  if (!targets.length) return state;
  return openRift(state, pick(rng, targets), pick(rng, [...FORCED.hours]), randRange(rng, ...FORCED.power), now);
}

/** A Fenda aberta agora, se houver. */
export const activeRift = (state: GameState) => state.operations.active.find((o) => o.forced);
