import type { ChapterBossKind } from './game/towerLore';
import type { BetId } from './data/bets';
import type { MythicPassiveId } from './data/mythic';
import type { HeroTitleId, MasterTitleId } from './data/titles';
import type { Difficulty } from './data/difficulty';
import type { DungeonId } from './data/dungeons';
import type { ItemId, NewItemId } from './data/items';
import type { ItemBag } from './game/inventory';

export type Pillar = 'comunicacao' | 'disciplina' | 'foco' | 'vitalidade' | 'coragem' | 'intelecto';
export type Rarity = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type HeroClass = 'guerreiro' | 'arqueiro' | 'mago' | 'escudeiro' | 'assassino';
export type BuildingId = 'training' | 'library' | 'kitchen' | 'forge' | 'alchemy' | 'carpentry' | 'mansion' | 'maze';
/** Sexo do herói (V10.0). */
export type Sex = 'masculino' | 'feminino';
export type SummonSource = 'gold' | 'gems';

export type TraitId =
  | 'esforcado' | 'medroso' | 'glutao' | 'corajoso' | 'preguicoso' | 'genio'
  | 'sortudo' | 'teimoso' | 'sociavel' | 'fragil' | 'berserker' | 'cozinheiro';

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  agi: number;
  int: number;
}

/** Bônus em fração (0,08 = +8%); `crit` soma direto na chance de crítico. */
export type StatMods = Partial<Record<keyof Stats | 'crit', number>>;

/** Potencial Oculto (V7.0). `U` = "Único". */
export type PotentialRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'U';
export type HomeWorldId = 'reino_caido' | 'deserto_vidro' | 'cidade_flutuante' | 'floresta_ossos' | 'imperio_mecanico' | 'mar_sem_fundo';

export interface Appearance {
  skin: number;
  hairStyle: number;
  hairColor: number;
  outfit: number;
  accent: number;
}

/** Visual da arma no sprite (V2.2: itens forjados mudam cor e formato). */
export type WeaponStyle = 'basico' | 'aco' | 'runico' | 'pesado' | 'longo' | 'placas' | 'manto' | 'composto' | 'freixo' | 'carvalho'
  | 'damasco' | 'obsidiana' | 'teixo' | 'cerne' | 'escamas';

/** Qualidade decidida no minigame de têmpera da Oficina (V4.0). */
export type ItemQuality = 'comum' | 'refinada' | 'obra_prima' | 'lendaria' | 'mitica';

export interface EquipItem {
  name: string;
  bonus: Partial<Stats>;
  /** Presente em itens forjados. */
  id?: string;
  style?: WeaponStyle;
  slot?: 'weapon' | 'armor';
  classes?: HeroClass[];
  /** Qualidade da têmpera (V4.0). Itens iniciais não têm. */
  quality?: ItemQuality;
  /** O que resta de durabilidade (V9.0). Ausente = cheia; 0 = quebrada, sem bônus. Ler por `durabilityOf`. */
  durability?: number;
  /** Quem usava a peça antes de ela voltar ao baú (V9.0). */
  from?: string;
  /** Quantas vezes já foi aprimorado. */
  upgrades?: number;
  /** Proficiência do Mestre na hora da obra: +1% nos atributos por nível, já somado em `bonus` (V9.0). */
  craft?: number;
  /** Nome próprio, vitórias na Torre e passivas de uma peça Mítica (V7.0). */
  customName?: string;
  victories?: number;
  passives?: MythicPassiveId[];
}

export interface Relic {
  id: string;
  /** Nome do herói que caiu. */
  heroName: string;
  heroId: string;
  heroClass: HeroClass;
  rarity: Rarity;
  floor: number;
  bonus: Partial<Stats>;
  at: number;
  /** Lugar da queda fora da Torre (V5.0). */
  place?: string;
}

export interface Equipment {
  weapon: EquipItem;
  armor: EquipItem;
  relic?: Relic | null;
}

/** Marcas deixadas por perdas e crises de Sanidade. */
export type HeroMark =
  | { kind: 'vontade'; from: string; chapter: number; at: number }
  | { kind: 'luto'; from: string; until: number; at: number }
  /** Crises de Sanidade (V7.0). O pânico vale até o fim da próxima batalha. */
  | { kind: 'trauma'; until: number; from: string; at: number }
  | { kind: 'panico'; at: number }
  | { kind: 'despertar'; at: number }
  /** Ferida Grave do Portal Vermelho: fora de qualquer escalação até `until`. */
  | { kind: 'ferida'; until: number; from: string; at: number };

