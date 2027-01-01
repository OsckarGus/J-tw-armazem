import { INVESTIGATION, intelOf, intelText, investigate, startInvestigation } from './tactics/investigation';
import { creditVictory } from './mythic';
import { withTitleGold } from './titles';
import type { BattlePlan, BuildingId, ExpeditionResult, GameState, Hero, LimitBreak, TacticResult, Rewards, IntelKind, SectorChoice } from '../types';
import { killHeroes } from './death';
import { DIFFICULTIES, type Difficulty } from '../data/difficulty';
import { BOSSES, CHAPTER_ELITE, CHAPTER_MONSTERS, MONSTERS, type BossKind, type MonsterKind } from '../data/monsters';
import { CHAPTERS, chapterIndexOf, isBossFloor } from './towerLore';
import { clamp, mulberry32, pick, randInt } from './rng';
import { addRewards, bagText } from './inventory';
import { addLog } from './jarvis';
import { gainHeroXp } from './heroes';
import { recordFloor } from './codex';
import { addFeat, addScar, floorFeat, floorPlace } from './feats';
import { floorMode } from '../data/floorModes';
import { validPlan } from './formation';
import { applyLimitBreaks } from './limitBreak';
import { celebrateLobby } from './lobby';
import { calmDown, wounded } from './sanity';
import { awayReason } from './availability';

export const MAX_PARTY = 5;
export const MIN_ENERGY = 25;
export const MAX_BUILDING_LEVEL = 5;

/** Curva da Torre: +12% por andar até o 10, +9,5% até o 25 e +3,5% no Arco 2 (26–50). */
export const floorScale = (floor: number) =>
  Math.pow(1.12, Math.min(floor, 10) - 1) * Math.pow(1.095, Math.max(0, Math.min(floor, 25) - 10)) * Math.pow(1.035, Math.max(0, floor - 25));
