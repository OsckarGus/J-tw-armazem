import { BATH } from '../data/lobbyHall';
import { isBathing, roomError } from './lobbyHall';
import { nounOf } from './sex';
import { dayKey } from './missions';
import type { BuildingId, GameState, Hero, ItemQuality } from '../types';
import { clamp } from './rng';
import { LABOR_TASKS, heldReason, isAway, onIsland } from './availability';
import { LOYALTY, withLoyalty } from './loyalty';
import { spend } from './inventory';
import { addLog } from './jarvis';
import { gainHeroXp, traitMult, unlockSpells } from './heroes';
import { advanceAlchemy } from './alchemy';
import { masterTitleMod } from '../data/titles';
import { PENALTY_DEBUFF, activePenalty } from './penalty';
import { advanceForge, forgeUnlocked } from './forge';
import { LUTO_TRAIN_MULT, accrueBonds, inMourning } from './bonds';
import { masteryBonus } from './mastery';
import { SANITY, sanityMax } from './sanity';
import { advanceCarpentry } from './carpentry';
import { advanceManual } from './bestiary';
import { MAX_PERCEPTION, basePerception } from './perception';

export const STEP_MS = 5 * 60_000;
/** O Lobby vive três horas para cada hora real. Só o Lobby: Operações, Masmorras, missões e recargas seguem o relógio. */
export const LOBBY_TIME_SCALE = 3;
export const MAX_OFFLINE_MS = 7 * 24 * 3600_000;
export const MEAL_COST = 15;
/** Percepção por minuto no Labirinto. */
export const MAZE_PERCEPTION = 0.03;
/** Energia extra na Mansão (×1,5 no nível 1). A Sanidade dobra. */
export const MANSION_ENERGY = 0.5;

export const BUILDING_INFO: Record<BuildingId, { name: string; verb: string; energy: number; desc: string }> = {
  training: { name: 'Centro de Treino', verb: 'Treinar', energy: 0.5, desc: 'XP, Ataque e Agilidade.' },
  library: { name: 'Biblioteca', verb: 'Estudar', energy: 0.4, desc: 'XP, Intelecto e magias.' },
  kitchen: { name: 'Restaurante', verb: 'Cozinhar', energy: 0.4, desc: 'Refeições para todo o Lobby.' },
  forge: { name: 'Oficina de Equipamentos', verb: 'Forjar', energy: 0.5, desc: 'Forja armas e armaduras com materiais da Torre.' },
  alchemy: { name: 'Laboratório de Magia', verb: 'Destilar', energy: 0.45, desc: 'Elixires, poções e pergaminhos.' },
  carpentry: { name: 'Marcenaria', verb: 'Marcenaria', energy: 0.45, desc: 'Madeira e armas leves.' },
  mansion: { name: 'Mansão do 1º Esquadrão', verb: 'Mansão', energy: 0, desc: 'Descanso melhor para os titulares.' },
  maze: { name: 'Labirinto de Armadilhas', verb: 'Labirinto', energy: 0.5, desc: 'Agilidade e Percepção.' },
};

export const TASK_DURATIONS = [
  { label: '5 min', ms: 5 * 60_000 },
  { label: '30 min', ms: 30 * 60_000 },
  { label: '2 h', ms: 2 * 3600_000 },
  { label: '8 h', ms: 8 * 3600_000 },
];

/** Tempo real de uma duração do Lobby: "40 min", "2 h 40 min", "1 min 40 s". */
export function lobbyToReal(ms: number): string {
  const s = Math.round(ms / LOBBY_TIME_SCALE / 1000);
  const parts: [number, string][] = [[Math.floor(s / 3600), 'h'], [Math.floor((s % 3600) / 60), 'min'], [s % 60, 's']];
  return parts.filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ') || '0 s';
}

