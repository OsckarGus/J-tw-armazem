import type { BuildingId, ExpeditionResult, GameState, Hero, MemorialEntry } from '../types';
import { BOSSES, CHAPTER_ELITE, CHAPTER_MONSTERS, MONSTERS, type BossKind, type MonsterKind } from '../data/monsters';
import { CHAPTERS, chapterIndexOf, isBossFloor } from './towerLore';
import { clamp, mulberry32, pick, randInt } from './rng';
import { addLog } from './jarvis';
import { gainHeroXp } from './heroes';
import { recordFloor } from './codex';

export const MAX_PARTY = 5;
export const MIN_ENERGY = 25;
export const MAX_BUILDING_LEVEL = 5;

export const floorScale = (floor: number) => Math.pow(1.12, floor - 1);
export interface FloorConfig {
  floor: number;
  waves: MonsterKind[][];
  /** Fecha o andar: chefe do capítulo (andar múltiplo de 5) ou elite. */
  final: { kind: MonsterKind | BossKind; boss: boolean };
  scale: number;
  chapter: number;
}

export function floorConfig(floor: number): FloorConfig {
  const rng = mulberry32(floor * 7919 + 13);
  const chapter = chapterIndexOf(floor);
  const pool = CHAPTER_MONSTERS[chapter];
  const boss = isBossFloor(floor);
  const waveCount = Math.min(4, 2 + Math.floor(floor / 3));
  const waves: MonsterKind[][] = [];
  for (let w = 0; w < waveCount; w++) {
    const size = Math.min(5, randInt(rng, 2, 3) + Math.floor(floor / 4));
    waves.push(Array.from({ length: size }, () => pick(rng, pool)));
  }
  const final = boss ? { kind: CHAPTERS[chapter].boss, boss: true } : { kind: CHAPTER_ELITE[chapter], boss: false };
  return { floor, waves, final, scale: floorScale(floor), chapter };
}

export function floorThreat(floor: number): string {
  const c = floorConfig(floor);
  const names = [...new Set(c.waves.flat())].map((k) => MONSTERS[k].name);
  const last = c.final.boss ? `Chefe: ${BOSSES[c.final.kind as BossKind].name}` : `Elite: ${MONSTERS[c.final.kind as MonsterKind].name}`;
  return `${c.waves.length} ondas (${names.join(', ')}) + ${last}`;
}

export function floorRewards(floor: number, first: boolean) {
  const boss = isBossFloor(floor) ? 1.5 : 1;
  return {
    gold: Math.round((120 + 60 * floor) * (first ? 1 : 0.6) * boss),
    gems: first ? Math.round((15 + 5 * floor) * boss) : 0,
    tomes: (first ? 1 : 0) + Math.floor(floor / 3) + 1,
    ingredients: 2 + floor,
    xp: 30 + 20 * floor,
  };
}

export const upgradeTarget = (floor: number): BuildingId => (['training', 'library', 'kitchen'] as const)[(floor - 1) % 3];

export function canJoin(hero: Hero, state: GameState): string | null {
  if (!hero.alive) return 'Morto';
  if (hero.task) return 'Ocupado';
  if (state.expedition) return 'Expedição ativa';
  if (hero.energy < MIN_ENERGY) return 'Sem energia';
  return null;
}

export function startExpedition(state: GameState, floor: number, heroIds: string[], now = Date.now()): GameState {
  if (state.expedition || floor > state.tower.unlocked || floor < 1) return state;
  const ids = heroIds.filter((id) => {
    const h = state.heroes.find((x) => x.id === id);
    return h && canJoin(h, state) === null;
  }).slice(0, MAX_PARTY);
  if (!ids.length) return state;
  const s: GameState = {
    ...state,
    expedition: { floor, heroIds: ids, seed: (now ^ (floor * 2654435761)) >>> 0, startedAt: now, phase: 'marching' },
    lastResult: null,
  };
  return addLog(s, `Expedição ao Andar ${floor} iniciada com ${ids.length} herói(s). Sigam até o Portal.`, 'warn', now);
}