export interface HeroTask {
  building: BuildingId;
  startedAt: number;
  endsAt: number;
  processedUntil: number;
}

export interface FloorRecord {
  floor: number;
  at: number;
  victory: boolean;
}

/** Marca permanente de quem escapou por pouco (V5.0). */
export type ScarKind = 'corte_rosto' | 'olho' | 'queimadura' | 'braco' | 'cabelo_branco';
export interface Scar {
  id: string;
  kind: ScarKind;
  /** Onde aconteceu (ex.: "Andar 15, contra General Vane"). */
  from: string;
  at: number;
}

export type FeatKind = 'invocado' | 'andar' | 'chefe' | 'quase_morte' | 'promovido' | 'lendaria' | 'parceiro' | 'luto' | 'operacao' | 'fenda' | 'masmorra' | 'memoria' | 'passiva' | 'despertar' | 'patente' | 'quebra_limite' | 'arma_evoluiu' | 'desperto' | 'pessoal';
/** Um momento da história do herói (V5.0). */
export interface Feat {
  at: number;
  kind: FeatKind;
  text: string;
}

export interface Hero {
  id: string;
  name: string;
  rarity: Rarity;
  heroClass: HeroClass;
  /** Ausente nos saves antigos: sai do id. Ler por `heroSex`. */
  sex?: Sex;
  /** Descansando nos Banhos do Lobby (V10.0). */
  bathing?: boolean;
  level: number;
  xp: number;
  stats: Stats;
  appearance: Appearance;
  traits: [TraitId, TraitId];
  alive: boolean;
  energy: number;
  satiety: number;
  skills: string[];
  studyPoints: number;
  equipment: Equipment;
  floorsSurvived: FloorRecord[];
  task: HeroTask | null;
  /** Nível máximo (sobe na Câmara de Promoção). */
  levelCap: number;
  marks: HeroMark[];
  scars: Scar[];
  feats: Feat[];
  /** Doadores já absorvidos na Câmara de Síntese. */
  infusions: number;
  /** Sanidade, de 0 a 100 (V7.0). */
  sanity: number;
  /** Crises de Sanidade já superadas. */
  crises?: number;
  titles?: TitleBook<HeroTitleId>;
  /** Potencial Oculto (V7.0): aparece como "???" até ser revelado. */
  potential: PotentialRank;
  potentialRevealed: boolean;
  homeWorld: HomeWorldId;
  /** Fragmentos do mundo natal já recuperados (um por promoção). */
  memories: number;
  hiddenPassives: string[];
  /** Percepção de nascença mais a treinada, de 0 a 100 (V8.0). Ausente = padrão da classe; ler por `perceptionOf`. */
  perception?: number;
  /** Minutos de Lobby no Centro de Treino e no Labirinto (V9.0). Ausente = 0; ler por `trainingOf`. */
  training?: number;
  /** Minutos de Biblioteca de um Mago (V9.0): contam só para a técnica. */
  studied?: number;
  /** Minutos no Labirinto (V9.0): Luta Desarmada. */
  unarmed?: number;
  /** Arma reserva (V9.0), fora do baú: só a saca se a principal quebrar. */
  spare?: EquipItem;
  /** Habilidade Pessoal (V9.0): qual é sai do id. Ausente = rank F, sem marcas. */
  personal?: { rank: PersonalRank; marks: number };
  /** Lealdade, de 0 a 100 (V8.0). Ausente = 60, o dos veteranos; ler por `loyaltyOf`. */
  loyalty?: number;
  /** Lobby a que serve em segredo. Nunca mostrar antes do julgamento. */
  spy?: string;
  /** Fim dos Trabalhos Pesados e último dia trabalhado neles. */
  laborUntil?: number;
  laborDay?: string;
  /** Despertar Definitivo: teto 100 e +10% em tudo. */
  awakened?: boolean;
  /** Nova tentativa no Mundo Natal só depois desta hora. */
  homeReturnAt?: number;
  createdAt: number;
  diedAt?: number;
}

