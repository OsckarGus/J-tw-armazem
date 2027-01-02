import { aftermath, mergeReports } from './aftermath';
import { applyGear } from './durability';
import type { BattleReport, BattlePlan, ExpeditionResult, GameState, LimitBreak, Rewards } from '../types';
import { DIFFICULTIES } from '../data/difficulty';
import { DUNGEON_RUNS_PER_DAY, dungeonById, dungeonName, type DungeonId } from '../data/dungeons';
import { CHAPTER_ELITE, CHAPTER_MONSTERS, type MonsterKind } from '../data/monsters';
import { addFeat, addScar } from './feats';
import { gainHeroXp } from './heroes';
import { addRewards, bagText, scaleBag } from './inventory';
import { addLog } from './jarvis';
import { masteryBonus } from './mastery';
import { dayKey } from './missions';
import { resolveTrial } from './promotionTrial';
import { applyLimitBreaks } from './limitBreak';
import { CHAPTERS } from './towerLore';
import { affectSanity, calmDown } from './sanity';
import { checkTitles, withTitleGold, wonPortalTitle } from './titles';
import { clamp, hashString, mulberry32, pick, randInt } from './rng';
import { MAX_PARTY, canJoin, floorRewards, floorScale, rememberPlan, resolveExpedition, towerPayout, withPlan, type FloorConfig } from './tower';

export const DUNGEON_WAVES = 3;
/** Parte dos itens que o grupo ainda traz numa derrota. */
export const DEFEAT_SHARE = 0.25;

/** Portal Vermelho (V7.0): a partir do nível III, de vez em quando a masmorra se fecha. */
export const RED_PORTAL = { minTier: 3, chance: 0.07, hp: 1.3, drops: 2.5, sanity: -25, woundMs: 24 * 3600_000 };
/** Sorteio à parte: não consome nada do gerador da batalha. */
export const isRedPortal = (tier: number, seed: number) => tier >= RED_PORTAL.minTier && mulberry32((seed ^ 0x9e3779b9) >>> 0)() < RED_PORTAL.chance;

/** Três ondas do capítulo da masmorra e um elite no fim. No Portal Vermelho, o chefe do capítulo fecha a saída. */
export function dungeonConfig(id: DungeonId, tier: number, red = false): FloorConfig {
  const { chapter, tiers } = dungeonById(id)!;
  const { floorEq } = tiers[tier - 1];
  const rng = mulberry32(hashString(`${id}:${tier}`));
  const waves = Array.from({ length: DUNGEON_WAVES }, () => {
    const size = Math.min(5, randInt(rng, 2, 3) + Math.floor(floorEq / 4));
    return Array.from({ length: size }, (): MonsterKind => pick(rng, CHAPTER_MONSTERS[chapter]));
  });
  return { floor: floorEq, waves, final: red ? { kind: CHAPTERS[chapter].boss, boss: true } : { kind: CHAPTER_ELITE[chapter], boss: false }, scale: floorScale(floorEq), chapter, ...(red ? { hpMult: RED_PORTAL.hp } : {}) };
}

/** Entradas já gastas hoje (zeram à meia-noite local). */
export const dungeonRuns = (state: GameState, id: DungeonId, now = Date.now()) =>
  state.dungeons.day === dayKey(now) ? (state.dungeons.runs[id] ?? 0) : 0;

export const tierUnlocked = (state: GameState, id: DungeonId, tier: number) => {
  const t = dungeonById(id)?.tiers[tier - 1];
  return !!t && state.tower.bestCleared >= t.unlockAt;
};

/** Motivo para não entrar, ou null. */
export function dungeonError(state: GameState, id: DungeonId, tier: number, heroIds: string[], now = Date.now()): string | null {
  const t = dungeonById(id)?.tiers[tier - 1];
  if (!t) return 'Masmorra desconhecida.';
  if (state.expedition) return 'Já existe uma expedição em andamento.';
  if (!tierUnlocked(state, id, tier)) return `Vença o Andar ${t.unlockAt} da Torre para abrir este nível.`;
  if (dungeonRuns(state, id, now) >= DUNGEON_RUNS_PER_DAY) return 'Entradas de hoje esgotadas. Volte amanhã.';
  if (!heroIds.length) return 'Escolha pelo menos 1 herói.';
  if (heroIds.length > MAX_PARTY) return `No máximo ${MAX_PARTY} heróis.`;
  for (const hid of heroIds) {
    const h = state.heroes.find((x) => x.id === hid);
    if (!h) return 'Herói não encontrado.';
    const why = canJoin(h, state);
    if (why) return `${h.name}: ${why}.`;
  }
  return null;
}

