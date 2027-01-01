import type { HeroClass, Stats, WeaponStyle } from '../types';

export interface Recipe {
  id: string;
  name: string;
  slot: 'weapon' | 'armor';
  /** Classes que podem usar (vazio = todas). */
  classes: HeroClass[];
  bonus: Partial<Stats>;
  style?: WeaponStyle;
  cost: { minerio_ferro: number; minerio_cristal: number; gold: number; madeira?: number };
  /** Ausente = Forja. */
  workshop?: 'marcenaria';
  /** Minutos de trabalho de um ferreiro (afetado por nível, fome e traços). */
  work: number;
  desc: string;
}

export const RECIPES: Recipe[] = [
  {
    id: 'espada_aco', name: 'Espada de Aço', slot: 'weapon', classes: ['guerreiro', 'assassino'], style: 'aco',
    bonus: { atk: 12, agi: 2 }, cost: { minerio_ferro: 6, minerio_cristal: 0, gold: 250 }, work: 30,
    desc: 'Lâmina longa e azulada. Corte firme para a linha de frente.',
  },
  {
    id: 'cajado_runico', name: 'Cajado Rúnico', slot: 'weapon', classes: ['mago'], style: 'runico',
    bonus: { int: 14, hp: 20 }, cost: { minerio_ferro: 2, minerio_cristal: 4, gold: 300 }, work: 40,
    desc: 'Cristal pálido domado por runas. Amplifica as magias.',
  },
  {
    id: 'escudo_pesado', name: 'Escudo Pesado', slot: 'weapon', classes: ['escudeiro'], style: 'pesado',
    bonus: { def: 12, hp: 60 }, cost: { minerio_ferro: 8, minerio_cristal: 0, gold: 300 }, work: 40,
    desc: 'Placa de ferro reforçada que cobre o corpo inteiro.',
  },
  {
    id: 'arco_longo', name: 'Arco Longo', slot: 'weapon', classes: ['arqueiro'], style: 'longo',
    bonus: { atk: 11, agi: 4 }, cost: { minerio_ferro: 3, minerio_cristal: 2, gold: 250 }, work: 35,
    desc: 'Arco de madeira antiga com corda de cristal. Mais alcance de dano.',
  },
  {
    id: 'placas', name: 'Armadura de Placas', slot: 'armor', classes: [], style: 'placas',
    bonus: { def: 7, hp: 70 }, cost: { minerio_ferro: 10, minerio_cristal: 0, gold: 350 }, work: 50,
    desc: 'Proteção pesada para quem aguenta o peso.',
  },
  {
    id: 'manto_cristal', name: 'Manto Cristalino', slot: 'armor', classes: [], style: 'manto',
    bonus: { int: 5, def: 4, hp: 40 }, cost: { minerio_ferro: 0, minerio_cristal: 5, gold: 350 }, work: 45,
    desc: 'Tecido trançado com pó de cristal. Leve e encantado.',
  },
  {
    id: 'arco_composto', name: 'Arco Composto', slot: 'weapon', classes: ['arqueiro'], style: 'composto', workshop: 'marcenaria',
    bonus: { atk: 9, agi: 7 }, cost: { madeira: 10, minerio_ferro: 2, minerio_cristal: 0, gold: 220 }, work: 35,
    desc: 'Lâminas de madeira coladas em camadas. Curto, leve e rápido.',
  },
  {
    id: 'lanca_freixo', name: 'Lança de Freixo', slot: 'weapon', classes: ['guerreiro'], style: 'freixo', workshop: 'marcenaria',
    bonus: { atk: 10, agi: 5 }, cost: { madeira: 9, minerio_ferro: 3, minerio_cristal: 0, gold: 220 }, work: 30,
    desc: 'Haste que verga e não quebra, com ponta de ferro.',
  },
  {
    id: 'escudo_carvalho', name: 'Escudo de Carvalho', slot: 'weapon', classes: ['escudeiro'], style: 'carvalho', workshop: 'marcenaria',
    bonus: { def: 9, hp: 90 }, cost: { madeira: 12, minerio_ferro: 2, minerio_cristal: 0, gold: 250 }, work: 40,
    desc: 'Tábuas grossas com aro de ferro. Absorve mais do que desvia.',
  },
];

/** O que cada oficina faz. */
export const FORGE_RECIPES = RECIPES.filter((r) => !r.workshop);
export const WOOD_RECIPES = RECIPES.filter((r) => r.workshop === 'marcenaria');

export const recipeById = (id: string) => RECIPES.find((r) => r.id === id);
/** V3.0: a Forja já existe desde o início (os primeiros andares exigem armas forjadas). */
export const FORGE_UNLOCK_FLOOR = 0;
