import { describe, expect, it } from 'vitest';
import { BALLOONS } from '../render/art/moods';
import { SLEEPING, poseOf } from '../render/art/doll/poses';
import type { GameState, Hero, RoomId } from '../types';
import { bondKey } from './bonds';
import { generateHero } from './heroes';
import { alarmed, balloonOf, isNight, lifeOf, livesOf, mudTrail, placeFloor, type Life } from './lobbyLife';
import { floorError } from './lobbyHall';
import { mulberry32 } from './rng';
import { createInitialState } from './state';

const at = (h: number, m = 0) => new Date(2026, 5, 10, h, m).getTime();
const NOON = at(12);
const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(i + 1), 4, new Set(), NOON, 'guerreiro'), id: `h${i}`, rarity: 4, energy: 90, satiety: 90, sanity: 80, loyalty: 50, floorsSurvived: [], marks: [], ...over }) as Hero;
const many = (n: number, over: Partial<Hero> = {}) => Array.from({ length: n }, (_, i) => hero(i, over));
const world = (heroes: Hero[], over: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOON), heroes, ...over });
const task = (building: NonNullable<Hero['task']>['building']) => ({ building, startedAt: NOON, endsAt: NOON + 9e6, processedUntil: NOON });
const mourn = { kind: 'luto' as const, from: 'X', until: NOON + 9e6, at: NOON };
const now = (h: Hero, over: Partial<GameState> = {}, t = NOON) => { const s = world([h], over); return { s, life: lifeOf(h, s, t)! }; };

describe('E: o que cada um faz no Lobby', () => {
  it('a ordem de prioridade: tarefa, sono, fome, luto, pânico e só então a rotina', () => {
    const all = { energy: 5, satiety: 5, sanity: 5, marks: [mourn] };
    expect(now(hero(0, { ...all, task: task('kitchen') })).life).toMatchObject({ doing: 'tarefa', place: 'kitchen', pose: 'mexer_panela' });
    expect(now(hero(0, all)).life.doing).toBe('dormindo');
    expect(now(hero(0, { ...all, energy: 50 })).life).toMatchObject({ doing: 'comendo', place: 'kitchen', pose: 'comer' });
    expect(now(hero(0, { ...all, energy: 50, satiety: 50 })).life).toMatchObject({ doing: 'luto', place: 'capela', pose: 'ajoelhar' });
    expect(now(hero(0, { sanity: 5 })).life).toMatchObject({ doing: 'panico', mood: 'panico' });
    expect(['conversa', 'sentado', 'janela', 'alongando', 'ocioso', 'assistindo']).toContain(now(hero(0)).life.doing);
    // cada ofício na sua sala
    for (const [b, pose] of [['training', 'treinar'], ['library', 'estudar'], ['forge', 'martelar'], ['alchemy', 'mexer_caldeirao'], ['carpentry', 'serrar'], ['maze', 'correr']] as const) expect(now(hero(0, { task: task(b) })).life).toMatchObject({ place: b, pose });
    expect(now(hero(0, { bathing: true })).life).toMatchObject({ place: 'banhos', doing: 'banho' });
  });

  it('dormir é de olhos fechados, deitado ou encostado, e o titular dorme na Mansão', () => {
    const heroes = many(40, { energy: 5 });
    const s = world(heroes, { lobby: { ...createInitialState(NOON).lobby, squad: ['h0', 'h1'] } });
    const built = { ...s, island: { ...s.island, buildings: { ...s.island.buildings, mansion: 1 } } };
    for (const l of livesOf(built, NOON).values()) {
      expect(l.doing).toBe('dormindo');
      expect(SLEEPING).toContain(l.pose);
      expect(poseOf(l.pose, { t: 1 }).eyes).toBe('fechados');
    }
    for (const id of [0, 1]) expect(lifeOf(heroes[id], built, NOON)).toMatchObject({ place: 'mansion', pose: 'deitar_cama' });
    expect(lifeOf(heroes[0], s, NOON)!.place).not.toBe('mansion');
  });

  it('o mesmo estado no mesmo minuto dá o mesmo Lobby, sem gravar nada', () => {
    const s = world(many(20));
    const copy = JSON.parse(JSON.stringify(s)) as GameState;
    expect([...livesOf(s, NOON)]).toEqual([...livesOf(copy, NOON + 30_000)]);
    expect(s).toEqual(copy);
    const days = Array.from({ length: 12 }, (_, i) => JSON.stringify([...livesOf({ ...s, heroes: [...s.heroes] }, NOON + i * 5 * 60_000)]));
    expect(new Set(days).size).toBeGreaterThan(3);
  });

  it('à noite a maioria dorme, e o Capitão guarda o portão acordado', () => {
    const s = world(many(60), { lobby: { ...createInitialState(NOON).lobby, captain: { heroId: 'h7', wins: 3, proven: true } } });
    const asleep = (t: number) => [...livesOf({ ...s, heroes: [...s.heroes] }, t).values()].filter((l) => l.doing === 'dormindo').length;
    expect([isNight(at(23)), isNight(at(3)), isNight(NOON)]).toEqual([true, true, false]);
    for (const t of [at(23), at(3)]) expect(asleep(t)).toBeGreaterThan(36);
    expect(asleep(NOON)).toBe(0);
    for (const t of [at(23), at(2), at(5, 30)]) expect(livesOf({ ...s, heroes: [...s.heroes] }, t).get('h7')).toMatchObject({ doing: 'guarda', place: 'patio' });
  });

  it('ninguém passeia num andar proibido nem divide o mesmo ponto', () => {
    const s = world([...many(8, { rarity: 1 }), ...many(8).map((h, i) => ({ ...h, id: `k${i}`, rarity: 3 as const }))]);
    for (let i = 0; i < 24; i++) {
      const lives = livesOf({ ...s, heroes: [...s.heroes] }, at(8, i * 7));
      const seen = new Set<string>();
      for (const h of s.heroes) {
        const l = lives.get(h.id)!;
        expect(floorError(s, h, placeFloor(s, l.place))).toBeNull();
        const k = `${l.place}:${l.at}:${l.dx}`;
        expect(seen.has(k)).toBe(false);
        seen.add(k);
      }
    }
  });

  it('Parceiros conversam frente a frente; rivais no mesmo andar se encaram e não sentam juntos', () => {
    const pair = many(2);
    const friends = world(pair, { bonds: { [bondKey('h0', 'h1')]: 9999 } });
    const rivals = world(pair, { rivalries: { [bondKey('h0', 'h1')]: 90 } });
    let talks = 0;
    let stares = 0;
    for (let i = 0; i < 60; i++) {
      const t = at(8, i * 5);
      const [a, b] = pair.map((h) => lifeOf(h, { ...friends, heroes: [...friends.heroes] } as GameState, t) as Life);
      if (a.doing === 'conversa') { talks++; expect([b.doing, a.place, a.other, a.face, b.face]).toEqual(['conversa', b.place, 'h1', a.dx < b.dx ? 1 : -1, a.dx < b.dx ? -1 : 1]); }
      const lives = livesOf({ ...rivals, heroes: [...rivals.heroes] }, t);
      const [x, y] = [lives.get('h0')!, lives.get('h1')!];
      if (placeFloor(rivals, x.place) === placeFloor(rivals, y.place)) { stares++; for (const l of [x, y]) expect(l).toMatchObject({ doing: 'encarando', mood: 'bravo' }); expect([x.pose, y.pose].filter((p) => p.startsWith('sentar'))).toEqual([]); }
      expect([x.doing, y.doing]).not.toContain('conversa');
    }
    expect(talks).toBeGreaterThan(10);
    expect(stares).toBeGreaterThan(5);
  });
});