export interface MissionReward {
  gold: number;
  gems: number;
  xp: number;
}

export interface Mission {
  id: string;
  templateId: string;
  pillar: Pillar;
  title: string;
  description: string;
  minutes: number;
  reward: MissionReward;
  critical: boolean;
  status: 'pending' | 'done';
  timerStartedAt: number | null;
  timerElapsed: number;
  completedAt: number | null;
}

/** Missão da Zona de Penalidade: fica fora de `missions.list` para não contar na Disciplina. */
export interface Penalty {
  /** Dia em que ela passou a valer. */
  day: string;
  cleared: boolean;
  mission: Pick<Mission, 'id' | 'title' | 'description' | 'minutes' | 'timerStartedAt' | 'timerElapsed'>;
}

export type LogTone = 'info' | 'success' | 'warn' | 'danger' | 'system';

export interface LogEntry {
  id: string;
  t: number;
  text: string;
  tone: LogTone;
}

/** Lotes do Lobby, na ordem dos prédios de `islandMap.ts` (V9.0). */
export type PlotId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6' | 'p7' | 'p8';
export type IslandTheme = 'livre' | 'niflheim' | 'eldorado';
export type DecorKind = 'estandarte' | 'lanterna' | 'estatua' | 'canteiro' | 'arvore' | 'fonte' | 'caixotes' | 'braseiro' | 'runa';
/** Enfeite num ponto do Lobby; a estátua guarda de quem é. */
export type DecorId = Exclude<DecorKind, 'estatua'> | `estatua:${string}`;
export interface IslandStyle {
  theme: IslandTheme;
  /** Em qual lote fica cada prédio. Ausente = o lote de sempre. */
  plots: Partial<Record<BuildingId, PlotId>>;
  /** Enfeite escolhido em cada ponto livre. */
  decor: Record<string, DecorId>;
  banner: string;
}

/** Salas do Lobby (V10.0): cada prédio de antes virou uma, e há as que não têm nível. */
export type RoomId = BuildingId | 'armazem' | 'banhos' | 'praca' | 'capela' | 'salao3' | 'salao4';
/** O prédio do Lobby: andares acima do térreo, salas fora da ordem de sempre e enfeites por ponto. */
export interface LobbyHall {
  floors: number;
  rooms: Partial<Record<RoomId, { floor: number; slot: number }>>;
  decor: Record<string, DecorId>;
}

export interface MemorialEntry {
  heroId: string;
  name: string;
  level: number;
  rarity: Rarity;
  heroClass: HeroClass;
  appearance: Appearance;
  traits: [TraitId, TraitId];
  floor: number;
  diedAt: number;
  /** Lugar da queda fora da Torre (V5.0). */
  place?: string;
  sex?: Sex;
}

/** Preparação Tática antes do chefe (V5.0): vira modificador da batalha. */
export interface TacticResult {
  kind: 'furtivo' | 'cerco';
  bossHpMult?: number;
  bossAtkMult?: number;
  /** Os heróis atacam assim que o chefe aparece. */
  firstStrike?: boolean;
  skipWaves?: number;
  /** Vida inicial de cada herói (fração). */
  startHp?: Record<string, number>;
}

/** Tentativa já feita, à espera da expedição (só vale para este andar e grupo). */
export interface PendingTactic {
  floor: number;
  heroIds: string[];
  result: TacticResult;
  /** Reconhecimento ainda em curso: abandonar conta como detecção. */
  open: boolean;
}

/** Fileira da grade: 0 Vanguarda, 1 Meio, 2 Retaguarda. */
export type Row = 0 | 1 | 2;
/** Faixa da grade: 0 topo, 1 centro, 2 base. */
export type Lane = 0 | 1 | 2;
/** heroId → casa (uma por casa). */
export type Formation = Record<string, { row: Row; lane: Lane }>;
export type DoctrineId = 'falange' | 'conjuradores' | 'pinca' | 'emboscada';
export interface BattleRules {
  /** Preferir inimigos à distância quando alcançáveis. */
  focusCasters?: boolean;
  /** Abaixo de 30% de vida, recuar até passar de 50%. */
  retreatBelow30?: boolean;
}
/** Plano de batalha montado antes de entrar (V7.0). */
export interface BattlePlan {
  /** Ausente = posição clássica. */
  formation?: Formation;
  doctrine?: DoctrineId;
  rules?: BattleRules;
}
export interface LimitBreak {
  heroId: string;
  skillId: string | null;
}