export interface FloorConfig {
  floor: number;
  waves: MonsterKind[][];
  /** Fecha o andar: chefe do capítulo (andar múltiplo de 5) ou elite. */
  final: { kind: MonsterKind | BossKind; boss: boolean; twins?: boolean };
  scale: number;
  /** Vida extra dos inimigos (Portal Vermelho). */
  hpMult?: number;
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

export function floorRewards(floor: number, first: boolean, difficulty: Difficulty = 'normal'): Rewards {
  const boss = isBossFloor(floor) ? 1.5 : 1;
  const d = DIFFICULTIES[difficulty].reward;
  return {
    gold: Math.round((120 + 60 * floor) * (first ? 1 : 0.6) * boss * d),
    gems: first ? Math.round((15 + 5 * floor) * boss) : 0,
    xp: Math.round((30 + 20 * floor) * d),
    items: {
      livro_habilidade: (first ? 1 : 0) + Math.floor(floor / 3) + 1,
      racao: 2 + floor,
      // Materiais da Forja: ferro em toda a Torre, cristal a partir das Minas (Andar 6).
      minerio_ferro: Math.round((2 + Math.ceil(floor / 2)) * boss * d),
      minerio_cristal: floor >= 6 ? Math.round((1 + Math.floor(floor / 5)) * boss * d) : 0,
      // Pedras de Promoção: só chefes.
      pedra_promocao: isBossFloor(floor) ? Math.round((first ? 2 : 1) * (1 + floor / 10) * d) : 0,
    },
  };
}

export const upgradeTarget = (floor: number): 'training' | 'library' | 'kitchen' => (['training', 'library', 'kitchen'] as const)[(floor - 1) % 3];

export function canJoin(hero: Hero, state: GameState): string | null {
  if (!hero.alive) return 'Morto';
  if (awayReason(state, hero.id) === 'operacao') return 'Em operação';
  if (hero.task) return 'Ocupado';
  if (state.expedition) return 'Expedição ativa';
  if (wounded(hero)) return 'Ferida Grave';
  if (hero.energy < MIN_ENERGY) return 'Sem energia';
  return null;
}

/** Guarda a grade e as ordens para a próxima vez. */
export const rememberPlan = (state: GameState, plan?: BattlePlan): GameState =>
  plan ? { ...state, lastFormation: plan.formation, lastOrders: { doctrine: plan.doctrine, rules: plan.rules } } : state;
/** Plano já conferido, pronto para espalhar na expedição. */
export const withPlan = (state: GameState, plan: BattlePlan | undefined, ids: string[]) => (plan ? { plan: validPlan(state, plan, ids) } : {});

export function startExpedition(state: GameState, floor: number, heroIds: string[], tactic?: TacticResult, now = Date.now(), plan?: BattlePlan): GameState {
  if (state.expedition || floor > state.tower.unlocked || floor < 1) return state;
  const ids = heroIds.filter((id) => {
    const h = state.heroes.find((x) => x.id === id);
    return h && canJoin(h, state) === null;
  }).slice(0, MAX_PARTY);
  if (!ids.length) return state;
  const s: GameState = {
    ...rememberPlan(state, plan),
    expedition: { floor, heroIds: ids, ...withPlan(state, plan, ids), seed: (now ^ (floor * 2654435761)) >>> 0, startedAt: now, phase: 'marching', ...(tactic ? { tactic } : {}), ...(state.intel?.floor === floor ? { intel: state.intel.kind } : {}) },
    intel: state.intel?.floor === floor ? null : state.intel,
    tactic: null, // a próxima expedição pode preparar de novo
    lastResult: null,
  };
  return addLog(s, `Expedição ao Andar ${floor} iniciada com ${ids.length} herói(s). Sigam até o Portal.`, 'warn', now);
}

/** Fim da marcha: o andar de Investigação começa pelo mapa; os outros, pela batalha. */
export function enterFloor(state: GameState): GameState {
  const e = state.expedition;
  if (e?.phase !== 'marching') return state;
  if (e.dungeon || e.trial || floorMode(e.floor) !== 'investigacao') return setExpeditionPhase(state, 'battle');
  const party = state.heroes.filter((h) => e.heroIds.includes(h.id));
  return { ...state, expedition: { ...e, phase: 'investigacao', investigation: startInvestigation(party, e.floor, e.seed, e.plan?.doctrine) } };
}

/** Escolha do Mestre no setor atual. */
export function investigateSector(state: GameState, choice: SectorChoice): GameState {
  const e = state.expedition;
  return e?.phase === 'investigacao' && e.investigation ? { ...state, expedition: { ...e, investigation: investigate(e.investigation, choice) } } : state;
}

/** Sai do mapa: passou limpo, o andar está vencido; descoberto ou no meio do caminho, vira emboscada. */
export function endInvestigation(state: GameState, auto = false, now = Date.now()): GameState {
  const e = state.expedition;
  if (e?.phase !== 'investigacao' || !e.investigation) return state;
  const intel = intelOf(e.investigation);
  if (intel) return resolveExpedition(state, 'victory', [], auto, now, [], [], intel);
  return addLog({ ...state, expedition: { ...e, phase: 'battle', ambush: true } }, `O grupo foi descoberto no Andar ${e.floor}. Emboscada!`, 'danger', now);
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
  /** Sobreviventes que passaram por um triz (menos de 20% da vida). */
  lowHpIds: string[] = [],
  limitBreaks: LimitBreak[] = [],
  /** Dossiê do andar de Investigação vencido sem luta. */
  intel?: IntelKind,
): GameState {
  const exp = state.expedition;
  if (!exp) return state;
  const { floor } = exp;
  const dead = new Set(deadIds);
  const victory = outcome === 'victory';
  const first = victory && floor > state.tower.bestCleared;
  const rewards: Rewards = victory ? withTitleGold(state, floorRewards(floor, first, state.settings.difficulty)) : { gold: 0, gems: 0, items: {}, xp: outcome === 'defeat' ? 0 : 5 * floor };
  if (intel) rewards.gold = Math.round(rewards.gold * INVESTIGATION.gold);
  if (victory && floorMode(floor) === 'extracao') rewards.items = { ...rewards.items, pedra_promocao: (rewards.items.pedra_promocao ?? 0) + 1 };
  const survivorIds: string[] = [];

  let s = applyLimitBreaks(state, limitBreaks, floorPlace(floor), now);
  if (first) s = recordFloor(s, floor, exp.heroIds.filter((id) => !dead.has(id)), now);
  const heroes = s.heroes.map((h) => {
    if (!exp.heroIds.includes(h.id) || dead.has(h.id)) return h;
    survivorIds.push(h.id);
    let hero: Hero = {
      ...calmDown(h),
      energy: clamp(h.energy - 30, 0, 100),
      satiety: clamp(h.satiety - 15, 0, 100),
      floorsSurvived: [...h.floorsSurvived, { floor, at: now, victory }],
    };
    const r = gainHeroXp(hero, rewards.xp);
    hero = r.hero;
    if (victory && !h.floorsSurvived.some((f) => f.victory && f.floor === floor)) hero = addFeat(hero, floorFeat(floor, now));
    if (lowHpIds.includes(h.id)) hero = addScar(hero, floorPlace(floor), now);
    if (victory) {
      const credit = creditVictory(hero, now);
      hero = credit.hero;
      for (const text of credit.evolved) s = addLog(s, text, 'success', now);
    }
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

  const result: ExpeditionResult = { floor, outcome, deadIds: [...dead], survivorIds, rewards, firstClear: first, upgraded, auto, at: now, relicIds: [], ...(intel ? { intel } : {}) };
  s = {
    ...addRewards(s, rewards),
    heroes,
    island: { ...s.island, buildings },
    tower: {
      unlocked: first ? Math.max(s.tower.unlocked, floor + 1) : s.tower.unlocked,
      bestCleared: victory ? Math.max(s.tower.bestCleared, floor) : s.tower.bestCleared,
      clears: s.tower.clears + (victory ? 1 : 0),
    },
    ...(intel && isBossFloor(floor + 1) ? { intel: { floor: floor + 1, kind: intel } } : {}),
    expedition: null,
    lastResult: result,
  };

  s = killHeroes(s, [...dead], { floor, witnessIds: survivorIds }, now);
  if (victory) s = celebrateLobby(s, exp.heroIds, dead.size, first, now);
  s = { ...s, lastResult: { ...result, relicIds: s.relics.slice(state.relics.length).filter((r) => dead.has(r.heroId)).map((r) => r.id) } };
  if (intel) s = addLog(s, `Dossiê ${intel} do próximo chefe: ${intelText(intel)}.`, 'success', now);
  if (auto) s = addLog(s, 'Conexão com a Torre perdida durante a batalha. O combate foi decidido sem você.', 'warn', now);
  if (victory) {
    s = addLog(s, `Andar ${floor} conquistado! +${rewards.gold} Ouro${rewards.gems ? `, +${rewards.gems} Gemas` : ''}, ${bagText(rewards.items)}.`, 'success', now);
    if (first) s = addLog(s, `Andar ${floor + 1} desbloqueado.`, 'system', now);
  } else if (outcome === 'fled') {
    s = addLog(s, `O grupo recuou do Andar ${floor}.`, 'warn', now);
  } else {
    s = addLog(s, `Derrota no Andar ${floor}. A Torre não perdoa.`, 'danger', now);
  }
  return s;
}
