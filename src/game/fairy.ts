import type { GameState, Hero } from '../types';
import { heroPower } from './heroes';
import { MONSTERS } from '../data/monsters';
import { floorMode, type FloorMode } from '../data/floorModes';
import { spend } from './inventory';
import { addLog } from './jarvis';
import { dayKey } from './missions';
import { potentialKnown } from './potential';
import { finalName, floorConfig, floorScale } from './tower';
import { ALL_CHAPTERS, LORE_MAX_FLOOR, isBossFloor } from './towerLore';

export const FAIRY_BRIBE = 20;

export interface FairyHint {
  floor: number;
  monsters: string[];
  waves: number;
  /** Chefe do capítulo ou elite que fecha o andar. */
  final: string;
  bossSkills: string | null;
  mode: FloorMode | null;
  /** Poder somado do grupo que costuma vencer (mesma régua do PWR da lista). */
  power: number;
}

/** A dica vale para o próximo andar ainda não vencido. */
export const hintFloor = (state: GameState) => Math.min(LORE_MAX_FLOOR, state.tower.bestCleared + 1);

const HARD = { normal: 1, pesadelo: 1.2, inferno: 1.4 };
/** Calibrado rodando o motor com grupos de 5: ponto em que passam a vencer quase sempre. */
export const recommendedPower = (floor: number, difficulty: GameState['settings']['difficulty']) =>
  Math.round((330 * Math.pow(floorScale(floor), 0.83) * (isBossFloor(floor) ? (floor <= 25 ? 1.4 : 1.08) : 1) * HARD[difficulty]) / 10) * 10;

/** Abaixo desta fração do recomendado, a Torre avisa e os novatos entram em Pânico. */
export const WEAK_PARTY = 0.5;
export const isWeakParty = (party: Hero[], floor: number, difficulty: GameState['settings']['difficulty']) =>
  party.length > 0 && party.reduce((n, h) => n + heroPower(h), 0) < recommendedPower(floor, difficulty) * WEAK_PARTY;

/** Tudo que a Fada conta sobre um andar. Pura. */
export function fairyHint(state: GameState, floor: number): FairyHint {
  const c = floorConfig(floor);
  return {
    floor,
    monsters: [...new Set(c.waves.flat())].map((k) => MONSTERS[k].name),
    waves: c.waves.length,
    final: `${c.final.boss ? '' : 'Elite: '}${finalName(c)}`,
    bossSkills: c.final.boss ? ALL_CHAPTERS[c.chapter].bossDesc : null,
    mode: floorMode(floor) ?? null,
    power: recommendedPower(floor, state.settings.difficulty),
  };
}

export const hintBought = (state: GameState, floor: number, now = Date.now()) => state.lobby.fairy.day === dayKey(now) && state.lobby.fairy.hintsUsed.includes(floor);

export function bribeError(state: GameState, now = Date.now()): string | null {
  if (state.tower.bestCleared >= LORE_MAX_FLOOR) return 'Não há mais andares para espiar.';
  if (hintBought(state, hintFloor(state), now)) return 'Já contei tudo sobre esse andar hoje.';
  return state.currency.gems < FAIRY_BRIBE ? `A Fada quer ${FAIRY_BRIBE} Gemas.` : null;
}

/** Suborno: abre a dica do dia e revela o Rank de um herói à escolha. */
export function bribeFairy(state: GameState, revealId: string | null, now = Date.now()): GameState {
  if (bribeError(state, now)) return state;
  const day = dayKey(now);
  const floor = hintFloor(state);
  const used = state.lobby.fairy.day === day ? state.lobby.fairy.hintsUsed : [];
  let s = spend(state, { gems: FAIRY_BRIBE })!;
  s = { ...s, lobby: { ...s.lobby, fairy: { day, hintsUsed: [...used, floor] } } };
  s = addLog(s, `A Fada Guia embolsou ${FAIRY_BRIBE} Gemas e contou o que há no Andar ${floor}.`, 'info', now);
  const h = s.heroes.find((x) => x.id === revealId && x.alive && !potentialKnown(x));
  if (!h) return s;
  s = { ...s, heroes: s.heroes.map((x) => (x.id === h.id ? { ...x, potentialRevealed: true } : x)) };
  return addLog(s, `A Fada olhou ${h.name} nos olhos: Potencial ${h.potential === 'U' ? 'Único' : h.potential}.`, 'success', now);
}
