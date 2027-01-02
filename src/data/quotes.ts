import type { HeroClass } from '../types';

/** O que cada um diz ao sair do Altar (V9.0): seis frases por classe. */
export const SUMMON_QUOTES: Record<HeroClass, readonly string[]> = {
  guerreiro: [
    'Onde é a briga? Me disseram que tinha briga.',
    'Esta espada já viu dias melhores. Eu também.',
    'Não peço glória. Peço um prato cheio antes de lutar.',
    'Quem manda aqui? Espero que saiba o que está fazendo.',
    'Morri de pé da última vez. Pretendo manter o costume.',
    'Só me diga para que lado fica a Torre.',
  ],
  arqueiro: [
    'Três saídas, duas janelas e um Portal. Já gostei menos de outros lugares.',
    'Fico atrás. Não é medo, é mira.',
    'O vento daqui é estranho. Vou precisar de um dia.',
    'Conto as flechas toda noite. Nunca sobram.',
    'Alguém me chamou? Eu estava quase acertando.',
    'Não me aponte o dedo que eu aponto de volta.',
  ],
  mago: [
    'Interessante. Fui desmontado e montado de novo. Alguém anotou como?',
    'Há uma biblioteca? Então eu fico.',
    'A mana daqui tem gosto de ferro.',
    'Não toque em nada que eu largar no chão.',
    'Eu estava no meio de um cálculo. Agora começo de novo.',
    'Administradores, uma Torre e um Mestre sem rosto. Claro.',
  ],
  escudeiro: [
    'Quem eu protejo primeiro?',
    'O escudo é velho, mas o braço é firme.',
    'Não prometo vencer. Prometo ficar na frente.',
    'Deixei alguém para trás uma vez. Aqui não.',
    'Se eu cair, o próximo golpe é de vocês.',
    'É pesado? Já me acostumei.',
  ],
  assassino: [
    'Você não me viu chegar. Bom começo.',
    'Meu preço era alto. Aqui, pelo visto, é comida.',
    'Cuidado com as costas. As suas, não as minhas.',
    'Nomes não importam. O meu, menos ainda.',
    'Tem gente demais neste Lobby e barulho demais.',
    'Diga quem. O resto é comigo.',
  ],
};
