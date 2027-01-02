import { ACCESS, DECOR_PER_ROOM, FLOOR_WORKS, MAX_FLOORS, ROOMS, ROOM_IDS, START_FLOORS, YARD_DECOR } from '../data/lobbyHall';
import { DECOR, ISLAND_THEMES } from '../data/decor';
import type { BuildingId, DecorId, GameState, Hero, IslandTheme, LobbyHall, RoomId } from '../types';
import { canSpend, spend, type Cost } from './inventory';
import { decorKind, sellPrice, statueModels, statueOf, styleOf } from './islandLayout';
import { heldReason } from './availability';
import { addLog } from './jarvis';
import { rankAtLeast } from './lobby';
import { sanityMax } from './sanity';
import { buildingLevel } from './simulation';

/** O prédio do Lobby (V10.0): andares, salas, quem entra em cada andar e os enfeites. Puro; quem desenha lê `hallPlan`. */
type HallState = Pick<GameState, 'lobbyHall'>;

/** Andares que os marcos da Torre já liberaram. */
export const floorsFreed = (bestCleared: number) => Math.max(START_FLOORS, ...Object.entries(FLOOR_WORKS).filter(([, w]) => bestCleared >= w.tower).map(([n]) => Number(n)));
export const defaultHall = (floors = START_FLOORS): LobbyHall => ({ floors, rooms: {}, decor: {} });
export const hallOf = (state: HallState): LobbyHall => state.lobbyHall ?? defaultHall();

/** Nome do andar na interface. */
export const floorName = (floor: number) => (floor < 0 ? 'Subsolo' : floor === 0 ? 'Térreo' : `${floor}º andar`);

// ---------------------------------------------------------------- salas

/** Andar de uma sala. Ausente no save = o de sempre; a Mansão mora no último andar construído. */
export const roomFloor = (state: HallState, room: RoomId): number => {
  const f = ROOMS[room].floor;
  return f === 'topo' ? hallOf(state).floors : f;
};
/** A sala existe neste prédio? As dos andares altos só depois da obra, e cedem o lugar quando o topo é da Mansão. */
export const hasRoom = (state: HallState, room: RoomId) => {
  const f = ROOMS[room].floor;
  return f === 'topo' || f <= 2 || f < hallOf(state).floors;
};
const slotOf = (hall: LobbyHall, room: RoomId, floor: number) => (hall.rooms[room]?.floor === floor ? hall.rooms[room]!.slot : ROOMS[room].slot);
/** Salas de um andar, da esquerda para a direita. */
export function roomsOn(state: HallState, floor: number): RoomId[] {
  const hall = hallOf(state);
  return ROOM_IDS.filter((r) => hasRoom(state, r) && roomFloor(state, r) === floor).sort((a, b) => slotOf(hall, a, floor) - slotOf(hall, b, floor) || ROOM_IDS.indexOf(a) - ROOM_IDS.indexOf(b));
}
export const roomOfBuilding = (b: BuildingId): RoomId => b;
/** Sala com obra por fazer: aparece fechada, em andaimes. */
export const roomClosed = (state: GameState, room: RoomId) => !!ROOMS[room].building && buildingLevel(state, ROOMS[room].building!) < 1;

// ---------------------------------------------------------------- planta

export interface Box { x: number; y: number; w: number; h: number }
export interface RoomSpot extends Box { room: RoomId; floor: number }
export interface HallPlan {
  /** Muda quando a planta muda. */
  key: string;
  floors: number;
  rooms: RoomSpot[];
  /** Coluna das escadas, do subsolo ao topo. */
  stairs: Box;
  /** Pátio da frente, com o Portão. */
  yard: Box;
  building: Box;
  /** A cena inteira, com folga para o céu e o chão. */
  world: Box;
}

/** Medidas da planta. O chão do térreo é y = 0; para cima é negativo. */
export const PLAN = { roomH: 128, slab: 14, stairs: 96, width: 1120, yard: 560, sky: 190, ground: 60 } as const;
/** Linha do chão de um andar. */
export const floorY = (floor: number) => -floor * (PLAN.roomH + PLAN.slab);

const plans = new Map<string, HallPlan>();
export function hallPlan(state: HallState): HallPlan {
  const { floors } = hallOf(state);
  const rows = Array.from({ length: floors + 2 }, (_, i) => roomsOn(state, i - 1));
  const key = `${floors}|${rows.map((r) => r.join()).join('/')}`;
  let p = plans.get(key);
  if (p) return p;
  const left = PLAN.stairs;
  const rooms = rows.flatMap((list, i): RoomSpot[] => {
    const floor = i - 1;
    const w = (PLAN.width - left) / list.length;
    return list.map((room, n) => ({ room, floor, x: left + n * w, y: floorY(floor) - PLAN.roomH, w, h: PLAN.roomH }));
  });
  const top = floorY(floors) - PLAN.roomH;
  const bottom = floorY(-1);
  p = {
    key, floors, rooms,
    stairs: { x: 0, y: top, w: left, h: bottom - top },
    yard: { x: -PLAN.yard, y: -PLAN.roomH, w: PLAN.yard, h: PLAN.roomH },
    building: { x: 0, y: top, w: PLAN.width, h: bottom - top },
    world: { x: -PLAN.yard, y: top - PLAN.sky, w: PLAN.yard + PLAN.width + 50, h: bottom - top + PLAN.sky + PLAN.ground },
  };
  plans.set(key, p);
  return p;
}
export const spotOf = (plan: HallPlan, room: RoomId) => plan.rooms.find((r) => r.room === room);
/** Sala sob um ponto da planta. */
export const roomAt = (plan: HallPlan, x: number, y: number): RoomId | null => plan.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h + PLAN.slab)?.room ?? null;

