import { coldBlooded } from './personalSkill';
import type { GameState, Hero } from '../types';
import { isWeakParty } from './fairy';
import { addLog } from './jarvis';
import { hashString, mulberry32 } from './rng';

/** Minutos de Lobby no Centro de Treino ou no Labirinto que acostumam um novato ao medo (V9.0). */
export const PANIC_TRAINING = 600;
/** Sanidade abaixo disto: crise na hora da luta. */
export const PANIC_SANITY = 25;
/** Chance de um Capitão provado acalmar cada herói. */
export const CAPTAIN_CALM = 0.5;

export type PanicReason = 'novato' | 'grupo_fraco' | 'sanidade';

/** Minutos de treino acumulados. Ausente = 0. */
export const trainingOf = (h: Pick<Hero, 'training'>) => h.training ?? 0;
/** Nunca venceu um andar. */
export const isRookie = (h: Hero) => h.rarity === 1 && !h.floorsSurvived.some((f) => f.victory);

/** Por que este herói entraria em Pânico (a crise de Sanidade pesa mais que as outras), ou null. */
export function panicReason(h: Hero, weakParty: boolean): PanicReason | null {
  if (coldBlooded(h)) return null;
  if (h.sanity < PANIC_SANITY) return 'sanidade';
  if (isRookie(h) && trainingOf(h) < PANIC_TRAINING) return 'novato';
  return weakParty && h.rarity <= 3 ? 'grupo_fraco' : null;
}

export interface PanicReport {
  /** Entram na luta em Pânico. */
  panic: string[];
  /** Dos que estão em Pânico, quem veio de uma crise e recua na metade da vida. */
  flee: string[];
  /** O Capitão os acalmou antes da luta. */
  calmed: string[];
}

/** Quem entra em Pânico neste andar. Pura, e com sorteio próprio: não gasta nada do gerador da batalha. */
export function panicCheck(state: GameState, heroIds: string[], floor: number, seed: number): PanicReport {
  const party = state.heroes.filter((h) => heroIds.includes(h.id));
  const { trial } = state.expedition ?? {};
  // na Prova Solitária o herói luta sozinho por regra: só a mente dele conta
  const weak = !trial && isWeakParty(party, floor, state.settings.difficulty);
  const { heroId, proven } = state.lobby.captain;
  const led = proven && !!heroId && heroIds.includes(heroId);
  const out: PanicReport = { panic: [], flee: [], calmed: [] };
  for (const h of party) {
    const why = panicReason(h, weak);
    if (!why || (trial && why !== 'sanidade')) continue;
    if (led && h.id !== heroId && mulberry32((seed ^ hashString(`${h.id}|panico`)) >>> 0)() < CAPTAIN_CALM) out.calmed.push(h.id);
    else {
      out.panic.push(h.id);
      if (why === 'sanidade') out.flee.push(h.id);
    }
  }
  return out;
}

/** O Pânico da batalha em andamento. Na primeira subida do tutorial, a Isel segura a mão de todos. */
export function expeditionPanic(state: GameState): PanicReport {
  const e = state.expedition;
  return e && !e.guided ? panicCheck(state, e.heroIds, e.floor, e.seed) : { panic: [], flee: [], calmed: [] };
}

/** Notificação oficial do Sistema. Na tela a estrela é um ícone; no registro, vai por extenso. */
export const panicText = (h: Pick<Hero, 'name' | 'rarity'>, star = `${h.rarity} ${h.rarity > 1 ? 'estrelas' : 'estrela'}`) =>
  `${h.name} (${star}) está em Pânico. Todos os atributos são reduzidos em 30%.`;
export const calmText = (name: string) => `${name} se recompôs.`;

/** Registra no Jarvis quem entrou em Pânico e quem o Capitão acalmou. Chamada quando a luta começa. */
export function announcePanic(state: GameState, now: number): GameState {
  const { panic, calmed } = expeditionPanic(state);
  const of = (ids: string[]) => state.heroes.filter((h) => ids.includes(h.id));
  let s = of(panic).reduce((acc, h) => addLog(acc, panicText(h), 'danger', now), state);
  s = of(calmed).reduce((acc, h) => addLog(acc, calmText(h.name), 'success', now), s);
  return s;
}
