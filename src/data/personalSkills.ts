import type { HeroClass, PersonalRank, StatMods } from '../types';

/** Habilidade Pessoal (V9.0): uma por herói, sorteada pelo id dentro da classe. Não é traço. */
export interface PersonalSkill {
  id: string;
  name: string;
  /** O que cada degrau acrescenta, em palavras. */
  desc: string;
  classes: HeroClass[];
  /** Por degrau de rank. */
  mods: StatMods;
  /** Menos perda de Sanidade por degrau. */
  calm?: number;
  /** Imune a Pânico deste rank em diante. */
  coldFrom?: PersonalRank;
}

export const PERSONAL_RANKS: PersonalRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'EX'];
/** Degraus de efeito: F não faz nada e EX vale o dobro do S. */
export const RANK_STEP: Record<PersonalRank, number> = { F: 0, E: 1, D: 2, C: 3, B: 4, A: 5, S: 6, EX: 12 };
/** Marcas de provação para sair de cada rank. */
export const MARKS_TO_NEXT: Record<PersonalRank, number | null> = { F: 1, E: 2, D: 3, C: 4, B: 5, A: 6, S: 8, EX: null };
export const RANK_COLOR: Record<PersonalRank, string> = { F: '#94a3b8', E: '#a3e635', D: '#4ade80', C: '#38bdf8', B: '#818cf8', A: '#e879f9', S: '#fbbf24', EX: '#f0abfc' };

const ALL: HeroClass[] = ['guerreiro', 'arqueiro', 'mago', 'escudeiro', 'assassino'];
export const PERSONAL_SKILLS: PersonalSkill[] = [
  { id: 'logica_combate', name: 'Lógica de Combate', desc: '+1% de crítico e +1% de ATQ por rank', classes: ['guerreiro', 'arqueiro', 'assassino'], mods: { crit: 0.01, atk: 0.01 } },
  { id: 'mira_precisa', name: 'Mira Precisa', desc: '+1,5% de ATQ por rank', classes: ['arqueiro'], mods: { atk: 0.015 } },
  { id: 'pele_ferro', name: 'Pele de Ferro', desc: '+1,5% de DEF por rank', classes: ['guerreiro', 'escudeiro'], mods: { def: 0.015 } },
  { id: 'passo_fantasma', name: 'Passo Fantasma', desc: '+1,5% de AGI por rank', classes: ['assassino', 'arqueiro'], mods: { agi: 0.015 } },
  { id: 'mente_afiada', name: 'Mente Afiada', desc: '+1,5% de INT por rank', classes: ['mago'], mods: { int: 0.015 } },
  { id: 'instinto', name: 'Instinto de Sobrevivência', desc: '+2% de HP por rank', classes: ALL, mods: { hp: 0.02 } },
  { id: 'vontade', name: 'Vontade Inabalável', desc: '−5% de perda de Sanidade por rank', classes: ALL, mods: {}, calm: 0.05 },
  { id: 'sangue_frio', name: 'Sangue Frio', desc: '+1% de DEF por rank. Do rank B em diante, imune a Pânico', classes: ALL, mods: { def: 0.01 }, coldFrom: 'B' },
  { id: 'golpe_limpo', name: 'Golpe Limpo', desc: '+1,5% de crítico por rank', classes: ['guerreiro', 'assassino'], mods: { crit: 0.015 } },
  { id: 'reservatorio', name: 'Reservatório de Mana', desc: '+1% de INT e +1% de HP por rank', classes: ['mago'], mods: { int: 0.01, hp: 0.01 } },
  { id: 'muralha', name: 'Muralha Viva', desc: '+1% de HP e +1% de DEF por rank', classes: ['escudeiro'], mods: { hp: 0.01, def: 0.01 } },
  { id: 'ritmo_caca', name: 'Ritmo de Caça', desc: '+1% de ATQ e +1% de AGI por rank', classes: ['arqueiro', 'guerreiro', 'assassino'], mods: { atk: 0.01, agi: 0.01 } },
];