// ---------------------------------------------------------------- hierarquia

/** Por que este herói não sobe a este andar, ou null. Térreo, subsolo e pátio são de todos. */
export function floorError(state: GameState, hero: Hero, floor: number): string | null {
  if (floor <= 0) return null;
  const squad = state.lobby.squad.includes(hero.id);
  const lead = state.lobby.captain.heroId === hero.id || squad;
  if (floor === 1) return hero.rarity >= ACCESS.first.rarity || hero.floorsSurvived.length >= ACCESS.first.floors || lead ? null : `Só heróis de ${ACCESS.first.rarity}★ ou mais sobem ao 1º andar`;
  return hero.rarity >= ACCESS.second.rarity || lead ? null : `Só heróis de ${ACCESS.second.rarity}★ ou mais sobem ao ${floor}º andar`;
}
/** Por que este herói não entra nesta sala, ou null. A Mansão é só dos titulares, em qualquer andar. */
export function roomError(state: GameState, hero: Hero, room: RoomId): string | null {
  if (room === 'mansion') return state.lobby.squad.includes(hero.id) ? null : 'Só titulares entram';
  return floorError(state, hero, roomFloor(state, room));
}

/** Descansando nos Banhos: escolha do Mestre, até a Sanidade encher ou o herói receber uma tarefa. */
export const isBathing = (hero: Hero) => !!hero.bathing && !hero.task;
export function bathError(state: GameState, hero: Hero): string | null {
  const held = heldReason(state, hero);
  if (held) return held;
  const no = roomError(state, hero, 'banhos');
  if (no) return no;
  return (hero.sanity ?? 80) >= sanityMax(hero) ? 'A Sanidade já está cheia' : null;
}
/** Manda descansar nos Banhos (larga a tarefa) ou, se já estava lá, tira da água. */
export function toggleBath(state: GameState, heroId: string, now = Date.now()): GameState {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero?.alive) return state;
  const out = isBathing(hero);
  if (!out && bathError(state, hero)) return state;
  const s = { ...state, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, task: null, bathing: !out } : h)) };
  return out ? s : addLog(s, `${hero.name} foi descansar nos Banhos.`, 'info', now);
}

// ---------------------------------------------------------------- obra

export function floorWorkError(state: GameState): string | null {
  const { floors } = hallOf(state);
  const work = FLOOR_WORKS[floors + 1];
  if (!work) return 'O prédio já está na altura máxima.';
  if (state.tower.bestCleared < work.tower) return `Vença o Andar ${work.tower} da Torre.`;
  return canSpend(state, work.cost as Cost) ? null : 'Faltam Ouro ou materiais.';
}
export function buildFloor(state: GameState, now = Date.now()): GameState {
  if (floorWorkError(state)) return state;
  const hall = hallOf(state);
  const floors = hall.floors + 1;
  const s = { ...spend(state, FLOOR_WORKS[floors].cost as Cost)!, lobbyHall: { ...hall, floors } };
  return addLog(s, `O Lobby ganhou o ${floors}º andar. A Mansão do 1º Esquadrão subiu para lá.`, 'success', now);
}

// ---------------------------------------------------------------- personalizar

/** Onde cabe enfeite: dois pontos por sala e três no pátio. */
export const decorSpots = (state: HallState): string[] => [
  ...ROOM_IDS.filter((r) => hasRoom(state, r)).flatMap((r) => Array.from({ length: DECOR_PER_ROOM }, (_, i) => `${r}:${i + 1}`)),
  ...Array.from({ length: YARD_DECOR }, (_, i) => `patio:${i + 1}`),
];
const validSpot = (spot: string) => {
  const [room, n] = spot.split(':');
  return (room === 'patio' ? Number(n) <= YARD_DECOR : !!ROOMS[room as RoomId] && Number(n) <= DECOR_PER_ROOM) && Number(n) >= 1;
};

/** Trocar duas salas do mesmo andar: 200 de Ouro por nível médio, como os lotes da V9. */
export const swapRoomsCost = (state: GameState, a: RoomId, b: RoomId) => {
  const lv = (r: RoomId) => Math.max(1, ROOMS[r].building ? buildingLevel(state, ROOMS[r].building!) : 1);
  return Math.round((200 * (lv(a) + lv(b))) / 2);
};
export function swapRoomsError(state: GameState, a: RoomId, b: RoomId): string | null {
  if (!ROOMS[a] || !ROOMS[b] || !hasRoom(state, a) || !hasRoom(state, b)) return 'Esta sala não existe.';
  if (a === b) return 'Escolha duas salas diferentes.';
  if (roomFloor(state, a) !== roomFloor(state, b)) return 'Só troca de lugar com sala do mesmo andar.';
  const busy = [a, b].find((r) => ROOMS[r].building && state.heroes.some((h) => h.alive && h.task?.building === ROOMS[r].building));
  if (busy) return `Há gente trabalhando: ${ROOMS[busy].name}.`;
  return canSpend(state, { gold: swapRoomsCost(state, a, b) }) ? null : 'Falta Ouro.';
}

