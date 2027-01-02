import { describe, expect, it } from 'vitest';
import { FLOOR_WORKS, MAX_FLOORS, ROOMS, SPOTS, START_FLOORS, type Place } from '../data/lobbyHall';
import { ISLAND_THEMES } from '../data/decor';
import { lobbyText } from '../data/place';
import { reducer } from '../store/reducer';
import type { GameState, Hero, IslandTheme, RoomId } from '../types';
import { generateHero } from './heroes';
import { applyHallStep, buildFloor, confirmHall, decorSpots, floorError, floorWorkError, floorY, hallPlan, normalizeHall, PLAN, roomAt, roomError, roomFloor, roomsOn, swapRoomsCost, toggleBath } from './lobbyHall';
import { mulberry32 } from './rng';
import { advanceTime, orderError, taskError } from './simulation';
import { createInitialState, normalizeState } from './state';

const NOW = new Date(2026, 5, 10, 12).getTime();
const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(i + 1), 1, new Set(), NOW, 'guerreiro'), id: `h${i}`, rarity: 1, energy: 90, satiety: 90, sanity: 80, floorsSurvived: [], ...over }) as Hero;
const base = (heroes: Hero[] = [hero(0)], over: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), lastTick: NOW, heroes, currency: { gold: 99_999, gems: 0 }, inventory: { ...createInitialState(NOW).inventory, madeira: 200, minerio_ferro: 200, minerio_cristal: 200, minerio_mitico: 20 }, ...over });
const cleared = (s: GameState, n: number): GameState => ({ ...s, tower: { ...s.tower, bestCleared: n } });
const floors = (s: GameState, n: number): GameState => ({ ...s, lobbyHall: { ...s.lobbyHall, floors: n } });
const won = (n: number) => Array.from({ length: n }, (_, i) => ({ floor: i + 1, at: NOW, victory: true })) as Hero['floorsSurvived'];

