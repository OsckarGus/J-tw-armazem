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
  /** Receita rara: Proficiência de Ofício do Mestre, e só com o minigame (V9.0). */
  minCraft?: number;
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
  {
    id: 'lamina_damasco', name: 'Lâmina de Damasco', slot: 'weapon', classes: ['guerreiro', 'assassino'], style: 'damasco', minCraft: 3,
    bonus: { atk: 15, agi: 4 }, cost: { minerio_ferro: 12, minerio_cristal: 2, gold: 600 }, work: 50,
    desc: 'Aço dobrado cem vezes. As ondas na lâmina não são enfeite.',
  },
  {
    id: 'armadura_escamas', name: 'Armadura de Escamas', slot: 'armor', classes: [], style: 'escamas', minCraft: 5,
    bonus: { def: 9, hp: 95 }, cost: { minerio_ferro: 16, minerio_cristal: 3, gold: 800 }, work: 65,
    desc: 'Centenas de escamas costuradas uma a uma. Dobra com o corpo.',
  },
  {
    id: 'cajado_obsidiana', name: 'Cajado de Obsidiana', slot: 'weapon', classes: ['mago'], style: 'obsidiana', minCraft: 8,
    bonus: { int: 18, hp: 35 }, cost: { minerio_ferro: 4, minerio_cristal: 9, gold: 1000 }, work: 70,
    desc: 'Vidro negro que engole a luz e devolve em chamas.',
  },
  {
    id: 'arco_teixo', name: 'Arco de Teixo Ancestral', slot: 'weapon', classes: ['arqueiro'], style: 'teixo', workshop: 'marcenaria', minCraft: 4,
    bonus: { atk: 14, agi: 6 }, cost: { madeira: 18, minerio_ferro: 3, minerio_cristal: 2, gold: 650 }, work: 50,
    desc: 'De uma árvore mais velha que a Torre. A corda canta ao soltar.',
  },
  {
    id: 'escudo_cerne', name: 'Escudo de Cerne', slot: 'weapon', classes: ['escudeiro'], style: 'cerne', workshop: 'marcenaria', minCraft: 6,
    bonus: { def: 14, hp: 100 }, cost: { madeira: 22, minerio_ferro: 5, minerio_cristal: 0, gold: 800 }, work: 60,
    desc: 'Só o coração da tora, curado em fogo lento. Quase pedra.',
  },
];

/** O que cada oficina faz. */
export const FORGE_RECIPES = RECIPES.filter((r) => !r.workshop);
export const WOOD_RECIPES = RECIPES.filter((r) => r.workshop === 'marcenaria');

export const recipeById = (id: string) => RECIPES.find((r) => r.id === id);
/** V3.0: a Forja já existe desde o início (os primeiros andares exigem armas forjadas). */
export const FORGE_UNLOCK_FLOOR = 0;
