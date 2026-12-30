import type { HeroClass, Rarity, Stats, TraitId } from '../types';

export const RARITY_INFO: Record<Rarity, { label: string; color: string; glow: string; mult: number }> = {
  1: { label: 'Comum', color: '#9ca3af', glow: '#d1d5db', mult: 1 },
  2: { label: 'Incomum', color: '#22c55e', glow: '#86efac', mult: 1.15 },
  3: { label: 'Raro', color: '#3b82f6', glow: '#93c5fd', mult: 1.35 },
  4: { label: 'Épico', color: '#a855f7', glow: '#d8b4fe', mult: 1.6 },
  5: { label: 'Lendário', color: '#f59e0b', glow: '#fde68a', mult: 1.9 },
  6: { label: 'Carmesim', color: '#dc2626', glow: '#fca5a5', mult: 2.35 },
  7: { label: 'Dourado Prismático', color: '#fde047', glow: '#fef9c3', mult: 2.9 },
};

export const MAX_RARITY = 7;
/** Teto de nível por estrela (V3.0). */
export const LEVEL_CAP_BY_RARITY: Record<Rarity, number> = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50, 6: 65, 7: 80 };
/** Cores do arco-íris da aura 7★. */
export const PRISM = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'];

export interface ClassInfo {
  name: string;
  icon: string;
  base: Stats;
  growth: Stats;
  /** Alcance de ataque em px na arena. */
  range: number;
  front: boolean;
  startSkill: string;
  lv5Skill: string;
}

export const CLASS_INFO: Record<HeroClass, ClassInfo> = {
  guerreiro: {
    name: 'Guerreiro', icon: '⚔',
    base: { hp: 120, atk: 14, def: 8, agi: 6, int: 3 },
    growth: { hp: 12, atk: 1.6, def: 0.9, agi: 0.5, int: 0.2 },
    range: 16, front: true, startSkill: 'golpe_pesado', lv5Skill: 'giro_lamina',
  },
  arqueiro: {
    name: 'Arqueiro', icon: '➶',
    base: { hp: 85, atk: 13, def: 4, agi: 11, int: 5 },
    growth: { hp: 8, atk: 1.5, def: 0.4, agi: 1, int: 0.4 },
    range: 110, front: false, startSkill: 'tiro_perfurante', lv5Skill: 'chuva_flechas',
  },
  mago: {
    name: 'Mago', icon: '✦',
    base: { hp: 70, atk: 6, def: 3, agi: 6, int: 15 },
    growth: { hp: 6, atk: 0.4, def: 0.3, agi: 0.5, int: 1.8 },
    range: 100, front: false, startSkill: 'missil_arcano', lv5Skill: 'nova_gelo',
  },
  escudeiro: {
    name: 'Escudeiro', icon: '⛨',
    base: { hp: 150, atk: 8, def: 14, agi: 4, int: 4 },
    growth: { hp: 16, atk: 0.8, def: 1.5, agi: 0.3, int: 0.3 },
    range: 16, front: true, startSkill: 'provocar', lv5Skill: 'muralha',
  },
  assassino: {
    name: 'Assassino', icon: '🗡',
    base: { hp: 80, atk: 16, def: 4, agi: 14, int: 4 },
    growth: { hp: 7, atk: 1.8, def: 0.4, agi: 1.2, int: 0.3 },
    range: 16, front: true, startSkill: 'golpe_sombrio', lv5Skill: 'veneno',
  },
};

export const HERO_CLASSES = Object.keys(CLASS_INFO) as HeroClass[];

export interface TraitInfo {
  name: string;
  desc: string;
  good: boolean;
  mods: Partial<{
    train: number; study: number; cook: number; hunger: number; energyCost: number;
    atk: number; def: number; hp: number; crit: number; chat: number; lowHpAtk: number; flee: boolean;
  }>;
}

