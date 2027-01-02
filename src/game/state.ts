import { defaultHall, normalizeHall } from './lobbyHall';
import { defaultIslandStyle, normalizeStyle } from './islandLayout';
import { seenUpTo } from './bestiary';
import { LORE_MAX_FLOOR } from './towerLore';
import { freshTutorial, veteranTutorial } from './tutorial';
import { dayKey } from './missions';
import type { EquipItem, GameState, Hero, Operation, OperationReport, Pillar } from '../types';
import { PILLARS } from '../data/pillars';
import { migrateCodex } from './codex';
import { featsFromHistory } from './feats';
import { initialLobby, lobbyFromHistory } from './lobby';
import { keptLevelCap } from './heroes';
import { homeWorldOf, rollPotential } from './potential';
import { addItems, emptyInventory, legacyRewardsToItems } from './inventory';
import { REVEAL_LEVEL } from '../data/potential';
import { DEFAULT_DIFFICULTY } from '../data/difficulty';

/**
 * v1 = 1.1–1.4; v2 = V2.1 (Códice); v3 = V2.2 (Síntese, Forja, Laços); v4 = V3.0 (7★, dificuldade, Arco 2, invasões, Disciplina, Maestria);
 * v5 = V4.0 (sprites HD, iluminação, ilha 480×360, Mão do Mestre, forja com qualidade);
 * v6 = V5.0 (operações longas, táticas antes do chefe, cicatrizes e feitos);
 * v7 = V6.0 (inventário, masmorras diárias, câmaras separadas, presentes, ilha isométrica);
 * v8 = V7.0 (potencial, sanidade, lobby, formação, provas, ofícios, portal vermelho, penalidade, míticos, títulos);
 * v9 = V8.0 (tutorial, andares de investigação e cerco, andares 51–100, apostas, torre infinita, lobby 3×, marcenaria,
 * mansão, labirinto, manuais, lealdade, pedras de alma, julgamentos, mundo natal);
 * v10 = V9.0 (trava 7★ no 80, história pessoal, pânico, missão forçada, ilha personalizável, técnicas, esquadrões, ofício,
 * durabilidade, habilidades pessoais, rivalidade);
 * v11 = V10.0 (sexo dos heróis, arte nova, Lobby do manhwa). */
export const SAVE_VERSION = 11;

const zeroAttrs = (): Record<Pillar, number> =>
  Object.fromEntries(PILLARS.map((p) => [p, 0])) as Record<Pillar, number>;

