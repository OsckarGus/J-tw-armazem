import { NIGHT, ROOMS, SPOTS, type Place, type PlaceSpot, type SpotKind } from '../data/lobbyHall';
import type { PoseId } from '../render/art/doll/poses';
import type { Mood } from '../render/art/doll/head';
import type { BuildingId, GameState, Hero, RoomId } from '../types';
import { awayReason } from './availability';
import { arePartners, inMourning } from './bonds';
import { floorError, hasRoom, isBathing, roomClosed, roomFloor } from './lobbyHall';
import { loyaltyOf } from './loyalty';
import { hashString } from './rng';
import { bandOf, rivalryOf } from './rivalry';
import { wounded } from './sanity';

/**
 * O que cada um está fazendo no Lobby (V10.0). Só leitura: nada daqui vai para o save. O mesmo estado no mesmo minuto
 * dá sempre o mesmo Lobby, porque todo sorteio sai do id do herói e do minuto.
 */
export type Doing = 'tarefa' | 'banho' | 'dormindo' | 'comendo' | 'luto' | 'panico' | 'guarda' | 'conversa' | 'encarando' | 'assistindo' | 'janela' | 'sentado' | 'alongando' | 'ocioso';
export interface Life {
  place: Place;
  /** Fração da largura do lugar e desvio em unidades da planta (dois que conversam dividem um ponto). */
  at: number;
  dx: number;
  face: 1 | -1;
  doing: Doing;
  pose: PoseId;
  mood: Mood;
  /** Com quem conversa ou quem encara. */
  other?: string;
}

/** A pose de cada ofício. */
export const CRAFT_POSE: Record<BuildingId, PoseId> = {
  training: 'treinar', library: 'estudar', kitchen: 'mexer_panela', forge: 'martelar', alchemy: 'mexer_caldeirao', carpentry: 'serrar', mansion: 'deitar_cama', maze: 'correr',
};
const SLEEP_POSE: Partial<Record<SpotKind, PoseId>> = { bed: 'deitar_cama', lie: 'deitar_chao', seat: 'dormir_sentado' };
const SEATED: PoseId[] = ['sentar_banco', 'sentar_chao', 'comer', 'beber', 'dormir_sentado'];

export const isNight = (t: number) => {
  const h = new Date(t).getHours();
  return h >= NIGHT.from || h < NIGHT.to;
};
export const placeFloor = (state: GameState, p: Place) => (p === 'patio' ? 0 : roomFloor(state, p));

/** Expressão de fundo, quando a situação não pede outra. */
function moodOf(h: Hero): Mood {
  if (wounded(h)) return 'ferido';
  if (h.sanity < 50) return 'triste';
  if (h.energy < 30) return 'cansado';
  return loyaltyOf(h) >= 70 && h.satiety >= 60 ? 'feliz' : 'normal';
}

class Floorplan {
  private taken = new Set<string>();
  private people = new Map<Place, Hero[]>();
  constructor(private state: GameState) {}
  open(p: Place, h: Hero) {
    return p === 'patio' || (hasRoom(this.state, p) && !roomClosed(this.state, p) && p !== 'mansion' && floorError(this.state, h, roomFloor(this.state, p)) === null);
  }
  /** Lugares abertos a este herói que têm algum destes pontos livres, a começar por um sorteado. */
  find(h: Hero, kinds: SpotKind[], roll: number, only?: Place): { place: Place; spot: PlaceSpot } | null {
    const all = (only ? [only] : (Object.keys(SPOTS) as Place[]).filter((p) => this.open(p, h))).flatMap((place) =>
      SPOTS[place].flatMap((spot, i) => (kinds.includes(spot.kind) && !this.taken.has(`${place}${i}`) ? [{ place, spot, i }] : [])));
    // rivais não sentam juntos: quem tem um na sala procura outra
    const calm = only ? all : all.filter((o) => !(this.people.get(o.place) ?? []).some((x) => bandOf(rivalryOf(this.state, h.id, x.id))));
    const list = calm.length ? calm : all;
    if (!list.length) return null;
    const got = list[roll % list.length];
    this.taken.add(`${got.place}${got.i}`);
    this.people.set(got.place, [...(this.people.get(got.place) ?? []), h]);
    return got;
  }
}

/** Só o último Lobby: tudo de que ele depende entra na comparação. */
let last: { deps: unknown[]; lives: Map<string, Life> } | null = null;

/** Todos os que estão em casa, de uma vez: cada ponto de uma sala serve a uma pessoa. */
export function livesOf(state: GameState, t: number): Map<string, Life> {
  const minute = Math.floor(t / 60_000);
  const deps = [minute, state.heroes, state.lobbyHall, state.lobby, state.island.buildings, state.bonds, state.rivalries, state.expedition, state.operations.active];
  if (last && last.deps.every((d, i) => d === deps[i])) return last.lives;
  const lives = build(state, t, minute);
  last = { deps, lives };
  return lives;
}