export const TRAITS: Record<TraitId, TraitInfo> = {
  esforcado: { name: 'Esforçado', desc: '+30% ganhos no Campo de Treino.', good: true, mods: { train: 1.3 } },
  medroso: { name: 'Medroso', desc: 'Recua quando está com pouca vida. −10% ATQ.', good: false, mods: { atk: 0.9, flee: true } },
  glutao: { name: 'Glutão', desc: 'Fica com fome 2x mais rápido, mas cozinha +20%.', good: false, mods: { hunger: 2, cook: 1.2 } },
  corajoso: { name: 'Corajoso', desc: '+12% ATQ em combate.', good: true, mods: { atk: 1.12 } },
  preguicoso: { name: 'Preguiçoso', desc: '−25% ganhos em tarefas, gasta menos energia.', good: false, mods: { train: 0.75, study: 0.75, cook: 0.75, energyCost: 0.6 } },
  genio: { name: 'Gênio', desc: '+40% ganhos na Biblioteca.', good: true, mods: { study: 1.4 } },
  sortudo: { name: 'Sortudo', desc: '+10% chance de crítico.', good: true, mods: { crit: 0.1 } },
  teimoso: { name: 'Teimoso', desc: '+15% DEF, −10% estudo.', good: true, mods: { def: 1.15, study: 0.9 } },
  sociavel: { name: 'Sociável', desc: 'Conversa muito na ilha. Tarefas gastam −15% energia.', good: true, mods: { chat: 3, energyCost: 0.85 } },
  fragil: { name: 'Frágil', desc: '−15% HP máximo.', good: false, mods: { hp: 0.85 } },
  berserker: { name: 'Berserker', desc: '+40% ATQ com menos de 35% de vida.', good: true, mods: { lowHpAtk: 1.4 } },
  cozinheiro: { name: 'Cozinheiro Nato', desc: '+50% eficiência na Cozinha.', good: true, mods: { cook: 1.5 } },
};

export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

export const NAME_PARTS = {
  start: ['Ka', 'Ri', 'Lu', 'Mo', 'Ta', 'Ze', 'Vi', 'No', 'Sa', 'Ei', 'Ju', 'Ha', 'Ro', 'Bel', 'Dra', 'Fen', 'Gal', 'Is', 'Kor', 'Mi', 'Ny', 'Or', 'Pya', 'Quin', 'Sel', 'Tor', 'Ul', 'Vex', 'Yu', 'Zan'],
  mid: ['', '', 'ra', 'el', 'an', 'ki', 'lo', 'ri', 'ven', 'sa', 'mi', 'dor', 'li', 'ta'],
  end: ['n', 'ra', 'el', 'o', 'us', 'ia', 'ir', 'ek', 'yn', 'a', 'or', 'is', 'ae', 'um', 'ion'],
  epithet: ['da Névoa', 'Punho-de-Ferro', 'o Pequeno', 'Olhos-de-Lince', 'da Aurora', 'Sem-Sono', 'Meia-Lua', 'do Vale', 'Brasa', 'o Quieto', 'Pé-Leve', 'Coração-de-Pedra'],
};

export const WEAPONS: Record<HeroClass, string[]> = {
  guerreiro: ['Espada Enferrujada', 'Espada de Ferro', 'Lâmina de Aço', 'Montante Rúnico', 'Lâmina Solar', 'Lâmina Carmesim', 'Aurora Prismática'],
  arqueiro: ['Arco de Galho', 'Arco Curto', 'Arco Longo', 'Arco Élfico', 'Arco da Tempestade', 'Arco Sangrento', 'Arco do Horizonte'],
  mago: ['Cajado Torto', 'Cajado de Carvalho', 'Bastão Cristalino', 'Cetro Astral', 'Cajado do Vazio', 'Cetro Rubro', 'Báculo Prismático'],
  escudeiro: ['Escudo de Tábuas', 'Escudo de Bronze', 'Escudo Torre', 'Égide Rúnica', 'Bastião Celeste', 'Muralha Carmesim', 'Égide Prismática'],
  assassino: ['Faca Cega', 'Adagas Gêmeas', 'Kris Sombria', 'Presas de Víbora', 'Lâminas do Eclipse', 'Presas Rubras', 'Lâminas do Prisma'],
};

export const ARMORS = ['Trapos', 'Couro Batido', 'Cota de Malha', 'Placas Gravadas', 'Manto Estelar', 'Couraça Carmesim', 'Manto Prismático'];
