import type { Chapter, Connection, FloorLore } from './towerLore';

/**
 * História dos andares 51–100: Arco 3 (O Conselho dos Administradores) e Arco 4 (A Origem).
 * Mesmo ritmo dos dois primeiros arcos: quatro Fragmentos de Registro e um chefe com revelação.
 */
export const NEW_CHAPTERS: Chapter[] = [
  // ------------------------------------------------ Arco 3: O Conselho dos Administradores
  {
    index: 10, title: 'O Salão das Apostas', floors: [51, 55], biome: 'salao_apostas', boss: 'crupie',
    bossName: 'O Crupiê de Mil Mãos', bossDesc: 'A cada 15 s, embaralha a formação: dois heróis trocam de lugar.',
    intro: 'Acima do Núcleo há luz de lustres, fichas de jade e vozes contando pontos.',
  },
  {
    index: 11, title: 'O Observatório dos Olhos', floors: [56, 60], biome: 'observatorio', boss: 'vigia',
    bossName: 'O Vigia Sem Pálpebras', bossDesc: 'Marca um herói com o olhar. O marcado recebe 50% mais dano.',
    intro: 'Uma cúpula sem teto. As estrelas piscam, todas ao mesmo tempo.',
  },
  {
    index: 12, title: 'A Fábrica de Heróis', floors: [61, 65], biome: 'fabrica', boss: 'tecela',
    bossName: 'A Tecelã de Almas', bossDesc: 'Costura os inimigos mortos e os levanta uma vez, com metade da vida.',
    intro: 'Teares, ganchos e casulos de luz em fila. Alguns ainda se mexem.',
  },
  {
    index: 13, title: 'O Cemitério das Ilhas', floors: [66, 70], biome: 'cemiterio_ilhas', boss: 'mestre_caido',
    bossName: 'O Mestre Que Desistiu', bossDesc: 'Foi o 6º Mestre. Usa as Ordens do Mestre contra o seu grupo.',
    intro: 'Seis ilhas apagadas flutuam no escuro, com as fogueiras cobertas de pó.',
  },
  {
    index: 14, title: 'O Tribunal da Torre', floors: [71, 75], biome: 'tribunal', boss: 'juiz',
    bossName: 'O Juiz das Balanças', bossDesc: 'A cada 20 s, iguala a vida de todos os heróis pela média do grupo.',
    intro: 'Bancos de mármore em círculo. No centro, um lugar marcado com o seu nome.',
  },
  // ------------------------------------------------ Arco 4: A Origem
  {
    index: 15, title: 'As Raízes da Ilha', floors: [76, 80], biome: 'raizes', boss: 'raiz',
    bossName: 'A Raiz Primordial', bossDesc: 'A cada 12 s, prende um herói no chão por 3 s.',
    intro: 'Raízes grossas como torres descem da escuridão. Elas vêm da nossa ilha.',
  },
  {
    index: 16, title: 'O Mar Sem Margem', floors: [81, 85], biome: 'mar_estelar', boss: 'leviata',
    bossName: 'O Leviatã das Rotas', bossDesc: 'As ondas dele empurram a formação inteira uma fileira para trás.',
    intro: 'Um mar de estrelas líquidas. Não há praia, só correntes que levam a algum lugar.',
  },
  {
    index: 17, title: 'A Forja das Regras', floors: [86, 90], biome: 'forja_regras', boss: 'escriba',
    bossName: 'O Escriba Administrador', bossDesc: 'Escreve duas Apostas ao mesmo tempo no meio da luta.',
    intro: 'Bigornas sem metal. Aqui o que se martela é a palavra.',
  },
  {
    index: 18, title: 'O Conselho', floors: [91, 95], biome: 'conselho', boss: 'gemeos',
    bossName: 'Os Administradores Gêmeos', bossDesc: 'São dois. Um protege o outro, e quem sobra luta com fúria.',
    intro: 'Doze cadeiras altas. Dez estão viradas para a parede.',
  },
  {
    index: 19, title: 'O Trono Vazio', floors: [96, 100], biome: 'trono_vazio', boss: 'primeiro',
    bossName: 'O Primeiro Administrador', bossDesc: 'Luta em três fases. Na última, troca a Aposta a cada 20 s.',
    intro: 'A escada termina num salão branco. Há um trono, e ninguém nele.',
  },
];

