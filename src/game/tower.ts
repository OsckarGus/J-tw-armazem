import { nounOf } from './sex';
import { awardMarks } from './personalSkill';
import { RIVALRY, pairRivalry } from './rivalry';
import { guidedClimb } from './tutorial';
import { recordInfinite } from './infinite';
import { betRewards, expeditionBet } from './bets';
import { BETS, BET_FLOOR } from '../data/bets';
import { INVESTIGATION, intelOf, intelText, investigate, startInvestigation } from './tactics/investigation';
import { creditVictory } from './mythic';
import { withTitleGold } from './titles';
import type { BattlePlan, BuildingId, ExpeditionResult, GameState, Hero, LimitBreak, TacticResult, Rewards, IntelKind, SectorChoice } from '../types';
import { killHeroes } from './death';
import { DIFFICULTIES, type Difficulty } from '../data/difficulty';
import { BOSSES, CHAPTER_ELITE, CHAPTER_MONSTERS, MONSTERS, type BossKind, type MonsterKind } from '../data/monsters';
import { ALL_CHAPTERS, LORE_MAX_FLOOR, chapterIndexOf, isBossFloor } from './towerLore';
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
import { SANITY, affectSanity, calmDown, wounded } from './sanity';
import { bossOf, fearLeft, manualLevel, markBossSeen } from './bestiary';
import { heldReason, awayReason } from './availability';
import { LOYALTY, withLoyalty } from './loyalty';

export const MAX_PARTY = 5;
export const MIN_ENERGY = 25;
/** Parte do XP do andar que cabe ao segundo grupo da Operação Dividida. */
export const FLANK_XP = 0.5;
export const MAX_BUILDING_LEVEL = 5;

/** Crescimento por andar depois do 50; calibrado por simulação (`v80.balance.test.ts`). */
const LATE_GROWTH = { salt: 1.05, arc3: 1.021, arc4: 1.0146, infinite: 1.04 };
/**
 * Curva da Torre: +12% por andar até o 10, +9,5% até o 25 e +3,5% no Arco 2 (26–50).
 * Até o Andar 50 ela é fixa: há resultados gravados que dependem dela.
 */
export const floorScale = (floor: number) => (floor <= 50 ? earlyScale(floor) : lateScale(floor));
const lateScale = (floor: number) =>
  earlyScale(50) * Math.pow(LATE_GROWTH.salt, Math.min(floor, 60) - 50) * Math.pow(LATE_GROWTH.arc3, Math.max(0, Math.min(floor, 75) - 60)) * Math.pow(LATE_GROWTH.arc4, Math.max(0, Math.min(floor, 100) - 75)) * Math.pow(LATE_GROWTH.infinite, Math.max(0, floor - 100));
const earlyScale = (floor: number) =>
  Math.pow(1.12, Math.min(floor, 10) - 1) * Math.pow(1.095, Math.max(0, Math.min(floor, 25) - 10)) * Math.pow(1.035, Math.max(0, floor - 25));
/** O Primeiro, no Andar 100: força extra para nenhum grupo Nv.80 passar, nem com todos os bônus (`v90.balance.test.ts`). */
export const SUMMIT = { hp: 1.45, atk: 1.03 };
export interface FloorConfig {
  floor: number;
  waves: MonsterKind[][];
  /** Fecha o andar: chefe do capítulo (andar múltiplo de 5) ou elite. */
  final: { kind: MonsterKind | BossKind; boss: boolean; twins?: boolean; hp?: number; atk?: number };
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
  const final = boss ? { kind: ALL_CHAPTERS[chapter].boss, boss: true } : { kind: CHAPTER_ELITE[chapter], boss: false };
  return { floor, waves, final: final.kind === 'gemeos' ? { ...final, twins: true } : floor === LORE_MAX_FLOOR ? { ...final, ...SUMMIT } : final, scale: floorScale(floor), chapter };
}

/** Chefes da Torre Infinita são ecos dos que já caíram. */
export const bossTitle = (name: string, floor: number) => (floor > LORE_MAX_FLOOR ? `Eco de ${name}` : name);
/** Nome do chefe ou do elite que fecha o andar. */
export const finalName = ({ floor, final }: FloorConfig) =>
  final.boss ? bossTitle(BOSSES[final.kind as BossKind].name, floor) : MONSTERS[final.kind as MonsterKind].name;

