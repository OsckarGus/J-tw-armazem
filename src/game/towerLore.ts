import { NEW_CHAPTERS, NEW_CONNECTIONS, NEW_LORE } from './towerLoreArcs';

/**
 * História conectada dos andares 1–50 (10 capítulos). Os andares 51–100 estão em `towerLoreArcs.ts`.
 * Andares 1–4 de cada capítulo revelam um Fragmento de Registro; o 5º traz o chefe e uma cena de revelação.
 */

export type BiomeId = 'porto' | 'minas' | 'muralha' | 'catedral' | 'trono' | 'arquivo' | 'pantano' | 'invertida' | 'altar' | 'nucleo'
  | 'salao_apostas' | 'observatorio' | 'fabrica' | 'cemiterio_ilhas' | 'tribunal' | 'raizes' | 'mar_estelar' | 'forja_regras' | 'conselho' | 'trono_vazio';
export type ChapterBossKind =
  | 'sentinela' | 'capataz' | 'vane' | 'arcebispo' | 'soberano'
  | 'arquivista' | 'reflexo' | 'comandante' | 'valquiria' | 'arquiteto'
  | 'crupie' | 'vigia' | 'tecela' | 'mestre_caido' | 'juiz' | 'raiz' | 'leviata' | 'escriba' | 'gemeos' | 'primeiro';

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
  // ------------------------------------------------ Arco 2: O Abismo dos Mestres Caídos
  {
    index: 5, title: 'O Arquivo Subterrâneo', floors: [26, 30], biome: 'arquivo', boss: 'arquivista',
    bossName: 'O Arquivista Cego', bossDesc: 'Silencia as habilidades do grupo e corta com páginas afiadas.',
    intro: 'Abaixo do trono, estantes sem fim guardam registros de Mestres anteriores.',
  },
  {
    index: 6, title: 'O Pântano dos Ecos', floors: [31, 35], biome: 'pantano', boss: 'reflexo',
    bossName: 'O Reflexo Distorcido', bossDesc: 'Reflete parte do dano e invoca ecos dos heróis do seu Memorial.',
    intro: 'Uma névoa verde. Na água, os rostos dos que caíram ainda se mexem.',
  },
  {
    index: 7, title: 'A Cidade Invertida', floors: [36, 40], biome: 'invertida', boss: 'comandante',
    bossName: 'O Comandante Renegado', bossDesc: 'Inflama os inimigos com gritos de guerra e convoca heróis abandonados.',
    intro: 'Uma cópia em ruínas da sua própria ilha, de cabeça para baixo.',
  },
  {
    index: 8, title: 'O Altar da Ascensão', floors: [41, 45], biome: 'altar', boss: 'valquiria',
    bossName: 'A Valquíria Esquecida', bossDesc: 'Mergulha sobre a retaguarda e se cura com as asas.',
    intro: 'Mármore branco e luz. Aqui as estrelas dos heróis são forjadas.',
  },
  {
    index: 9, title: 'O Núcleo do Sistema', floors: [46, 50], biome: 'nucleo', boss: 'arquiteto',
    bossName: 'O Arquiteto do Abismo', bossDesc: 'Duas fases. Na segunda, reescreve as regras da batalha.',
    intro: 'Linhas de código luminoso cobrem o vazio. A Torre tem um autor.',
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
  // ---------------------------------------------------------- Capítulo 6
  {
    floor: 26, chapter: 5, title: 'Fichas de Mestres',
    record: 'Prateleiras com fichas idênticas às do Jarvis: nome do Mestre, pilares, fraquezas. A mais antiga tem 300 anos.',
    line: 'Fichas iguais às suas, Mestre... outros já fizeram esse diagnóstico.',
    veteran: 'O Rei esperava um Mestre de fora. Pelo visto, você não foi o primeiro.',
  },
  {
    floor: 27, chapter: 5, title: 'Plantas da ilha',
    record: 'Projetos da nossa ilha: a fogueira marcada como "núcleo de calor", o portal como "canal de extração".',
    line: 'A ilha foi projetada? Achei que era só um lugar seguro.',
    veteran: 'Desde o porto, tudo foi construído de propósito. A ilha também.',
  },
  {
    floor: 28, chapter: 5, title: 'A forja de almas',
    record: '"Cada missão cumprida no mundo real gera faíscas de vontade. A ilha converte essa vontade em heróis."',
    line: 'Então somos feitos do seu esforço, Mestre. Literalmente.',
    veteran: 'A Praga drenava a vontade. A ilha faz o contrário: transforma vontade em gente.',
  },
  {
    floor: 29, chapter: 5, title: 'Mestres que pararam',
    record: 'Fichas com o carimbo "INATIVO". Quando o Mestre parou de cumprir missões, os heróis daquela ilha se apagaram.',
    line: 'Se você parar... a gente some?',
    veteran: 'Agora entendo por que o Jarvis insiste tanto nas missões.',
  },
  {
    floor: 30, chapter: 5, title: 'O Arquivista Cego',
    record: 'O Arquivista guardava os registros sem nunca lê-los. Cego por escolha, para não ver quantas ilhas se apagaram.',
    line: 'Ele preferiu não ver. Eu entendo, mas não aceito.',
    veteran: 'A ilha é uma forja de almas. E nós somos o que sobrou de você.',
    reveal: 'As estantes desabam e revelam uma porta antiga com uma inscrição: "Forja de Almas nº 7. Mestres anteriores: 6. Ativos: 1." O único ativo é você.',
  },
  // ---------------------------------------------------------- Capítulo 7
  {
    floor: 31, chapter: 6, title: 'Água que lembra',
    record: 'O pântano guarda o reflexo de quem morre na Torre. Os ecos imitam os movimentos dos heróis do seu Memorial.',
    line: 'Esse vulto ali... ele luta como alguém que eu conheci.',
    veteran: 'Os nomes no Memorial... estão aqui, na água.',
  },
  {
    floor: 32, chapter: 6, title: 'Habilidades roubadas',
    record: 'Os monstros do pântano não têm habilidades próprias: copiam as dos heróis mortos.',
    line: 'Cada herói que perdemos vira uma arma contra nós.',
    veteran: 'A morte na Torre não é o fim. É pior: vira eco.',
  },
  {
    floor: 33, chapter: 6, title: 'Diário de um Mestre',
    record: '"Mandei heróis demais para morrer. O pântano ficou cheio. Parei de subir. Parei de tudo."',
    line: 'Outro Mestre desistiu por causa das perdas.',
    veteran: 'Ficha "INATIVO" no Arquivo. Agora sabemos por quê.',
  },
  {
    floor: 34, chapter: 6, title: 'Lápides submersas',
    record: 'Sob a água, lápides iguais às do nosso Memorial. Os nomes são de outras ilhas.',
    line: 'Tem tanta gente aqui embaixo...',
    veteran: 'Honrar o Memorial é o que impede a ilha de virar este pântano.',
  },
  {
    floor: 35, chapter: 6, title: 'O Reflexo Distorcido',
    record: 'O Reflexo era a soma dos ecos: tudo o que os Mestres perderam, voltado contra eles.',
    line: 'Ele tinha o rosto de todos nós.',
    veteran: 'Vencer o próprio reflexo. Era isso que o pântano queria testar.',
    reveal: 'O Reflexo se parte como vidro. Nos cacos, cada herói do seu Memorial aparece por um instante e acena. A água fica limpa pela primeira vez.',
  },
  // ---------------------------------------------------------- Capítulo 8
  {
    floor: 36, chapter: 7, title: 'Uma ilha familiar',
    record: 'Fogueira, Biblioteca, Cozinha, Forja: tudo igual à nossa ilha, só que em ruínas e de cabeça para baixo.',
    line: 'É a nossa ilha... quebrada.',
    veteran: 'Forja de Almas nº 7. Isto deve ser uma das seis anteriores.',
  },
  {
    floor: 37, chapter: 7, title: 'Heróis abandonados',
    record: 'Os habitantes são heróis de Mestres inativos. Sem missões, sem vontade, só restou raiva.',
    line: 'Eles eram como a gente.',
    veteran: 'Sem missões cumpridas, a ilha não alimenta ninguém. Viraram isto.',
  },
  {
    floor: 38, chapter: 7, title: 'O Quadro vazio',
    record: 'Um quadro de missões igual ao do Jarvis, sem nenhuma missão concluída há anos.',
    line: 'Ninguém cumpriu nada aqui por anos...',
    veteran: 'O Jarvis deles se apagou junto com o Mestre.',
  },
  {
    floor: 39, chapter: 7, title: 'Ordens sem dono',
    record: 'O Comandante continuou dando ordens depois que o Mestre sumiu: "Subam a Torre." Mas ninguém voltava.',
    line: 'Ele tentou fazer o papel do Mestre sozinho.',
    veteran: 'Um herói não substitui um Mestre. A vontade vem de fora.',
  },
  {
    floor: 40, chapter: 7, title: 'O Comandante Renegado',
    record: 'O Comandante foi o herói mais leal de um Mestre que desistiu. A lealdade virou rancor.',
    line: 'Ele só queria que alguém voltasse.',
    veteran: 'A ilha dele não caiu por monstros, mas por abandono.',
    reveal: 'O Comandante larga a espada. "Diga ao seu Mestre... para não parar." A cidade invertida se apaga em silêncio, e o caminho para cima se abre.',
  },
  // ---------------------------------------------------------- Capítulo 9
  {
    floor: 41, chapter: 8, title: 'Estrelas forjadas',
    record: 'O Altar registra a origem dos heróis de 5 estrelas ou mais: não foram criados, foram resgatados.',
    line: 'Resgatados... de onde?',
    veteran: 'Os heróis de alta estrela não nasceram na nossa ilha.',
  },
  {
    floor: 42, chapter: 8, title: 'Sobreviventes de outras torres',
    record: 'Heróis de ilhas que se apagaram e sobreviveram foram trazidos ao Altar, sem memória, para recomeçar.',
    line: 'Eu não lembro de nada antes da roleta...',
    veteran: 'Os heróis abandonados da Cidade Invertida. Alguns conseguiram fugir.',
  },
  {
    floor: 43, chapter: 8, title: 'O preço da ascensão',
    record: 'Cada estrela a mais apaga mais memórias antigas. A Síntese não fortalece apenas: ela reescreve.',
    line: 'Subir de estrela tem um custo que ninguém conta.',
    veteran: 'Toda vez que a Síntese brilha, um passado some. Faz sentido.',
  },
  {
    floor: 44, chapter: 8, title: 'Asas quebradas',
    record: 'A Valquíria guardava o Altar e escolhia quem ascendia. Ela própria veio de uma torre esquecida.',
    line: 'Ela decidia o destino dos outros sem lembrar o próprio.',
    veteran: 'Os heróis de 7 estrelas são os mais antigos de todos, então.',
  },
  {
    floor: 45, chapter: 8, title: 'A Valquíria Esquecida',
    record: 'Derrotada, a Valquíria lembra o próprio nome pela primeira vez em séculos.',
    line: 'Ela lembrou... dá para recuperar a memória.',
    veteran: 'Os heróis de alta estrela são sobreviventes. Nós também podemos ser.',
    reveal: 'Uma pena dourada cai no Altar e acende uma lembrança: uma ilha antiga, um Mestre sorrindo, um Jarvis com outra voz. A Valquíria chora e se desfaz em luz.',
  },
  // ---------------------------------------------------------- Capítulo 10
  {
    floor: 46, chapter: 9, title: 'Regras escritas',
    record: 'As paredes mostram as regras da Torre como código: "morte permanente", "raridade", "dificuldade".',
    line: 'A Torre tem... regras escritas por alguém.',
    veteran: 'Tudo o que nos mata ou nos fortalece foi escrito aqui.',
  },
  {
    floor: 47, chapter: 9, title: 'O primeiro Mestre',
    record: 'O Arquiteto foi o primeiro Mestre. Criou a Torre para testar se alguém manteria a disciplina sem desistir.',
    line: 'Tudo isso era um teste de disciplina?',
    veteran: 'Seis ilhas apagadas. Seis Mestres que pararam. Ele queria saber se alguém não pararia.',
  },
  {
    floor: 48, chapter: 9, title: 'A Praga original',
    record: 'A Praga Cinzenta foi o primeiro protótipo do Arquiteto: uma forma de medir a vontade drenando-a.',
    line: 'A Praga do porto... saiu daqui.',
    veteran: 'Do porto silencioso até o núcleo. Foi tudo obra dele.',
  },
  {
    floor: 49, chapter: 9, title: 'O Mestre Externo, de novo',
    record: 'Uma última nota: "Se um Mestre chegar ao Núcleo cumprindo as missões, a Torre passa a obedecê-lo."',
    line: 'Ela vai obedecer você, Mestre.',
    veteran: 'O Rei te esperava. O Arquiteto também. Agora é a sua vez de escrever.',
  },
  {
    floor: 50, chapter: 9, title: 'O Arquiteto do Abismo',
    record: 'O Arquiteto não queria vencer. Queria um sucessor que provasse que disciplina vale mais que talento.',
    line: 'Acabou... e quem escreve as regras agora é você.',
    veteran: 'Do porto ao Núcleo. A disciplina do Mestre foi a nossa arma o tempo todo.',
    reveal: 'O código das paredes se reorganiza e forma uma única linha: "Mestre atual: você." O Arquiteto se curva. "A Torre é sua. Continue cumprindo as missões, e ela nunca mais vai se apagar."',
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
  {
    id: 'forja_almas', title: 'A ilha é uma forja de almas', floors: [27, 28, 29, 30], unlockAt: 30,
    hint: 'Do que os heróis da ilha são feitos?',
    text: 'A ilha converte a vontade das missões reais em heróis. Seis Mestres anteriores pararam, e suas ilhas se apagaram. A sua é a nº 7.',
  },
  {
    id: 'ecos', title: 'Os mortos viram ecos', floors: [31, 32, 34, 35], unlockAt: 35,
    hint: 'Por que os monstros do pântano lutam como heróis?',
    text: 'Quem morre na Torre vira eco no pântano e passa a copiar suas habilidades contra os vivos. O Memorial é o que mantém a ilha longe desse destino.',
  },
  {
    id: 'abandono', title: 'Ilhas abandonadas', floors: [29, 36, 37, 40], unlockAt: 40,
    hint: 'O que acontece com os heróis quando o Mestre desiste?',
    text: 'Sem missões cumpridas, a ilha deixa de alimentar os heróis. Eles viram renegados numa cópia invertida da própria casa.',
  },
  {
    id: 'ascensao', title: 'Mistério Desvendado: a origem das estrelas', floors: [41, 42, 43, 45], unlockAt: 45,
    hint: 'De onde vêm os heróis de alta estrela?',
    text: 'Heróis de alta estrela são sobreviventes de outras torres, trazidos sem memória. Cada estrela a mais apaga um pouco do passado.',
  },
  {
    id: 'arquiteto', title: 'O autor da Torre', floors: [1, 47, 48, 50], unlockAt: 50,
    hint: 'Quem escreveu as regras da Torre, e por quê?',
    text: 'O primeiro Mestre criou a Torre e a Praga para encontrar alguém que não desistisse. Ao vencer o Núcleo, as regras passam a ser suas.',
  },
];

/** Os quatro arcos juntos: é o que o jogo usa. */
export const ALL_CHAPTERS: Chapter[] = [...CHAPTERS, ...NEW_CHAPTERS];
export const ALL_LORE: FloorLore[] = [...FLOOR_LORE, ...NEW_LORE];
export const ALL_CONNECTIONS: Connection[] = [...CONNECTIONS, ...NEW_CONNECTIONS];

export const LORE_MAX_FLOOR = 100;
export const ARC_BREAK = 25;

/** Capítulo do andar (0–19). Na Torre Infinita, os capítulos 10–19 se repetem. */
export function chapterIndexOf(floor: number): number {
  const i = Math.floor((Math.max(1, floor) - 1) / 5);
  return i < ALL_CHAPTERS.length ? i : 10 + (i % 10);
}
export const chapterOf = (floor: number): Chapter => ALL_CHAPTERS[chapterIndexOf(floor)];
export const isBossFloor = (floor: number) => floor % 5 === 0;
export const loreFor = (floor: number): FloorLore | undefined => ALL_LORE.find((l) => l.floor === floor);
