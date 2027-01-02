import type { HeroClass } from '../types';

/** Técnica de cada classe (V9.0): cresce com o tempo de treino, à parte das habilidades. */
export const TECHNIQUES: Record<HeroClass, string> = {
  escudeiro: 'Defesa com Escudo',
  guerreiro: 'Esgrima',
  arqueiro: 'Arquearia',
  mago: 'Manipulação de Mana',
  assassino: 'Adagas',
};
/** Luta Desarmada: a mesma escada para todas as classes, com os minutos do Labirinto. */
export const UNARMED = { name: 'Luta Desarmada', base: 0.85, perLevel: 0.0075, levels: 20 };
export const TECHNIQUE_RANKS = ['Básica', 'Intermediária', 'Avançada', 'Mestra'] as const;
/** Níveis dentro de cada grau. */
export const RANK_STEPS = 5;
/** Minutos de Lobby para estar no n-ésimo nível (0 = Básica Nvl. 1, 19 = Mestra Nvl. 5). */
export const techniqueMinutesFor = (n: number) => Math.round(60 * Math.pow(n, 1.8));
/** ATQ (ou INT, para Magos) por nível ganho. */
export const TECHNIQUE_BONUS = 0.01;
