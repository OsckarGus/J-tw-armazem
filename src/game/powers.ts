import type { GameState, PowerId } from '../types';
import { addLog } from './jarvis';
import { awayText, onIsland } from './availability';
import { clamp } from './rng';
import { SANITY, sanityMax } from './sanity';

export type { PowerId };

/** Poderes da Mão do Mestre: custam Energia do Mestre, ganha com missões na vida real. */
export const POWERS: Record<PowerId, { name: string; cost: number; cooldownMs: number; desc: string }> = {
  bencao: { name: 'Bênção de Energia', cost: 1, cooldownMs: 0, desc: '+40 energia em 1 herói' },
  chuva: { name: 'Chuva Revigorante', cost: 2, cooldownMs: 6 * 3600_000, desc: '+15 energia, +10 saciedade e +5 sanidade em todos no Lobby' },
};

/** Milissegundos até o poder voltar (0 = pronto). */
export const powerCooldown = (state: GameState, id: PowerId, now: number) => {
  const last = state.powers.lastUsed[id];
  return last === undefined ? 0 : Math.max(0, last + POWERS[id].cooldownMs - now);
};

/** Motivo pelo qual o poder não pode ser usado, ou null. */
export function powerError(state: GameState, id: PowerId, targetId: string | null, now: number): string | null {
  const p = POWERS[id];
  const wait = powerCooldown(state, id, now);
  if (wait > 0) return `${p.name} em recarga: ${wait >= 3600_000 ? `${Math.ceil(wait / 3600_000)} h` : `${Math.ceil(wait / 60_000)} min`}.`;
  if (state.master.energy < p.cost) return `Falta Energia do Mestre (${p.cost}).`;
  if (id === 'chuva') return onIsland(state).length ? null : 'Não há heróis no Lobby.';
  const hero = state.heroes.find((h) => h.id === targetId);
  if (!hero || !hero.alive) return 'Escolha um herói do Lobby.';
  const away = awayText(state, hero);
  if (away) return away;
  if (hero.energy >= 100) return `${hero.name} já está com a energia cheia.`;
  return null;
}

export function usePower(state: GameState, id: PowerId, targetId: string | null, now: number): GameState {
  if (powerError(state, id, targetId, now)) return state;
  const p = POWERS[id];
  const targets = new Set(id === 'chuva' ? onIsland(state).map((h) => h.id) : [targetId]);
  const [energy, satiety, sanity] = id === 'chuva' ? [15, 10, SANITY.rainOfRevive] : [40, 0, 0];
  const s: GameState = {
    ...state,
    master: { ...state.master, energy: state.master.energy - p.cost },
    powers: { ...state.powers, lastUsed: { ...state.powers.lastUsed, [id]: now } },
    heroes: state.heroes.map((h) => (targets.has(h.id) ? { ...h, energy: clamp(h.energy + energy, 0, 100), satiety: clamp(h.satiety + satiety, 0, 100), sanity: clamp(h.sanity + sanity, 0, sanityMax(h)) } : h)),
  };
  const text =
    id === 'chuva'
      ? `${p.name}: ${targets.size} herói(s) no Lobby receberam +15 de energia, +10 de saciedade e +5 de sanidade.`
      : `${p.name}: ${state.heroes.find((h) => h.id === targetId)!.name} recebeu +40 de energia.`;
  return addLog(s, text, 'success', now);
}
