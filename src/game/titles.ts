import { nounOf } from './sex';
import { expeditionIds } from './availability';
import type { GameState, Hero, Rewards, TitleBook } from '../types';
import { HERO_TITLES, MASTER_TITLES, masterTitleMod, type HeroTitleId, type MasterTitleId } from '../data/titles';
import { longestGreenRun } from './discipline';
import { addLog } from './jarvis';
import { dayKey } from './missions';
import { clamp, mulberry32 } from './rng';
import { sanityMax } from './sanity';
import { buildingLevel } from './simulation';
import { MAX_BUILDING_LEVEL } from './tower';
import { isBossFloor } from './towerLore';

/** O que só a batalha sabe: entra em `checkTitles` como evento. */
export type HeroTitleEvents = Partial<Record<HeroTitleId, string[]>>;

/** 1% de vida ou menos conta como triz do Desafiante. */
export const CLUTCH_HP = 0.01;
export const PORTAL_TITLE_CHANCE = 0.25;
export const wonPortalTitle = (seed: number) => mulberry32((seed ^ 0x51ed270b) >>> 0)() < PORTAL_TITLE_CHANCE;

const ms = (day: string) => Date.parse(`${day}T12:00:00Z`);
/** Dias desde a última penalidade (ou desde que a Zona existe neste save). */
export function daysWithoutPenalty(state: GameState, now: number): number {
  const from = [state.discipline.penaltySince, state.penalty?.day].filter((d): d is string => !!d).sort().at(-1);
  return from ? Math.round((ms(dayKey(now)) - ms(from)) / 86_400_000) : 0;
}

export const MASTER_RULES: Record<MasterTitleId, (s: GameState, now: number) => boolean> = {
  inabalavel: (s) => longestGreenRun(s) >= 30,
  senhor_torre: (s) => s.tower.bestCleared >= 25,
  arquiteto: (s) => (['training', 'library', 'kitchen', 'forge', 'alchemy'] as const).every((b) => buildingLevel(s, b) >= MAX_BUILDING_LEVEL),
  pai_caidos: (s) => s.memorial.length >= 10,
  sem_penalidade: (s, now) => daysWithoutPenalty(s, now) >= 60,
};

/** Os demais títulos de herói dependem da batalha e chegam por evento. */
export const HERO_RULES: Partial<Record<HeroTitleId, (h: Hero) => boolean>> = {
  cacador: (h) => h.floorsSurvived.filter((f) => f.victory && isBossFloor(f.floor)).length >= 10,
  inquebravel: (h) => (h.crises ?? 0) > 0 || h.marks.some((m) => m.kind === 'despertar'),
  veterano: (h) => h.floorsSurvived.length >= 50,
};

const has = <T,>(book: TitleBook<T> | undefined, id: T) => !!book?.unlocked.includes(id);
const add = <T,>(book: TitleBook<T> | undefined, ids: T[]): TitleBook<T> => ({ equipped: book?.equipped ?? null, unlocked: [...(book?.unlocked ?? []), ...ids] });

/** Desbloqueia o que já foi merecido. Sem novidade, devolve o mesmo estado. */
export function checkTitles(state: GameState, now = Date.now(), events: HeroTitleEvents = {}): GameState {
  let s = state;
  const mine = (Object.keys(MASTER_TITLES) as MasterTitleId[]).filter((id) => !has(state.master.titles, id) && MASTER_RULES[id](state, now));
  if (mine.length) {
    s = { ...s, master: { ...s.master, titles: add(s.master.titles, mine) } };
    for (const id of mine) s = addLog(s, `Título do Mestre desbloqueado: ${MASTER_TITLES[id].name} (${MASTER_TITLES[id].bonus}). Equipe na aba Mestre.`, 'success', now);
  }
  const won = new Map<string, HeroTitleId[]>();
  for (const h of state.heroes) {
    if (!h.alive) continue;
    const ids = (Object.keys(HERO_TITLES) as HeroTitleId[]).filter((id) => !has(h.titles, id) && (events[id]?.includes(h.id) || HERO_RULES[id]?.(h)));
    if (ids.length) won.set(h.id, ids);
  }
  if (!won.size) return s;
  s = { ...s, heroes: s.heroes.map((h) => (won.has(h.id) ? { ...h, titles: add(h.titles, won.get(h.id)!) } : h)) };
  for (const h of s.heroes) for (const id of won.get(h.id) ?? []) s = addLog(s, `${h.name} conquistou o título ${nounOf(h, HERO_TITLES[id].name)} (${HERO_TITLES[id].bonus}). Equipe na ficha.`, 'success', now);
  return s;
}

/** Equipa (ou tira, com null) o título do Mestre ou de um herói. */
export function equipMasterTitle(state: GameState, id: MasterTitleId | null): GameState {
  const book = state.master.titles;
  if (!book || (id && !has(book, id))) return state;
  return { ...state, master: { ...state.master, titles: { ...book, equipped: id } } };
}

export function equipHeroTitle(state: GameState, heroId: string, id: HeroTitleId | null): GameState {
  const h = state.heroes.find((x) => x.id === heroId);
  if (!h?.alive || !h.titles || expeditionIds(state).includes(heroId) || (id && !has(h.titles, id))) return state;
  const worn = { ...h, titles: { ...h.titles, equipped: id } };
  return { ...state, heroes: state.heroes.map((x) => (x.id === heroId ? { ...worn, sanity: clamp(worn.sanity, 0, sanityMax(worn)) } : x)) };
}

/** Ouro de Torre, Masmorras e Operações com o título Senhor da Torre. */
export const withTitleGold = (state: GameState, r: Rewards): Rewards => {
  const k = masterTitleMod(state, 'gold');
  return k ? { ...r, gold: Math.round(r.gold * (1 + k)) } : r;
};