// ---------------------------------------------------------------- Investigação (V8.0)

export type Sector = 'patrulha' | 'armadilha' | 'arquivo' | 'sentinela';
export type SectorChoice = 'esgueirar' | 'desarmar' | 'investigar' | 'avancar';
export interface InvestigationStep {
  choice: SectorChoice;
  success: boolean;
  /** Alerta somado neste setor. */
  alert: number;
}
export interface InvestigationRun {
  floor: number;
  seed: number;
  sectors: Sector[];
  stealth: number;
  perception: number;
  int: number;
  /** Alerta extra por setor (berserkers e grupo grande). */
  noise: number;
  /** Doutrina: Emboscada abafa, Falange faz barulho. */
  alertMult: number;
  alert: number;
  steps: InvestigationStep[];
  clues: number;
  traps: number;
  detected: boolean;
  done: boolean;
}
export type IntelKind = 'parcial' | 'completo';

export interface Expedition {
  floor: number;
  heroIds: string[];
  seed: number;
  startedAt: number;
  phase: 'marching' | 'investigacao' | 'battle';
  /** Andar de Investigação em curso (V8.0). */
  investigation?: InvestigationRun;
  /** O grupo foi descoberto: a batalha começa em emboscada. */
  ambush?: boolean;
  /** Dossiê gasto nesta tentativa contra o chefe. */
  intel?: IntelKind;
  tactic?: TacticResult;
  plan?: BattlePlan;
  /** Masmorra Diária: `floor` é o andar equivalente. */
  dungeon?: { id: DungeonId; tier: number };
  /** Portal Vermelho (V7.0): sem Recuar, sem Ordens e com o chefe do capítulo no fim. */
  redPortal?: boolean;
  /** Prova de Promoção (V7.0): o herói luta sozinho, com o custo já pago. */
  trial?: { heroId: string; toRarity: Rarity };
  /** Primeira subida do tutorial (V8.0): a Isel puxa quem cair, ninguém morre. */
  guided?: boolean;
  /** Operação Dividida (V9.0): o segundo grupo e como a luta dele terminou. */
  flank?: { heroIds: string[]; kind: FlankKind; result: { phase: 'victory' | 'defeat' | 'fled'; deadIds: string[]; time: number; lowHpIds: string[]; report?: BattleReport } };
}
/** O que a luta deixou nos heróis, além de mortes e cicatrizes (V9.0). */
export interface BattleReport {
  /** Durabilidade que sobrou das peças que gastaram, por dono. */
  gear: Record<string, { weapon?: number; armor?: number; spare?: number }>;
  /** De pé depois de passar abaixo de 10% da vida. */
  near: string[];
  /** Quem se voltou contra quem. */
  feuds: { from: string; to: string }[];
}
/** Rank de uma Habilidade Pessoal. */
export type PersonalRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'EX';
/** Segurar o Flanco (Chefe e Cerco) ou Escoltar Suprimentos (Escolta). */
export type FlankKind = 'flanco' | 'suprimentos';

/** Recompensa de batalhas e operações. O XP é por herói. */
export interface Rewards {
  gold: number;
  gems: number;
  xp: number;
  items: ItemBag;
}

export interface ExpeditionResult {
  floor: number;
  outcome: 'victory' | 'defeat' | 'fled';
  deadIds: string[];
  survivorIds: string[];
  rewards: Rewards;
  relicIds: string[];
  firstClear: boolean;
  /** Operação Dividida: a frente do segundo grupo. */
  /** Peças quebradas, ranks novos e brigas (V9.0), já em frases. */
  notes?: string[];
  flank?: { kind: FlankKind; won: boolean };
  /** Aposta dos Administradores vencida ou perdida nesta luta. */
  bet?: BetId;
  /** Andar de Investigação vencido sem luta: o Dossiê conquistado. */
  intel?: IntelKind;
  upgraded: BuildingId | null;
  auto: boolean;
  at: number;
  dungeon?: Expedition['dungeon'];
  trial?: Expedition['trial'];
  /** Masmorra: quem caiu e voltou exausto (não morre). */
  exhaustedIds?: string[];
  /** A Masmorra virou Portal Vermelho: quem caiu voltou com Ferida Grave. */
  redPortal?: boolean;
  /** Primeira subida do tutorial: quem caiu foi salvo pela Isel. */
  guided?: boolean;
}