/** O que este herói está fazendo agora, ou null se não está no Lobby. */
export const lifeOf = (hero: Hero, state: GameState, t: number): Life | null => livesOf(state, t).get(hero.id) ?? null;

function build(state: GameState, t: number, minute: number): Map<string, Life> {
  const plan = new Floorplan(state);
  const out = new Map<string, Life>();
  const home = state.heroes.filter((h) => h.alive && awayReason(state, h.id) === null).sort((a, b) => (a.id < b.id ? -1 : 1));
  const night = isNight(t);
  const roll = (h: Hero, what: string) => hashString(`${h.id}:${what}`);
  const put = (h: Hero, where: { place: Place; spot: PlaceSpot } | null, rest: Pick<Life, 'doing' | 'pose' | 'mood'> & Partial<Life>, fallback: Place = 'patio') => {
    // sala cheia: fica entre os outros, num ponto sorteado
    const spot = where?.spot ?? { at: 0.1 + (roll(h, fallback) % 80) / 100, face: roll(h, 'lado') % 2 ? 1 : -1 };
    out.set(h.id, { place: where?.place ?? fallback, at: spot.at, dx: 0, face: spot.face as 1 | -1, ...rest });
  };
  const sleep = (h: Hero) => {
    const day = Math.floor(minute / 720);
    const bed = state.lobby.squad.includes(h.id) && !roomClosed(state, 'mansion') ? plan.find(h, ['bed'], roll(h, 'cama'), 'mansion') : null;
    const where = bed ?? plan.find(h, ['seat', 'lie'], roll(h, `sono${day}`));
    put(h, where, { doing: 'dormindo', pose: where ? SLEEP_POSE[where.spot.kind]! : 'deitar_chao', mood: 'normal' }, 'armazem');
  };

  const free: Hero[] = [];
  for (const h of home) {
    if (h.task) {
      const room = h.task.building as RoomId;
      const where = plan.find(h, [room === 'mansion' ? 'bed' : 'work'], out.size, room);
      const lodge = room === 'mansion';
      put(h, where, { doing: lodge ? 'dormindo' : 'tarefa', pose: CRAFT_POSE[room as BuildingId], mood: lodge ? 'normal' : wounded(h) ? 'ferido' : h.energy < 30 ? 'cansado' : 'determinado' }, room);
    } else if (isBathing(h)) put(h, plan.find(h, ['bath'], roll(h, 'banho'), 'banhos'), { doing: 'banho', pose: 'sentar_chao', mood: 'feliz' }, 'banhos');
    else if (h.energy < 20) sleep(h);
    else if (h.satiety < 30) put(h, plan.find(h, ['seat'], roll(h, 'mesa'), 'kitchen'), { doing: 'comendo', pose: 'comer', mood: 'cansado' }, 'kitchen');
    else if (inMourning(h, t) && floorError(state, h, roomFloor(state, 'capela')) === null) put(h, plan.find(h, ['kneel'], roll(h, 'luto'), 'capela'), { doing: 'luto', pose: 'ajoelhar', mood: 'triste' }, 'capela');
    else if (inMourning(h, t)) put(h, plan.find(h, ['stand', 'seat'], roll(h, 'luto'), 'patio'), { doing: 'luto', pose: 'ajoelhar', mood: 'triste' });
    else if (h.sanity < 25 || h.marks.some((m) => m.kind === 'panico')) {
      const rooms = (['armazem', 'carpentry', 'training'] as Place[]).filter((p) => plan.open(p, h));
      const side = roll(h, 'canto') % 2;
      out.set(h.id, { place: rooms[roll(h, 'medo') % rooms.length], at: side ? 0.95 : 0.05, dx: 0, face: side ? -1 : 1, doing: 'panico', pose: 'sentar_chao', mood: 'panico' });
    } else free.push(h);
  }

  // a guarda fica acordada no portão, mesmo de noite
  const captain = state.lobby.captain.heroId;
  for (const h of free) {
    if (out.has(h.id)) continue;
    if (h.id === captain && (night || roll(h, `ronda${Math.floor(minute / 20)}`) % 2)) { put(h, plan.find(h, ['guard'], 0, 'patio'), { doing: 'guarda', pose: 'guarda', mood: 'determinado' }); continue; }
    if (night && roll(h, `noite${Math.floor(minute / 720)}`) % 100 < NIGHT.asleep) { sleep(h); continue; }
    // cada um troca de rotina a cada cinco minutos, e nem todos juntos
    const turn = Math.floor((minute + (roll(h, 'ritmo') % 5)) / 5);
    const r = roll(h, `rotina${turn}`);
    const mood = moodOf(h);
    const friend = free.find((o) => o.id !== h.id && !out.has(o.id) && o.id !== captain && arePartners(state, h.id, o.id) && !(night && roll(o, `noite${Math.floor(minute / 720)}`) % 100 < NIGHT.asleep));
    if (friend && r % 100 < 55) {
      const where = plan.find(h, ['stand', 'seat'], r >>> 8);
      if (where && plan.open(where.place, friend)) {
        const talk = { place: where.place, at: Math.min(0.88, Math.max(0.12, where.spot.at)), doing: 'conversa' as const, pose: 'conversar' as const };
        out.set(h.id, { ...talk, dx: -17, face: 1, mood: 'feliz', other: friend.id });
        out.set(friend.id, { ...talk, dx: 17, face: -1, mood: 'feliz', other: h.id });
        continue;
      }
    }
    const kind = (r >>> 4) % 10;
    const where = plan.find(h, kind < 3 ? ['seat'] : kind < 5 ? ['window', 'stand'] : ['stand', 'seat', 'window'], r >>> 8);
    const sit = where?.spot.kind === 'seat';
    if (where?.spot.kind === 'window') put(h, where, { doing: 'janela', pose: 'olhar_janela', mood });
    else if (sit && where.place === 'praca') put(h, where, { doing: 'assistindo', pose: 'sentar_banco', mood });
    else if (sit) put(h, where, { doing: 'sentado', pose: kind % 2 ? 'beber' : 'sentar_banco', mood });
    else put(h, where, kind === 5 || kind === 6 ? { doing: 'alongando', pose: 'alongar', mood } : { doing: 'ocioso', pose: kind === 7 ? 'bocejar' : kind === 8 ? 'cocar_cabeca' : 'parado', mood });
  }

  // rivais à toa no mesmo andar largam o que faziam e se encaram de longe
  for (const h of free) {
    const a = out.get(h.id)!;
    if (a.doing === 'dormindo' || a.doing === 'guarda' || a.doing === 'conversa' || a.other) continue;
    const foe = free.find((o) => {
      const b = out.get(o.id)!;
      return o.id !== h.id && b.doing !== 'dormindo' && placeFloor(state, a.place) === placeFloor(state, b.place) && bandOf(rivalryOf(state, h.id, o.id));
    });
    if (!foe) continue;
    const b = out.get(foe.id)!;
    const side = a.place === b.place ? (b.at > a.at || (b.at === a.at && foe.id > h.id) ? 1 : -1) : a.place === 'patio' ? 1 : b.place === 'patio' ? -1 : slot(state, b.place) > slot(state, a.place) ? 1 : -1;
    Object.assign(a, { doing: 'encarando', pose: SEATED.includes(a.pose) ? 'parado' : a.pose === 'olhar_janela' ? 'parado' : a.pose, mood: 'bravo', face: side, other: foe.id });
  }
  return out;
}
const slot = (state: GameState, p: Place) => (p === 'patio' ? -1 : state.lobbyHall.rooms[p]?.slot ?? ROOMS[p].slot);

