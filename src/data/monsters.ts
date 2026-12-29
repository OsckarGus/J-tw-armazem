export type MonsterKind = 'slime' | 'bat' | 'goblin' | 'skeleton' | 'spider' | 'ghost';
export type BossKind = 'rei_slime' | 'ogro' | 'lich' | 'cavaleiro' | 'dragao';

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
};

/** Monstros disponíveis por tier de andares (1–5, 6–10, ...). */
export const TIER_MONSTERS: MonsterKind[][] = [
  ['slime', 'bat', 'goblin'],
  ['goblin', 'skeleton', 'bat', 'spider'],
  ['skeleton', 'spider', 'ghost'],
  ['ghost', 'spider', 'skeleton', 'goblin'],
];

export const BOSS_ORDER: BossKind[] = ['rei_slime', 'ogro', 'lich', 'cavaleiro', 'dragao'];
