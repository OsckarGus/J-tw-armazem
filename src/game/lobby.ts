import { nounOf } from './sex';
import { RIVALRY, addRivalry } from './rivalry';
import { leaveSquads } from './squads';
import type { GameState, Hero, ItemQuality, LobbyRank, LobbyState, MemorialEntry, MonumentId } from '../types';
import { LOBBY_RANKS, MONUMENTS, MONUMENT_FAITH, RANK_ORDER, monumentById } from '../data/monuments';
import { heldReason, onIsland } from './availability';
import { addFeatTo } from './feats';
import { QUALITY_NAME, qualityRank } from './forgeQuality';
import { canSpend, itemCount, spend } from './inventory';
import { masterTitleMod } from '../data/titles';
import { addLog } from './jarvis';
import { LOYALTY, addLoyalty } from './loyalty';
import { dayKey } from './missions';
import { clamp, hashString, mulberry32 } from './rng';
import { SANITY, affectSanity } from './sanity';

export const START_FAITH = 50;
export const FAITH = { monument: MONUMENT_FAITH, cleanWin: 2, request: 3, death: -8, upkeep: -3 };
export const RANK_POINTS = { firstClear: 10, noDeaths: 5, death: -5 };
/** Capitão no grupo: bônus de ATQ e DEF para todos. */
export const CAPTAIN_BONUS = 0.05;
export const CAPTAIN_WINS = 3;
/** Voltar depois de uma longa ausência cobra no máximo estes dias de Ração. */
export const MAX_UPKEEP_DAYS = 3;
export const HUNGRY_DAY_SATIETY = -25;

export const initialLobby = (): LobbyState => ({
  rank: 'F', rankPoints: 0, faith: START_FAITH,
  captain: { heroId: null, proven: false, wins: 0 },
  monuments: [], lastUpkeepDay: null,
  duelsToday: { day: '', count: 0 },
  requests: [], requestsDay: null,
  fairy: { day: '', hintsUsed: [] },
  merchant: { day: '', bought: [] },
  squad: [], squad2: [], squad3: [],
  judgments: [],
});

export const rankOf = (points: number): LobbyRank => [...RANK_ORDER].reverse().find((r) => points >= LOBBY_RANKS[r].min) ?? 'F';
export const rankAtLeast = (rank: LobbyRank, min: LobbyRank) => RANK_ORDER.indexOf(rank) >= RANK_ORDER.indexOf(min);

/** Lobby de um save anterior à V7.0: pontos pelos andares vencidos e pelas mortes já gravadas. */
export function lobbyFromHistory(bestCleared: number, memorial: MemorialEntry[], now: number): LobbyState {
  const rankPoints = Math.max(0, bestCleared * RANK_POINTS.firstClear + memorial.length * RANK_POINTS.death);
  // o primeiro dia depois da atualização não cobra Ração
  return { ...initialLobby(), rankPoints, rank: rankOf(rankPoints), lastUpkeepDay: dayKey(now) };
}

export const addFaith = (state: GameState, delta: number): GameState =>
  ({ ...state, lobby: { ...state.lobby, faith: clamp(state.lobby.faith + delta, 0, 100) } });

/** Soma pontos de patente. Os pontos podem cair, mas a patente conquistada não volta atrás. */
export function addRankPoints(state: GameState, delta: number, now: number): GameState {
  const rankPoints = Math.max(0, state.lobby.rankPoints + delta);
  const reached = rankOf(rankPoints);
  const s = { ...state, lobby: { ...state.lobby, rankPoints } };
  if (rankAtLeast(s.lobby.rank, reached)) return s;
  const up = addLog({ ...s, lobby: { ...s.lobby, rank: reached } }, `O Lobby subiu para a Patente ${reached}! Novas vagas e ofertas liberadas.`, 'success', now);
  const cap = up.lobby.captain.heroId;
  return cap ? addFeatTo(up, [cap], { at: now, kind: 'patente', text: `Liderou o Lobby até a Patente ${reached}.` }) : up;
}

