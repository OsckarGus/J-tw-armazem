import type { TutorialStep } from '../types';

/** Ordem dos passos do tutorial da Isel. */
export const TUTORIAL_STEPS: TutorialStep[] = ['lobby', 'invocacao', 'treino', 'cozinha', 'grade', 'andar1', 'fim'];

interface StepInfo {
  text: string;
  /** Aba onde o passo acontece: em outra aba, o destaque vai para o botão do menu. */
  tab: 'ilha' | 'altar' | 'torre';
  /** `data-tutorial` do elemento destacado dentro da aba. */
  target?: string;
}

export const TUTORIAL: Record<TutorialStep, StepInfo> = {
  lobby: { tab: 'ilha', text: 'Isel. Fada Guia. Não, não dou autógrafo. Isto aqui é o seu Lobby; aquele Portal ali leva à Torre, que mata.' },
  invocacao: { tab: 'altar', target: 'summon', text: 'Herói não nasce em árvore. Vá ao Altar e invoque um. Com o Ouro que você tem, dá para um. Um.' },
  treino: { tab: 'ilha', target: 'training', text: 'Herói parado é herói morto. Coloque alguém no Campo de Treino: arraste o boneco até lá ou abra a ficha dele e toque em Treinar. Isso.' },
  cozinha: { tab: 'ilha', target: 'kitchen', text: 'Barriga vazia não sobe andar. Alguém na Cozinha, agora. Só tem um herói? Tire do Treino, ele não vai chorar.' },
  grade: { tab: 'torre', target: 'formation-grid', text: 'Abra a Torre e escolha quem vai; quem está trabalhando não entra, então chame de volta pela ficha. A grade 3×3: quem aguenta pancada na frente, quem atira atrás. Não me faça repetir.' },
  andar1: { tab: 'torre', target: 'start-expedition', text: 'Andar 1. Quem estiver trabalhando não entra, então libere o herói antes. Desta vez eu puxo quem cair. Só desta vez: depois, quem cai não volta.' },
  fim: { tab: 'ilha', text: 'Pronto, já sabe o básico. Cumpra as missões da sua vida real e volte vivo. Se precisar de mim, eu cobro.' },
};