describe('D: o prédio do Lobby', () => {
  it('começa com 2 andares e cada obra pede o marco da Torre e cobra o preço', () => {
    let s = base();
    expect(s.lobbyHall.floors).toBe(START_FLOORS);
    for (const n of [3, 4, 5]) {
      const { tower, cost } = FLOOR_WORKS[n];
      expect(tower).toBe({ 3: 20, 4: 50, 5: 80 }[n]);
      const early = cleared(s, tower - 1);
      expect(floorWorkError(early)).toContain(`Andar ${tower}`);
      expect(buildFloor(early, NOW)).toBe(early);
      const ready = cleared(s, tower);
      expect(floorWorkError({ ...ready, currency: { ...ready.currency, gold: cost.gold - 1 } })).toMatch(/Ouro/);
      const done = reducer(ready, { type: 'LOBBY_FLOOR' })!;
      expect(done.lobbyHall.floors).toBe(n);
      expect(ready.currency.gold - done.currency.gold).toBe(cost.gold);
      expect(ready.inventory.madeira! - done.inventory.madeira!).toBe(cost.madeira);
      // a Mansão sobe junto com o prédio
      expect(roomFloor(done, 'mansion')).toBe(n);
      s = { ...done, currency: { gold: 99_999, gems: 0 } };
    }
    expect(floorWorkError(cleared(s, 100))).toMatch(/altura máxima/);
  });

  it('migração: o save ganha de graça os andares que a Torre já liberou, no mínimo 2', () => {
    for (const [best, n] of [[0, 2], [19, 2], [20, 3], [49, 3], [50, 4], [80, 5], [100, 5]]) {
      const { lobbyHall: _new, ...old } = cleared(base(), best);
      const s = normalizeState({ ...old, version: 10 });
      expect(s.lobbyHall).toEqual({ floors: n, rooms: {}, decor: {} });
      expect(s.currency).toEqual(old.currency);
      expect(s.inventory).toEqual(old.inventory);
    }
    // um save já na V10.0 não ganha andar sozinho, e lixo não entra
    expect(normalizeHall({ floors: 2, rooms: {}, decor: {} }, 100).floors).toBe(2);
    expect(normalizeHall({ floors: 99, rooms: { library: { floor: 4, slot: 0 } }, decor: { 'library:1': 'runa', 'library:9': 'runa', 'nada:1': 'runa' } }, 0)).toEqual({ floors: MAX_FLOORS, rooms: {}, decor: { 'library:1': 'runa' } });
  });

  it('todas as salas cabem no prédio sem sobrepor, com 2 a 5 andares, em qualquer ordem e tema', () => {
    for (let n = START_FLOORS; n <= MAX_FLOORS; n++) for (const theme of Object.keys(ISLAND_THEMES) as IslandTheme[]) {
      let s = floors(base(), n);
      s = applyHallStep(applyHallStep(s, { kind: 'theme', theme }), { kind: 'swap', a: 'armazem', b: 'training' });
      const p = hallPlan(s);
      const must = (Object.keys(ROOMS) as RoomId[]).filter((r) => ROOMS[r].building || ['armazem', 'banhos', 'praca', 'capela'].includes(r));
      expect(p.rooms.map((r) => r.room)).toEqual(expect.arrayContaining(must));
      for (let f = -1; f <= n; f++) expect(roomsOn(s, f).length).toBeGreaterThan(0);
      p.rooms.forEach((a, i) => {
        expect([a.x >= PLAN.stairs, a.x + a.w <= PLAN.width + 0.01, a.y >= p.building.y, a.y + a.h <= p.building.y + p.building.h]).toEqual([true, true, true, true]);
        expect(a.w).toBeGreaterThan(150);
        expect(roomAt(p, a.x + a.w / 2, a.y + a.h / 2)).toBe(a.room);
        for (const b of p.rooms.slice(i + 1)) expect(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      });
      expect(p.yard.x + p.yard.w).toBeLessThanOrEqual(p.building.x);
    }
    expect(floorY(1)).toBeLessThan(floorY(0));
    for (const list of Object.values(SPOTS)) for (const q of list) expect(q.at > 0 && q.at < 1).toBe(true);
    for (const r of Object.keys(ROOMS) as Place[]) expect(SPOTS[r].length).toBeGreaterThan(0);
  });

  it('hierarquia: térreo e subsolo de todos; 1º andar 3★ ou 5 andares; do 2º para cima 4★, Capitão ou titular; Mansão só titular', () => {
    const s = floors(base([hero(0), hero(1, { rarity: 3 }), hero(2, { rarity: 4 }), hero(3, { floorsSurvived: won(5) }), hero(4), hero(5)]), 3);
    const t: GameState = { ...s, island: { ...s.island, buildings: { ...s.island.buildings, mansion: 1, maze: 1 } }, lobby: { ...s.lobby, squad: ['h4'], captain: { ...s.lobby.captain, heroId: 'h5' } } };
    const [low, three, four, veteran, squad, captain] = t.heroes;
    for (const h of t.heroes) for (const f of [-1, 0]) expect(floorError(t, h, f)).toBeNull();
    expect(floorError(t, low, 1)).toBe('Só heróis de 3★ ou mais sobem ao 1º andar');
    for (const h of [three, four, veteran, squad, captain]) expect(floorError(t, h, 1)).toBeNull();
    for (const f of [2, 3]) {
      for (const h of [low, three, veteran]) expect(floorError(t, h, f)).toBe(`Só heróis de 4★ ou mais sobem ao ${f}º andar`);
      for (const h of [four, squad, captain]) expect(floorError(t, h, f)).toBeNull();
    }
    for (const h of [low, three, four, veteran, captain]) expect(roomError(t, h, 'mansion')).toBe('Só titulares entram');
    expect(roomError(t, squad, 'mansion')).toBeNull();
    // a ordem nova passa por aqui
    expect(orderError(t, low, 'library')).toMatch(/1º andar/);
    expect(orderError(t, low, 'kitchen')).toBeNull();
    expect(reducer(t, { type: 'ASSIGN', heroId: 'h0', building: 'library', ms: 1000 })).toBe(t);
    expect(reducer(t, { type: 'ASSIGN', heroId: 'h1', building: 'library', ms: 1000 })!.heroes[1].task?.building).toBe('library');
  });

  it('tarefa de antes da hierarquia continua até o fim', () => {
    const task = { building: 'library' as const, startedAt: NOW, endsAt: NOW + 3600_000, processedUntil: NOW };
    const s = normalizeState({ ...base([hero(0, { task })]), version: 10 });
    expect(orderError(s, s.heroes[0], 'library')).not.toBeNull();
    expect(taskError(s, s.heroes[0], 'library')).toBeNull();
    const half = advanceTime(s, NOW + 1800_000).state;
    expect(half.heroes[0].task?.building).toBe('library');
    expect(half.heroes[0].stats.int).toBeGreaterThan(s.heroes[0].stats.int);
    expect(advanceTime(s, NOW + 3700_000).state.heroes[0].task).toBeNull();
  });

  it('Banhos: recuperam Sanidade 1,5× e acabam com tarefa ou Sanidade cheia', () => {
    const s = base([hero(0, { rarity: 3, sanity: 40 }), hero(1, { rarity: 3, sanity: 40 }), hero(2, { sanity: 40 })]);
    const t = toggleBath(s, 'h0', NOW);
    expect(toggleBath(t, 'h2', NOW)).toBe(t);
    const after = advanceTime(t, NOW + 4 * 3600_000).state;
    const [wet, dry] = after.heroes;
    expect((wet.sanity - 40) / (dry.sanity - 40)).toBeCloseTo(1.5);
    expect(wet.bathing).toBe(true);
    expect(advanceTime(toggleBath(base([hero(0, { rarity: 3, sanity: 99 })]), 'h0', NOW), NOW + 8 * 3600_000).state.heroes[0].bathing).toBe(false);
    const work = reducer(t, { type: 'ASSIGN', heroId: 'h0', building: 'kitchen', ms: 3600_000 })!;
    expect(advanceTime({ ...work, lastTick: NOW }, NOW + 60_000).state.heroes[0].bathing).toBe(false);
    expect(toggleBath(t, 'h0', NOW).heroes[0].bathing).toBe(false);
  });

  it('personalizar: troca salas só no mesmo andar, enfeites com preço e Patente, tudo ou nada', () => {
    const s = base();
    expect(applyHallStep(s, { kind: 'swap', a: 'library', b: 'kitchen' })).toBe(s);
    const cost = swapRoomsCost(s, 'armazem', 'kitchen');
    const swapped = confirmHall(s, [{ kind: 'swap', a: 'armazem', b: 'kitchen' }]);
    expect(roomsOn(swapped, 0)).toEqual(['training', 'armazem', 'forge', 'carpentry', 'kitchen']);
    expect(s.currency.gold - swapped.currency.gold).toBe(cost);
    expect(confirmHall(swapped, [{ kind: 'swap', a: 'armazem', b: 'kitchen' }]).lobbyHall.rooms).toEqual({});
    const spot = decorSpots(s)[0];
    expect(confirmHall(s, [{ kind: 'decor', spot, id: 'caixotes' }, { kind: 'decor', spot: 'library:1', id: 'runa' }])).toBe(s);
    const put = confirmHall(s, [{ kind: 'decor', spot, id: 'caixotes' }]);
    expect([put.lobbyHall.decor[spot], put.currency.gold]).toEqual(['caixotes', s.currency.gold - 80]);
    expect(confirmHall(put, [{ kind: 'sell', spot }]).currency.gold).toBe(s.currency.gold - 40);
    // os lotes e enfeites da V9 ficam guardados, sem uso
    expect(put.islandStyle).toEqual(s.islandStyle);
  });

  it('textos gravados com "Ilha" viram "Lobby" só na tela', () => {
    expect(lobbyText('O grupo deixou a ilha. Missão: Ronda.')).toBe('O grupo deixou o Lobby. Missão: Ronda.');
    expect(lobbyText('A Ilha subiu para a Patente C!')).toBe('O Lobby subiu para a Patente C!');
    expect(lobbyText('Só na Ilha.')).toBe('Só no Lobby.');
    expect(lobbyText('Esta aqui é a sua Ilha; aquele')).toBe('Este aqui é o seu Lobby; aquele');
    expect(lobbyText('Racionamento: a ilha comeu 2 Rações.')).toBe('Racionamento: o Lobby comeu 2 Rações.');
    expect(lobbyText('Nada a trocar.')).toBe('Nada a trocar.');
  });
});