/** Cada morte (Torre, Operação ou Prova) pesa na Fé e na patente. */
export function mournLobby(state: GameState, deadIds: string[], now: number): GameState {
  let s = addRankPoints(addFaith(state, FAITH.death * deadIds.length), RANK_POINTS.death * deadIds.length, now);
  s = { ...s, lobby: leaveSquads(s.lobby, deadIds) };
  if (s.lobby.captain.heroId && deadIds.includes(s.lobby.captain.heroId)) {
    s = addLog({ ...s, lobby: { ...s.lobby, captain: { heroId: null, proven: false, wins: 0 } } }, 'O Capitão de Campo caiu. O posto está vago.', 'danger', now);
  }
  return s;
}

/** Vitória na Torre: pontos, Fé e a prova do Capitão. */
export function celebrateLobby(state: GameState, heroIds: string[], deaths: number, first: boolean, now: number): GameState {
  let s = state;
  if (first) s = addRankPoints(s, RANK_POINTS.firstClear + (deaths ? 0 : RANK_POINTS.noDeaths), now);
  const fallen = masterTitleMod(s, 'faith');
  if (!deaths || fallen) s = addFaith(s, (deaths ? 0 : FAITH.cleanWin) + fallen);
  const { heroId, proven, wins } = s.lobby.captain;
  if (!heroId || proven || !heroIds.includes(heroId) || !s.heroes.some((h) => h.id === heroId && h.alive)) return s;
  const done = wins + 1 >= CAPTAIN_WINS;
  s = { ...s, lobby: { ...s.lobby, captain: { heroId, wins: wins + 1, proven: done } } };
  return done ? addLog(s, `${s.heroes.find((h) => h.id === heroId)!.name} provou seu valor como Capitão. Ninguém mais questiona suas ordens.`, 'success', now) : s;
}

// ---------------------------------------------------------------- Capitão

/** Nomeia (ou dispensa, com null) o Capitão. Trocar zera a prova. */
export function setCaptain(state: GameState, heroId: string | null, now = Date.now()): GameState {
  if (state.expedition || heroId === state.lobby.captain.heroId) return state;
  const h = state.heroes.find((x) => x.id === heroId && x.alive);
  if ((heroId && !h) || (h && heldReason(state, h))) return state;
  const old = state.lobby.captain.heroId;
  let s: GameState = { ...state, lobby: { ...state.lobby, captain: { heroId, proven: false, wins: 0 } } };
  if (old && h) s = addRivalry(s, old, h.id, RIVALRY.captain, now);
  return addLog(s, h ? `${h.name} é ${nounOf(h, 'o novo Capitão')} de Campo.` : 'O posto de Capitão ficou vago.', 'info', now);
}

/** Chance de este herói ignorar o Capitão numa batalha. */
export function disobeyChance(state: GameState, hero: Hero, heroIds: string[]): number {
  const { heroId, proven } = state.lobby.captain;
  const cap = state.heroes.find((h) => h.id === heroId);
  if (!cap || proven || cap.id === hero.id || !heroIds.includes(cap.id) || hero.rarity < 4 || cap.rarity > 2) return 0;
  return 0.3 * (1 - state.lobby.faith / 100);
}

/** Quem desobedece nesta batalha: sorteado fora do motor, pela semente da expedição. */
export function disobedient(state: GameState, heroIds: string[], seed: number): string[] {
  return state.heroes
    .filter((h) => heroIds.includes(h.id) && mulberry32((seed + hashString(h.id)) >>> 0)() < disobeyChance(state, h, heroIds))
    .map((h) => h.id);
}

// ---------------------------------------------------------------- Monumentos

export const monumentSlots = (state: GameState) => LOBBY_RANKS[state.lobby.rank].slots;