export interface PersonalMission {
  id: string;
  title: string;
  description: string;
  pillar: Pillar;
  difficulty: 1 | 2 | 3;
  createdAt: number;
  /** Dia (AAAA-MM-DD) da última conclusão: hábitos podem ser feitos 1x por dia. */
  lastDoneDay: string | null;
  timesDone: number;
}

/** Preparo do Laboratório; a qualidade sai do minigame de ritmo. */
export interface AlchemyJob {
  recipeId: string;
  progress: number;
  quality: ItemQuality;
}

export interface ForgeJob {
  recipeId: string;
  progress: number;
  /** Herói que vai receber o item ao terminar (opcional). */
  forHeroId: string | null;
  /** Decidida no minigame de têmpera, antes de pagar. */
  quality: ItemQuality;
  /** Proficiência do Mestre, se ele jogou o minigame (V9.0). */
  craft?: number;
  /** Peça Mítica: nome do batismo. */
  customName?: string;
}

/** Títulos conquistados e o que está em uso (V7.0). */
export interface TitleBook<Id> {
  unlocked: Id[];
  equipped: Id | null;
}

export interface MasterState {
  name: string;
  level: number;
  xp: number;
  attributes: Record<Pillar, number>;
  weaknesses: Pillar[];
  diagnosedAt: number | null;
  missionsCompleted: number;
  streak: number;
  lastMissionDay: string | null;
  /** Energia do Mestre: ganha na vida real, gasta em Ordens na Torre. */
  energy: number;
  /** Pontos investidos na Árvore de Maestria. */
  mastery: Partial<Record<string, number>>;
  /** Diagnósticos e Reavaliações Mensais (histórico para o gráfico comparativo). */
  assessments: { at: number; attributes: Record<Pillar, number> }[];
  /** Ausente = nenhum título ainda. */
  titles?: TitleBook<MasterTitleId>;
}

/** Poderes da Mão do Mestre no Lobby (V4.0). */
export type PowerId = 'bencao' | 'chuva';

export interface CodexEntry {
  floor: number;
  at: number;
  /** Herói que comentou a pista. */
  by?: string;
  heroId?: string;
  quote?: string;
  tone?: string;
  veteran?: boolean;
  /** Andar vencido antes da V2.1: registro reconstruído pelo Jarvis. */
  recovered?: boolean;
}

/** Atributos de um herói congelados na partida de uma Operação. */
export interface OperationSnapshot extends Stats {
  heroId: string;
  name: string;
}

/** Presente enviado pela Transmissão ao Vivo (V6.0). Poção, Elixir e Bênção (paga em Gemas, V9.0) têm alvo. */
export type GiftItem = 'racao' | 'pocao' | 'pergaminho' | 'elixir_sanidade' | 'bencao_mestre';
export interface Gift {
  at: number;
  item: GiftItem;
  targetId: string | null;
}

/** Operação longa em andamento (V5.0). */
export interface Operation {
  id: string;
  templateId: string;
  heroIds: string[];
  startedAt: number;
  endsAt: number;
  seed: number;
  /** Dificuldade e capítulo no início: mudar depois não altera a operação em andamento. */
  difficulty: Difficulty;
  chapter: number;
  /** Atributos congelados no início (treinar no Lobby não muda a operação em andamento). */
  snapshot: OperationSnapshot[];
  /** Quem volta ao mundo natal nesta missão (V8.0). */
  homeHeroId?: string;
  /** Presentes do Mestre, na ordem em que foram enviados. */
  gifts: Gift[];
  /** Missão Forçada (V9.0): aberta pelo Sistema, com perigo próprio. */
  forced?: true;
  power?: number;
}

export interface OperationReport {
  id: string;
  templateId: string;
  at: number;
  survivorIds: string[];
  deadIds: string[];
  woundedIds: string[];
  rewards: Rewards;
  /** Desfecho da História Pessoal. */
  home?: { heroId: string; outcome: 'desperto' | 'falhou' | 'caiu' };
  /** O jogador já viu o relatório. */
  seen: boolean;
}

// ---------------------------------------------------------------- Lobby (V7.0)