export function createInitialState(now = Date.now()): GameState {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    lastTick: now,
    master: {
      name: 'Mestre',
      level: 1,
      xp: 0,
      attributes: zeroAttrs(),
      weaknesses: [],
      diagnosedAt: null,
      missionsCompleted: 0,
      streak: 0,
      lastMissionDay: null,
      energy: 0,
      mastery: {},
      assessments: [],
    },
    currency: { gold: 0, gems: 0 },
    inventory: emptyInventory(),
    missions: { day: '', list: [] },
    log: [],
    heroes: [],
    memorial: [],
    island: { buildings: { training: 1, library: 1, kitchen: 1, forge: 1 }, mealProgress: 0, mealsServed: 0 },
    tower: { unlocked: 1, bestCleared: 0, clears: 0 },
    gacha: { pulls: 0, pityGem: 0 },
    codex: { entries: {} },
    personalMissions: [],
    relics: [],
    items: [],
    forge: { job: null, crafted: 0 },
    bonds: {},
    settings: { difficulty: DEFAULT_DIFFICULTY, graphics: 'alto' },
    powers: { lastUsed: {} },
    lobby: initialLobby(),
    tutorial: freshTutorial(),
    intel: null,
    infinite: { best: 0, records: [] },
    chronicle: [],
    forced: { lastAt: null },
    islandStyle: defaultIslandStyle(),
    lobbyHall: defaultHall(),
    craft: { xp: 0 },
    rivalries: {},
    carpentry: { job: null },
    library: { project: null },
    bestiary: { seen: [], manuals: {} },
    dungeons: { day: '', runs: {}, best: {} },
    penalty: null,
    discipline: { log: {}, names: {}, lastClosedDay: null, monthsClosed: [] },
    tactic: null,
    operations: { active: [], reports: [] },
    expedition: null,
    lastResult: null,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Valida a estrutura mínima de um save importado. Retorna mensagem de erro ou null. */
export function validateSave(data: unknown): string | null {
  if (!isObj(data)) return 'O arquivo não contém um objeto JSON.';
  if (typeof data.version !== 'number') return 'Campo "version" ausente: não parece um save do Jarvis Tower.';
  if (data.version > SAVE_VERSION) return `Save de versão mais nova (${data.version}). Atualize o app.`;
  if (!isObj(data.master)) return 'Campo "master" ausente ou inválido.';
  if (!isObj(data.currency)) return 'Campo "currency" ausente ou inválido.';
  if (!Array.isArray(data.heroes)) return 'Campo "heroes" deve ser uma lista.';
  for (const h of data.heroes) {
    if (!isObj(h) || typeof h.id !== 'string' || typeof h.name !== 'string' || !isObj(h.stats)) {
      return 'Há um herói com dados inválidos no save.';
    }
  }
  return null;
}

/** Itens forjados antes da V4.0 viram Comuns; itens iniciais (sem `id`) ficam como estão. */
const withQuality = (i: EquipItem): EquipItem => (i?.id ? { ...i, quality: i.quality ?? 'comum', upgrades: i.upgrades ?? 0 } : i);

/** Heróis de antes da V7.0 recebem Potencial e mundo natal pelo próprio id. */
function withPotential(h: Hero): Pick<Hero, 'potential' | 'potentialRevealed' | 'homeWorld' | 'memories' | 'hiddenPassives'> {
  const promotedOnce = (h.feats ?? []).some((f) => f.kind === 'promovido');
  return {
    potential: h.potential ?? rollPotential(h.id),
    potentialRevealed: h.potentialRevealed ?? (promotedOnce || h.level >= REVEAL_LEVEL),
    homeWorld: h.homeWorld ?? homeWorldOf(h.id),
    memories: h.memories ?? 0,
    hiddenPassives: h.hiddenPassives ?? [],
  };
}

/** Relatórios até a v6 guardavam cada recurso solto na recompensa. */
const withItems = (r: OperationReport): OperationReport =>
  r.rewards.items ? r : { ...r, rewards: { gold: r.rewards.gold, gems: 0, xp: r.rewards.xp, items: legacyRewardsToItems(r.rewards as unknown as Record<string, unknown>) } };

/** Os suprimentos da V5 viram Rações, com o mesmo efeito: a operação em andamento não muda. */
function withGifts(op: Operation & { supplies?: { at: number }[] }): Operation {
  const { supplies, ...rest } = op;
  return { ...rest, gifts: op.gifts ?? (supplies ?? []).map((s) => ({ at: s.at, item: 'racao', targetId: null })) };
}

/** Mescla o save carregado com os padrões, preenchendo campos que faltarem (saves antigos). */
export function normalizeState(raw: Partial<GameState>, now = Date.now()): GameState {
  const base = createInitialState(raw.createdAt ?? Date.now());
  const s: GameState = {
    ...base,
    ...raw,
    master: {
      ...base.master,
      ...raw.master,
      attributes: { ...base.master.attributes, ...raw.master?.attributes },
      mastery: { ...raw.master?.mastery },
      // Saves antigos: o diagnóstico existente vira a primeira avaliação do histórico.
      assessments: raw.master?.assessments ?? (raw.master?.diagnosedAt ? [{ at: raw.master.diagnosedAt, attributes: { ...base.master.attributes, ...raw.master.attributes } }] : []),
    },
    currency: { gold: raw.currency?.gold ?? 0, gems: raw.currency?.gems ?? 0 },
    missions: { ...base.missions, ...raw.missions },
    island: {
      ...base.island,
      ...raw.island,
      buildings: { ...base.island.buildings, ...raw.island?.buildings },
    },
    tower: { ...base.tower, ...raw.tower },
    gacha: { ...base.gacha, ...raw.gacha },
    codex: { entries: { ...raw.codex?.entries } },
    log: raw.log ?? [],
    heroes: (raw.heroes ?? []).map((h) => ({
      ...h,
      ...withPotential(h),
      floorsSurvived: h.floorsSurvived ?? [],
      skills: h.skills ?? [],
      marks: h.marks ?? [],
      infusions: h.infusions ?? 0,
      sanity: h.sanity ?? 80,
      titles: h.titles ?? { unlocked: [], equipped: null },
      scars: h.scars ?? [],
      feats: h.feats ?? featsFromHistory(h),
      // Saves antigos: o teto nunca fica abaixo do nível já alcançado.
      // V3.0: tetos novos por estrela; nunca abaixo do nível atual nem do teto antigo.
      // V9.0: 7★ sem Despertar volta ao selo do Nv.80, sem perder nível.
      levelCap: keptLevelCap({ ...h, ...withPotential(h) }, h.levelCap),
      equipment: { ...h.equipment, weapon: withQuality(h.equipment?.weapon), armor: withQuality(h.equipment?.armor), relic: h.equipment?.relic ?? null },
    })),
    personalMissions: raw.personalMissions ?? [],
    relics: raw.relics ?? [],
    items: (raw.items ?? []).map(withQuality),
    forge: { ...base.forge, ...raw.forge, job: raw.forge?.job ? { ...raw.forge.job, quality: raw.forge.job.quality ?? 'comum' } : null },
    ...(raw.alchemy ? { alchemy: raw.alchemy } : {}),
    bonds: raw.bonds ?? {},
    settings: { ...base.settings, ...raw.settings },
    powers: { ...base.powers, ...raw.powers, lastUsed: { ...raw.powers?.lastUsed } },
    lobby: raw.lobby ? { ...base.lobby, ...raw.lobby } : lobbyFromHistory(raw.tower?.bestCleared ?? 0, raw.memorial ?? [], now),
    dungeons: { ...base.dungeons, ...raw.dungeons },
    // Quem já jogava começa a contar os dias sem penalidade a partir de agora
    discipline: { ...base.discipline, ...raw.discipline, ...(raw.discipline?.lastClosedDay ? { penaltySince: raw.discipline.penaltySince ?? dayKey(now) } : {}) },
    tutorial: raw.tutorial ?? (raw.master?.diagnosedAt ? veteranTutorial() : freshTutorial()),
    intel: raw.intel ?? null,
    infinite: raw.infinite ?? { best: (raw.tower?.bestCleared ?? 0) > LORE_MAX_FLOOR ? raw.tower!.bestCleared : 0, records: [] },
    chronicle: raw.chronicle ?? [],
    forced: raw.forced ?? base.forced,
    islandStyle: normalizeStyle(raw.islandStyle),
    lobbyHall: normalizeHall(raw.lobbyHall, raw.tower?.bestCleared ?? 0),
    craft: raw.craft ?? base.craft,
    rivalries: raw.rivalries ?? base.rivalries,
    carpentry: raw.carpentry ?? { job: null },
    library: raw.library ?? { project: null },
    bestiary: raw.bestiary ?? { seen: seenUpTo(raw.tower?.bestCleared ?? 0), manuals: {} },
    penalty: raw.penalty ?? null,
    tactic: raw.tactic ?? null,
    operations: { active: (raw.operations?.active ?? []).map(withGifts), reports: (raw.operations?.reports ?? []).map(withItems) },
    memorial: raw.memorial ?? [],
    expedition: raw.expedition ?? null,
    // O resultado aberto de um save antigo tem outro formato: some junto com a janela.
    lastResult: (raw.version ?? 0) < 7 ? null : (raw.lastResult ?? null),
    version: SAVE_VERSION,
  };
  // As invasões saíram na V6.0: Fenda pendente e prédio danificado somem sem penalidade.
  delete (s as unknown as Record<string, unknown>).invasion;
  // Até a v6 os recursos ficavam soltos em `currency`.
  s.inventory = addItems({ ...s, inventory: { ...base.inventory, ...raw.inventory } }, legacyRewardsToItems(raw.currency)).inventory;
  if (!s.lastTick) s.lastTick = Date.now();
  return migrateCodex(s);
}
