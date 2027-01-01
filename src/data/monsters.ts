export type MonsterKind = 'slime' | 'bat' | 'goblin' | 'skeleton' | 'spider' | 'ghost';
import type { ChapterBossKind } from '../game/towerLore';

/** Chefes antigos (V1) continuam aqui para compatibilidade; a V2.1 usa os chefes de capítulo. */
export type BossKind = 'rei_slime' | 'ogro' | 'lich' | 'cavaleiro' | 'dragao' | ChapterBossKind;

export interface MonsterDef {
  name: string;
  hp: number;
  atk: number;
  def: number;
  agi: number;
  range: number;
  speed: number;
  size: number;
}

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  slime: { name: 'Slime', hp: 35, atk: 5, def: 1, agi: 4, range: 14, speed: 22, size: 12 },
  bat: { name: 'Morcego', hp: 22, atk: 4, def: 0, agi: 12, range: 14, speed: 45, size: 12 },
  goblin: { name: 'Goblin', hp: 45, atk: 7, def: 3, agi: 6, range: 14, speed: 30, size: 12 },
  skeleton: { name: 'Esqueleto Arqueiro', hp: 32, atk: 6, def: 2, agi: 5, range: 90, speed: 24, size: 12 },
  spider: { name: 'Aranha', hp: 40, atk: 8, def: 2, agi: 9, range: 14, speed: 38, size: 12 },
  ghost: { name: 'Espectro', hp: 38, atk: 9, def: 4, agi: 7, range: 70, speed: 26, size: 12 },
};

export const BOSSES: Record<BossKind, MonsterDef> = {
  rei_slime: { name: 'Rei Slime', hp: 260, atk: 10, def: 4, agi: 4, range: 20, speed: 16, size: 24 },
  ogro: { name: 'Ogro Chefe', hp: 360, atk: 14, def: 6, agi: 4, range: 22, speed: 18, size: 24 },
  lich: { name: 'Lich', hp: 300, atk: 15, def: 5, agi: 6, range: 100, speed: 14, size: 24 },
  cavaleiro: { name: 'Cavaleiro Sombrio', hp: 420, atk: 16, def: 10, agi: 7, range: 22, speed: 22, size: 24 },
  dragao: { name: 'Dragão Jovem', hp: 520, atk: 18, def: 8, agi: 6, range: 90, speed: 16, size: 24 },
  sentinela: { name: 'Sentinela de Ferro Oxidado', hp: 330, atk: 11, def: 9, agi: 3, range: 22, speed: 14, size: 24 },
  capataz: { name: 'Capataz Cristalizado', hp: 400, atk: 13, def: 7, agi: 5, range: 22, speed: 18, size: 24 },
  vane: { name: 'General Vane, o Sitiante', hp: 440, atk: 14, def: 8, agi: 7, range: 22, speed: 20, size: 24 },
  arcebispo: { name: 'Arcebispo das Cinzas', hp: 420, atk: 14, def: 6, agi: 6, range: 95, speed: 14, size: 24 },
  soberano: { name: 'Soberano Selado', hp: 560, atk: 16, def: 9, agi: 7, range: 24, speed: 18, size: 24 },
  arquivista: { name: 'O Arquivista Cego', hp: 520, atk: 15, def: 8, agi: 6, range: 90, speed: 14, size: 24 },
  reflexo: { name: 'O Reflexo Distorcido', hp: 480, atk: 14, def: 9, agi: 8, range: 24, speed: 20, size: 24 },
  comandante: { name: 'O Comandante Renegado', hp: 620, atk: 17, def: 11, agi: 7, range: 24, speed: 20, size: 24 },
  valquiria: { name: 'A Valquíria Esquecida', hp: 480, atk: 15, def: 9, agi: 11, range: 24, speed: 30, size: 24 },
  arquiteto: { name: 'O Arquiteto do Abismo', hp: 300, atk: 11, def: 11, agi: 8, range: 95, speed: 16, size: 24 },
  // Arcos 3 e 4
  crupie: { name: 'O Crupiê de Mil Mãos', hp: 700, atk: 20, def: 9, agi: 8, range: 90, speed: 16, size: 24 },
  vigia: { name: 'O Vigia Sem Pálpebras', hp: 1000, atk: 31, def: 8, agi: 7, range: 95, speed: 14, size: 24 },
  tecela: { name: 'A Tecelã de Almas', hp: 480, atk: 14, def: 9, agi: 8, range: 90, speed: 16, size: 24 },
  mestre_caido: { name: 'O Mestre Que Desistiu', hp: 560, atk: 16, def: 10, agi: 8, range: 24, speed: 20, size: 24 },
  juiz: { name: 'O Juiz das Balanças', hp: 580, atk: 15, def: 11, agi: 6, range: 24, speed: 16, size: 24 },
  raiz: { name: 'A Raiz Primordial', hp: 760, atk: 20, def: 11, agi: 5, range: 24, speed: 14, size: 24 },
  leviata: { name: 'O Leviatã das Rotas', hp: 560, atk: 15, def: 9, agi: 7, range: 90, speed: 16, size: 24 },
  escriba: { name: 'O Escriba Administrador', hp: 520, atk: 15, def: 9, agi: 8, range: 95, speed: 14, size: 24 },
  gemeos: { name: 'Os Administradores Gêmeos', hp: 310, atk: 12, def: 9, agi: 8, range: 24, speed: 22, size: 24 },
  primeiro: { name: 'O Primeiro Administrador', hp: 560, atk: 14, def: 11, agi: 9, range: 95, speed: 16, size: 24 },
};

/** Monstros de cada capítulo (Porto, Minas, Muralha, Catedral, Trono). */
export const CHAPTER_MONSTERS: MonsterKind[][] = [
  ['slime', 'bat', 'goblin'],
  ['spider', 'bat', 'slime'],
  ['skeleton', 'goblin', 'ghost'],
  ['ghost', 'skeleton', 'spider'],
  ['ghost', 'skeleton', 'spider', 'goblin'],
  // Arco 2
  ['bat', 'ghost', 'skeleton'],
  ['slime', 'spider', 'ghost'],
  ['goblin', 'skeleton', 'spider'],
  ['ghost', 'skeleton', 'bat'],
  ['ghost', 'spider', 'skeleton', 'goblin'],
  // Arco 3
  ['skeleton', 'goblin', 'bat'],
  ['bat', 'ghost', 'spider'],
  ['goblin', 'spider', 'skeleton'],
  ['ghost', 'skeleton', 'goblin'],
  ['skeleton', 'ghost', 'goblin', 'bat'],
  // Arco 4
  ['spider', 'slime', 'goblin'],
  ['slime', 'ghost', 'bat'],
  ['goblin', 'skeleton', 'ghost'],
  ['ghost', 'skeleton', 'spider', 'goblin'],
  ['ghost', 'skeleton', 'spider', 'goblin', 'bat'],
];

/** Elite que fecha os andares sem chefe (1–4 de cada capítulo). */
export const CHAPTER_ELITE: MonsterKind[] = ['goblin', 'spider', 'skeleton', 'ghost', 'ghost', 'skeleton', 'spider', 'goblin', 'ghost', 'ghost',
  'skeleton', 'ghost', 'goblin', 'skeleton', 'ghost', 'spider', 'slime', 'goblin', 'skeleton', 'ghost'];
export const ELITE_MULT = { hp: 4, atk: 1.6 };
/** Chefes de capítulo são o desafio de cada bloco de 5 andares. */
export const CHAPTER_BOSS_MULT = { hp: 1.7, atk: 1.2 };