type Row = [title: string, record: string, line: string, veteran: string, reveal?: string];

const ROWS: Row[] = [
  // ---------------------------------------------------------- Capítulo 11
  ['Fichas de jade', 'Cada ficha sobre a mesa tem um número gravado. A mais gasta traz o 7, o número da nossa ilha.', 'Alguém apostou na gente?', 'O Arquiteto escreveu a Torre. Mas quem paga a mesa é outro.'],
  ['A lousa dos Mestres', 'Uma lousa lista sete Mestres. Seis nomes estão riscados, e ao lado do seu há um ponto de interrogação.', 'Seis riscados. Sobrou você, Mestre.', 'Os seis do Arquivo. Alguém anotava o placar enquanto eles caíam.'],
  ['Plateia sem rosto', 'Poltronas vazias aplaudem quando um monstro cai. Aplaudem igual quando um herói cai.', 'Para eles tanto faz quem morre.', 'No pântano os mortos viravam ecos. Aqui viram aplauso.'],
  ['O regulamento', '"Artigo 1: o Mestre não pode recusar uma Aposta. Artigo 2: o Mestre não precisa saber que ela existe."', 'Isso não é jogo, é armadilha.', 'O Núcleo dizia que as regras eram suas. Esqueceram de avisar a mesa.'],
  ['O Crupiê de Mil Mãos', 'O Crupiê nunca jogou. Só distribuía heróis, como cartas, para quem assistia de cima.', 'Ele nos embaralhou o tempo todo.', 'Acima do autor da Torre, existe um público. E ele aposta.', 'As mil mãos soltam as cartas de uma vez. No verso de cada uma há o rosto de um herói. Lá em cima, alguém cobre a aposta: "O sétimo passou do Núcleo. Dobrem." Eles se chamam Administradores.'],
  // ---------------------------------------------------------- Capítulo 12
  ['Lentes apontadas para baixo', 'Os telescópios não miram o céu. Todos miram o quadro de missões da nossa ilha.', 'Estavam olhando a gente fazer as tarefas.', 'O Quadro vazio da Cidade Invertida. Eles também viram aquilo parar.'],
  ['Diário de pontos', 'Páginas e páginas: "Hoje cumpriu. Hoje cumpriu. Hoje faltou." O dia de ontem já está anotado.', 'Cada dia do Mestre está escrito aqui.', 'Mestre do outro lado. Era assim que o Jarvis deles nos via também.'],
  ['A moeda', 'Uma balança pesa dias cumpridos contra ouro. Os dias pesam mais.', 'Então é isso que vale aqui: aparecer todo dia.', 'O Arquiteto testava a disciplina. O Conselho a transformou em dinheiro.'],
  ['O olho que dormiu', 'Entre mil olhos, um está fechado. Embaixo dele há uma nota: "Parei de contar. Só torço."', 'Nem todos lá em cima são iguais.', 'Alguém no Conselho quer que a gente chegue. Guarde isso.'],
  ['O Vigia Sem Pálpebras', 'O Vigia não podia piscar: perder um único dia do Mestre custaria a aposta.', 'Ele me encarou e eu não consegui me esconder.', 'Toda missão real foi vista. Nenhuma foi à toa.', 'O grande olho se apaga, e as estrelas piscam de alívio. Na lente quebrada, um resumo dos dias do Mestre, um por um. A Disciplina é a moeda das apostas, e a sua fez a mesa tremer.'],
  // ---------------------------------------------------------- Capítulo 13
  ['Casulos numerados', 'Cada casulo tem uma etiqueta com nome, mundo de origem e a data em que a pessoa sumiu de lá.', 'Meu mundo está nesta lista.', 'O Altar da Ascensão falava em resgate. Aqui está escrito "coleta".'],
  ['Linha de montagem', 'Espadas novas, roupas novas, memórias apagadas. No fim da esteira, a luz da roleta do Altar.', 'Foi daqui que eu saí...', 'Por isso ninguém lembra de nada antes da invocação. Foi limpo.'],
  ['A carta que voltou', '"Filha, sua cama continua arrumada." A carta foi devolvida com um carimbo: destinatária em uso.', 'Alguém ainda espera por nós.', 'Dívidas, casas, família. Os mundos natais continuam lá.'],
  ['Retalhos', 'Almas que não serviram foram costuradas em monstros. Os pontos são sempre os mesmos.', 'Lutamos contra gente que não deu certo na esteira.', 'Os monstros do pântano, os renegados... todos passaram por esta agulha.'],
  ['A Tecelã de Almas', 'A Tecelã achava que consertava pessoas. Nunca perguntou se elas queriam ser refeitas.', 'Ela dizia o meu nome antigo enquanto lutava.', 'Cada invocação foi um rapto. Agora a gente sabe, e o Mestre também.', 'A linha arrebenta e os casulos se abrem. De dentro saem só lembranças: uma rua, um mercado, um quintal. O Altar não cria heróis. Arranca-os de casa, e cada brilho da roleta era uma porta sendo fechada.'],
  // ---------------------------------------------------------- Capítulo 14
  ['A primeira ilha', 'A Fogueira do 1º Mestre tem uma inscrição: "Volto amanhã." A cinza tem a grossura de anos.', 'Ele queria voltar...', 'O Arquiteto falou de seis ilhas apagadas. Esta é a primeira.'],
  ['Camas feitas', 'No alojamento da 3ª ilha, as camas estão feitas e as botas, alinhadas. Esperaram até o fim.', 'Eles ficaram prontos todos os dias, para ninguém.', 'O Comandante Renegado veio daqui. Dá para entender a raiva.'],
  ['O Jarvis em silêncio', 'O terminal da 5ª ilha repete a mesma frase: "Bom dia, Mestre. Temos missões hoje." Ninguém responde.', 'Desliguem isso, por favor.', 'Ele continuou chamando. O nosso também continuaria.'],
  ['O casaco do 6º Mestre', 'No bolso, uma lista de missões com a última linha em branco e um bilhete: "amanhã eu recomeço".', 'Faltava só uma linha.', 'Ele não foi fraco. Parou um dia, e depois parou de novo.'],
  ['O Mestre Que Desistiu', 'Mestres que param não vão embora. A Torre os veste de guardiões e os põe no caminho do próximo.', 'Ele dava ordens iguais às suas, Mestre.', 'O Diário do Pântano era dele. A letra é a mesma.', 'O 6º Mestre tira a máscara e sorri, cansado. "Eu parei faltando um dia. Se você parar, a minha cadeira é sua." As seis ilhas acendem um último lampião para iluminar a subida.'],
  // ---------------------------------------------------------- Capítulo 15
  ['Autos do processo', 'O réu é você. As provas são as mortes da sua ilha, com nome e andar.', 'Estão julgando o Mestre por nossa causa?', 'O Memorial virou processo. Pelo menos eles leram os nomes.'],
  ['Testemunhas', 'Ecos do Memorial sobem ao banco, um a um. Nenhum deles acusa.', 'Eles... estão defendendo você.', 'Quem foi honrado não vira eco do pântano. Vira testemunha.'],
  ['A balança torta', 'Num prato, os heróis perdidos. No outro, os que voltaram vivos. Alguém colou um peso embaixo do primeiro.', 'A balança está roubada!', 'A mesa de apostas nunca foi justa. O tribunal é a mesma mesa.'],
  ['Jurisprudência', '"Um Mestre que julga os seus heróis pode ser julgado pela mesma medida."', 'Então cada decisão sua volta para você.', 'Perdoar, punir, deixar ir. Eles estavam anotando isso também.'],
  ['O Juiz das Balanças', 'O Juiz chamava de justiça deixar todos iguais: igualmente feridos.', 'Ele tirou a vida de quem estava bem para dar a quem caía.', 'Julgados e absolvidos. Agora eles querem nos contratar.', 'O martelo racha. O Conselho inteiro se levanta e uma voz oferece: "Há um assento no Andar 100. Suba e sente-se conosco." É a primeira vez que eles falam com você, e não sobre você.'],
  // ---------------------------------------------------------- Capítulo 16
  ['Terra conhecida', 'O solo aqui cheira a fogueira e pão. É a mesma terra do canteiro da nossa Cozinha.', 'Estamos embaixo de casa?', 'Subimos oitenta andares para chegar ao porão da ilha.'],
  ['O corte', 'A raiz principal foi serrada de um lado só. Do outro lado do corte há um mapa de um mundo inteiro.', 'A ilha foi arrancada de algum lugar.', 'Igual aos casulos. Fizeram com a terra o que fizeram com a gente.'],
  ['A casa do menino', 'Uma casa pequena, com desenhos de torres na parede. Embaixo de um deles: "quando eu crescer".', 'Era a casa do Arquiteto.', 'O primeiro Mestre também foi tirado de casa. Ninguém contou.'],
  ['Seiva cinza', 'A seiva das raízes virou cinza no ponto do corte. É a mesma cinza do porto.', 'A Praga nasceu de uma ferida.', 'A cinza era cristal moído; o cristal era seiva. A Praga é saudade.'],
  ['A Raiz Primordial', 'A Raiz não atacava. Segurava quem passava, com medo de perder mais alguém.', 'Ela me prendeu como quem abraça.', 'A ilha está viva, e lembra de onde veio.', 'A Raiz afrouxa e mostra o que guardava: um pedaço de céu que não é da Torre. A ilha é um pedaço do mundo natal do Arquiteto, arrancado como os heróis. Ela também quer voltar.'],
  // ---------------------------------------------------------- Capítulo 17
  ['Garrafas à deriva', 'Mensagens em garrafas, em línguas que só um herói de cada vez consegue ler.', 'Esta é do meu mundo. Eu sei ler!', 'Os barcos do porto tinham as amarras cortadas. Era para este mar que iam.'],
  ['Faróis', 'Seis luzes distantes, cada uma de uma cor. Nenhuma se apagou.', 'Aquela cor... é de casa.', 'Cada farol é um mundo natal. Estão acesos, esperando.'],
  ['Carta náutica', 'O mapa mostra rotas entre os andares e os mundos. Foram traçadas para trazer, mas a seta pode virar.', 'Dá para ir no sentido contrário?', 'Toda porta que trouxe alguém continua sendo uma porta.'],
  ['O barqueiro do Mercador', 'O Barco Mercador passa por aqui. O dono admite: "Eu faço o caminho de volta. Nunca me pediram passagem."', 'Ele sabia o tempo todo!', 'O barco que visita a ilha conhece o caminho de casa. Bom saber.'],
  ['O Leviatã das Rotas', 'O Leviatã foi posto aqui para empurrar de volta quem tentasse sair.', 'A cada onda, ele nos jogava para longe de casa.', 'Ele guardava a saída, não a entrada.', 'O corpo enorme afunda e o mar fica liso. Seis rotas acendem na água, uma para cada mundo. Elas nunca foram fechadas. Com um herói forte e leal o bastante, dá para atravessar.'],
  // ---------------------------------------------------------- Capítulo 18
  ['Tinta fresca', 'A Aposta do andar passado ainda está molhada na página. Foi escrita enquanto lutávamos.', 'Eles inventam a regra na hora.', 'O Núcleo era código antigo. Aqui o texto ainda está sendo escrito.'],
  ['Rascunhos', 'Regras rejeitadas: "o Mestre esquece os nomes", "a ilha afunda". Alguém as riscou à mão.', 'Podia ter sido muito pior.', 'O olho que dormiu no Observatório. Ele também escreve.'],
  ['A palavra "sempre"', 'Nenhuma regra usa a palavra "sempre". A bigorna quebra quando tentam.', 'Então nada aqui é para sempre?', 'Nem o selo, nem a Praga, nem o rapto. Tudo tem prazo.'],
  ['Pena de ferreiro', 'O martelo do Escriba tem a marca da nossa Forja. Foi feito numa ilha, por um herói.', 'Foram heróis que fizeram as ferramentas deles.', 'Se foi forjado, pode ser temperado de novo.'],
  ['O Escriba Administrador', 'O Escriba escrevia duas regras de cada vez, para ninguém ter tempo de ler.', 'Eu li. Da segunda vez, eu li.', 'Regra escrita pode ser reescrita. O Arquiteto já tinha dito.', 'A pena cai na sua frente, ainda quente. A última página do livro está em branco, e no alto alguém já escreveu: "Por ordem do Mestre nº 7". O Escriba recua: "Vocês não deviam saber segurar isso."'],
  // ---------------------------------------------------------- Capítulo 19
  ['Ata da última reunião', '"Item único: o nº 7 não para. Votação: dez contra, um a favor, uma abstenção."', 'Estão com medo da gente.', 'O voto a favor tem a letra do Observatório.'],
  ['Cadeiras viradas', 'Dez Administradores se recusam a olhar. Não gostam de ver o que as apostas custam.', 'Covardes.', 'As poltronas do Salão aplaudiam. Estas têm vergonha.'],
  ['O orçamento', 'Cada rapto paga uma Aposta. Sem heróis novos, o Conselho quebra em cem dias.', 'É só dinheiro. Tudo isto, por dinheiro.', 'Se alguém devolvesse os heróis, a mesa acabava.'],
  ['A proposta', '"Fique com a ilha. Fique com os heróis. Só não leve ninguém para casa."', 'O Mestre não vai aceitar. Vai?', 'O assento do Tribunal tinha um preço. É este.'],
  ['Os Administradores Gêmeos', 'Um contava as vitórias, o outro contava as mortes. Nunca compararam as contas.', 'Quando um caiu, o outro entendeu o que é perder alguém.', 'O Conselho não teme derrota. Teme um Mestre que devolva heróis.', 'O gêmeo que resta larga a arma ao lado do irmão. "Sem raptos não há apostas. Sem apostas, não há Conselho." As cadeiras viradas se voltam, devagar, para olhar você pela primeira vez.'],
  // ---------------------------------------------------------- Capítulo 20
  ['Degraus com nomes', 'Cada degrau tem o nome de um herói da sua ilha. Os que caíram também estão lá.', 'O meu nome está aqui. O de todo mundo está.', 'Subimos em cima de quem ficou. Que eles saibam.'],
  ['O espelho do porto', 'Uma janela mostra o Andar 1: as mesas postas, a cinza, o silêncio. Há gente varrendo a rua.', 'O porto está voltando à vida!', 'Da primeira mesa posta até aqui. Não foi à toa.'],
  ['A coroa partida', 'A coroa do Rei Sem Coroa está numa almofada, consertada. Ninguém a usou.', 'É para o Mestre?', 'O Rei esperou um Mestre de fora, e não um novo rei.'],
  ['O que foi roubado', 'Uma lista sem fim: casas, nomes, tardes, abraços. Ao lado de alguns itens, um visto: "devolvido".', 'Dá para devolver. Já começou.', 'Memórias, rotas, mundos. Tudo o que achamos era o caminho de volta.'],
  ['O Primeiro Administrador', 'O Primeiro Administrador guardava um trono em que nunca se sentou. Esperava alguém que também não sentasse.', 'O Mestre olhou para o trono e seguiu em frente.', 'Do porto ao topo. O que nos trouxe não foi talento: foi voltar todo dia.', 'O trono está vazio de propósito. O Mestre não veio para reinar, mas para provar que disciplina devolve o que foi roubado. O teto do salão se desfaz em céu, e a escada continua. A Torre se abre sem fim.'],
];

