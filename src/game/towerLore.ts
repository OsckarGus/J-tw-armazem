/**
 * História conectada dos andares 1–25 (5 capítulos).
 * Andares 1–4 de cada capítulo revelam um Fragmento de Registro; o 5º traz o chefe e uma cena de revelação.
 */

export type BiomeId = 'porto' | 'minas' | 'muralha' | 'catedral' | 'trono';
export type ChapterBossKind = 'sentinela' | 'capataz' | 'vane' | 'arcebispo' | 'soberano';

export interface Chapter {
  index: number;
  title: string;
  floors: [number, number];
  biome: BiomeId;
  boss: ChapterBossKind;
  bossName: string;
  bossDesc: string;
  intro: string;
}

export interface FloorLore {
  floor: number;
  chapter: number;
  title: string;
  /** Registro que o Jarvis arquiva no Códice. */
  record: string;
  /** Fala de um herói que vê isso pela primeira vez. */
  line: string;
  /** Fala de um herói veterano, que já sobreviveu a andares anteriores. */
  veteran: string;
  /** Só nos andares de chefe: cena de revelação após a derrota. */
  reveal?: string;
}

export interface Connection {
  id: string;
  title: string;
  /** Andares cujas pistas esta conexão liga. */
  floors: number[];
  /** Vencer este andar desvenda a conexão. */
  unlockAt: number;
  hint: string;
  text: string;
}

export const CHAPTERS: Chapter[] = [
  {
    index: 0, title: 'O Porto Silencioso', floors: [1, 5], biome: 'porto', boss: 'sentinela',
    bossName: 'Sentinela de Ferro Oxidado', bossDesc: 'Autômato antigo. Golpeia o chão e endurece a carcaça.',
    intro: 'Uma cidade portuária coberta de cinzas. Nenhum som além do mar.',
  },
  {
    index: 1, title: 'As Minas de Cristal Pálido', floors: [6, 10], biome: 'minas', boss: 'capataz',
    bossName: 'Capataz Cristalizado', bossDesc: 'Ergue escudos de cristal e estilhaça o chão em área.',
    intro: 'Túneis sob o porto. Os cristais pulsam como se respirassem.',
  },
  {
    index: 2, title: 'A Muralha Quebrada', floors: [11, 15], biome: 'muralha', boss: 'vane',
    bossName: 'General Vane, o Sitiante', bossDesc: 'Invoca arqueiros espectrais e reforça a própria guarda.',
    intro: 'O lado de fora da cidade. As marcas do cerco apontam para dentro.',
  },
  {
    index: 3, title: 'A Catedral Submersa', floors: [16, 20], biome: 'catedral', boss: 'arcebispo',
    bossName: 'Arcebispo das Cinzas', bossDesc: 'Amaldiçoa o grupo e drena sua energia.',
    intro: 'Um templo inundado onde os últimos moradores se esconderam.',
  },
  {
    index: 4, title: 'O Trono do Rei Sem Coroa', floors: [21, 25], biome: 'trono', boss: 'soberano',
    bossName: 'Soberano Selado', bossDesc: 'Luta em duas fases. Ao cair pela metade, o selo se rompe.',
    intro: 'A sala do trono. O selo da Torre nasce daqui.',
  },
];

