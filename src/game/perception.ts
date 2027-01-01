import type { Hero, HeroClass } from '../types';
import { clamp } from './rng';

/** Percepção de nascença de cada classe. `hero.perception` só existe depois da migração ou do primeiro treino. */
export const CLASS_PERCEPTION: Record<HeroClass, number> = { assassino: 20, arqueiro: 15, mago: 10, guerreiro: 5, escudeiro: 5 };
export const MAX_PERCEPTION = 100;

export const basePerception = (h: Pick<Hero, 'perception' | 'heroClass'>) => h.perception ?? CLASS_PERCEPTION[h.heroClass];
/** Percepção que vale no jogo: o que o herói traz e treinou, mais 1 a cada 4 níveis, até 100. */
export const perceptionOf = (h: Pick<Hero, 'perception' | 'heroClass' | 'level'>) =>
  clamp(basePerception(h) + Math.floor(h.level / 4), 0, MAX_PERCEPTION);
