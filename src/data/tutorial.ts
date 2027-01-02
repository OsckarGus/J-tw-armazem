import type { TutorialStep } from '../types';

/** Ordem dos passos do tutorial da Isel. */
export const TUTORIAL_STEPS: TutorialStep[] = ['lobby', 'invocacao', 'treino', 'cozinha', 'grade', 'andar1', 'fim'];

interface StepInfo {
  text: string;
  /** Aba onde o passo acontece: em outra aba, o destaque vai para o botão do menu. */
  tab: 'lobby' | 'altar' | 'torre';
  /** `data-tutorial` do elemento destacado dentro da aba. */
  target?: string;
}

export const TUTORIAL: Record<TutorialStep, StepInfo> = {
  lobby: { tab: 'lobby', text: 'Isel. Fada Guia. Não, não dou autógrafo. Esta aqui é a sua Ilha; aquele Portão ali leva à Torre, que mata.' },
  invocacao: { tab: 'altar', target: 'summon', text: 'Herói não nasce em árvore. Vá ao Altar e invoque um. Com o Ouro que você tem, dá para um. Um.' },
  treino: { tab: 'lobby', target: 'training', text: 'Herói parado é herói morto. Coloque alguém no Centro de Treino: arraste o boneco até lá ou abra a ficha dele e toque em Treinar. Isso.' },
  cozinha: { tab: 'lobby', target: 'kitchen', text: 'Barriga vazia não sobe andar. Alguém no Restaurante, agora. Só tem um herói? Tire do Treino, ele não vai chorar.' },
  grade: { tab: 'torre', target: 'formation-grid', text: 'Abra a Torre e escolha quem vai; quem está trabalhando não entra, então chame de volta pela ficha. A grade 3×3: quem aguenta pancada na frente, quem atira atrás. Não me faça repetir.' },
  andar1: { tab: 'torre', target: 'start-expedition', text: 'Andar 1. Quem estiver trabalhando não entra, então libere o herói antes. Desta vez eu puxo quem cair. Só desta vez: depois, quem cai não volta.' },
  fim: { tab: 'lobby', text: 'Pronto, já sabe o básico. Cumpra as missões da sua vida real e volte vivo. Se precisar de mim, eu cobro.' },
};

/** O que a Isel acha da arma com que alguém chegou: só as piores merecem comentário. */
const GEAR_NOTES: Record<string, string> = {
  'Espada Enferrujada': 'Veio com uma Espada Enferrujada? Lixo, mas corta.',
  'Arco de Galho': 'Um Arco de Galho. Alguém quebrou uma árvore e chamou de arma.',
  'Cajado Torto': 'Esse Cajado Torto ainda solta faísca. Às vezes para o lado certo.',
  'Escudo de Tábuas': 'Escudo de Tábuas? Segura um golpe. Um.',
  'Faca Cega': 'Faca Cega. Serve para passar manteiga e, com fé, para o Andar 1.',
};
/** Fala do passo, com o comentário sobre o equipamento na hora de montar a grade. */
export const stepText = (step: TutorialStep, weapon?: string) => (step === 'grade' && weapon && GEAR_NOTES[weapon] ? `${GEAR_NOTES[weapon]} ` : '') + TUTORIAL[step].text;