/** Bônus permanente da obra bem alinhada, sobre o multiplicador do prédio. */
export const WORK_QUALITY: Record<ItemQuality, number> = { comum: 0, refinada: 0.05, obra_prima: 0.1, lendaria: 0.15, mitica: 0.15 };
export const buildingMult = (level: number, quality: ItemQuality = 'comum') => (1 + 0.2 * (level - 1)) * (1 + WORK_QUALITY[quality]);
/** Prédios que precisam ser construídos: ausentes do save valem nível 0. */
const TO_BUILD: BuildingId[] = ['carpentry', 'mansion', 'maze'];
export const buildingLevel = (state: Pick<GameState, 'island'>, b: BuildingId) => state.island.buildings[b] ?? (TO_BUILD.includes(b) ? 0 : 1);
/** Multiplicador de um prédio do Lobby, com nível e qualidade da obra. */
/** Bônus com sinal para a tela: "+20%" ou "−25%". */
export const powerLabel = (state: GameState, b: BuildingId) => {
  const pct = Math.round((buildingPower(state, b) - 1) * 100);
  return `${pct < 0 ? '−' : '+'}${Math.abs(pct)}%`;
};
/** Rendimento real do prédio: nível, qualidade da obra e Zona de Penalidade (Treino e Biblioteca). */
export const buildingPower = (state: GameState, b: BuildingId) =>
  buildingMult(buildingLevel(state, b), state.island.quality?.[b]) * ((b === 'training' || b === 'library') && activePenalty(state) ? 1 - PENALTY_DEBUFF : 1) * (1 + masterTitleMod(state, 'production'));

export interface TickSummary {
  minutes: number;
  meals: number;
  levelUps: number;
  spells: number;
  finished: number;
}

interface StepCtx {
  state: GameState;
  /** Minutos de Lobby por minuto real. */
  scale: number;
  summary: TickSummary;
  cook: number;
  forge: number;
  alchemy: number;
  carpentry: number;
  manual: number;
  /** Minutos trabalhados por herói neste passo (para os Laços). */
  work: Map<string, { building: string; min: number }>;
  at: number;
}

function stepHero(hero: Hero, t0: number, t1: number, ctx: StepCtx): Hero {
  const dtMin = ((t1 - t0) / 60_000) * ctx.scale;
  let h = { ...hero };
  let workMin = 0;
  const hungry = h.satiety < 20 ? 0.5 : 1;
  const lodge = h.task?.building === 'mansion';
  /** Minutos de descanso na Mansão, já com o bônus do nível. */
  let cozy = 0;
  const bath = isBathing(h) ? BATH.mult : 1;
  if (!h.task || lodge) h.sanity = clamp((h.sanity ?? 80) + (SANITY.restPerHour * dtMin * bath) / 60, 0, sanityMax(h));
  if (h.bathing && (h.task || h.sanity! >= sanityMax(h))) h.bathing = false;

  if (h.task) {
    const task = h.task;
    const start = Math.max(t0, task.processedUntil);
    const end = Math.min(t1, task.endsAt);
    const avail = Math.max(0, (end - start) / 60_000) * ctx.scale;
    const cost = BUILDING_INFO[task.building].energy * traitMult(h, 'energyCost');
    workMin = lodge ? 0 : Math.min(avail, h.energy / cost);
    const lvl = buildingPower(ctx.state, task.building);
    const f = workMin * lvl * hungry;

    if (h.laborUntil && workMin > 0 && h.laborDay !== dayKey(t1)) h = { ...withLoyalty(h, LOYALTY.laborDay), laborDay: dayKey(t1) };
    if (task.building === 'training' || task.building === 'maze') h.training = (h.training ?? 0) + workMin;
    if (task.building === 'maze' && workMin > 0) h.unarmed = (h.unarmed ?? 0) + workMin;
    if (task.building === 'library' && h.heroClass === 'mago' && workMin > 0) h.studied = (h.studied ?? 0) + workMin;
    ctx.work.set(h.id, { building: task.building, min: workMin });
    if (lodge) {
      cozy = avail * lvl;
      h = withLoyalty(h, (LOYALTY.mansionPerHour * avail) / 60);
      h.sanity = clamp(h.sanity + (SANITY.restPerHour * cozy) / 60, 0, sanityMax(h));
    } else if (task.building === 'maze') {
      const m = f * (ctx.state.maze && t0 < ctx.state.maze.until ? 1 + ctx.state.maze.bonus : 1);
      h.stats = { ...h.stats, agi: h.stats.agi + 0.02 * m * traitMult(h, 'train') };
      h.perception = clamp(basePerception(h) + MAZE_PERCEPTION * m, 0, MAX_PERCEPTION);
    } else if (task.building === 'carpentry') {
      ctx.carpentry += f * traitMult(h, 'train');
    } else if (task.building === 'training') {
      const m = traitMult(h, 'train') * (inMourning(h, t0) ? LUTO_TRAIN_MULT : 1) * (1 + masteryBonus(ctx.state, 'treino'));
      h.stats = { ...h.stats, atk: h.stats.atk + 0.05 * f * m, agi: h.stats.agi + 0.04 * f * m };
      h = applyXp(h, 1.5 * f * m, ctx);
    } else if (task.building === 'library') {
      const full = traitMult(h, 'study') * (h.heroClass === 'mago' ? 1.5 : 1) * (1 + masteryBonus(ctx.state, 'estudo'));
      // escrevendo um Manual Tático, metade do estudo fica para o livro
      const m = ctx.state.library.project ? full / 2 : full;
      if (ctx.state.library.project) ctx.manual += f * full;
      h.stats = { ...h.stats, int: h.stats.int + 0.06 * f * m };
      h.studyPoints += f * m;
      h = applyXp(h, 1 * f * m, ctx);
      const r = unlockSpells(h);
      if (r.learned.length) {
        h = r.hero;
        ctx.summary.spells += r.learned.length;
        ctx.state = addLog(ctx.state, `${h.name} aprendeu ${r.learned.join(', ')} na Biblioteca.`, 'success', ctx.at);
      }
    } else if (task.building === 'forge') {
      ctx.forge += f * traitMult(h, 'train') * (1 + masteryBonus(ctx.state, 'forja'));
    } else if (task.building === 'alchemy') {
      ctx.alchemy += f * traitMult(h, 'study');
    } else {
      ctx.cook += f * traitMult(h, 'cook');
    }

    h.energy = clamp(h.energy - cost * workMin, 0, 100);
    const tired = !lodge && h.energy <= 0.01;
    const done = end >= task.endsAt || tired;
    h.task = { ...task, processedUntil: end };
    if (done) {
      ctx.summary.finished++;
      const why = tired ? 'sem energia' : 'tempo concluído';
      ctx.state = addLog(ctx.state, `${h.name} saiu de ${BUILDING_INFO[task.building].name} (${why}).`, 'info', ctx.at);
      h.task = null;
    }
  }

  const idle = dtMin - workMin;
  h.energy = clamp(h.energy + 0.8 * (idle + cozy * MANSION_ENERGY) * (1 + masteryBonus(ctx.state, 'vigor')), 0, 100);
  h.satiety = clamp(h.satiety - 0.1 * dtMin * traitMult(h, 'hunger'), 0, 100);
  return h;
}