export const FLOOR_LORE: FloorLore[] = [
  // ---------------------------------------------------------- Capítulo 1
  {
    floor: 1, chapter: 0, title: 'Mesas postas',
    record: 'Casas com a comida ainda na mesa, coberta de cinza. As portas foram deixadas abertas.',
    line: 'Saíram no meio do jantar... ninguém larga um prato quente assim.',
    veteran: 'Já vi muita cidade abandonada. Nenhuma deixava a comida na mesa.',
  },
  {
    floor: 2, chapter: 0, title: 'Cofres intactos',
    record: 'O cofre do mercador está cheio de moedas. Não houve saque: fugiram sem levar nada de valor.',
    line: 'Ouro intacto? Isso não foi um ataque de bandidos.',
    veteran: 'Lembra das mesas postas? Quem foge assim não tem tempo nem de pegar o ouro.',
  },
  {
    floor: 3, chapter: 0, title: 'Pegadas no cais',
    record: 'Milhares de pegadas na cinza do cais, todas indo para os barcos. Os barcos nunca zarparam: as amarras foram cortadas por dentro.',
    line: 'Correram para o mar... e alguém impediu que partissem.',
    veteran: 'As pegadas vão todas na mesma direção. Estavam fugindo de algo atrás deles, não à frente.',
  },
  {
    floor: 4, chapter: 0, title: 'Ordem de vigília',
    record: 'Um decreto pregado no farol: "A Sentinela guardará o portão de baixo. Nada sobe. Ninguém desce."',
    line: '"Portão de baixo"? Tem alguma coisa sob esta cidade.',
    veteran: 'Então o problema nunca foi o mar. Está embaixo de nós.',
  },
  {
    floor: 5, chapter: 0, title: 'O guardião de baixo',
    record: 'O núcleo da Sentinela guardava uma única ordem gravada: "Impedir que algo SAIA. Não atacar quem entra."',
    line: 'Ela não estava nos atacando... estava tentando nos manter longe do portão.',
    veteran: 'Toda essa força para segurar uma porta. O que tem lá embaixo?',
    reveal: 'A carcaça da Sentinela se abre. Atrás dela, uma escada desce para a escuridão, selada por dentro. Ela nunca foi feita para barrar invasores: foi feita para impedir que algo saísse.',
  },
  // ---------------------------------------------------------- Capítulo 2
  {
    floor: 6, chapter: 1, title: 'A veia pálida',
    record: 'Os túneis seguem uma veia de cristal branco. Ferramentas largadas no meio do golpe, como no jantar do porto.',
    line: 'Esses cristais... dá vontade de só ficar olhando para eles.',
    veteran: 'Ferramentas largadas igual aos pratos lá em cima. Foi a mesma coisa que fez todos fugirem.',
  },
  {
    floor: 7, chapter: 1, title: 'Diário do mineiro',
    record: '"Dia 40. O cristal paga bem, mas os homens esquecem de comer. Bram parou de cavar e ficou sentado o dia todo."',
    line: 'Pararam de comer e de trabalhar? Isso não parece cansaço.',
    veteran: 'Esquecer de comer... O porto também parecia ter perdido a vontade de tudo.',
  },
  {
    floor: 8, chapter: 1, title: 'Cascas vazias',
    record: 'Mineiros cristalizados em pé, de olhos abertos. O cristal não mata: drena a vontade até não restar nada.',
    line: 'Estão vivos? Ou... só não querem mais nada?',
    veteran: 'Então era isso que a Sentinela segurava. Um cristal que come a vontade das pessoas.',
  },
  {
    floor: 9, chapter: 1, title: 'O pó cinzento',
    record: 'Onde o cristal se partiu, sobrou um pó cinzento que sobe pelas frestas até a cidade. Mesma cinza que cobre o porto.',
    line: 'A cinza lá de cima... vinha daqui de baixo.',
    veteran: 'Não foi incêndio. A cinza do porto é cristal moído.',
  },
  {
    floor: 10, chapter: 1, title: 'O capataz que cavou demais',
    record: 'O Capataz ordenou escavar mais fundo mesmo depois dos primeiros casos. Ele foi o primeiro a se tornar cristal por completo.',
    line: 'Ele mandou continuar cavando... até o cristal tomar conta dele também.',
    veteran: 'A cinza, as fugas, a Sentinela. Tudo começou aqui, com a ganância dele.',
    reveal: 'O corpo do Capataz se desfaz em pó cinzento, que sobe pelas frestas como fumaça. Uma inscrição surge na rocha: "Praga Cinzenta. Contida no 40º dia por ordem do Rei."',
  },
  // ---------------------------------------------------------- Capítulo 3
  {
    floor: 11, chapter: 2, title: 'Muralha às avessas',
    record: 'As catapultas da muralha estão viradas para dentro da cidade, não para fora.',
    line: 'Que tipo de defesa mira na própria cidade?',
    veteran: 'Se a Praga saiu das minas, o perigo estava dentro dos muros, não fora.',
  },
  {
    floor: 12, chapter: 2, title: 'Estandartes reais',
    record: 'Os acampamentos do cerco têm o brasão do próprio Rei. Não foi um invasor: foi o exército real.',
    line: 'O exército do próprio reino cercou a cidade?',
    veteran: 'O decreto do farol falava em ordem do Rei. Ele sabia de tudo desde o começo.',
  },
  {
    floor: 13, chapter: 2, title: 'Carta de um soldado',
    record: '"Mandaram atirar em quem tentasse sair. Minha irmã mora lá dentro. Disseram que é para salvar o resto do reino."',
    line: 'Prenderam todo mundo lá dentro... de propósito.',
    veteran: 'As amarras cortadas no cais. Não queriam que ninguém espalhasse a Praga.',
  },
  {
    floor: 14, chapter: 2, title: 'O círculo de selos',
    record: 'Runas cobrem a muralha inteira, formando um círculo ao redor da cidade. Uma barreira, não uma defesa.',
    line: 'Isso não é uma muralha. É uma jaula.',
    veteran: 'Primeiro a Sentinela, agora essas runas. Selaram a cidade em camadas.',
  },
  {
    floor: 15, chapter: 2, title: 'O general que obedeceu',
    record: 'General Vane comandou o cerco. Seu último registro: "Cumpri a ordem. Que o Rei carregue o peso, porque eu não consigo."',
    line: 'Ele não era um vilão. Só seguiu ordens até o fim.',
    veteran: 'O cerco foi de dentro para fora, como a Sentinela. Tudo para manter a Praga presa.',
    reveal: 'Os arqueiros espectrais baixam os arcos e se ajoelham. Vane sussurra antes de sumir: "Os que restaram foram para a catedral. Diga a eles... que sinto muito."',
  },
  // ---------------------------------------------------------- Capítulo 4
  {
    floor: 16, chapter: 3, title: 'Refúgio inundado',
    record: 'A catedral está cheia de água até a cintura. Camas improvisadas nos bancos: os sobreviventes viveram aqui.',
    line: 'Pessoas viveram aqui no meio da água?',
    veteran: 'Era para cá que Vane disse que os últimos fugiram.',
  },
  {
    floor: 17, chapter: 3, title: 'Água contra a cinza',
    record: 'Os sobreviventes inundaram o templo de propósito: a água impede o pó cinzento de flutuar.',
    line: 'Inundaram tudo para se proteger... espertos.',
    veteran: 'A cinza das minas não atravessa a água. Foi a última defesa deles.',
  },
  {
    floor: 18, chapter: 3, title: 'O sermão proibido',
    record: 'O Arcebispo pregava que a Praga era uma bênção: "A cinza tira a dor. Aceitem-na."',
    line: 'Ele queria que as pessoas aceitassem a Praga?',
    veteran: 'Drenar a vontade até não sentir nada... e ele chamava isso de paz.',
  },
  {
    floor: 19, chapter: 3, title: 'O mapa do selo',
    record: 'Um mapa na sacristia mostra três camadas: a Sentinela nas minas, a Muralha ao redor e a Torre no centro. Assinado pelo Rei.',
    line: 'Três selos, um dentro do outro. Quem planejou isso pensou em tudo.',
    veteran: 'A Sentinela, a Muralha... e esta Torre é o último selo. Estamos dentro dele.',
  },
  {
    floor: 20, chapter: 3, title: 'O Arcebispo das Cinzas',
    record: 'O Arcebispo abriu as portas da catedral para a cinza. Os últimos sobreviventes não foram mortos por monstros, mas pela fé dele.',
    line: 'A cidade nunca foi destruída por monstros. Foi selada para conter a Praga.',
    veteran: 'Agora tudo faz sentido: as mesas postas, as amarras cortadas, a Sentinela. Foi o Rei que selou a cidade.',
    reveal: 'A água da catedral escoa e revela um vitral intacto: o Rei, ajoelhado, entregando a própria coroa à Torre. Abaixo, uma frase: "Até que venha o Mestre de fora."',
  },
  // ---------------------------------------------------------- Capítulo 5
  {
    floor: 21, chapter: 4, title: 'Salão vazio',
    record: 'A corte inteira está aqui, cristalizada em reverência diante de um trono vazio.',
    line: 'Todos ajoelhados... para quem?',
    veteran: 'Os mesmos cristais das minas. A Praga chegou até o palácio.',
  },
  {
    floor: 22, chapter: 4, title: 'A coroa partida',
    record: 'A coroa foi partida em duas e cravada no chão como estacas do selo. O Rei abriu mão do título.',
    line: 'Ele quebrou a própria coroa?',
    veteran: 'O vitral da catedral: o Rei entregando a coroa à Torre. Era literal.',
  },
  {
    floor: 23, chapter: 4, title: 'O pacto',
    record: '"Ofereço minha humanidade para alimentar o selo. Enquanto eu resistir, a Praga não sai da Torre."',
    line: 'Ele virou parte do selo... para sempre?',
    veteran: 'Todos os selos, a Sentinela, a Muralha, a Torre, dependiam dele.',
  },
  {
    floor: 24, chapter: 4, title: 'Mestre Externo',
    record: 'O pacto tem uma cláusula: "O selo se quebrará quando um Mestre de fora da Torre trouxer heróis capazes de vencer a Praga."',
    line: 'Mestre de fora da Torre... ele está falando de você, Mestre.',
    veteran: 'Desde o porto, estávamos sendo esperados. Era tudo um chamado.',
  },
  {
    floor: 25, chapter: 4, title: 'O Rei Sem Coroa',
    record: 'O Soberano Selado era o próprio Rei. Ele não lutou para vencer, mas para testar se o Mestre Externo era digno.',
    line: 'Ele estava nos esperando esse tempo todo.',
    veteran: 'Do porto até aqui, cada pista era um pedaço da história dele. Agora acabou.',
    reveal: 'O Soberano cai de joelhos e, pela primeira vez, sorri. "Mestre de fora... o selo agora é seu." A cinza que cobria a Torre começa a se dissipar. Acima, os andares que ninguém jamais viu se acendem.',
  },
];

