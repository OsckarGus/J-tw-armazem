import type { GameState, Pillar } from '../types';
import { PILLARS } from '../data/pillars';
import { migrateCodex } from './codex';
import { baseLevelCap } from './heroes';

/** v1 = Etapas 1.1–1.4; v2 = V2.1 (Códice); v3 = V2.2 (Síntese, Forja, Laços, Jarvis 2.0). */
export const SAVE_VERSION = 3;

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
    },
    currency: { gold: 0, gems: 0, tomes: 0, ingredients: 0, ferro: 0, cristal: 0 },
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

/** Mescla o save carregado com os padrões, preenchendo campos que faltarem (saves antigos). */
export function normalizeState(raw: Partial<GameState>): GameState {
  const base = createInitialState(raw.createdAt ?? Date.now());
  const s: GameState = {
    ...base,
    ...raw,
    master: { ...base.master, ...raw.master, attributes: { ...base.master.attributes, ...raw.master?.attributes } },
    currency: { ...base.currency, ...raw.currency },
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
      // Saves antigos: o teto nunca fica abaixo do nível já alcançado.
      levelCap: h.levelCap ?? Math.max(baseLevelCap(h.rarity), h.level),
      equipment: { ...h.equipment, relic: h.equipment?.relic ?? null },
    })),
    personalMissions: raw.personalMissions ?? [],
    relics: raw.relics ?? [],
    items: raw.items ?? [],
    forge: { ...base.forge, ...raw.forge },
    bonds: raw.bonds ?? {},
    memorial: raw.memorial ?? [],
    expedition: raw.expedition ?? null,
    lastResult: raw.lastResult ?? null,
    version: SAVE_VERSION,
  };
  if (!s.lastTick) s.lastTick = Date.now();
  return migrateCodex(s);
}
