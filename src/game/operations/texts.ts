import type { OperationBiome } from '../../data/operations';

type Line = (who: string) => string;
type ByBiome = Record<OperationBiome, Line[]>;

export const TRAVEL_TEXT: ByBiome = {
  costa: [(w) => `${w} segue as pegadas na areia molhada.`, () => 'A maré sobe. O caminho agora é pelas pedras.', (w) => `Gaivotas seguem ${w} de longe.`],
  ruinas: [(w) => `${w} acende uma tocha e desce a escadaria.`, () => 'Colunas caídas obrigam a dar a volta.', (w) => `${w} lê em voz baixa uma inscrição apagada.`],
  neve: [(w) => `${w} abre caminho com neve até o joelho.`, () => 'O vento apaga as pegadas quase na hora.', (w) => `${w} para, escuta e muda de direção.`],
  floresta: [(w) => `${w} marca as árvores para não andar em círculos.`, () => 'A mata fecha. Só se ouve folha seca.', (w) => `${w} atravessa um riacho pulando as pedras.`],
};

export const REST_TEXT: Line[] = [
  (w) => `${w} acende uma fogueira pequena. Hora de recuperar o fôlego.`,
  (w) => `Pausa curta. ${w} divide o último pão.`,
  (w) => `${w} troca os curativos ao lado do fogo.`,
];

export const COMBAT_TEXT: ByBiome = {
  costa: [(w) => `Algo sai da espuma. ${w} saca a arma!`, () => 'Emboscada entre os barcos encalhados!'],
  ruinas: [(w) => `As sombras se mexem atrás de ${w}. Combate!`, () => 'O salão não estava vazio. Às armas!'],
  neve: [() => 'Olhos brilham na nevasca. São muitos!', (w) => `${w} encontra a presa. A presa encontra ${w}.`],
  floresta: [() => 'Galhos quebram dos dois lados. É uma emboscada!', (w) => `${w} é cercado numa clareira!`],
};

export const FIND_TEXT: ByBiome = {
  costa: [(w) => `${w} desenterra um baú trazido pelo mar.`, () => 'Um naufrágio ainda guarda carga boa.'],
  ruinas: [(w) => `${w} acha um cofre atrás de uma parede falsa.`, () => 'Metal antigo empilhado, intacto.'],
  neve: [(w) => `${w} encontra um trenó abandonado com provisões.`, () => 'Um baú congelado cede no terceiro golpe.'],
  floresta: [(w) => `${w} acha um esconderijo de contrabandistas.`, () => 'Um baú coberto de musgo, ainda trancado.'],
};

export const ELITE_TEXT: Line[] = [
  (w) => `Dois vultos iguais fecham a saída. ${w} encara os Gêmeos de Elite!`,
  () => 'Os Gêmeos atacam juntos, um de cada lado. Este combate vai ser longo.',
];
