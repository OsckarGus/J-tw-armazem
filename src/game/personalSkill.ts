import { MARKS_TO_NEXT, PERSONAL_RANKS, PERSONAL_SKILLS, RANK_STEP, type PersonalSkill } from '../data/personalSkills';
import type { GameState, Hero, PersonalRank, StatMods } from '../types';
import { addFeat } from './feats';
import { addLog } from './jarvis';
import { hashString } from './rng';

type Look = Pick<Hero, 'id' | 'heroClass' | 'personal'>;

/** Sai do id: o mesmo herói tem sempre a mesma, e ela não precisa ser gravada. */
export function personalSkill(h: Pick<Hero, 'id' | 'heroClass'>): PersonalSkill {
  const pool = PERSONAL_SKILLS.filter((s) => s.classes.includes(h.heroClass));
  return pool[hashString(`${h.id}|pessoal`) % pool.length];
}
export const personalRank = (h: Pick<Hero, 'personal'>): PersonalRank => h.personal?.rank ?? 'F';
const step = (h: Pick<Hero, 'personal'>) => RANK_STEP[personalRank(h)];

/** Bônus de atributos da Habilidade Pessoal; nada no rank F. */
export function personalMods(h: Look): StatMods | undefined {
  const n = h.personal ? step(h) : 0;
  return n ? Object.fromEntries(Object.entries(personalSkill(h).mods).map(([k, v]) => [k, v * n])) : undefined;
}
/** Quanto da perda de Sanidade sobra (Vontade Inabalável). */
export const sanityLossMult = (h: Look) => (h.personal ? 1 - (personalSkill(h).calm ?? 0) * step(h) : 1);
/** Sangue Frio a partir do rank B: não entra em Pânico nem se volta contra ninguém. */
export function coldBlooded(h: Look): boolean {
  if (!h.personal) return false;
  const from = personalSkill(h).coldFrom;
  return !!from && step(h) >= RANK_STEP[from];
}

/** Marcas que faltam, ou o que trava o próximo rank. */
export function personalProgress(h: Pick<Hero, 'personal' | 'awakened'>) {
  const rank = personalRank(h);
  const next = PERSONAL_RANKS[PERSONAL_RANKS.indexOf(rank) + 1] ?? null;
  return { rank, next, marks: h.personal?.marks ?? 0, need: MARKS_TO_NEXT[rank], locked: next === 'EX' && !h.awakened };
}

/** Sobe quantos ranks as marcas pagarem. Sem Despertar, o S guarda as marcas do EX. */
export function settlePersonal(h: Hero): Hero {
  let { rank, marks } = h.personal ?? { rank: 'F' as const, marks: 0 };
  for (;;) {
    const need = MARKS_TO_NEXT[rank];
    const next = PERSONAL_RANKS[PERSONAL_RANKS.indexOf(rank) + 1];
    if (need === null || marks < need || (next === 'EX' && !h.awakened)) break;
    marks -= need;
    rank = next;
  }
  const cap = MARKS_TO_NEXT[rank];
  return { ...h, personal: { rank, marks: cap === null ? 0 : Math.min(marks, cap) } };
}

/** Uma marca de provação para cada herói vivo da lista. `ids` repetidos contam uma vez. */
export function awardMarks(state: GameState, ids: string[], why: string, now: number): GameState {
  let s = state;
  for (const id of new Set(ids)) {
    const h = s.heroes.find((x) => x.id === id);
    if (!h?.alive) continue;
    const old = personalRank(h);
    if (old === 'EX') continue;
    s = settleIn(s, { ...h, personal: { rank: old, marks: (h.personal?.marks ?? 0) + 1 } }, old, ` (${why})`, now);
  }
  return s;
}

/** Despertar Definitivo: as marcas guardadas no S viram EX na hora. */
export function settleAwakened(state: GameState, heroId: string, now: number): GameState {
  const h = state.heroes.find((x) => x.id === heroId);
  return h?.personal ? settleIn(state, h, h.personal.rank, '', now) : state;
}

function settleIn(state: GameState, h: Hero, old: PersonalRank, why: string, now: number): GameState {
  let next = settlePersonal(h);
  const rank = next.personal!.rank;
  const text = `${personalSkill(h).name} subiu para o rank ${rank}`;
  if (rank !== old) next = addFeat(next, { at: now, kind: 'pessoal', text: `${text}${why}.` });
  const s = { ...state, heroes: state.heroes.map((x) => (x.id === h.id ? next : x)) };
  return rank === old ? s : addLog(s, `${h.name}: ${text}.`, 'success', now);
}