export function setExpeditionPhase(state: GameState, phase: 'marching' | 'battle'): GameState {
  return state.expedition ? { ...state, expedition: { ...state.expedition, phase } } : state;
}

export function resolveExpedition(
  state: GameState,
  outcome: ExpeditionResult['outcome'],
  deadIds: string[],
  auto = false,
  now = Date.now(),
): GameState {
  const exp = state.expedition;
  if (!exp) return state;
  const { floor } = exp;
  const dead = new Set(deadIds);
  const victory = outcome === 'victory';
  const first = victory && floor > state.tower.bestCleared;
  const rewards = victory ? floorRewards(floor, first) : { gold: 0, gems: 0, tomes: 0, ingredients: 0, xp: outcome === 'defeat' ? 0 : 5 * floor };
  const memorial: MemorialEntry[] = [];
  const survivorIds: string[] = [];

  let s = state;
  if (first) s = recordFloor(s, floor, exp.heroIds.filter((id) => !dead.has(id)), now);
  const heroes = s.heroes.map((h) => {
    if (!exp.heroIds.includes(h.id)) return h;
    if (dead.has(h.id)) {
      memorial.push({
        heroId: h.id, name: h.name, level: h.level, rarity: h.rarity, heroClass: h.heroClass,
        appearance: h.appearance, traits: h.traits, floor, diedAt: now,
      });
      return { ...h, alive: false, diedAt: now, task: null, energy: 0 };
    }
    survivorIds.push(h.id);
    let hero: Hero = {
      ...h,
      energy: clamp(h.energy - 30, 0, 100),
      satiety: clamp(h.satiety - 15, 0, 100),
      floorsSurvived: [...h.floorsSurvived, { floor, at: now, victory }],
    };
    const r = gainHeroXp(hero, rewards.xp);
    hero = r.hero;
    if (r.levels) s = addLog(s, `${hero.name} subiu para o nível ${hero.level} na Torre!`, 'success', now);
    return hero;
  });

  let upgraded: BuildingId | null = null;
  const buildings = { ...s.island.buildings };
  if (first) {
    const target = upgradeTarget(floor);
    if (buildings[target] < MAX_BUILDING_LEVEL) {
      buildings[target]++;
      upgraded = target;
    }
  }

  const result: ExpeditionResult = { floor, outcome, deadIds: [...dead], survivorIds, rewards, firstClear: first, upgraded, auto, at: now };
  s = {
    ...s,
    heroes,
    memorial: [...s.memorial, ...memorial],
    currency: {
      gold: s.currency.gold + rewards.gold,
      gems: s.currency.gems + rewards.gems,
      tomes: s.currency.tomes + rewards.tomes,
      ingredients: s.currency.ingredients + rewards.ingredients,
    },
    island: { ...s.island, buildings },
    tower: {
      unlocked: first ? Math.max(s.tower.unlocked, floor + 1) : s.tower.unlocked,
      bestCleared: victory ? Math.max(s.tower.bestCleared, floor) : s.tower.bestCleared,
      clears: s.tower.clears + (victory ? 1 : 0),
    },
    expedition: null,
    lastResult: result,
  };

  for (const m of memorial) s = addLog(s, `${m.name} (Nv. ${m.level}) caiu no Andar ${floor}. Seu nome foi gravado no Memorial.`, 'danger', now);
  if (auto) s = addLog(s, 'Conexão com a Torre perdida durante a batalha. O combate foi decidido sem você.', 'warn', now);
  if (victory) {
    s = addLog(s, `Andar ${floor} conquistado! +${rewards.gold} Ouro, +${rewards.tomes} Tomos, +${rewards.ingredients} Ingredientes${rewards.gems ? `, +${rewards.gems} Gemas` : ''}.`, 'success', now);
    if (first) s = addLog(s, `Andar ${floor + 1} desbloqueado.`, 'system', now);
  } else if (outcome === 'fled') {
    s = addLog(s, `O grupo recuou do Andar ${floor}.`, 'warn', now);
  } else {
    s = addLog(s, `Derrota no Andar ${floor}. A Torre não perdoa.`, 'danger', now);
  }
  return s;
}