function applyXp(h: Hero, xp: number, ctx: StepCtx): Hero {
  const r = gainHeroXp(h, xp);
  if (r.levels > 0) {
    ctx.summary.levelUps += r.levels;
    ctx.state = addLog(ctx.state, `${r.hero.name} subiu para o nível ${r.hero.level}!`, 'success', ctx.at);
  }
  return r.hero;
}

function serveMeals(ctx: StepCtx): void {
  let s = ctx.state;
  let progress = s.island.mealProgress + ctx.cook;
  while (progress >= MEAL_COST) {
    progress -= MEAL_COST;
    const fed = spend(s, { racao: 1 });
    const mult = (fed ? 1.5 : 1) * (1 + masteryBonus(s, 'banquete'));
    s = {
      ...(fed ?? s),
      heroes: s.heroes.map((h) =>
        h.alive ? { ...h, satiety: clamp(h.satiety + 12 * mult, 0, 100), energy: clamp(h.energy + 6 * mult, 0, 100) } : h,
      ),
      island: { ...s.island, mealsServed: s.island.mealsServed + 1 },
    };
    ctx.summary.meals++;
  }
  ctx.state = { ...s, island: { ...s.island, mealProgress: progress } };
}

/** Avança o mundo de `state.lastTick` até `now` em passos de até 5 min de Lobby (`scale` = minutos de Lobby por minuto real). Usado online (tick) e offline (ao abrir). */
export function advanceTime(state: GameState, now = Date.now(), scale = 1): { state: GameState; summary: TickSummary } {
  const summary: TickSummary = { minutes: 0, meals: 0, levelUps: 0, spells: 0, finished: 0 };
  let t = Math.max(state.lastTick, now - MAX_OFFLINE_MS);
  if (now <= t) return { state, summary };
  const home = new Set(onIsland(state).map((h) => h.id));
  const ctx: StepCtx = { state, scale, summary, cook: 0, forge: 0, alchemy: 0, carpentry: 0, manual: 0, work: new Map(), at: now };
  summary.minutes = (now - t) / 60_000;

  while (t < now) {
    const t1 = Math.min(now, t + STEP_MS / scale);
    ctx.cook = 0;
    ctx.forge = 0;
    ctx.alchemy = 0;
    ctx.carpentry = 0;
    ctx.manual = 0;
    ctx.work = new Map();
    // Calcula antes do spread: stepHero pode adicionar entradas de log em ctx.state.
    const heroes = ctx.state.heroes.map((h) => (home.has(h.id) ? stepHero(h, t, t1, ctx) : h));
    ctx.state = { ...ctx.state, heroes };
    serveMeals(ctx);
    ctx.state = advanceAlchemy(advanceForge(accrueBonds(ctx.state, ctx.work, t1), ctx.forge, now), ctx.alchemy, now);
    ctx.state = advanceManual(advanceCarpentry(ctx.state, ctx.carpentry, now), ctx.manual, now);
    t = t1;
  }
  return { state: { ...ctx.state, lastTick: now }, summary };
}

