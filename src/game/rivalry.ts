import type { GameState, TraitId } from '../types';
import { awayText, onIsland } from './availability';
import { arePartners, bondKey } from './bonds';
import { spend } from './inventory';
import { addLog } from './jarvis';

/** Rivalidade entre heróis (V9.0), de 0 a 100 por par. Única invenção aprovada pelo dono do jogo. */
export const RIVALRY = {
  rival: 60, enemy: 85,
  duel: 8, gear: 12, captain: 10, clash: 1, spy: 2,
  win: -3, feast: -5, reconcile: -20, reconcileGold: 300, reconcileMs: 7 * 24 * 3600_000,
};
/** Traços que batem de frente morando juntos. */
const CLASHES: [TraitId, TraitId][] = [['teimoso', 'teimoso'], ['berserker', 'medroso'], ['preguicoso', 'esforcado']];

/** Quem é Parceiro nunca é rival. */
export const rivalryOf = (state: GameState, a: string, b: string) => (arePartners(state, a, b) ? 0 : state.rivalries[bondKey(a, b)] ?? 0);
export type RivalBand = 'rival' | 'inimigo' | null;
export const bandOf = (points: number): RivalBand => (points >= RIVALRY.enemy ? 'inimigo' : points >= RIVALRY.rival ? 'rival' : null);

const isAlive = (state: GameState, id: string) => state.heroes.some((h) => h.id === id && h.alive);

/** Soma (ou tira) rivalidade de um par, entre 0 e 100. Só vivos, e nunca Parceiros. */
export function addRivalry(state: GameState, a: string, b: string, delta: number, now = Date.now()): GameState {
  const k = bondKey(a, b);
  const old = state.rivalries[k] ?? 0;
  const ok = a !== b && !arePartners(state, a, b) && isAlive(state, a) && isAlive(state, b);
  const next = ok ? Math.max(0, Math.min(100, old + delta)) : 0;
  if (next === old) return state;
  const { [k]: _, ...rest } = state.rivalries;
  const s = { ...state, rivalries: next ? { ...rest, [k]: next } : rest };
  const band = bandOf(next);
  if (next < old || band === bandOf(old)) return s;
  const name = (id: string) => s.heroes.find((h) => h.id === id)?.name ?? '?';
  return addLog(s, `${name(a)} e ${name(b)} agora são ${band === 'inimigo' ? 'Inimigos. Não os mande juntos desarmados' : 'rivais'}.`, 'warn', now);
}

/** Todos os pares destes heróis. */
export function pairRivalry(state: GameState, ids: string[], delta: number, now = Date.now()): GameState {
  let s = state;
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    if (delta > 0 || s.rivalries[bondKey(a, b)]) s = addRivalry(s, a, b, delta, now);
  }));
  return s;
}
/** Banquete do Mestre: alivia todos os pares. */
export const feastRivalry = (state: GameState, now: number) =>
  Object.keys(state.rivalries).reduce((s, k) => addRivalry(s, ...(k.split('|') as [string, string]), RIVALRY.feast, now), state);

/** Mais um dia sob o mesmo teto. Também apaga pares que acabaram: Parceiros novos e quem se foi. */
export function rivalryDay(state: GameState, now = Date.now()): GameState {
  let s = Object.keys(state.rivalries).reduce((acc, k) => addRivalry(acc, ...(k.split('|') as [string, string]), 0, now), state);
  const home = onIsland(state);
  home.forEach((a, i) => home.slice(i + 1).forEach((b) => {
    const has = (x: typeof a, t: TraitId) => x.traits.includes(t);
    const clash = CLASHES.some(([p, q]) => (has(a, p) && has(b, q)) || (has(a, q) && has(b, p)));
    const delta = (clash ? RIVALRY.clash : 0) + (a.spy || b.spy ? RIVALRY.spy : 0);
    if (delta) s = addRivalry(s, a.id, b.id, delta, now);
  }));
  return s;
}

/** Inimizades de um herói, da pior para a mais leve. */
export function rivalsOf(state: GameState, heroId: string): { otherId: string; points: number; band: RivalBand }[] {
  return Object.keys(state.rivalries)
    .map((k) => k.split('|'))
    .filter((p) => p.includes(heroId))
    .map(([a, b]) => (a === heroId ? b : a))
    .filter((id) => isAlive(state, id))
    .map((otherId) => ({ otherId, points: rivalryOf(state, heroId, otherId) }))
    .filter((r) => r.points > 0)
    .map((r) => ({ ...r, band: bandOf(r.points) }))
    .sort((x, y) => y.points - x.points);
}

/** Pares do grupo que já são Rivais ou Inimigos. */
export function partyRivals(state: GameState, ids: string[]): { a: string; b: string; band: 'rival' | 'inimigo' }[] {
  return ids.flatMap((a, i) => ids.slice(i + 1).flatMap((b) => {
    const band = bandOf(rivalryOf(state, a, b));
    return band ? [{ a, b, band }] : [];
  }));
}

export function reconcileError(state: GameState, a: string, b: string, now = Date.now()): string | null {
  if (!rivalryOf(state, a, b)) return 'Não há o que resolver entre os dois.';
  for (const id of [a, b]) {
    const h = state.heroes.find((x) => x.id === id);
    const away = h?.alive ? awayText(state, h) : 'Os dois precisam estar no Lobby.';
    if (away) return away;
  }
  const last = state.lobby.reconciled?.[bondKey(a, b)];
  if (last !== undefined && now - last < RIVALRY.reconcileMs) return 'Uma conversa por semana. Deixe a poeira baixar.';
  return spend(state, { gold: RIVALRY.reconcileGold }) ? null : `Falta Ouro (${RIVALRY.reconcileGold}).`;
}

export function reconcile(state: GameState, a: string, b: string, now = Date.now()): GameState {
  if (reconcileError(state, a, b, now)) return state;
  const paid = spend(state, { gold: RIVALRY.reconcileGold })!;
  const s = addRivalry({ ...paid, lobby: { ...paid.lobby, reconciled: { ...paid.lobby.reconciled, [bondKey(a, b)]: now } } }, a, b, RIVALRY.reconcile, now);
  const name = (id: string) => s.heroes.find((h) => h.id === id)!.name;
  return addLog(s, `O Mestre sentou ${name(a)} e ${name(b)} à mesma mesa. A rivalidade baixou para ${rivalryOf(s, a, b)}.`, 'success', now);
}