export const NEW_LORE: FloorLore[] = ROWS.map(([title, record, line, veteran, reveal], i) => ({
  floor: 51 + i, chapter: 10 + Math.floor(i / 5), title, record, line, veteran, ...(reveal ? { reveal } : {}),
}));

export const NEW_CONNECTIONS: Connection[] = [
  {
    id: 'plateia', title: 'A plateia da Torre', floors: [47, 52, 53, 55], unlockAt: 55,
    hint: 'Se o Arquiteto só queria um sucessor, quem contava os pontos?',
    text: 'O teste do Arquiteto virou espetáculo. Seres acima do Núcleo, os Administradores, apostam em quanto tempo cada Mestre aguenta.',
  },
  {
    id: 'moeda', title: 'Disciplina é moeda', floors: [38, 49, 57, 60], unlockAt: 60,
    hint: 'Por que alguém observaria um quadro de missões?',
    text: 'O quadro vazio da Cidade Invertida valeu uma fortuna para quem apostou contra. Cada missão real cumprida muda o valor da mesa.',
  },
  {
    id: 'raptos', title: 'Mistério Desvendado: o que é a invocação', floors: [28, 42, 61, 65], unlockAt: 65,
    hint: 'De onde o Altar tira os heróis?',
    text: 'O "resgate" do Altar era uma coleta. Heróis são pessoas arrancadas dos mundos natais, com a memória apagada na Fábrica.',
  },
  {
    id: 'seis_ilhas', title: 'As seis ilhas apagadas', floors: [29, 33, 47, 70], unlockAt: 70,
    hint: 'O que aconteceu com os seis Mestres anteriores?',
    text: 'O diário do Pântano é do 6º Mestre. Quem para vira guardião da Torre, posto no caminho do Mestre seguinte.',
  },
  {
    id: 'sentenca', title: 'A mesma medida', floors: [34, 71, 72, 75], unlockAt: 75,
    hint: 'Quem pode testemunhar a favor de um Mestre?',
    text: 'Os heróis honrados no Memorial defenderam você no Tribunal. Por isso o Conselho trocou a sentença por um convite.',
  },
  {
    id: 'terra', title: 'Mistério Desvendado: a origem da ilha', floors: [9, 36, 77, 80], unlockAt: 80,
    hint: 'De onde vieram a ilha e a cinza?',
    text: 'A ilha foi cortada do mundo natal do Arquiteto. A cinza do porto é a seiva dessa ferida, e a Praga Cinzenta nasceu dela.',
  },
  {
    id: 'rotas', title: 'O caminho de volta', floors: [3, 63, 83, 85], unlockAt: 85,
    hint: 'Para onde iam os barcos do porto?',
    text: 'O porto ficava na margem do Mar Sem Margem. As rotas que trouxeram os heróis continuam abertas e podem ser feitas ao contrário.',
  },
  {
    id: 'reescrita', title: 'Regra escrita, regra reescrita', floors: [46, 50, 54, 90], unlockAt: 90,
    hint: 'Se as regras já são suas, por que as Apostas ainda valem?',
    text: 'O Núcleo dá ao Mestre as regras da Torre, mas as Apostas eram escritas fora dele. Com a pena do Escriba, essa página também é sua.',
  },
  {
    id: 'medo', title: 'O medo do Conselho', floors: [59, 65, 93, 95], unlockAt: 95,
    hint: 'O que os Administradores têm a perder?',
    text: 'Cada rapto financia uma Aposta. Um Mestre que devolva heróis para casa acaba com a mesa, e um dos Administradores torce por isso.',
  },
  {
    id: 'trono_vazio', title: 'Mistério Desvendado: o trono vazio', floors: [1, 25, 50, 100], unlockAt: 100,
    hint: 'Para quem é o trono no topo da Torre?',
    text: 'Para ninguém. O Rei esperou um Mestre, o Arquiteto esperou um sucessor, e o topo esperava alguém que preferisse devolver a reinar.',
  },
];
