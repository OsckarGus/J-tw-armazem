import type { BuildingId, GameState, Hero, ItemQuality } from '../types';
import { clamp } from './rng';
import { isAway, onIsland } from './availability';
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

export const STEP_MS = 5 * 60_000;
export const MAX_OFFLINE_MS = 7 * 24 * 3600_000;
export const MEAL_COST = 15;

export const BUILDING_INFO: Record<BuildingId, { name: string; verb: string; energy: number; desc: string }> = {
  training: { name: 'Campo de Treino', verb: 'Treinar', energy: 0.5, desc: 'XP, Ataque e Agilidade.' },
  library: { name: 'Biblioteca', verb: 'Estudar', energy: 0.4, desc: 'XP, Intelecto e magias.' },
  kitchen: { name: 'Cozinha', verb: 'Cozinhar', energy: 0.4, desc: 'Refeições para toda a ilha.' },
  forge: { name: 'Forja', verb: 'Forjar', energy: 0.5, desc: 'Forja armas e armaduras com materiais da Torre.' },
  alchemy: { name: 'Laboratório de Alquimia', verb: 'Destilar', energy: 0.45, desc: 'Elixires, poções e pergaminhos.' },
};

export const TASK_DURATIONS = [
  { label: '5 min', ms: 5 * 60_000 },
  { label: '30 min', ms: 30 * 60_000 },
  { label: '2 h', ms: 2 * 3600_000 },
  { label: '8 h', ms: 8 * 3600_000 },
];

/** Bônus permanente da obra bem alinhada, sobre o multiplicador do prédio. */
export const WORK_QUALITY: Record<ItemQuality, number> = { comum: 0, refinada: 0.05, obra_prima: 0.1, lendaria: 0.15, mitica: 0.15 };
export const buildingMult = (level: number, quality: ItemQuality = 'comum') => (1 + 0.2 * (level - 1)) * (1 + WORK_QUALITY[quality]);
export const buildingLevel = (state: Pick<GameState, 'island'>, b: BuildingId) => state.island.buildings[b] ?? 1;
/** Multiplicador de um prédio da ilha, com nível e qualidade da obra. */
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
  summary: TickSummary;
  cook: number;
  forge: number;
  alchemy: number;
  /** Minutos trabalhados por herói neste passo (para os Laços). */
  work: Map<string, { building: string; min: number }>;
  at: number;
}

function stepHero(hero: Hero, t0: number, t1: number, ctx: StepCtx): Hero {
  const dtMin = (t1 - t0) / 60_000;
  let h = { ...hero };
  let workMin = 0;
  const hungry = h.satiety < 20 ? 0.5 : 1;
  if (!h.task) h.sanity = clamp((h.sanity ?? 80) + (SANITY.restPerHour * dtMin) / 60, 0, sanityMax(h));

  if (h.task) {
    const task = h.task;
    const start = Math.max(t0, task.processedUntil);
    const end = Math.min(t1, task.endsAt);
    const avail = Math.max(0, (end - start) / 60_000);
    const cost = BUILDING_INFO[task.building].energy * traitMult(h, 'energyCost');
    workMin = Math.min(avail, h.energy / cost);
    const lvl = buildingPower(ctx.state, task.building);
    const f = workMin * lvl * hungry;

    ctx.work.set(h.id, { building: task.building, min: workMin });
    if (task.building === 'training') {
      const m = traitMult(h, 'train') * (inMourning(h, t0) ? LUTO_TRAIN_MULT : 1) * (1 + masteryBonus(ctx.state, 'treino'));
      h.stats = { ...h.stats, atk: h.stats.atk + 0.05 * f * m, agi: h.stats.agi + 0.04 * f * m };
      h = applyXp(h, 1.5 * f * m, ctx);
    } else if (task.building === 'library') {
      const m = traitMult(h, 'study') * (h.heroClass === 'mago' ? 1.5 : 1) * (1 + masteryBonus(ctx.state, 'estudo'));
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
    const done = end >= task.endsAt || h.energy <= 0.01;
    h.task = { ...task, processedUntil: end };
    if (done) {
      ctx.summary.finished++;
      const why = h.energy <= 0.01 ? 'sem energia' : 'tempo concluído';
      ctx.state = addLog(ctx.state, `${h.name} saiu de ${BUILDING_INFO[task.building].name} (${why}).`, 'info', ctx.at);
      h.task = null;
    }
  }

  const idle = dtMin - workMin;
  h.energy = clamp(h.energy + 0.8 * idle * (1 + masteryBonus(ctx.state, 'vigor')), 0, 100);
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

/** Avança o mundo de `state.lastTick` até `now` em passos de até 5 min. Usado online (tick) e offline (ao abrir). */
export function advanceTime(state: GameState, now = Date.now()): { state: GameState; summary: TickSummary } {
  const summary: TickSummary = { minutes: 0, meals: 0, levelUps: 0, spells: 0, finished: 0 };
  let t = Math.max(state.lastTick, now - MAX_OFFLINE_MS);
  if (now <= t) return { state, summary };
  const home = new Set(onIsland(state).map((h) => h.id));
  const ctx: StepCtx = { state, summary, cook: 0, forge: 0, alchemy: 0, work: new Map(), at: now };
  summary.minutes = (now - t) / 60_000;

  while (t < now) {
    const t1 = Math.min(now, t + STEP_MS);
    ctx.cook = 0;
    ctx.forge = 0;
    ctx.alchemy = 0;
    ctx.work = new Map();
    // Calcula antes do spread: stepHero pode adicionar entradas de log em ctx.state.
    const heroes = ctx.state.heroes.map((h) => (home.has(h.id) ? stepHero(h, t, t1, ctx) : h));
    ctx.state = { ...ctx.state, heroes };
    serveMeals(ctx);
    ctx.state = advanceAlchemy(advanceForge(accrueBonds(ctx.state, ctx.work, t1), ctx.forge, now), ctx.alchemy, now);
    t = t1;
  }
  return { state: { ...ctx.state, lastTick: now }, summary };
}

export function assignTask(state: GameState, heroId: string, building: BuildingId, durationMs: number, now = Date.now()): GameState {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !hero.alive || isAway(state, heroId)) return state;
  if (hero.energy < 5) return addLog(state, `${hero.name} está exausto demais para trabalhar.`, 'warn', now);
  if (building === 'forge' && !forgeUnlocked(state)) return state;
  const task = { building, startedAt: now, endsAt: now + durationMs, processedUntil: now };
  const s = { ...state, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, task } : h)) };
  return addLog(s, `${hero.name} foi designado para ${BUILDING_INFO[building].name}.`, 'info', now);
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