export function floorThreat(floor: number): string {
  const c = floorConfig(floor);
  const names = [...new Set(c.waves.flat())].map((k) => MONSTERS[k].name);
  const last = `${c.final.boss ? 'Chefe' : 'Elite'}: ${finalName(c)}`;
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
      // Materiais da Oficina: ferro em toda a Torre, cristal a partir das Minas (Andar 6).
      minerio_ferro: Math.round((2 + Math.ceil(floor / 2)) * boss * d),
      minerio_cristal: floor >= 6 ? Math.round((1 + Math.floor(floor / 5)) * boss * d) : 0,
      // Pedras de Promoção: só chefes.
      pedra_promocao: isBossFloor(floor) ? Math.round((first ? 2 : 1) * (1 + floor / 10) * d) : 0,
    },
  };
}

/** O que a Torre paga de verdade. Gemas só vêm do mundo real (V9.0): o corte é aqui, não em `floorRewards`. */
export const towerPayout = (r: Rewards): Rewards => ({ ...r, gems: 0 });

export const upgradeTarget = (floor: number): 'training' | 'library' | 'kitchen' => (['training', 'library', 'kitchen'] as const)[(floor - 1) % 3];

export function canJoin(hero: Hero, state: GameState): string | null {
  if (!hero.alive) return nounOf(hero, 'Morto');
  if (awayReason(state, hero.id) === 'operacao') return 'Em operação';
  const held = heldReason(state, hero);
  if (held) return held;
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
    expedition: { floor, heroIds: ids, ...withPlan(state, plan, ids), seed: (now ^ (floor * 2654435761)) >>> 0, startedAt: now, phase: 'marching', ...(tactic ? { tactic } : {}), ...(state.intel?.floor === floor ? { intel: state.intel.kind } : {}), ...(guidedClimb(state, floor) ? { guided: true } : {}) },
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
  if (!e.dungeon && !e.trial) state = markBossSeen(state, e.floor);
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
  if (intel) {
    const s = awardMarks(resolveExpedition(state, 'victory', [], auto, now, [], [], intel, towerPayout), e.heroIds, 'investigou sem ser visto', now);
    return pairRivalry(s, e.heroIds, RIVALRY.win, now);
  }
  return addLog({ ...state, expedition: { ...e, phase: 'battle', ambush: true } }, `O grupo foi descoberto no Andar ${e.floor}. Emboscada!`, 'danger', now);
}

export function setExpeditionPhase(state: GameState, phase: 'marching' | 'battle'): GameState {
  return state.expedition ? { ...state, expedition: { ...state.expedition, phase } } : state;
}

/** Encarar um Administrador assusta. O Dossiê completo evita; o Manual Tático tira 1/3 por nível. */
export const dreadOf = (state: GameState, floor: number, intel?: IntelKind) =>
  isBossFloor(floor) && floor >= BET_FLOOR && intel !== 'completo' ? Math.round(SANITY.bossDread * fearLeft(manualLevel(state, bossOf(floor)))) || 0 : 0;

