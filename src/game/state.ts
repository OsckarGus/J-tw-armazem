import type { EquipItem, GameState, Operation, OperationReport, Pillar } from '../types';
import { PILLARS } from '../data/pillars';
import { migrateCodex } from './codex';
import { featsFromHistory } from './feats';
import { baseLevelCap } from './heroes';
import { addItems, emptyInventory, legacyRewardsToItems } from './inventory';
import { DEFAULT_DIFFICULTY } from '../data/difficulty';

/**
 * v1 = 1.1–1.4; v2 = V2.1 (Códice); v3 = V2.2 (Síntese, Forja, Laços); v4 = V3.0 (7★, dificuldade, Arco 2, invasões, Disciplina, Maestria);
 * v5 = V4.0 (sprites HD, iluminação, ilha 480×360, Mão do Mestre, forja com qualidade);
 * v6 = V5.0 (operações longas, táticas antes do chefe, cicatrizes e feitos);
 * v7 = V6.0 (inventário, masmorras diárias, câmaras separadas, presentes, ilha isométrica). */
export const SAVE_VERSION = 7;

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
    dungeons: { day: '', runs: {}, best: {} },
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

/** Relatórios até a v6 guardavam cada recurso solto na recompensa. */
const withItems = (r: OperationReport): OperationReport =>
  r.rewards.items ? r : { ...r, rewards: { gold: r.rewards.gold, gems: 0, xp: r.rewards.xp, items: legacyRewardsToItems(r.rewards as unknown as Record<string, unknown>) } };

/** Os suprimentos da V5 viram Rações, com o mesmo efeito: a operação em andamento não muda. */
function withGifts(op: Operation & { supplies?: { at: number }[] }): Operation {
  const { supplies, ...rest } = op;
  return { ...rest, gifts: op.gifts ?? (supplies ?? []).map((s) => ({ at: s.at, item: 'racao', targetId: null })) };
}

/** Mescla o save carregado com os padrões, preenchendo campos que faltarem (saves antigos). */
export function normalizeState(raw: Partial<GameState>): GameState {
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
      floorsSurvived: h.floorsSurvived ?? [],
      skills: h.skills ?? [],
      marks: h.marks ?? [],
      infusions: h.infusions ?? 0,
      scars: h.scars ?? [],
      feats: h.feats ?? featsFromHistory(h),
      // Saves antigos: o teto nunca fica abaixo do nível já alcançado.
      // V3.0: tetos novos por estrela; nunca abaixo do nível atual nem do teto antigo.
      levelCap: Math.max(baseLevelCap(h.rarity), h.level, h.levelCap ?? 0),
      equipment: { ...h.equipment, weapon: withQuality(h.equipment?.weapon), armor: withQuality(h.equipment?.armor), relic: h.equipment?.relic ?? null },
    })),
    personalMissions: raw.personalMissions ?? [],
    relics: raw.relics ?? [],
    items: (raw.items ?? []).map(withQuality),
    forge: { ...base.forge, ...raw.forge, job: raw.forge?.job ? { ...raw.forge.job, quality: raw.forge.job.quality ?? 'comum' } : null },
    bonds: raw.bonds ?? {},
    settings: { ...base.settings, ...raw.settings },
    powers: { ...base.powers, ...raw.powers, lastUsed: { ...raw.powers?.lastUsed } },
    dungeons: { ...base.dungeons, ...raw.dungeons },
    discipline: { ...base.discipline, ...raw.discipline },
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