/** Um passo do modo Personalizar Lobby. Tema e estandarte continuam em `islandStyle`. */
export type HallStep =
  | { kind: 'theme'; theme: IslandTheme }
  | { kind: 'banner'; color: string }
  | { kind: 'swap'; a: RoomId; b: RoomId }
  | { kind: 'decor'; spot: string; id: DecorId }
  | { kind: 'sell'; spot: string };

export function hallStepError(state: GameState, step: HallStep): string | null {
  switch (step.kind) {
    case 'theme': return ISLAND_THEMES[step.theme] ? null : 'Tema desconhecido.';
    case 'banner': return /^#[0-9a-f]{6}$/i.test(step.color) ? null : 'Cor inválida.';
    case 'swap': return swapRoomsError(state, step.a, step.b);
    case 'sell': return hallOf(state).decor[step.spot] ? null : 'Não há enfeite aqui.';
    case 'decor': {
      const def = DECOR[decorKind(step.id)];
      if (!def || !decorSpots(state).includes(step.spot)) return 'Este ponto não aceita enfeite.';
      if (hallOf(state).decor[step.spot]) return 'Venda o enfeite que está aqui antes.';
      if (def.rank && !rankAtLeast(state.lobby.rank, def.rank)) return `Libera na Patente ${def.rank}.`;
      if (decorKind(step.id) === 'estatua' && !statueModels(state).some((m) => m.id === statueOf(step.id))) return 'Escolha de quem é a estátua.';
      return canSpend(state, { gold: def.gold }) ? null : 'Falta Ouro.';
    }
  }
}

/** Aplica um passo; recusado, o estado volta igual. */
export function applyHallStep(state: GameState, step: HallStep): GameState {
  if (hallStepError(state, step)) return state;
  const hall = hallOf(state);
  const put = (s: GameState, patch: Partial<LobbyHall>): GameState => ({ ...s, lobbyHall: { ...hall, ...patch } });
  switch (step.kind) {
    case 'theme': return { ...state, islandStyle: { ...styleOf(state), theme: step.theme } };
    case 'banner': return { ...state, islandStyle: { ...styleOf(state), banner: step.color } };
    case 'swap': {
      const floor = roomFloor(state, step.a);
      const order = roomsOn(state, floor);
      const [i, j] = [order.indexOf(step.a), order.indexOf(step.b)];
      [order[i], order[j]] = [order[j], order[i]];
      const rooms = { ...hall.rooms };
      order.forEach((r, slot) => { rooms[r] = { floor, slot }; });
      // andar na ordem de sempre não precisa de registro
      if (order.every((r, k) => !k || ROOMS[order[k - 1]].slot < ROOMS[r].slot)) for (const r of order) delete rooms[r];
      return put(spend(state, { gold: swapRoomsCost(state, step.a, step.b) })!, { rooms });
    }
    case 'decor': return put(spend(state, { gold: DECOR[decorKind(step.id)].gold })!, { decor: { ...hall.decor, [step.spot]: step.id } });
    case 'sell': {
      const { [step.spot]: sold, ...decor } = hall.decor;
      return put({ ...state, currency: { ...state.currency, gold: state.currency.gold + sellPrice(sold) } }, { decor });
    }
  }
}
/** Confirma a edição inteira: ou todos os passos valem, ou nada muda. */
export function confirmHall(state: GameState, steps: HallStep[]): GameState {
  let s = state;
  for (const step of steps) {
    if (hallStepError(s, step)) return state;
    s = applyHallStep(s, step);
  }
  return s;
}

/** Prédio de um save. Quem vem de antes da V10 ganha, sem pagar, os andares que a Torre já liberou. */
export function normalizeHall(raw: Partial<LobbyHall> | undefined, bestCleared: number): LobbyHall {
  const freed = floorsFreed(bestCleared);
  if (!raw) return defaultHall(freed);
  const floors = Math.max(START_FLOORS, Math.min(MAX_FLOORS, Math.floor(raw.floors ?? freed) || START_FLOORS));
  const hall: LobbyHall = { floors, rooms: {}, decor: {} };
  for (const r of ROOM_IDS) {
    const at = raw.rooms?.[r];
    const here = ROOMS[r].floor === 'topo' ? floors : ROOMS[r].floor;
    if (at && at.floor === here && Number.isInteger(at.slot)) hall.rooms[r] = { floor: at.floor, slot: at.slot };
  }
  for (const [spot, id] of Object.entries(raw.decor ?? {})) if (validSpot(spot) && DECOR[decorKind(id)]) hall.decor[spot] = id;
  return hall;
}