describe('E: balões de humor', () => {
  const show = (h: Hero, over: Partial<GameState> = {}, rose = false) => { const { s, life } = now(h, over); return balloonOf(h, life, s, NOON, rose); };
  const idle = (h: Hero, doing: Life['doing'] = 'ocioso') => balloonOf(h, { place: 'patio' as RoomId | 'patio', at: 0.5, dx: 0, face: 1, doing, pose: 'parado', mood: 'normal' }, world([h]), NOON);

  it('um balão para cada situação', () => {
    expect(show(hero(0, { energy: 5 }))).toBe('zzz');
    expect(show(hero(0, { task: task('forge') }))).toBe('suor');
    expect(idle(hero(0, { energy: 25 }))).toBe('suor');
    expect(show(hero(0, { satiety: 10 }))).toBe('prato');
    expect(show(hero(0, { marks: [mourn] }))).toBe('nuvem');
    expect(idle(hero(0, { sanity: 40 }))).toBe('nuvem');
    expect(show(hero(0, { sanity: 10 }))).toBe('alerta');
    expect(idle(hero(0), 'encarando')).toBe('raiva');
    expect(idle(hero(0, { laborUntil: NOON + 1 }))).toBe('raiva');
    expect(idle(hero(0), 'conversa')).toBe('coracao');
    expect(idle(hero(0, { loyalty: 90 }))).toBe('nota');
    expect(idle(hero(0, { floorsSurvived: [{ floor: 3, at: NOON - 60_000, victory: true }] }))).toBe('nota');
    expect(idle(hero(0))).toBe('reticencias');
    expect(show(hero(0), {}, true)).toBe('estrela');
    expect(BALLOONS).toHaveLength(10);
  });

  it('ganha o mais importante, e a Missão Forçada assusta a casa toda por dez minutos', () => {
    expect(show(hero(0, { energy: 5, satiety: 5, sanity: 5, marks: [mourn] }), {}, true)).toBe('zzz');
    expect(show(hero(0, { task: task('kitchen'), satiety: 5, sanity: 5 }))).toBe('suor');
    expect(show(hero(0, { satiety: 5, sanity: 5, marks: [mourn] }))).toBe('prato');
    const base = world([hero(0)]);
    const rift = { ...base, forced: { lastAt: NOON - 60_000 }, operations: { ...base.operations, active: [{ id: 'f', forced: true, heroIds: ['zz'] } as unknown as GameState['operations']['active'][0]] } };
    expect(alarmed(rift, NOON)).toBe(true);
    expect(balloonOf(rift.heroes[0], lifeOf(rift.heroes[0], rift, NOON)!, rift, NOON)).toBe('alerta');
    expect(alarmed(rift, NOON + 20 * 60_000)).toBe(false);
  });

  it('a lama de quem voltou da Torre seca em 40 minutos', () => {
    const s = world([hero(0, { floorsSurvived: [{ floor: 3, at: NOON, victory: true }] })]);
    expect([mudTrail(s, NOON), mudTrail(s, NOON + 20 * 60_000), mudTrail(s, NOON + 41 * 60_000), mudTrail(world([hero(0)]), NOON)]).toEqual([1, 0.5, 0, 0]);
  });
});
