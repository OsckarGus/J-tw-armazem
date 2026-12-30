import type { ItemBag } from '../game/inventory';

export type DungeonId = 'minas_minerio' | 'despensa' | 'camara_ascensao';

export interface DungeonDef {
  id: DungeonId;
  name: string;
  desc: string;
  /** Capítulo da Torre que empresta cenário e monstros. */
  chapter: number;
  /** Nível I a V: andar equivalente e melhor andar da Torre que o libera. */
  tiers: { floorEq: number; unlockAt: number }[];
  /** Itens de uma vitória (nível 1 a 5), antes de dificuldade e Maestria. */
  drops: (tier: number) => ItemBag;
  gold: (tier: number) => number;
}

export const DUNGEON_TIERS = [
  { floorEq: 3, unlockAt: 0 },
  { floorEq: 8, unlockAt: 5 },
  { floorEq: 15, unlockAt: 10 },
  { floorEq: 25, unlockAt: 20 },
  { floorEq: 40, unlockAt: 30 },
];
export const DUNGEON_RUNS_PER_DAY = 3;
export const TIER_NAME = ['', 'I', 'II', 'III', 'IV', 'V'];

const at = (list: number[]) => (tier: number) => list[tier - 1];
const gold = at([200, 400, 800, 1400, 2200]);

const IRON = at([6, 10, 16, 24, 34]);
const CRYSTAL = at([2, 4, 7, 11, 16]);
const FOOD = at([6, 10, 14, 20, 28]);
const POTION = at([1, 1, 2, 2, 3]);
const SCROLL = at([0, 0, 1, 1, 2]);
const STONE = at([1, 2, 3, 4, 5]);
const BOOK = at([0, 0, 0, 1, 2]);

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'minas_minerio', name: 'Minas de Minério', chapter: 1, tiers: DUNGEON_TIERS, gold,
    desc: 'Galerias que voltam a crescer toda noite. Os bichos também.',
    drops: (t) => ({ minerio_ferro: IRON(t), minerio_cristal: CRYSTAL(t) }),
  },
  {
    id: 'despensa', name: 'Despensa Abandonada', chapter: 0, tiers: DUNGEON_TIERS, gold,
    desc: 'O armazém do porto ainda guarda caixotes que ninguém veio buscar.',
    drops: (t) => ({ racao: FOOD(t), pocao: POTION(t), pergaminho: SCROLL(t) }),
  },
  {
    id: 'camara_ascensao', name: 'Câmara da Ascensão', chapter: 8, tiers: DUNGEON_TIERS, gold,
    desc: 'Aqui as estrelas dos heróis antigos viraram pedra.',
    drops: (t) => ({ pedra_promocao: STONE(t), livro_habilidade: BOOK(t) }),
  },
];

export const dungeonById = (id: string) => DUNGEONS.find((d) => d.id === id);
export const dungeonName = (d: { id: string; tier: number }) => `${dungeonById(d.id)?.name ?? 'Masmorra'} ${TIER_NAME[d.tier] ?? ''}`;
