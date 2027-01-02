import type { HomeWorldId, Rewards } from '../types';
import { HOME_WORLDS, HOME_WORLD_IDS } from './memories';

export type OperationBiome = 'floresta' | 'ruinas' | 'neve' | 'costa' | 'mundo_natal' | 'fenda';
export type OperationBlock = 'viagem' | 'acampamento' | 'combate' | 'descoberta' | 'elite';

export interface OperationTemplate {
  id: string;
  name: string;
  desc: string;
  biome: OperationBiome;
  hours: 1 | 2 | 4 | 8 | 12;
  /** true = Provação Solitária (exatamente 1 herói). */
  solo: boolean;
  minHeroes: number;
  maxHeroes: number;
  /** Ameaça base (compare com `operationPower`). */
  power: number;
  /** Peso de cada tipo de bloco de 15 min. */
  weights: Record<Exclude<OperationBlock, 'elite'>, number> & { elite?: number };
  rewards: Rewards;
  /** História Pessoal: o mundo natal de quem a puxa (V8.0). */
  home?: HomeWorldId;
  /** Só o Sistema abre esta missão (V9.0). */
  forced?: boolean;
}

export const BIOME_NAME: Record<OperationBiome, string> = { floresta: 'Floresta', ruinas: 'Ruínas', neve: 'Neve', costa: 'Costa', mundo_natal: 'Mundo natal', fenda: 'Fenda' };

const squad = { viagem: 34, acampamento: 16, combate: 38, descoberta: 12 };
const trial = { viagem: 30, acampamento: 14, combate: 46, descoberta: 10 };

export const OPERATIONS: OperationTemplate[] = [
  {
    id: 'patrulha_costa', name: 'Patrulha da Costa', biome: 'costa', hours: 2, solo: false, minHeroes: 2, maxHeroes: 3, power: 22, weights: squad,
    desc: 'Rondar as praias e afugentar o que o mar trouxe.',
    rewards: { gold: 300, gems: 0, xp: 150, items: { minerio_ferro: 5 } },
  },
  {
    id: 'ruinas_vale', name: 'Ruínas do Vale', biome: 'ruinas', hours: 4, solo: false, minHeroes: 2, maxHeroes: 4, power: 34, weights: { ...squad, descoberta: 18 },
    desc: 'Vasculhar salões soterrados atrás de metal antigo.',
    rewards: { gold: 700, gems: 0, xp: 320, items: { minerio_ferro: 12, minerio_cristal: 3 } },
  },
  {
    id: 'cacada_neve', name: 'Caçada na Neve', biome: 'neve', hours: 8, solo: false, minHeroes: 3, maxHeroes: 5, power: 46, weights: squad,
    desc: 'Rastrear feras pelo passo congelado. Poucos fogos, muitas pegadas.',
    rewards: { gold: 1500, gems: 0, xp: 700, items: { minerio_ferro: 22, minerio_cristal: 8, pedra_promocao: 1 } },
  },
  {
    id: 'provacao_floresta', name: 'Provação da Mata', biome: 'floresta', hours: 2, solo: true, minHeroes: 1, maxHeroes: 1, power: 24, weights: trial,
    desc: 'Um herói, uma trilha e nenhum reforço.',
    rewards: { gold: 600, gems: 0, xp: 320, items: { minerio_ferro: 10, minerio_cristal: 1 } },
  },
  {
    id: 'provacao_ruinas', name: 'Provação das Ruínas', biome: 'ruinas', hours: 4, solo: true, minHeroes: 1, maxHeroes: 1, power: 36, weights: trial,
    desc: 'Descer sozinho até a câmara selada e voltar.',
    rewards: { gold: 1400, gems: 0, xp: 680, items: { minerio_ferro: 22, minerio_cristal: 6, pedra_promocao: 1 } },
  },
  {
    id: 'provacao_gemeos', name: 'Provação dos Gêmeos de Elite', biome: 'ruinas', hours: 4, solo: true, minHeroes: 1, maxHeroes: 1, power: 40,
    weights: { viagem: 28, acampamento: 14, combate: 28, descoberta: 8, elite: 18 },
    desc: 'Dois guardiões iguais, que lutam como um só. O duelo final é certo.',
    rewards: { gold: 2000, gems: 0, xp: 950, items: { minerio_ferro: 28, minerio_cristal: 9, pedra_promocao: 4 } },
  },
  {
    id: 'provacao_neve', name: 'Provação do Gelo', biome: 'neve', hours: 8, solo: true, minHeroes: 1, maxHeroes: 1, power: 50, weights: trial,
    desc: 'Uma noite inteira contra o frio e o que caça nele.',
    rewards: { gold: 3000, gems: 0, xp: 1500, items: { minerio_ferro: 42, minerio_cristal: 15, pedra_promocao: 3 } },
  },
];

/** Missões da História Pessoal (V8.0), fora da lista comum: uma por mundo, no nível do Andar 70. */
export const HOME_OPERATIONS: OperationTemplate[] = HOME_WORLD_IDS.map((id) => ({
  id: `natal_${id}`, name: `História Pessoal: ${HOME_WORLDS[id].name}`, biome: 'mundo_natal', hours: 12, solo: false, minHeroes: 1, maxHeroes: 5, power: 460, home: id,
  weights: { viagem: 30, acampamento: 16, combate: 40, descoberta: 14 },
  desc: 'O Altar abre o caminho de volta uma única vez. Quem foi arrancado de casa pode terminar o que ficou para trás.',
  rewards: { gold: 5000, gems: 0, xp: 4000, items: { pedra_alma: 5, minerio_mitico: 1 } },
}));

/** Missão Forçada (V9.0), fora da lista. O perigo e as horas de cada uma ficam gravados na própria operação. */
export const RIFT_ID = 'fenda';
export const RIFT_OPERATION: OperationTemplate = {
  id: RIFT_ID, name: 'Fenda do Sistema', biome: 'fenda', hours: 1, solo: true, minHeroes: 1, maxHeroes: 1, power: 0, weights: trial, forced: true,
  desc: 'O Sistema escolheu sozinho. Só um herói, e nenhum aviso.',
  rewards: { gold: 800, gems: 0, xp: 500, items: { minerio_ferro: 12, minerio_cristal: 3, pedra_promocao: 1 } },
};

export const operationById = (id: string) => (id === RIFT_ID ? RIFT_OPERATION : undefined) ?? OPERATIONS.find((o) => o.id === id) ?? HOME_OPERATIONS.find((o) => o.id === id);
/** Nome do lugar para o Memorial. */
export const operationPlace = (t: OperationTemplate) => (t.forced ? t.name : t.solo ? `Provação Solitária: ${BIOME_NAME[t.biome]}` : t.name);