/** Gasta uma entrada e manda o grupo ao Portal, pelo mesmo caminho das expedições. */
export function startDungeon(state: GameState, id: DungeonId, tier: number, heroIds: string[], now = Date.now(), plan?: BattlePlan): GameState {
  if (dungeonError(state, id, tier, heroIds, now)) return state;
  const floor = dungeonById(id)!.tiers[tier - 1].floorEq;
  const day = dayKey(now);
  const runs = state.dungeons.day === day ? state.dungeons.runs : {};
  const seed = (now ^ hashString(`${id}:${tier}`)) >>> 0;
  const red = isRedPortal(tier, seed);
  const s: GameState = {
    ...rememberPlan(state, plan),
    dungeons: { ...state.dungeons, day, runs: { ...runs, [id]: (runs[id] ?? 0) + 1 } },
    expedition: { floor, heroIds: [...heroIds], ...withPlan(state, plan, heroIds), seed, startedAt: now, phase: 'marching', dungeon: { id, tier }, ...(red ? { redPortal: true } : {}) },
    lastResult: null,
  };
  const sent = addLog(s, `${dungeonName({ id, tier })}: ${heroIds.length} herói(s) a caminho do Portal. Entrada ${s.dungeons.runs[id]} de ${DUNGEON_RUNS_PER_DAY} hoje.`, 'info', now);
  return red ? addLog(sent, 'O Portal ficou VERMELHO. Não há como recuar nem mandar Ordens, e algo maior espera no fim.', 'danger', now) : sent;
}

/** O que uma vitória paga agora, com dificuldade e Maestria (Saqueador) aplicadas. */
export function dungeonRewards(state: GameState, id: DungeonId, tier: number, red = false): Rewards {
  const def = dungeonById(id)!;
  const k = DIFFICULTIES[state.settings.difficulty].reward;
  const items = scaleBag(def.drops(tier), (1 + masteryBonus(state, 'fortificacoes')) * k);
  return withTitleGold(state, {
    gold: Math.round(def.gold(tier) * k),
    gems: 0,
    xp: floorRewards(def.tiers[tier - 1].floorEq, false, state.settings.difficulty).xp,
    items: red ? { ...scaleBag(items, RED_PORTAL.drops), minerio_mitico: 1 } : items,
  });
}

/**
 * Fim da Masmorra. Ninguém morre: quem caiu volta exausto (no Portal Vermelho, com Ferida Grave). Nada daqui mexe no Memorial,
 * no Códice nem no progresso da Torre.
 */