export function monumentError(state: GameState, id: MonumentId): string | null {
  const m = monumentById(id);
  if (!m) return 'Monumento desconhecido.';
  if (state.lobby.monuments.includes(id)) return 'Já foi erguido.';
  if (state.lobby.monuments.length >= monumentSlots(state)) {
    const next = RANK_ORDER.find((r) => LOBBY_RANKS[r].slots > monumentSlots(state));
    return next ? `Sem vaga na praça. A Patente ${next} abre mais uma.` : 'A praça está completa.';
  }
  return canSpend(state, m.cost) ? null : 'Recursos insuficientes.';
}

/** Fé extra por uma obra bem alinhada (Comum a Lendária). */
export const MONUMENT_QUALITY_FAITH = [0, 1, 2, 4];

export function buildMonument(state: GameState, id: MonumentId, now = Date.now(), quality: ItemQuality = 'comum'): GameState {
  if (monumentError(state, id)) return state;
  const m = MONUMENTS.find((x) => x.id === id)!;
  const paid = spend(state, m.cost)!;
  const faith = FAITH.monument + (MONUMENT_QUALITY_FAITH[qualityRank(quality)] ?? 0);
  const s = addFaith({ ...paid, lobby: { ...paid.lobby, monuments: [...paid.lobby.monuments, id] } }, faith);
  return addLog(s, `${m.name} erguido na praça (${QUALITY_NAME[quality]}). +${faith} de Fé.`, 'success', now);
}

// ---------------------------------------------------------------- racionamento

/** Rações que o Lobby come por dia. */
export const dailyRations = (state: GameState) => Math.ceil(onIsland(state).length / 2);
/** Dias inteiros que a despensa aguenta (Infinity sem ninguém no Lobby). */
export const rationDays = (state: GameState) => {
  const need = dailyRations(state);
  return need ? Math.floor(itemCount(state, 'racao') / need) : Infinity;
};

const noon = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};

/** Lealdade do dia: comer Ração junto aproxima; quem fecha o dia faminto (saciedade abaixo de 20) se afasta. */
export function loyaltyDay(state: GameState, fed: boolean): GameState {
  const home = onIsland(state);
  const s = fed ? addLoyalty(state, home.map((h) => h.id), LOYALTY.meal) : state;
  return addLoyalty(s, home.filter((h) => h.satiety < 20).map((h) => h.id), LOYALTY.hungry);
}

/** Virada do dia: o Lobby come. Faltar Ração maltrata, mas nunca mata. */
export function dailyUpkeep(state: GameState, now: number, onDay: (s: GameState, fed: boolean) => GameState = (s) => s): GameState {
  const today = dayKey(now);
  const last = state.lobby.lastUpkeepDay;
  if (last === today) return state;
  let s: GameState = { ...state, lobby: { ...state.lobby, lastUpkeepDay: today } };
  if (!last) return s;
  const days = clamp(Math.round((noon(today) - noon(last)) / (24 * 3600_000)), 0, MAX_UPKEEP_DAYS);
  for (let i = 0; i < days; i++) {
    const need = dailyRations(s);
    if (!need) break;
    const have = itemCount(s, 'racao');
    s = spend(s, { racao: Math.min(need, have) })!;
    if (have >= need) {
      s = onDay(s, true);
      s = addLog(s, `Racionamento: o Lobby comeu ${need} ${need > 1 ? 'Rações' : 'Ração'}.`, 'info', now);
      continue;
    }
    const ids = onIsland(s).map((h) => h.id);
    s = addFaith({ ...s, heroes: s.heroes.map((h) => (ids.includes(h.id) ? { ...h, satiety: clamp(h.satiety + HUNGRY_DAY_SATIETY, 0, 100) } : h)) }, FAITH.upkeep);
    s = onDay(s, false);
    for (const id of ids) s = affectSanity(s, id, SANITY.missingRation, now);
    s = addLog(s, `Faltaram ${need - have} ${need - have > 1 ? 'Rações' : 'Ração'} hoje. Todos dormiram com fome: −25 de saciedade, −5 de sanidade, −3 de Fé.`, 'danger', now);
  }
  return s;
}