// ---------------------------------------------------------------- balões de humor

/** O que o balão mostra. O desenho de cada um está em `render/art/moods.ts`. */
export type Balloon = 'zzz' | 'suor' | 'nota' | 'raiva' | 'nuvem' | 'alerta' | 'coracao' | 'prato' | 'reticencias' | 'estrela';
/** Por quanto tempo uma vitória anima e um susto do Sistema assusta. */
const GLOW_MS = 3 * 3600_000;
const ALARM_MS = 10 * 60_000;

/** O Sistema acabou de puxar alguém: quem ficou ainda está assustado. */
export const alarmed = (state: GameState, t: number) => state.forced.lastAt !== null && t - state.forced.lastAt < ALARM_MS && state.operations.active.some((o) => o.forced);

/** Um balão por vez, o mais importante primeiro. `rose`: acabou de subir de nível ou de técnica (a cena é quem viu). */
export function balloonOf(h: Hero, life: Life, state: GameState, t: number, rose = false): Balloon | null {
  if (life.pose === 'deitar_cama' || life.doing === 'dormindo') return 'zzz';
  if (life.doing === 'panico' || alarmed(state, t)) return 'alerta';
  if (rose) return 'estrela';
  if (life.doing === 'tarefa') return 'suor';
  if (life.doing === 'comendo') return 'prato';
  if (life.doing === 'luto') return 'nuvem';
  if (life.doing === 'encarando' || (h.laborUntil ?? 0) > t) return 'raiva';
  if (life.doing === 'conversa') return 'coracao';
  if (h.sanity < 50) return 'nuvem';
  if (h.satiety < 45) return 'prato';
  if (h.energy < 30) return 'suor';
  const last = h.floorsSurvived[h.floorsSurvived.length - 1];
  if (life.doing === 'banho' || (loyaltyOf(h) >= 70 && h.satiety >= 60) || (last?.victory && t - last.at < GLOW_MS)) return 'nota';
  return life.doing === 'ocioso' ? 'reticencias' : null;
}

/** Quem voltou da Torre há pouco deixa pegadas de lama. De 1 (agora) a 0 (secaram). */
export function mudTrail(state: GameState, t: number): number {
  const last = Math.max(0, ...state.heroes.filter((h) => h.alive).map((h) => h.floorsSurvived[h.floorsSurvived.length - 1]?.at ?? 0));
  return Math.max(0, 1 - (t - last) / (40 * 60_000));
}
