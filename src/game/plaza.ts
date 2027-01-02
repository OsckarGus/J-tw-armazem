import { RIVALRY, addRivalry } from './rivalry';
import type { GameState, Hero } from '../types';
import { awayText } from './availability';
import { accrueBonds, bondKey } from './bonds';
import { effectiveStats, gainHeroXp } from './heroes';
import { addLog } from './jarvis';
import { dayKey } from './missions';
import { clamp, hashString, mulberry32, randRange } from './rng';
import { affectSanity } from './sanity';

export const DUELS_PER_DAY = 3;
export const DUEL_ENERGY = 20;
/** Afinidade (em minutos juntos) que um duelo vale. */
export const DUEL_BOND = 15;
export const duelXp = (loser: Hero) => 20 + 8 * loser.level;

export const duelsLeft = (state: GameState, now = Date.now()) => DUELS_PER_DAY - (state.lobby.duelsToday.day === dayKey(now) ? state.lobby.duelsToday.count : 0);

export function duelError(state: GameState, aId: string, bId: string, now = Date.now()): string | null {
  if (aId === bId) return 'Escolha dois heróis diferentes.';
  if (duelsLeft(state, now) <= 0) return 'A praça já viu os 3 duelos de hoje.';
  for (const id of [aId, bId]) {
    const h = state.heroes.find((x) => x.id === id);
    if (!h?.alive) return 'Escolha dois heróis vivos.';
    const away = awayText(state, h);
    if (away) return away;
    if (h.task) return `${h.name} está ocupado com uma tarefa.`;
    if (h.energy < DUEL_ENERGY) return `${h.name} precisa de ${DUEL_ENERGY} de energia.`;
  }
  return null;
}

/** Quanto tempo aguenta contra o outro: vida sobre o dano que recebe. */
const might = (me: Hero, foe: Hero) => {
  const [a, b] = [effectiveStats(me), effectiveStats(foe)];
  return a.hp / ((Math.max(b.atk, b.int) * 50) / (50 + a.def)) * (1 + a.agi / 200);
};

/** Duelo amistoso: atributos e um pouco de sorte, sempre igual para o mesmo dia e dupla. */
export function duelWinner(a: Hero, b: Hero, day: string, round = 0): Hero {
  const [x, y] = [a, b].sort((p, q) => (p.id < q.id ? -1 : 1));
  const rng = mulberry32(hashString(`${day}|${x.id}|${y.id}|${round}`));
  return might(x, y) * randRange(rng, 0.75, 1.25) >= might(y, x) * randRange(rng, 0.75, 1.25) ? x : y;
}

export function duel(state: GameState, aId: string, bId: string, now = Date.now()): GameState {
  if (duelError(state, aId, bId, now)) return state;
  const day = dayKey(now);
  const count = DUELS_PER_DAY - duelsLeft(state, now);
  const find = (id: string) => state.heroes.find((h) => h.id === id)!;
  const winner = duelWinner(find(aId), find(bId), day, count);
  const loser = find(winner.id === aId ? bId : aId);
  const xp = duelXp(loser);
  let s: GameState = {
    ...state,
    lobby: { ...state.lobby, duelsToday: { day, count: count + 1, last: { a: aId, b: bId, winner: winner.id, at: now } } },
    heroes: state.heroes.map((h) => {
      if (h.id !== aId && h.id !== bId) return h;
      const tired = { ...h, energy: clamp(h.energy - DUEL_ENERGY, 0, 100) };
      return h.id === winner.id ? gainHeroXp(tired, xp).hero : tired;
    }),
  };
  s = accrueBonds(s, new Map([aId, bId].map((id) => [id, { building: 'training', min: DUEL_BOND }])), now);
  s = affectSanity(s, loser.id, -2, now);
  // perder de novo para a mesma pessoa deixa de ser amistoso
  const pair = bondKey(aId, bId);
  if (state.lobby.duelWinners?.[pair] === winner.id) s = addRivalry(s, aId, bId, RIVALRY.duel, now);
  s = { ...s, lobby: { ...s.lobby, duelWinners: { ...s.lobby.duelWinners, [pair]: winner.id } } };
  return addLog(s, `Duelo na praça: ${winner.name} venceu ${loser.name} (+${xp} XP). Os dois se conhecem melhor agora.`, 'info', now);
}