export function resolveDungeon(state: GameState, outcome: ExpeditionResult['outcome'], fallenIds: string[], auto = false, now = Date.now(), limitBreaks: LimitBreak[] = []): GameState {
  const exp = state.expedition;
  if (!exp?.dungeon) return state;
  const { id, tier } = exp.dungeon;
  const red = !!exp.redPortal;
  const name = dungeonName(exp.dungeon) + (red ? ' (Portal Vermelho)' : '');
  const full = dungeonRewards(state, id, tier, red);
  const rewards: Rewards = outcome === 'victory' ? full : { gold: 0, gems: 0, xp: 0, items: outcome === 'defeat' ? scaleBag({ ...full.items, minerio_mitico: 0 }, DEFEAT_SHARE) : {} };
  const fallen = new Set(fallenIds);
  const survivorIds = exp.heroIds.filter((x) => !fallen.has(x));

  let s = applyLimitBreaks(state, limitBreaks, name, now);
  const heroes = s.heroes.map((before) => {
    if (!exp.heroIds.includes(before.id)) return before;
    const h = calmDown(before);
    if (fallen.has(h.id)) {
      const spent = { ...h, energy: 0, satiety: clamp(h.satiety - 30, 0, 100) };
      if (!red) return spent;
      const hurt = addScar(spent, name, now);
      return { ...hurt, marks: [...hurt.marks, { kind: 'ferida' as const, until: now + RED_PORTAL.woundMs, from: name, at: now }] };
    }
    const tired = { ...h, energy: clamp(h.energy - 30, 0, 100), satiety: clamp(h.satiety - 15, 0, 100) };
    if (outcome !== 'victory') return tired;
    const r = gainHeroXp(tired, rewards.xp);
    if (r.levels) s = addLog(s, `${h.name} subiu para o nível ${r.hero.level} em ${name}!`, 'success', now);
    // são 3 entradas por dia: só a primeira vitória em cada nível entra na linha do tempo
    const text = `Limpou ${name}.`;
    return h.feats.some((f) => f.kind === 'masmorra' && f.text === text) ? r.hero : addFeat(r.hero, { at: now, kind: 'masmorra', text });
  });

  const best = outcome === 'victory' ? Math.max(tier, s.dungeons.best[id] ?? 0) : s.dungeons.best[id];
  s = {
    ...addRewards(s, rewards),
    heroes,
    dungeons: { ...s.dungeons, best: best ? { ...s.dungeons.best, [id]: best } : s.dungeons.best },
    expedition: null,
    lastResult: {
      floor: exp.floor, outcome, deadIds: [], survivorIds, exhaustedIds: exp.heroIds.filter((x) => fallen.has(x)), rewards,
      relicIds: [], firstClear: false, upgraded: null, auto, at: now, dungeon: exp.dungeon, ...(red ? { redPortal: true } : {}),
    },
  };
  if (red) for (const hid of fallen) s = affectSanity(s, hid, RED_PORTAL.sanity, now);
  if (red && fallen.size) s = addLog(s, `Ferida Grave: ${s.heroes.filter((h) => fallen.has(h.id)).map((h) => h.name).join(', ')}. 24 h sem poder ser escalado.`, 'danger', now);
  if (auto) s = addLog(s, `A luta em ${name} terminou enquanto o app estava fechado.`, 'warn', now);
  const items = bagText(rewards.items);
  if (outcome === 'victory') return addLog(s, `${name} concluída! +${rewards.gold} Ouro, ${items}.`, 'success', now);
  if (outcome === 'fled') return addLog(s, `O grupo recuou de ${name} sem trazer nada.`, 'warn', now);
  return addLog(s, `Derrota em ${name}. O grupo voltou exausto${items ? `, com ${items}` : ' e de mãos vazias'}.`, 'warn', now);
}

/** Encerra a batalha em andamento pela regra certa: Masmorra, Prova de Promoção ou Torre. */
export function resolveBattle(before: GameState, outcome: ExpeditionResult['outcome'], deadIds: string[], auto = false, now = Date.now(), lowHpIds: string[] = [], limitBreaks: LimitBreak[] = [], clutchIds: string[] = [], report?: BattleReport): GameState {
  const exp = before.expedition;
  const full = mergeReports(report, exp?.flank?.result.report);
  const { state, broken } = applyGear(before, full?.gear);
  const closed = exp?.trial ? resolveTrial(state, outcome, auto, now, lowHpIds, limitBreaks) : exp?.dungeon ? resolveDungeon(state, outcome, deadIds, auto, now, limitBreaks) : resolveExpedition(state, outcome, deadIds, auto, now, lowHpIds, limitBreaks, undefined, towerPayout);
  const s = exp ? aftermath(closed, exp, outcome, deadIds, full, broken, now) : closed;
  if (!exp || outcome !== 'victory') return checkTitles(s, now);
  const up = s.heroes.filter((h) => exp.heroIds.includes(h.id) && !deadIds.includes(h.id));
  return checkTitles(s, now, {
    desafiante: clutchIds,
    batizado: exp.trial || exp.dungeon ? [] : up.filter((h) => h.equipment.weapon.quality === 'mitica').map((h) => h.id),
    marcado_portal: exp.redPortal && wonPortalTitle(exp.seed) ? up.map((h) => h.id) : [],
  });
}
