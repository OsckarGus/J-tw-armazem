export type OperationBiome = 'floresta' | 'ruinas' | 'neve' | 'costa';
export type OperationBlock = 'viagem' | 'acampamento' | 'combate' | 'descoberta';

export interface OperationTemplate {
  id: string;
  name: string;
  desc: string;
  biome: OperationBiome;
  hours: 2 | 4 | 8;
  /** true = Provação Solitária (exatamente 1 herói). */
  solo: boolean;
  minHeroes: number;
  maxHeroes: number;
  /** Ameaça base (compare com `operationPower`). */
  power: number;
  /** Peso de cada tipo de bloco de 15 min. */
  weights: Record<OperationBlock, number>;
  rewards: { gold: number; ferro: number; cristal: number; essence: number; xp: number };
}

export const BIOME_NAME: Record<OperationBiome, string> = { floresta: 'Floresta', ruinas: 'Ruínas', neve: 'Neve', costa: 'Costa' };

const squad = { viagem: 34, acampamento: 16, combate: 38, descoberta: 12 };
const trial = { viagem: 30, acampamento: 14, combate: 46, descoberta: 10 };

export const OPERATIONS: OperationTemplate[] = [
  {
    id: 'patrulha_costa', name: 'Patrulha da Costa', biome: 'costa', hours: 2, solo: false, minHeroes: 2, maxHeroes: 3, power: 22, weights: squad,
    desc: 'Rondar as praias e afugentar o que o mar trouxe.',
    rewards: { gold: 300, ferro: 5, cristal: 0, essence: 0, xp: 150 },
  },
  {
    id: 'ruinas_vale', name: 'Ruínas do Vale', biome: 'ruinas', hours: 4, solo: false, minHeroes: 2, maxHeroes: 4, power: 34, weights: { ...squad, descoberta: 18 },
    desc: 'Vasculhar salões soterrados atrás de metal antigo.',
    rewards: { gold: 700, ferro: 12, cristal: 3, essence: 0, xp: 320 },
  },
  {
    id: 'cacada_neve', name: 'Caçada na Neve', biome: 'neve', hours: 8, solo: false, minHeroes: 3, maxHeroes: 5, power: 46, weights: squad,
    desc: 'Rastrear feras pelo passo congelado. Poucos fogos, muitas pegadas.',
    rewards: { gold: 1500, ferro: 22, cristal: 8, essence: 1, xp: 700 },
  },
  {
    id: 'provacao_floresta', name: 'Provação da Mata', biome: 'floresta', hours: 2, solo: true, minHeroes: 1, maxHeroes: 1, power: 24, weights: trial,
    desc: 'Um herói, uma trilha e nenhum reforço.',
    rewards: { gold: 600, ferro: 10, cristal: 1, essence: 0, xp: 320 },
  },
  {
    id: 'provacao_ruinas', name: 'Provação das Ruínas', biome: 'ruinas', hours: 4, solo: true, minHeroes: 1, maxHeroes: 1, power: 36, weights: trial,
    desc: 'Descer sozinho até a câmara selada e voltar.',
    rewards: { gold: 1400, ferro: 22, cristal: 6, essence: 1, xp: 680 },
  },
  {
    id: 'provacao_neve', name: 'Provação do Gelo', biome: 'neve', hours: 8, solo: true, minHeroes: 1, maxHeroes: 1, power: 50, weights: trial,
    desc: 'Uma noite inteira contra o frio e o que caça nele.',
    rewards: { gold: 3000, ferro: 42, cristal: 15, essence: 3, xp: 1500 },
  },
];

export const operationById = (id: string) => OPERATIONS.find((o) => o.id === id);
/** Nome do lugar para o Memorial. */
export const operationPlace = (t: OperationTemplate) => (t.solo ? `Provação Solitária: ${BIOME_NAME[t.biome]}` : t.name);
