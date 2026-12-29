export type Pillar = 'comunicacao' | 'disciplina' | 'foco' | 'vitalidade' | 'coragem' | 'intelecto';
export type Rarity = 1 | 2 | 3 | 4 | 5;
export type HeroClass = 'guerreiro' | 'arqueiro' | 'mago' | 'escudeiro' | 'assassino';
export type BuildingId = 'training' | 'library' | 'kitchen';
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

export interface Appearance {
  skin: number;
  hairStyle: number;
  hairColor: number;
  outfit: number;
  accent: number;
}

export interface Equipment {
  weapon: { name: string; bonus: Partial<Stats> };
  armor: { name: string; bonus: Partial<Stats> };
}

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

export interface Hero {
  id: string;
  name: string;
  rarity: Rarity;
  heroClass: HeroClass;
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

export type LogTone = 'info' | 'success' | 'warn' | 'danger' | 'system';

export interface LogEntry {
  id: string;
  t: number;
  text: string;
  tone: LogTone;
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
}

export interface Expedition {
  floor: number;
  heroIds: string[];
  seed: number;
  startedAt: number;
  phase: 'marching' | 'battle';
}

export interface ExpeditionResult {
  floor: number;
  outcome: 'victory' | 'defeat' | 'fled';
  deadIds: string[];
  survivorIds: string[];
  rewards: { gold: number; gems: number; tomes: number; ingredients: number; xp: number };
  firstClear: boolean;
  upgraded: BuildingId | null;
  auto: boolean;
  at: number;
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
}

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

export interface GameState {
  version: number;
  createdAt: number;
  lastTick: number;
  master: MasterState;
  currency: { gold: number; gems: number; tomes: number; ingredients: number };
  missions: { day: string; list: Mission[] };
  log: LogEntry[];
  heroes: Hero[];
  memorial: MemorialEntry[];
  island: { buildings: Record<BuildingId, number>; mealProgress: number; mealsServed: number };
  tower: { unlocked: number; bestCleared: number; clears: number };
  gacha: { pulls: number; pityGem: number };
  codex: { entries: Record<number, CodexEntry> };
  expedition: Expedition | null;
  lastResult: ExpeditionResult | null;
}