/** Por que este prédio não recebe este herói (texto curto, para o balão do Lobby), ou null. */
export function taskError(state: GameState, hero: Hero, building: BuildingId): string | null {
  if (building === 'forge' && !forgeUnlocked(state)) return 'Forja em ruínas';
  if (buildingLevel(state, building) < 1) return 'Ainda não construído';
  const held = heldReason(state, hero);
  if (held && !(hero.laborUntil && LABOR_TASKS.includes(building))) return held;
  return building === 'mansion' ? roomError(state, hero, building) : null;
}

/** Regras do prédio mais a hierarquia dos andares (V10.0): é o que vale quando o Mestre dá uma ordem nova. */
export const orderError = (state: GameState, hero: Hero, building: BuildingId) => taskError(state, hero, building) ?? roomError(state, hero, building);

export function assignTask(state: GameState, heroId: string, building: BuildingId, durationMs: number, now = Date.now()): GameState {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !hero.alive || isAway(state, heroId)) return state;
  if (taskError(state, hero, building)) return state;
  if (hero.energy < 5 && building !== 'mansion') return addLog(state, `${hero.name} está ${nounOf(hero, 'exausto')} demais para trabalhar.`, 'warn', now);
  const task = { building, startedAt: now, endsAt: now + durationMs, processedUntil: now };
  const s = { ...state, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, task } : h)) };
  return addLog(s, `${hero.name} foi ${nounOf(hero, 'designado')} para ${BUILDING_INFO[building].name}.`, 'info', now);
}

export function cancelTask(state: GameState, heroId: string): GameState {
  return { ...state, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, task: null } : h)) };
}

/** Livro de Habilidade: +40 pontos de estudo, +2 INT e +30 XP instantâneos. */
export function readTome(state: GameState, heroId: string, now = Date.now()): GameState {
  const hero = state.heroes.find((h) => h.id === heroId);
  const paid = spend(state, { livro_habilidade: 1 });
  if (!hero || !hero.alive || !paid) return state;
  let h: Hero = { ...hero, studyPoints: hero.studyPoints + 40, stats: { ...hero.stats, int: hero.stats.int + 2 } };
  h = gainHeroXp(h, 30).hero;
  const r = unlockSpells(h);
  let s: GameState = {
    ...paid,
    heroes: state.heroes.map((x) => (x.id === heroId ? r.hero : x)),
  };
  s = addLog(s, `${hero.name} leu um Livro de Habilidade.${r.learned.length ? ` Aprendeu ${r.learned.join(', ')}!` : ''}`, 'success', now);
  return s;
}

/** Ração direta: +30 saciedade, +10 energia. */
export function feedHero(state: GameState, heroId: string): GameState {
  const paid = spend(state, { racao: 1 });
  if (!paid) return state;
  return {
    ...paid,
    heroes: state.heroes.map((h) =>
      h.id === heroId && h.alive ? { ...h, satiety: clamp(h.satiety + 30, 0, 100), energy: clamp(h.energy + 10, 0, 100) } : h,
    ),
  };
}
