import type { Pillar } from '../types';

export interface MissionTemplate {
  id: string;
  pillar: Pillar;
  title: string;
  description: string;
  minutes: number;
  /** 1 = fácil, 3 = difícil. Multiplica a recompensa. */
  difficulty: 1 | 2 | 3;
}

const t = (pillar: Pillar, list: [string, string, number, 1 | 2 | 3][]): MissionTemplate[] =>
  list.map(([title, description, minutes, difficulty], i) => ({
    id: `${pillar}-m${i + 1}`,
    pillar,
    title,
    description,
    minutes,
    difficulty,
  }));

export const MISSION_TEMPLATES: MissionTemplate[] = [
  ...t('comunicacao', [
    ['Conversar com um estranho', 'Puxe assunto com alguém desconhecido por pelo menos 2 minutos.', 2, 3],
    ['Ligação em vez de mensagem', 'Ligue para alguém que você só costuma mandar mensagem.', 5, 2],
    ['Elogio sincero', 'Faça um elogio específico e sincero a 3 pessoas diferentes.', 5, 1],
    ['Escuta ativa', 'Em uma conversa, só faça perguntas e resuma o que ouviu antes de opinar.', 10, 2],
    ['Gravar um áudio explicando algo', 'Grave 2 minutos explicando um assunto que você domina, sem cortes.', 5, 2],
    ['Reatar um contato', 'Mande uma mensagem para alguém com quem não fala há meses.', 5, 1],
    ['Pedir uma recomendação', 'Peça uma recomendação (livro, lugar, comida) a um atendente ou desconhecido.', 3, 2],
    ['Dizer "não" com firmeza', 'Recuse educadamente algo que você não quer fazer, sem inventar desculpas.', 2, 3],
  ]),
  ...t('disciplina', [
    ['Cama feita ao acordar', 'Arrume a cama logo após levantar.', 3, 1],
    ['Tarefa temida primeiro', 'Faça a tarefa que você mais está adiando antes de qualquer outra.', 30, 3],
    ['Organizar um espaço', 'Arrume completamente a mesa, uma gaveta ou o armário.', 15, 1],
    ['Planejar o amanhã', 'Escreva as 3 tarefas principais de amanhã antes de dormir.', 5, 1],
    ['Dormir no horário', 'Esteja na cama, sem tela, no horário que você definiu.', 10, 2],
    ['Revisar gastos', 'Anote todos os gastos dos últimos 3 dias.', 10, 2],
    ['Zero atalho', 'Passe o dia sem doces ou refrigerante.', 10, 3],
    ['Banho frio', 'Termine o banho com 30 segundos de água fria.', 1, 2],
  ]),
  ...t('foco', [
    ['Bloco de foco profundo', 'Trabalhe ou estude 25 minutos sem nenhuma distração.', 25, 2],
    ['Celular em outro cômodo', 'Deixe o celular longe por 1 hora enquanto faz algo produtivo.', 60, 3],
    ['Leitura sem pausa', 'Leia 20 páginas seguidas sem checar nada.', 20, 2],
    ['Monotarefa', 'Faça uma refeição sem tela, prestando atenção na comida.', 15, 1],
    ['Meditação curta', 'Sente-se e observe a respiração por 5 minutos.', 5, 1],
    ['Desligar notificações', 'Desative notificações de 3 apps que mais te distraem.', 3, 1],
    ['Dois blocos Pomodoro', 'Complete 2 ciclos de 25 min com pausa de 5 min.', 55, 3],
    ['Lista de prioridades', 'Defina as 3 prioridades da semana e escreva por que importam.', 10, 1],
  ]),
  ...t('vitalidade', [
    ['Caminhada', 'Caminhe ao ar livre por 20 minutos.', 20, 1],
    ['Hidratação', 'Beba 2 litros de água ao longo do dia.', 5, 1],
    ['Treino rápido', '3 séries de flexões, agachamentos e prancha.', 15, 2],
    ['Alongamento', 'Alongue o corpo inteiro por 10 minutos.', 10, 1],
    ['Refeição de verdade', 'Prepare uma refeição com vegetais e proteína.', 30, 2],
    ['Sol da manhã', 'Pegue 10 minutos de luz natural pela manhã.', 10, 1],
    ['Tela desligada', 'Fique sem telas na última hora antes de dormir.', 60, 3],
    ['Corrida leve', 'Corra ou pedale por 15 minutos.', 15, 3],
  ]),
  ...t('coragem', [
    ['Fazer a pergunta', 'Faça uma pergunta em público (aula, reunião, loja) que você normalmente engoliria.', 2, 2],
    ['Algo pela primeira vez', 'Experimente algo que nunca fez: comida, rota, atividade.', 20, 2],
    ['Conversa adiada', 'Tenha aquela conversa difícil que você está evitando.', 10, 3],
    ['Publicar algo seu', 'Mostre um trabalho seu (desenho, texto, código) para alguém.', 5, 3],
    ['Admitir um erro', 'Admita um erro para alguém e diga o que vai fazer diferente.', 3, 2],
    ['Pedir feedback', 'Peça a alguém uma crítica honesta sobre algo que você faz.', 5, 2],
    ['Ir sozinho', 'Vá sozinho a um lugar (café, parque, cinema) e fique 20 minutos.', 20, 2],
    ['Lista do medo', 'Escreva 3 medos e um passo minúsculo para cada um.', 10, 1],
  ]),
  ...t('intelecto', [
    ['Leitura diária', 'Leia 15 minutos de um livro de não-ficção.', 15, 1],
    ['Aprender um conceito', 'Estude um conceito novo e explique-o em 3 frases.', 20, 2],
    ['Resumo à mão', 'Escreva um resumo de algo que você aprendeu hoje.', 10, 1],
    ['Problema difícil', 'Resolva um exercício de lógica, matemática ou programação.', 30, 3],
    ['Aula ou documentário', 'Assista a uma aula ou documentário e anote 3 ideias.', 30, 2],
    ['Vocabulário', 'Aprenda 10 palavras de outro idioma.', 15, 2],
    ['Questionar uma crença', 'Pesquise o melhor argumento contra uma opinião sua.', 15, 3],
    ['Ensinar alguém', 'Ensine algo que você sabe para outra pessoa.', 10, 2],
  ]),
];
