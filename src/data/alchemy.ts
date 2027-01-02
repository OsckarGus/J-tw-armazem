import type { ItemQuality } from '../types';
import type { ItemId } from './items';

export interface AlchemyRecipe {
  id: ItemId;
  cost: Partial<Record<ItemId, number>>;
  /** Minutos de trabalho de um alquimista. */
  work: number;
  /** Proficiência de Ofício do Mestre que a receita pede (V9.0). */
  minCraft?: number;
}

export const ALCHEMY_RECIPES: AlchemyRecipe[] = [
  { id: 'elixir_sanidade', cost: { racao: 2, minerio_cristal: 1 }, work: 30 },
  { id: 'pocao', cost: { racao: 1, minerio_cristal: 1 }, work: 20 },
  { id: 'pergaminho', cost: { livro_habilidade: 1, minerio_ferro: 2 }, work: 45 },
];
/** Receitas raras (V9.0): pedem Proficiência de Ofício e só saem no minigame. */
export const RARE_BREWS: AlchemyRecipe[] = [
  { id: 'elixir_maior', cost: { elixir_sanidade: 1, racao: 2, minerio_cristal: 2 }, work: 50, minCraft: 3 },
  { id: 'tonico_reparo', cost: { minerio_ferro: 4, minerio_cristal: 1, madeira: 1 }, work: 35, minCraft: 5 },
];
/** O jogo usa esta; a lista curta são as receitas que qualquer alquimista faz. */
export const ALL_BREWS = [...ALCHEMY_RECIPES, ...RARE_BREWS];

/** Frascos por preparo, pela qualidade do minigame. */
export const ALCHEMY_YIELD: Record<ItemQuality, number> = { comum: 1, refinada: 1, obra_prima: 2, lendaria: 3, mitica: 3 };