export type LobbyRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type MonumentId = 'estatua' | 'obelisco' | 'chama' | 'jardim' | 'arco' | 'sino';

/** Pedido espontâneo de um herói; expira à meia-noite. */
export type HeroRequest = { id: string; day: string; heroId: string; done: boolean } & (
  | { kind: 'item'; item: ItemId }
  /** `freeSince`: desde quando está sem tarefa. */
  | { kind: 'folga'; freeSince: number | null }
  | { kind: 'treino'; otherId: string }
);

export interface LobbyState {
  rank: LobbyRank;
  rankPoints: number;
  /** Fé no Mestre, de 0 a 100. */
  faith: number;
  captain: { heroId: string | null; proven: boolean; wins: number };
  monuments: MonumentId[];
  lastUpkeepDay: string | null;
  /** `last`: duelo mais recente, para a animação na praça. */
  duelsToday: { day: string; count: number; last?: { a: string; b: string; winner: string; at: number } };
  requests: HeroRequest[];
  /** Dia em que `requests` foi sorteado (pode ter vindo vazio). */
  requestsDay: string | null;
  fairy: { day: string; hintsUsed: number[] };
  merchant: { day: string; bought: string[] };
  /** Titulares do 1º Esquadrão (V8.0). */
  squad: string[];
  /** 2º e 3º Esquadrões (V9.0). Ausentes = vazios; ler por `squadIds`. */
  squad2?: string[];
  squad3?: string[];
  /** Julgamento à espera de veredito, os já encerrados e o dia do último sorteio (V8.0). */
  trial?: Trial;
  judgments: Judgment[];
  trialDay?: string;
  /** Itens do último prêmio da Torre: é daí que sai o loot escondido. */
  lastLoot?: ItemBag;
  /** Dia do último Ritual de Recordação. */
  recallDay?: string;
  /** Última conversa de reconciliação de cada par (V9.0). */
  reconciled?: Record<string, number>;
  /** Quem venceu o último duelo de cada par (V9.0). */
  duelWinners?: Record<string, string>;
  /** Casos à espera de o tribunal ficar livre (V9.0). */
  docket?: Trial[];
}

// ---------------------------------------------------------------- Julgamento (V8.0)

export type Crime = 'loot' | 'sabotagem' | 'agressao' | 'assassinato';
export type Verdict = 'perdoar' | 'rebaixar' | 'banir' | 'executar';
export interface Trial {
  heroId: string;
  crime: Crime;
  at: number;
  /** Tudo o que sumiu, e a parte que dá para recuperar. */
  taken: ItemBag;
  stolen: ItemBag;
  /** Quem foi atacado (agressão e assassinato). */
  victim?: string;
}
export interface Judgment {
  openedAt: number;
  at: number;
  heroId: string;
  heroName: string;
  crime: Crime;
  verdict: Verdict | 'fuga';
  spy?: string;
}

// ---------------------------------------------------------------- Tutorial (V8.0)

export type TutorialStep = 'lobby' | 'invocacao' | 'treino' | 'cozinha' | 'grade' | 'andar1' | 'fim';
export interface TutorialState {
  active: boolean;
  step: TutorialStep;
  done: boolean;
  /** Revisão: sem condições e sem prêmio. */
  replay: boolean;
}

/** Acontecimento que só fica registrado nas Crônicas (V8.0). */
export interface ChronicleEvent {
  at: number;
  kind: 'julgamento' | 'fuga' | 'decomposto' | 'desperto';
  text: string;
}

