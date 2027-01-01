import type { Hero, PotentialRank } from '../types';
import { HOME_WORLDS, HOME_WORLD_IDS, PASSIVE_AT } from '../data/memories';
import { POTENTIAL, POTENTIAL_RANKS, REVEAL_LEVEL } from '../data/potential';
import { addFeat } from './feats';
import { hashString, mulberry32 } from './rng';

/** Rank de um herói novo: sorteio próprio, que não mexe no da invocação. */
export function rollPotential(heroId: string): PotentialRank {
  const total = POTENTIAL_RANKS.reduce((n, r) => n + POTENTIAL[r].weight, 0);
  let r = mulberry32(hashString(`${heroId}|pot`))() * total;
  for (const rank of POTENTIAL_RANKS) if ((r -= POTENTIAL[rank].weight) < 0) return rank;
  return 'D';
}

export const homeWorldOf = (heroId: string) => HOME_WORLD_IDS[hashString(`${heroId}|mundo`) % HOME_WORLD_IDS.length];

/** O jogador já pode ver o Rank? */
export const potentialKnown = (h: Hero) => h.potentialRevealed || h.level >= REVEAL_LEVEL;
/** "S", ou "???" enquanto for segredo. */
export const potentialLabel = (h: Hero) => (potentialKnown(h) ? POTENTIAL[h.potential].name : '???');

/** Cada promoção devolve um fragmento do mundo natal; o 2º e o 4º despertam uma passiva. */
export function recoverMemory(hero: Hero, now: number): Hero {
  const world = HOME_WORLDS[hero.homeWorld];
  if (hero.memories >= world.fragments.length) return hero;
  const memories = hero.memories + 1;
  let h = addFeat({ ...hero, memories }, { at: now, kind: 'memoria', text: `Lembrou do ${world.name}: “${world.fragments[memories - 1]}”` });
  const passive = world.passives[PASSIVE_AT.indexOf(memories)];
  if (passive && !h.hiddenPassives.includes(passive.id)) {
    h = addFeat({ ...h, hiddenPassives: [...h.hiddenPassives, passive.id] }, { at: now, kind: 'passiva', text: `Despertou ${passive.name} (${passive.desc}).` });
  }
  return h;
}
