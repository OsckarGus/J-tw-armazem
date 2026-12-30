import type { Feat, GameState, Hero, Scar, ScarKind } from '../types';
import { BOSSES, type BossKind } from '../data/monsters';
import { hashString, mulberry32, pick } from './rng';
import { floorConfig } from './tower';

export const MAX_FEATS = 40;
export const MAX_SCARS = 5;
/** Sobreviver abaixo disto na Torre deixa cicatriz (nas Operações vale `WOUNDED_AT`). */
export const SCAR_HP = 0.2;

export const SCAR_NAME: Record<ScarKind, string> = {
  corte_rosto: 'Corte no rosto', olho: 'Olho perdido', queimadura: 'Queimadura', braco: 'Braço enfaixado', cabelo_branco: 'Mecha branca',
};

/** Acrescenta um feito ao fim da linha do tempo; passando de 40, os mais antigos saem. */
export function addFeat(hero: Hero, feat: Feat): Hero {
  return { ...hero, feats: [...hero.feats, feat].slice(-MAX_FEATS) };
}

export function addFeatTo(state: GameState, ids: string[], feat: Feat): GameState {
  return { ...state, heroes: state.heroes.map((h) => (ids.includes(h.id) ? addFeat(h, feat) : h)) };
}

/** Escapou por pouco: feito e, até o limite, uma cicatriz de um tipo que ele ainda não tem. */
export function addScar(hero: Hero, from: string, at: number): Hero {
  const next = addFeat(hero, { at, kind: 'quase_morte', text: `Escapou por um fio: ${from}.` });
  const free = (Object.keys(SCAR_NAME) as ScarKind[]).filter((k) => !hero.scars.some((s) => s.kind === k));
  if (hero.scars.length >= MAX_SCARS || !free.length) return next;
  const scar: Scar = { id: `${hero.id}:${at}`, kind: pick(mulberry32(hashString(hero.id + at)), free), from, at };
  return { ...next, scars: [...hero.scars, scar] };
}

/** Nome do chefe do andar, ou null. */
export function floorBoss(floor: number): string | null {
  const { final } = floorConfig(floor);
  return final.boss ? BOSSES[final.kind as BossKind].name : null;
}
export const floorPlace = (floor: number) => {
  const boss = floorBoss(floor);
  return `Andar ${floor}${boss ? `, contra ${boss}` : ''}`;
};
export const floorFeat = (floor: number, at: number): Feat => {
  const boss = floorBoss(floor);
  return boss ? { at, kind: 'chefe', text: `Derrotou ${boss} no Andar ${floor}.` } : { at, kind: 'andar', text: `Venceu o Andar ${floor} pela primeira vez.` };
};

/** Linha do tempo de heróis de antes da V5.0, a partir do que o save já guardava. */
export function featsFromHistory(h: Pick<Hero, 'createdAt' | 'floorsSurvived'>): Feat[] {
  const floors = (h.floorsSurvived ?? []).filter((f) => f.victory).map((f): Feat => ({ at: f.at, kind: 'andar', text: `Venceu o Andar ${f.floor}.` }));
  return [{ at: h.createdAt, kind: 'invocado' as const, text: 'Respondeu ao chamado do Altar.' }, ...floors].slice(-MAX_FEATS);
}
