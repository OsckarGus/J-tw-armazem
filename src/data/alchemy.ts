import type { ItemQuality } from '../types';
import type { ItemId } from './items';

export interface AlchemyRecipe {
  id: ItemId;
  cost: Partial<Record<ItemId, number>>;
  /** Minutos de trabalho de um alquimista. */
  work: number;
}

export const ALCHEMY_RECIPES: AlchemyRecipe[] = [
  { id: 'elixir_sanidade', cost: { racao: 2, minerio_cristal: 1 }, work: 30 },
  { id: 'pocao', cost: { racao: 1, minerio_cristal: 1 }, work: 20 },
  { id: 'pergaminho', cost: { livro_habilidade: 1, minerio_ferro: 2 }, work: 45 },
];

/** Frascos por preparo, pela qualidade do minigame. */
export const ALCHEMY_YIELD: Record<ItemQuality, number> = { comum: 1, refinada: 1, obra_prima: 2, lendaria: 3, mitica: 3 };
