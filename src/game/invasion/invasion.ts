import type { BuildingId, GameState } from '../../types';
import { addFeatTo } from '../feats';
import { addLog } from '../jarvis';
import { onIsland } from '../availability';
import { DIFFICULTIES } from '../../data/difficulty';
import { simulateDefense, type DefenseOptions } from './defense';
import { masteryBonus } from '../mastery';

export const INVASION_EVERY_FLOORS = 5;
export const INVASION_EVERY_DAYS = 7;
export const AUTO_RESOLVE_MS = 24 * 3600_000;
const DAY = 24 * 3600_000;

export const DEFENSE_BUILDINGS: BuildingId[] = ['training', 'library', 'kitchen', 'forge'];

export const isDamaged = (state: GameState, b: BuildingId) => !!state.invasion.damaged[b];

export const repairCost = (level: number) => ({ gold: 200 + 60 * level, ms: (20 + 4 * level) * 60_000 });

/** Heróis que defendem: vivos e na ilha (fora da Torre e de Operações). */
export const defenders = onIsland;

export function defenseOptions(state: GameState, level: number): DefenseOptions {
  return {
    level,
    difficulty: state.settings.difficulty,
    fortify: masteryBonus(state, 'fortificacoes'),
    buildings: DEFENSE_BUILDINGS.filter((b) => !isDamaged(state, b)),
  };
}

/** Abre uma Fenda a cada 5 andares vencidos ou a cada 7 dias sem invasão. */
export function checkInvasion(state: GameState, now = Date.now()): GameState {
  const inv = state.invasion;
  if (inv.pending || state.tower.bestCleared < 1 || !defenders(state).length) return state;
  const milestone = Math.floor(state.tower.bestCleared / INVASION_EVERY_FLOORS);
  const byFloors = milestone > inv.milestone;
  const byDays = inv.lastAt > 0 && now - inv.lastAt >= INVASION_EVERY_DAYS * DAY;
  if (!byFloors && !byDays) return state;
  const level = Math.max(1, state.tower.bestCleared);
  const s: GameState = {
    ...state,
    invasion: { ...inv, milestone: Math.max(inv.milestone, milestone), pending: { level, since: now, seed: (now ^ (level * 9301)) >>> 0 } },
  };
  return addLog(s, `ALERTA: Fenda Instável no Portal da Torre (nível ${level}). Monstros vão atacar os prédios. Abra a Ilha e inicie a Defesa em até 24h.`, 'danger', now);
}

export function defenseRewards(level: number, victory: boolean, state: GameState) {
  const d = DIFFICULTIES[state.settings.difficulty].reward;
  const k = victory ? 1 : 0.25;
  return {
    gold: Math.round((150 + 50 * level) * d * k),
    ferro: Math.round((3 + level / 2) * d * k),
    cristal: level >= 6 ? Math.round((1 + level / 6) * d * k) : 0,
    essence: victory ? 1 + Math.floor(level / 10) : 0,
  };
}