function dreadBoss(state: GameState, floor: number, ids: string[], intel: IntelKind | undefined, now: number): GameState {
  const loss = dreadOf(state, floor, intel);
  if (!loss) return state;
  const s = ids.reduce((acc, id) => affectSanity(acc, id, loss, now), state);
  return addLog(s, `Ver um Administrador de perto custou ${-loss} de Sanidade a quem voltou.`, 'warn', now);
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
  /** O que se paga da conta do andar. O jogo sempre passa `towerPayout`; sem isso sai a conta cheia, que a V5 gravou em teste. */
  pay: (r: Rewards) => Rewards = (r) => r,
): GameState {
  const exp = state.expedition;
  if (!exp) return state;
  const { floor, flank } = exp;
  /** Todos os que subiram, nas duas frentes. */
  const team = [...exp.heroIds, ...(flank?.heroIds ?? [])];
  // Primeira subida do tutorial: a Isel tira quem cair. Ninguém morre, ninguém vai ao Memorial.
  const rescued = exp.guided ? deadIds.filter((id) => exp.heroIds.includes(id)) : [];
  const dead = new Set(exp.guided ? [] : [...deadIds, ...(flank?.result.deadIds ?? [])]);
  const victory = outcome === 'victory';
  const first = victory && floor > state.tower.bestCleared;
  const bet = expeditionBet(exp);
  const base = floorRewards(floor, first, state.settings.difficulty);
  const rewards: Rewards = victory ? withTitleGold(state, pay(bet ? betRewards(base, floor) : base)) : { gold: 0, gems: 0, items: {}, xp: outcome === 'defeat' ? 0 : 5 * floor };
  if (intel) rewards.gold = Math.round(rewards.gold * INVESTIGATION.gold);
  if (victory && floorMode(floor) === 'extracao') rewards.items = { ...rewards.items, pedra_promocao: (rewards.items.pedra_promocao ?? 0) + 1 };
  const survivorIds: string[] = [];

  let s = applyLimitBreaks(state, limitBreaks, floorPlace(floor), now);
  if (first) s = recordFloor(s, floor, team.filter((id) => !dead.has(id)), now);
  const heroes = s.heroes.map((h) => {
    if (!team.includes(h.id) || dead.has(h.id)) return h;
    if (rescued.includes(h.id)) return { ...calmDown(h), energy: 0, satiety: clamp(h.satiety - 30, 0, 100) };
    survivorIds.push(h.id);
    let hero: Hero = {
      ...calmDown(h),
      energy: clamp(h.energy - 30, 0, 100),
      satiety: clamp(h.satiety - 15, 0, 100),
      floorsSurvived: [...h.floorsSurvived, { floor, at: now, victory }],
    };
    const r = gainHeroXp(hero, flank?.heroIds.includes(h.id) ? Math.round(rewards.xp * FLANK_XP) : rewards.xp);
    hero = r.hero;
    if (victory && !h.floorsSurvived.some((f) => f.victory && f.floor === floor)) hero = addFeat(hero, floorFeat(floor, now));
    if (lowHpIds.includes(h.id) || flank?.result.lowHpIds.includes(h.id)) hero = addScar(hero, floorPlace(floor), now);
    if (victory) {
      hero = withLoyalty(hero, LOYALTY.win);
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

  const result: ExpeditionResult = { floor, outcome, deadIds: [...dead], survivorIds, rewards, firstClear: first, upgraded, auto, at: now, relicIds: [], ...(intel ? { intel } : {}), ...(bet ? { bet } : {}), ...(flank ? { flank: { kind: flank.kind, won: flank.result.phase === 'victory' } } : {}), ...(rescued.length ? { exhaustedIds: rescued, guided: true } : {}) };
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

  if (victory) s = recordInfinite(s, floor, exp.heroIds.map((id) => state.heroes.find((h) => h.id === id)?.name ?? '?'), now);
  if (victory) s = { ...s, lobby: { ...s.lobby, lastLoot: rewards.items } };
  s = dreadBoss(s, floor, survivorIds, exp.intel, now);
  s = killHeroes(s, [...dead], { floor, witnessIds: survivorIds }, now);
  if (victory) s = celebrateLobby(s, team, dead.size, first, now);
  s = { ...s, lastResult: { ...result, relicIds: s.relics.slice(state.relics.length).filter((r) => dead.has(r.heroId)).map((r) => r.id) } };
  if (rescued.length) s = addLog(s, `A Isel puxou ${rescued.map((id) => state.heroes.find((h) => h.id === id)?.name ?? '?').join(', ')} pelo colarinho antes do fim. "Só desta vez. Na próxima, a Torre não devolve."`, 'warn', now);
  if (intel) s = addLog(s, `Dossiê ${intel} do próximo chefe: ${intelText(intel)}.`, 'success', now);
  if (flank) s = addLog(s, flank.result.phase === 'victory' ? (flank.kind === 'flanco' ? 'O 2º grupo segurou o flanco.' : 'O 2º grupo entregou os suprimentos.') : 'A outra frente caiu.', flank.result.phase === 'victory' ? 'success' : 'danger', now);
  if (auto) s = addLog(s, 'Conexão com a Torre perdida durante a batalha. O combate foi decidido sem você.', 'warn', now);
  if (victory) {
    s = addLog(s, `Andar ${floor} conquistado! +${rewards.gold} Ouro, ${bagText(rewards.items)}.`, 'success', now);
    if (bet) s = addLog(s, `Aposta "${BETS[bet].name}" vencida. Os Administradores pagaram o combinado.`, 'success', now);
    if (first) s = addLog(s, `Andar ${floor + 1} desbloqueado.`, 'system', now);
    if (first && floor === LORE_MAX_FLOOR) s = addLog(s, 'A Torre se abriu sem fim. A Torre Infinita começa no Andar 101, e as Crônicas dos Sobreviventes estão no Códice.', 'success', now);
  } else if (outcome === 'fled') {
    s = addLog(s, `O grupo recuou do Andar ${floor}.`, 'warn', now);
  } else {
    s = addLog(s, `Derrota no Andar ${floor}. A Torre não perdoa.`, 'danger', now);
  }
  return s;
}