export const CONNECTIONS: Connection[] = [
  {
    id: 'fuga', title: 'Fuga sem saque', floors: [1, 2, 3, 5], unlockAt: 5,
    hint: 'Por que os moradores fugiram sem levar nada?',
    text: 'Ninguém atacou o porto. Os moradores fugiram de algo que vinha de baixo, e a Sentinela existia para impedir que essa coisa saísse.',
  },
  {
    id: 'cinza', title: 'A origem da cinza', floors: [1, 9, 10], unlockAt: 10,
    hint: 'De onde vem a cinza que cobre o porto?',
    text: 'A cinza do porto não é de fogo: é cristal moído das minas. A Praga Cinzenta subiu pelas frestas e drenou a vontade da cidade.',
  },
  {
    id: 'cerco', title: 'O cerco de dentro para fora', floors: [3, 11, 13, 15], unlockAt: 15,
    hint: 'Quem cortou as amarras dos barcos?',
    text: 'O exército do próprio Rei cercou a cidade e cortou as amarras dos barcos para que ninguém levasse a Praga para o resto do reino.',
  },
  {
    id: 'selo', title: 'Mistério Desvendado: a cidade selada', floors: [5, 15, 19, 20], unlockAt: 20,
    hint: 'O que realmente destruiu a cidade do Andar 5?',
    text: 'A cidade não foi destruída por monstros. O Rei a selou em três camadas (Sentinela, Muralha e Torre) para conter a Praga Cinzenta despertada nas minas.',
  },
  {
    id: 'mestre', title: 'O Mestre Externo', floors: [20, 22, 24, 25], unlockAt: 25,
    hint: 'Por quem o selo estava esperando?',
    text: 'O Rei sacrificou a própria humanidade para manter o selo ativo até a chegada de um Mestre de fora da Torre. Esse Mestre é você.',
  },
];

export const LORE_MAX_FLOOR = 25;

export const chapterIndexOf = (floor: number) => Math.floor((Math.max(1, floor) - 1) / 5) % CHAPTERS.length;
export const chapterOf = (floor: number): Chapter => CHAPTERS[chapterIndexOf(floor)];
export const isBossFloor = (floor: number) => floor % 5 === 0;
export const loreFor = (floor: number): FloorLore | undefined => FLOOR_LORE.find((l) => l.floor === floor);