/** Aplica o resultado: recompensas, heróis nocauteados (sem morte permanente) e prédios danificados. */
export function resolveDefense(
  state: GameState,
  result: { victory: boolean; destroyed: BuildingId[]; ko: string[] },
  now = Date.now(),
  auto = false,
): GameState {
  const p = state.invasion.pending;
  if (!p) return state;
  const r = defenseRewards(p.level, result.victory, state);
  const damaged = { ...state.invasion.damaged };
  for (const b of result.destroyed) damaged[b] = { since: now, repairEndsAt: null };
  const ko = new Set(result.ko);
  let s: GameState = {
    ...state,
    currency: {
      ...state.currency,
      gold: state.currency.gold + r.gold,
      ferro: state.currency.ferro + r.ferro,
      cristal: state.currency.cristal + r.cristal,
      essence: state.currency.essence + r.essence,
    },
    heroes: state.heroes.map((h) => {
      let x = h;
      if (ko.has(h.id)) x = { ...x, energy: 0, satiety: Math.max(0, x.satiety - 20) };
      if (x.task && damaged[x.task.building]) x = { ...x, task: null };
      return x;
    }),
    invasion: { ...state.invasion, pending: null, lastAt: now, defended: state.invasion.defended + (result.victory ? 1 : 0), damaged, lastResult: { ...result, rewards: r, level: p.level, auto, at: now } },
  };
  if (result.victory) s = addFeatTo(s, defenders(state).map((h) => h.id), { at: now, kind: 'fenda', text: `Defendeu a ilha da Fenda de nível ${p.level}.` });
  const names = { training: 'Campo de Treino', library: 'Biblioteca', kitchen: 'Cozinha', forge: 'Forja' } as Record<BuildingId, string>;
  if (auto) s = addLog(s, 'A Fenda ficou aberta por 24h. Os heróis da ilha defenderam sozinhos.', 'warn', now);
  s = addLog(
    s,
    result.victory
      ? `Fenda selada! +${r.gold} Ouro, +${r.ferro} Ferro${r.essence ? `, +${r.essence} Essência de Estrela` : ''}.`
      : 'A horda passou pelos defensores. A Fenda se fechou sozinha, mas deixou estragos.',
    result.victory ? 'success' : 'danger',
    now,
  );
  if (result.destroyed.length) s = addLog(s, `Prédios danificados: ${result.destroyed.map((b) => names[b]).join(', ')}. Repare na Ilha.`, 'danger', now);
  return s;
}

/** Fenda ignorada por 24h: resolve sem tela com os heróis presentes. */
export function autoResolveInvasion(state: GameState, now = Date.now()): GameState {
  const p = state.invasion.pending;
  if (!p || now - p.since < AUTO_RESOLVE_MS) return state;
  const r = simulateDefense(defenders(state), defenseOptions(state, p.level), p.seed);
  return resolveDefense(state, r, now, true);
}

/** Marca a defesa como iniciada: se a página fechar no meio, ela é resolvida sem tela ao reabrir. */
export function startDefense(state: GameState): GameState {
  const p = state.invasion.pending;
  return p ? { ...state, invasion: { ...state.invasion, pending: { ...p, started: true } } } : state;
}

/** Defesa interrompida (página fechada): resolve com o motor, sem trapaça por recarregar. */
export function resolveInterruptedDefense(state: GameState, now = Date.now()): GameState {
  const p = state.invasion.pending;
  if (!p?.started) return state;
  const r = simulateDefense(defenders(state), defenseOptions(state, p.level), p.seed);
  return resolveDefense(state, r, now, true);
}

export function startRepair(state: GameState, b: BuildingId, now = Date.now()): GameState {
  const d = state.invasion.damaged[b];
  const cost = repairCost(Math.max(1, state.tower.bestCleared));
  if (!d || d.repairEndsAt || state.currency.gold < cost.gold) return state;
  return {
    ...state,
    currency: { ...state.currency, gold: state.currency.gold - cost.gold },
    invasion: { ...state.invasion, damaged: { ...state.invasion.damaged, [b]: { ...d, repairEndsAt: now + cost.ms } } },
  };
}

/** Conclui reparos cujo tempo acabou (chamado pelo relógio do mundo). */
export function finishRepairs(state: GameState, now = Date.now()): GameState {
  const entries = Object.entries(state.invasion.damaged) as [BuildingId, GameState['invasion']['damaged'][BuildingId]][];
  const done = entries.filter(([, d]) => d?.repairEndsAt && d.repairEndsAt <= now).map(([b]) => b);
  if (!done.length) return state;
  const damaged = { ...state.invasion.damaged };
  for (const b of done) delete damaged[b];
  return addLog({ ...state, invasion: { ...state.invasion, damaged } }, `Reparo concluído: ${done.length} prédio(s) de volta ao normal.`, 'success', now);
}