export interface GameState {
  /** Torre Infinita: maior andar e os dez melhores registros (V8.0). */
  infinite: { best: number; records: { floor: number; at: number; heroNames: string[] }[] };
  chronicle: ChronicleEvent[];
  /** Última Missão Forçada do Sistema (V9.0). */
  forced: { lastAt: number | null };
  /** Aparência do Lobby: tema, lotes e enfeites (V9.0). */
  islandStyle: IslandStyle;
  /** O prédio do Lobby (V10.0). */
  lobbyHall: LobbyHall;
  /** Dossiê guardado para o próximo chefe (V8.0). */
  intel: { floor: number; kind: IntelKind } | null;
  /** Tutorial da Isel (V8.0). */
  tutorial: TutorialState;
  version: number;
  createdAt: number;
  lastTick: number;
  master: MasterState;
  /** Só moedas. Recursos ficam em `inventory`. */
  currency: { gold: number; gems: number };
  /** Itens empilháveis (V6.0). */
  /** Os itens da V9.0 não entram em saves antigos na migração: ler por `itemCount`. */
  inventory: Record<Exclude<ItemId, NewItemId>, number> & Partial<Record<NewItemId, number>>;
  /** Proficiência de Ofício do Mestre (V9.0). */
  craft?: { xp: number };
  /** Rivalidade por par (`bondKey`), de 0 a 100 (V9.0). Ler por `rivalryOf`. */
  rivalries: Record<string, number>;
  missions: { day: string; list: Mission[] };
  log: LogEntry[];
  heroes: Hero[];
  memorial: MemorialEntry[];
  island: {
    /**
     * Nível de cada prédio (ler por `buildingLevel`). O Laboratório (V7.0) só aparece aqui depois de evoluir: ausente = 1.
     * Marcenaria, Mansão e Labirinto (V8.0): ausentes = não construídos, nível 0.
     */
    buildings: Record<'training' | 'library' | 'kitchen' | 'forge', number> & Partial<Record<BuildingId, number>>;
    mealProgress: number;
    mealsServed: number;
    /** Qualidade da última obra de cada prédio (V7.0). */
    quality?: Partial<Record<BuildingId, ItemQuality>>;
    /** Qualidade de cada Banquete guardado no inventário. */
    banquets?: ItemQuality[];
    /** Banquetes do Mestre prontos (V9.0). */
    masterBanquets?: ItemQuality[];
  };
  /** Preparo em andamento no Laboratório de Magia (V7.0). */
  alchemy?: { job: AlchemyJob | null };
  /** Marcenaria (V8.0): encomenda em andamento e minutos já gastos na próxima Madeira. */
  carpentry: { job: ForgeJob | null; wood?: number };
  /** Manual Tático sendo escrito na Biblioteca (V8.0). */
  library: { project: { boss: ChapterBossKind; progress: number } | null };
  /** Chefes já enfrentados e o nível do manual de cada um (V8.0). */
  bestiary: { seen: ChapterBossKind[]; manuals: Partial<Record<ChapterBossKind, 1 | 2 | 3>> };
  /** Última sessão guiada no Labirinto (V8.0). */
  maze?: { until: number; bonus: number };
  tower: { unlocked: number; bestCleared: number; clears: number };
  gacha: { pulls: number; pityGem: number };
  codex: { entries: Record<number, CodexEntry> };
  personalMissions: PersonalMission[];
  relics: Relic[];
  items: EquipItem[];
  forge: { job: ForgeJob | null; crafted: number };
  /** Afinidade entre pares de heróis (chave "idA|idB" ordenada), em minutos juntos. */
  bonds: Record<string, number>;
  settings: { difficulty: Difficulty; graphics: 'ultra' | 'alto' | 'baixo' };
  /** Último uso de cada poder do Mestre (para a recarga). */
  powers: { lastUsed: Partial<Record<PowerId, number>> };
  /** Última grade usada, para repetir (V7.0). */
  lastFormation?: Formation;
  /** Última doutrina e regras usadas. */
  lastOrders?: Omit<BattlePlan, 'formation'>;
  /** Última Zona de Penalidade (V7.0), já cumprida ou não. */
  penalty?: Penalty | null;
  /** Patente, Fé, Capitão e vida do Lobby (V7.0). */
  lobby: LobbyState;
  /** Masmorras Diárias (V6.0): entradas do dia `day` e maior nível vencido. */
  dungeons: { day: string; runs: Partial<Record<DungeonId, number>>; best: Partial<Record<DungeonId, number>> };
  discipline: {
    log: Record<string, Record<string, 'c' | 'f'>>;
    names: Record<string, string>;
    lastClosedDay: string | null;
    /** Dia em que a Zona de Penalidade passou a valer neste save (V7.0). */
    penaltySince?: string;
    monthsClosed: string[];
  };
  /** Operações longas fora do Lobby (V5.0). */
  tactic: PendingTactic | null;
  operations: { active: Operation[]; reports: OperationReport[] };
  expedition: Expedition | null;
  lastResult: ExpeditionResult | null;
}
