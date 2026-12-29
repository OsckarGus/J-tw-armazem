import type { Pillar } from '../types';

export interface Question {
  id: string;
  pillar: Pillar;
  text: string;
  /** Afirmações invertidas: 5 = pior resultado. */
  reverse?: boolean;
}

const q = (pillar: Pillar, list: (string | [string, true])[]): Question[] =>
  list.map((item, i) => {
    const [text, reverse] = Array.isArray(item) ? item : [item, false];
    return { id: `${pillar}-${i + 1}`, pillar, text, reverse: reverse || undefined };
  });

export const QUESTIONS: Question[] = [
  ...q('comunicacao', [
    'Consigo iniciar uma conversa com alguém que acabei de conhecer.',
    'Expresso minhas opiniões com clareza, mesmo quando discordam de mim.',
    ['Evito ligações telefônicas sempre que posso.', true],
    'Escuto com atenção sem pensar só no que vou responder.',
    'Consigo explicar uma ideia complexa de forma simples.',
    ['Fico travado quando preciso falar em público.', true],
    'Peço ajuda quando preciso, sem me sentir mal por isso.',
    'Consigo dizer "não" de forma educada e firme.',
    'Mantenho contato com amigos e familiares por iniciativa própria.',
    ['Prefiro mandar mensagem a ter uma conversa difícil cara a cara.', true],
  ]),
  ...q('disciplina', [
    'Cumpro o que planejo para o dia, mesmo sem vontade.',
    'Tenho horários regulares para dormir e acordar.',
    ['Deixo tarefas importantes para a última hora.', true],
    'Mantenho hábitos por semanas sem precisar de motivação extra.',
    'Organizo meu ambiente (quarto, mesa) com frequência.',
    ['Começo muitos projetos e abandono a maioria.', true],
    'Controlo meus gastos e sei para onde vai meu dinheiro.',
    'Faço o que é difícil primeiro, antes do que é fácil.',
    'Cumpro prazos que eu mesmo estabeleço.',
    ['Troco o que preciso fazer por diversão rápida com facilidade.', true],
  ]),
  ...q('foco', [
    'Consigo trabalhar ou estudar por 45 minutos seguidos sem me distrair.',
    ['Pego o celular sem perceber várias vezes por hora.', true],
    'Termino uma tarefa antes de começar outra.',
    'Sei quais são minhas 3 prioridades da semana.',
    'Consigo ler um capítulo de livro sem perder o fio.',
    ['Notificações me tiram do que estou fazendo com frequência.', true],
    'Entro em "estado de fluxo" em atividades que gosto.',
    'Consigo ignorar barulhos e conversas ao redor quando preciso.',
    'Revejo meus objetivos com regularidade.',
    ['Passo horas rolando feeds sem perceber.', true],
  ]),
  ...q('vitalidade', [
    'Pratico atividade física pelo menos 3 vezes por semana.',
    'Durmo 7 horas ou mais na maioria das noites.',
    'Bebo água suficiente ao longo do dia.',
    ['Como muitos ultraprocessados e fast food.', true],
    'Acordo com energia na maioria dos dias.',
    'Passo tempo ao ar livre ou tomando sol.',
    ['Sinto cansaço físico mesmo sem ter feito esforço.', true],
    'Consigo subir alguns lances de escada sem ficar sem fôlego.',
    'Cuido da postura e alongo o corpo.',
    ['Uso telas até a hora de dormir.', true],
  ]),
  ...q('coragem', [
    'Encaro situações que me dão medo em vez de fugir delas.',
    'Tento coisas novas mesmo sem saber se vou ser bom nelas.',
    ['O medo de errar me impede de agir.', true],
    'Defendo outras pessoas quando vejo algo injusto.',
    'Aceito críticas sem desmoronar.',
    ['Evito conflitos mesmo quando seria importante enfrentá-los.', true],
    'Tomo decisões importantes sem adiar demais.',
    'Já saí da minha zona de conforto este mês.',
    'Consigo admitir quando estou errado.',
    ['Me preocupo demais com o que os outros pensam de mim.', true],
  ]),
  ...q('intelecto', [
    'Leio livros (não só posts) com regularidade.',
    'Busco aprender algo novo toda semana.',
    'Gosto de resolver problemas difíceis.',
    ['Raramente questiono informações que recebo.', true],
    'Faço anotações ou resumos do que aprendo.',
    'Consigo discutir ideias diferentes das minhas com calma.',
    ['Evito assuntos que exigem raciocínio.', true],
    'Estou estudando ou desenvolvendo uma habilidade agora.',
    'Aplico na prática o que aprendo.',
    'Tenho curiosidade sobre como as coisas funcionam.',
  ]),
];

export const LIKERT = [
  { v: 1, label: 'Nada a ver' },
  { v: 2, label: 'Pouco' },
  { v: 3, label: 'Às vezes' },
  { v: 4, label: 'Bastante' },
  { v: 5, label: 'Totalmente eu' },
];
