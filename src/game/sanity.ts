import { sanityLossMult } from './personalSkill';
import { ITEMS } from '../data/items';
import type { GameState, Hero } from '../types';
import { awayText } from './availability';
import { addFeat } from './feats';
import { itemCount, spend } from './inventory';
import { addLog } from './jarvis';
import { clamp, hashString, mulberry32 } from './rng';

/** Quanto cada evento mexe na Sanidade (0 a 100). */
export const SANITY = {
  allyDeath: -15, partnerDeath: -25, synthesisMain: -10, synthesisWitness: 0,
  /** Encarar um Administrador (chefes do Andar 51 em diante). */
  bossDread: -6, restPerHour: 1, banquet: 20, elixir: 35, missingRation: -5, rainOfRevive: 5,
};
export const START_SANITY = 80;
export const TRAUMA_MS = 24 * 3600_000;
export const TRAUMA_ATK = -0.1;
/** Despertar de Sobrevivência: atributos base, para sempre. */
export const AWAKEN_BONUS = 0.1;
/** Chance de perder o ataque quando em pânico. */
export const HESITATE_CHANCE = 0.12;
/** Quem teve uma crise de pânico foge da próxima batalha abaixo desta vida. */
export const PANIC_FLEE_HP = 0.5;

/** Teto de Sanidade: 100, ou 110 com o título Inquebrável. */
export const sanityMax = (h: Pick<Hero, 'titles'>) => (h.titles?.equipped === 'inquebravel' ? 110 : 100);

export const changeSanity = (h: Hero, delta: number): Hero => ({ ...h, sanity: clamp(h.sanity + (delta < 0 ? delta * sanityLossMult(h) : delta), 0, sanityMax(h)) });

export const sanityState = (h: Pick<Hero, 'sanity'>): 'estavel' | 'abalado' | 'panico' => (h.sanity >= 50 ? 'estavel' : h.sanity >= 25 ? 'abalado' : 'panico');

/** Ferida Grave (Portal Vermelho): fora de combate até sarar. */
export const wounded = (h: Hero) => h.marks.some((m) => m.kind === 'ferida');

export const awakened = (h: Hero) => h.marks.some((m) => m.kind === 'despertar');

/** A mente cede quando a Sanidade zera: 60% trauma, 35% pânico, 5% Despertar (uma vez na vida). */
export function sanityCrisis(h: Hero, seed: number, now: number): Hero {
  const r = mulberry32(seed)();
  if (r >= 0.95 && !awakened(h)) {
    return addFeat({ ...h, sanity: 60, marks: [...h.marks, { kind: 'despertar', at: now }] }, { at: now, kind: 'despertar', text: 'Despertar de Sobrevivência: voltou do abismo mais forte (+10% em todos os atributos base).' });
  }
  if (r >= 0.6 && r < 0.95) {
    return { ...h, sanity: 15, marks: [...h.marks.filter((m) => m.kind !== 'panico'), { kind: 'panico', at: now }] };
  }
  const from = h.feats.at(-1)?.text ?? 'uma perda';
  return { ...h, marks: [...h.marks.filter((m) => m.kind !== 'trauma'), { kind: 'trauma', until: now + TRAUMA_MS, from, at: now }] };
}

/** Tira (ou dá) Sanidade a um herói do estado; se zerar agora, vem a crise. */
export function affectSanity(state: GameState, heroId: string, delta: number, now: number): GameState {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return state;
  let next = changeSanity(h, delta);
  const broke = h.sanity > 0 && next.sanity === 0;
  if (broke) next = sanityCrisis(next, hashString(`${h.id}|${now}`), now);
  const s = { ...state, heroes: state.heroes.map((x) => (x.id === heroId ? next : x)) };
  if (!broke) return s;
  if (next.sanity === 60) return addLog(s, `${h.name} chegou ao fundo e voltou: Despertar de Sobrevivência! +10% em todos os atributos base.`, 'success', now);
  if (next.sanity === 15) return addLog(s, `${h.name} entrou em pânico. Vai recuar na próxima batalha se for ferido.`, 'danger', now);
  return addLog(s, `${h.name} quebrou por dentro: trauma (−10% ATQ por 24 h).`, 'danger', now);
}

/** Marcas com prazo somem quando o relógio passa (o motor de combate não olha a hora). */
export function expireMarks(state: GameState, now: number): GameState {
  const over = (m: Hero['marks'][number]) => (m.kind === 'trauma' || m.kind === 'ferida') && m.until <= now;
  if (!state.heroes.some((h) => h.marks.some(over))) return state;
  return { ...state, heroes: state.heroes.map((h) => (h.marks.some(over) ? { ...h, marks: h.marks.filter((m) => !over(m)), ...(h.marks.some((m) => over(m) && m.kind === 'trauma') ? { crises: (h.crises ?? 0) + 1 } : {}) } : h)) };
}

/** O pânico vale por uma batalha; sair dela vivo conta como crise superada. */
export const calmDown = (h: Hero): Hero => (h.marks.some((m) => m.kind === 'panico') ? { ...h, marks: h.marks.filter((m) => m.kind !== 'panico'), crises: (h.crises ?? 0) + 1 } : h);

/** O Elixir Maior (V9.0) vale quase dois. */
export const ELIXIRS = { elixir_sanidade: SANITY.elixir, elixir_maior: 60 } as const;
export type ElixirId = keyof typeof ELIXIRS;

export function elixirError(state: GameState, heroId: string, item: ElixirId = 'elixir_sanidade'): string | null {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive) return 'Escolha um herói vivo.';
  const away = awayText(state, h);
  if (away) return away;
  if (itemCount(state, item) < 1) return `Falta ${ITEMS[item].name} no inventário.`;
  return h.sanity >= 100 ? `${h.name} já está com a mente em paz.` : null;
}

export function useElixir(state: GameState, heroId: string, now = Date.now(), item: ElixirId = 'elixir_sanidade'): GameState {
  if (elixirError(state, heroId, item)) return state;
  const s = affectSanity(spend(state, { [item]: 1 })!, heroId, ELIXIRS[item], now);
  return addLog(s, `${s.heroes.find((h) => h.id === heroId)!.name} bebeu um ${ITEMS[item].name} (+${ELIXIRS[item]}).`, 'success', now);
}
