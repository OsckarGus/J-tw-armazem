import type { HomeWorldId, StatMods } from '../types';

export interface HiddenPassive {
  id: string;
  name: string;
  desc: string;
  mods: StatMods;
}

export interface HomeWorld {
  name: string;
  /** "do Reino Caído", para títulos e frases. */
  of: string;
  color: string;
  /** Um fragmento por promoção, nesta ordem. */
  fragments: [string, string, string, string, string, string];
  /** Despertam no 2º e no 4º fragmento. */
  passives: [HiddenPassive, HiddenPassive];
}

/** Mundos natais (V7.0): de onde cada herói foi arrancado pelo Altar. */
export const HOME_WORLDS: Record<HomeWorldId, HomeWorld> = {
  reino_caido: {
    name: 'Reino Caído', of: 'do Reino Caído', color: '#f59e0b',
    fragments: [
      'Um estandarte queimando. Eu segurava a outra ponta.',
      'O rei pediu que fechássemos os portões. Ainda havia gente lá fora.',
      'Minha irmã contava os sinos. Pararam no sétimo.',
      'Jurei lealdade a uma coroa que já estava vazia.',
      'O inimigo usava o nosso brasão. Sempre usou.',
      'Lembro do meu nome inteiro agora. Era o último da linhagem.',
    ],
    passives: [
      { id: 'juramento_real', name: 'Juramento Real', desc: '+8% DEF', mods: { def: 0.08 } },
      { id: 'furia_do_exilado', name: 'Fúria do Exilado', desc: '+6% ATQ e +3% de crítico', mods: { atk: 0.06, crit: 0.03 } },
    ],
  },
  deserto_vidro: {
    name: 'Deserto de Vidro', of: 'do Deserto de Vidro', color: '#67e8f9',
    fragments: [
      'A areia derreteu numa tarde só. O barulho durou anos.',
      'Andávamos de noite, porque de dia o chão cortava a luz.',
      'Meu pai lapidava miragens. Vendia a água que não existia.',
      'Vi meu reflexo andar sem mim até a beira da duna.',
      'Debaixo do vidro havia uma cidade, e ela olhava para cima.',
      'Fui eu quem acendeu o fogo que derreteu o deserto.',
    ],
    passives: [
      { id: 'sangue_de_vidro', name: 'Sangue de Vidro', desc: '+8% DEF', mods: { def: 0.08 } },
      { id: 'passo_cortante', name: 'Passo Cortante', desc: '+6% AGI e +3% de crítico', mods: { agi: 0.06, crit: 0.03 } },
    ],
  },
  cidade_flutuante: {
    name: 'Cidade Flutuante', of: 'da Cidade Flutuante', color: '#a5b4fc',
    fragments: [
      'As crianças aprendiam a amarrar cordas antes de aprender a falar.',
      'Quem caía não era enterrado. Era esperado.',
      'Toda noite a cidade descia um palmo. Ninguém comentava.',
      'Consertei um motor que não precisava de mim. Ele agradeceu.',
      'O chão lá embaixo era verde. Mentiram para nós.',
      'Soltei a última corda para que os outros subissem.',
    ],
    passives: [
      { id: 'olhos_do_alto', name: 'Olhos do Alto', desc: '+8% AGI', mods: { agi: 0.08 } },
      { id: 'vento_nas_veias', name: 'Vento nas Veias', desc: '+5% ATQ e +5% AGI', mods: { atk: 0.05, agi: 0.05 } },
    ],
  },
  floresta_ossos: {
    name: 'Floresta de Ossos', of: 'da Floresta de Ossos', color: '#d6d3d1',
    fragments: [
      'As árvores cresciam de quem a gente perdia.',
      'Minha avó tinha uma folha branca. Pedi para não podarem.',
      'Dormíamos em roda, para a mata não contar quantos éramos.',
      'Aprendi a caçar sem fazer sombra.',
      'O coração da floresta batia no mesmo ritmo que o meu.',
      'Há uma árvore com o meu rosto. Ela ainda está crescendo.',
    ],
    passives: [
      { id: 'raiz_profunda', name: 'Raiz Profunda', desc: '+8% HP', mods: { hp: 0.08 } },
      { id: 'cacador_branco', name: 'Caçador Branco', desc: '+7% ATQ', mods: { atk: 0.07 } },
    ],
  },
  imperio_mecanico: {
    name: 'Império Mecânico', of: 'do Império Mecânico', color: '#fb923c',
    fragments: [
      'Acordávamos com a sirene. Ela sabia o nome de cada um.',
      'Trocaram a minha mão boa por uma melhor. Pedi a antiga de volta.',
      'A máquina perguntou se eu sonhava. Menti.',
      'Contei parafusos até esquecer o rosto da minha mãe.',
      'O Imperador era só uma voz gravada, havia cem anos.',
      'Desliguei a cidade. Foi a primeira noite de silêncio.',
    ],
    passives: [
      { id: 'nervos_de_aco', name: 'Nervos de Aço', desc: '+5% DEF e +4% HP', mods: { def: 0.05, hp: 0.04 } },
      { id: 'golpe_calibrado', name: 'Golpe Calibrado', desc: '+5% de crítico', mods: { crit: 0.05 } },
    ],
  },
  mar_sem_fundo: {
    name: 'Mar sem Fundo', of: 'do Mar sem Fundo', color: '#38bdf8',
    fragments: [
      'Não havia terra. Só a palavra, que ninguém sabia explicar.',
      'Jogávamos pão às ondas. Às vezes vinha resposta.',
      'Desci com uma corda de mil braças. Ela voltou com um nó novo.',
      'O farol acendia para dentro, não para os barcos.',
      'Ouvi cantarem lá embaixo com a voz do meu irmão.',
      'Mergulhei para encontrá-lo. Foi aí que o Altar me chamou.',
    ],
    passives: [
      { id: 'mare_interior', name: 'Maré Interior', desc: '+6% INT e +4% HP', mods: { int: 0.06, hp: 0.04 } },
      { id: 'voz_do_abismo', name: 'Voz do Abismo', desc: '+8% INT', mods: { int: 0.08 } },
    ],
  },
};

export const HOME_WORLD_IDS = Object.keys(HOME_WORLDS) as HomeWorldId[];
/** Fragmentos que despertam cada passiva. */
export const PASSIVE_AT = [2, 4];

export const HIDDEN_PASSIVES: Record<string, HiddenPassive> = Object.fromEntries(
  Object.values(HOME_WORLDS).flatMap((w) => w.passives).map((p) => [p.id, p]),
);
