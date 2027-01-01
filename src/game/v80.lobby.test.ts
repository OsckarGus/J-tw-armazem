import { describe, expect, it } from 'vitest';
import type { BuildingId, GameState, Hero } from '../types';
import { WOOD_RECIPES } from '../data/forge';
import { reducer } from '../store/reducer';
import { BattleEngine, type BattleOptions } from './battle/engine';
import { MANUAL_WORK, advanceManual, bossOf, manualError, seenUpTo, startManual } from './bestiary';
import { battleOptionsFor } from './battleOptions';
import { bootState } from './boot';
import { evolveBuilding, evolveCost, evolveError } from './buildings';
import { advanceCarpentry, cancelCarpentry, startCarpentry } from './carpentry';
import { startForgeJob } from './forge';
import { itemCount } from './inventory';
import { BUILDINGS, SECTORS, inRect, riverX, RIVER_HALF } from './islandMap';
import { mournLobby } from './lobby';
import { SESSION_BONUS, startSession } from './maze';
import { boatIsIn, merchantOffers } from './merchant';
import { REFLEX_PERFECT, ReflexRun, TRAPS } from './minigames/reflex';
import { startOperation } from './operations/operations';
import { perceptionOf } from './perception';
import { mulberry32 } from './rng';
import { generateHero } from './heroes';
import { LOBBY_TIME_SCALE, advanceTime, assignTask, buildingLevel, lobbyToReal, taskError } from './simulation';
import { SQUAD_SIZE, toggleSquad } from './squad';
import { createInitialState, normalizeState } from './state';
import { dreadOf, enterFloor, floorConfig, resolveExpedition, startExpedition } from './tower';

const NOW = new Date(2026, 5, 10, 12).getTime();
const HOUR = 3600_000;
const PERFECT = Array(3).fill({ hit: true, perfect: true });

const hero = (i: number, over: Partial<Hero> = {}): Hero => ({ ...generateHero(mulberry32(40 + i), 5, new Set(), 0, 'guerreiro'), id: `h${i}`, traits: ['glutao', 'sociavel'], energy: 90, satiety: 90, ...over });
const base = (heroes: Hero[], buildings: Partial<Record<BuildingId, number>> = {}): GameState => {
  const s = createInitialState(NOW);
  return { ...s, heroes, currency: { gold: 50_000, gems: 0 }, inventory: { ...s.inventory, minerio_ferro: 200, minerio_cristal: 200, madeira: 40 }, island: { ...s.island, buildings: { ...s.island.buildings, ...buildings } } };
};
const at = (s: GameState, b: BuildingId, hours = 10) => assignTask(s, 'h0', b, hours * HOUR, NOW);

describe('E.1: tempo do Lobby', () => {
  it('1 h real com escala 3 equivale a 3 h de Lobby', () => {
    const s = at(base([hero(0), hero(1, { energy: 20 })]), 'training');
    const lobby = advanceTime(s, NOW + 3 * HOUR).state.heroes;
    const real = advanceTime(s, NOW + HOUR, 3).state.heroes;
    for (const i of [0, 1]) for (const k of ['energy', 'satiety', 'sanity'] as const) expect(real[i][k]).toBeCloseTo(lobby[i][k], 4);
    expect(real[0].stats.atk).toBeCloseTo(lobby[0].stats.atk, 6);
    expect([real[0].level, real[0].xp]).toEqual([lobby[0].level, expect.closeTo(lobby[0].xp, 4)]);
    // sem o parâmetro, nada mudou
    expect(advanceTime(s, NOW + HOUR).state.heroes[1].energy).toBeCloseTo(20 + 0.8 * 60, 4);
  });

  it('a tarefa de 2 h termina em 40 min reais, e a tela diz isso', () => {
    const s = reducer(base([hero(0)]), { type: 'ASSIGN', heroId: 'h0', building: 'training', ms: 2 * HOUR })!;
    const t = s.heroes[0].task!;
    expect(t.endsAt - t.startedAt).toBe(40 * 60_000);
    expect([2 * HOUR, 8 * HOUR, 300_000].map(lobbyToReal)).toEqual(['40 min', '2 h 40 min', '1 min 40 s']);
  });

  it('o jogo aberto e o app fechado usam a mesma escala; Operações seguem o relógio', () => {
    const s = base([hero(0, { energy: 10 })]);
    expect(reducer(s, { type: 'TICK', now: NOW + 600_000 })!.heroes[0].energy).toBeCloseTo(10 + 0.8 * 10 * LOBBY_TIME_SCALE, 3);
    expect(bootState(s, NOW + 600_000).heroes[0].energy).toBeCloseTo(10 + 0.8 * 10 * LOBBY_TIME_SCALE, 3);
    const state = startOperation({ ...base([0, 1].map((i) => hero(i, { level: 40 }))), tower: { unlocked: 23, bestCleared: 22, clears: 22 } }, 'patrulha_costa', ['h0', 'h1'], NOW);
    const { endsAt } = state.operations.active[0];
    expect(bootState(state, endsAt - 60_000).operations.active).toHaveLength(1);
    expect(bootState(state, endsAt + 1).operations.active).toHaveLength(0);
  });
});

describe('E.3: prédios novos', () => {
  const NEW: BuildingId[] = ['carpentry', 'mansion', 'maze'];

  it('ausentes valem nível 0 e não recebem tarefa; a Alquimia ausente segue 1', () => {
    const s = base([hero(0)]);
    for (const b of NEW) {
      expect(buildingLevel(s, b)).toBe(0);
      expect(taskError(s, s.heroes[0], b)).toBe('Ainda não construído');
      expect(at(s, b)).toBe(s);
    }
    expect(buildingLevel(s, 'alchemy')).toBe(1);
  });

  it('a patente libera a obra, que custa o mesmo que ir ao nível 2', () => {
    const s = base([hero(0)]);
    expect(evolveCost(0)).toEqual(evolveCost(1));
    expect(NEW.map((b) => evolveError(s, b))).toEqual(['Libera na Patente E.', 'Libera na Patente D.', 'Libera na Patente C.']);
    expect(evolveBuilding(s, 'maze', [], NOW)).toBe(s);
    const c = { ...s, lobby: { ...s.lobby, rank: 'C' as const } };
    const built = evolveBuilding(c, 'maze', PERFECT, NOW);
    expect([buildingLevel(built, 'maze'), built.island.quality?.maze, built.currency.gold]).toEqual([1, 'lendaria', 49_400]);
    expect(evolveError({ ...c, lobby: { ...c.lobby, rank: 'D' } }, 'maze')).toBe('Libera na Patente C.');
  });

  it('nenhum prédio nem setor cruza outro, o rio ou os postos vizinhos', () => {
    const list = Object.entries(BUILDINGS);
    const cross = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const [i, [id, b]] of list.entries()) {
      for (const [other, o] of list.slice(i + 1)) {
        expect(cross(b.rect, o.rect), `${id} × ${other}`).toBe(false);
        for (const p of o.slots) expect(inRect(b.rect, p.x, p.y), `${id} × posto de ${other}`).toBe(false);
      }
      for (let y = b.rect.y; y <= b.rect.y + b.rect.h; y++) if (y > 104) expect(riverX(y) + RIVER_HALF < b.rect.x || riverX(y) - RIVER_HALF > b.rect.x + b.rect.w, `${id} × rio`).toBe(true);
    }
    const walls = Object.entries(SECTORS).map(([id, s]) => [id, { x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0 }] as const);
    for (const [i, [id, a]] of walls.entries()) for (const [other, b] of walls.slice(i + 1)) expect(cross(a, b), `${id} × ${other}`).toBe(false);
  });

  it('Marcenaria: sem encomenda corta Madeira; com encomenda fabrica, e a qualidade vem do minigame', () => {
    const s = at({ ...base([hero(0)], { carpentry: 1 }) }, 'carpentry');
    const cut = advanceTime(s, NOW + HOUR).state;
    expect(itemCount(cut, 'madeira')).toBe(43);
    const r = WOOD_RECIPES.find((x) => x.classes.includes('guerreiro'))!;
    const job = startCarpentry(s, r.id, 'h0', PERFECT, NOW);
    expect([itemCount(job, 'madeira'), job.carpentry.job]).toEqual([40 - r.cost.madeira!, { recipeId: r.id, progress: 0, forHeroId: 'h0', quality: 'lendaria' }]);
    expect(startCarpentry(job, r.id, null, [], NOW)).toBe(job);
    expect(itemCount(cancelCarpentry(job), 'madeira')).toBe(40 - Math.ceil(r.cost.madeira! / 2));
    const done = advanceTime(job, NOW + 2 * HOUR).state;
    expect(done.heroes[0].equipment.weapon).toMatchObject({ name: r.name, quality: 'lendaria', style: 'freixo' });
    expect(done.carpentry.job).toBeNull();
    // a Forja não faz armas de madeira, e a bancada não existe sem obra
    expect(startForgeJob(s, r.id, null, 'comum', NOW)).toBe(s);
    const none = base([hero(0)]);
    expect(startCarpentry(none, r.id, null, [], NOW)).toBe(none);
    expect(advanceCarpentry(s, 0, NOW)).toBe(s);
  });

  it('o Barco traz Madeira a partir da Patente E', () => {
    const days = Array.from({ length: 200 }, (_, i) => `2026-01-${i}`).filter(boatIsIn);
    const sells = (rank: 'F' | 'E') => days.flatMap((d) => merchantOffers(d, rank)).filter((o) => o.item === 'madeira');
    expect(sells('F')).toEqual([]);
    expect(sells('E')[0]).toMatchObject({ gold: 150 });
    expect(sells('E')[0].qty).toBeGreaterThanOrEqual(10);
  });

  it('Mansão: só titulares entram, até cinco, e descansam melhor', () => {
    let s = base(Array.from({ length: 7 }, (_, i) => hero(i, { energy: 4, sanity: 40 })), { mansion: 1 });
    expect(taskError(s, s.heroes[0], 'mansion')).toBe('Só titulares entram');
    for (const h of s.heroes) s = toggleSquad(s, h.id, NOW);
    expect(s.lobby.squad).toEqual(['h0', 'h1', 'h2', 'h3', 'h4']);
    expect(s.lobby.squad).toHaveLength(SQUAD_SIZE);
    const [in0, , , , , out] = advanceTime(at(s, 'mansion'), NOW + HOUR).state.heroes;
    expect([(in0.energy - 4) / (out.energy - 4), (in0.sanity - 40) / (out.sanity - 40)]).toEqual([expect.closeTo(1.5, 5), expect.closeTo(2, 5)]);
    expect(in0.task).not.toBeNull();
    // sair do esquadrão tira da Mansão; morrer tira do esquadrão
    expect(toggleSquad(at(s, 'mansion'), 'h0', NOW).heroes[0].task).toBeNull();
    expect(mournLobby(s, ['h1'], NOW).lobby.squad).toEqual(['h0', 'h2', 'h3', 'h4']);
  });

  it('Labirinto: metade da Agilidade do Treino e Percepção; a sessão guiada rende mais', () => {
    const s = base([hero(0)], { maze: 1 });
    const gain = (x: GameState, ms = HOUR) => {
      const h = advanceTime(x, NOW + ms).state.heroes[0];
      return [h.stats.agi - s.heroes[0].stats.agi, perceptionOf({ ...h, level: 1 }) - 5];
    };
    const [, per] = gain(at(s, 'maze'));
    const agi = (b: BuildingId) => gain(at(s, b), HOUR / 6)[0];
    expect(per).toBeCloseTo(0.03 * 60, 5);
    expect(agi('maze') / agi('training')).toBeCloseTo(0.5, 5);
    const hit = (n: number) => Array.from({ length: TRAPS }, (_, i) => ({ hit: i < n, perfect: false }));
    const boosted = startSession(at(s, 'maze'), hit(4), NOW);
    expect(boosted.maze!.until - NOW).toBe(20 * 60_000);
    expect(startSession(boosted, hit(6), NOW + 1)).toBe(boosted);
    expect(gain(boosted)[1]).toBeCloseTo(0.03 * (20 * (1 + SESSION_BONUS.pass) + 40), 5);
    expect(startSession(s, hit(3), NOW).maze!.bonus).toBe(SESSION_BONUS.plain);
    expect(startSession(s, [], NOW).maze!.bonus).toBe(SESSION_BONUS.plain);
  });

  it('Percepção: padrão da classe, mais 1 a cada 4 níveis, até 100', () => {
    const p = (heroClass: Hero['heroClass'], level: number, perception?: number) => perceptionOf({ heroClass, level, perception });
    expect([p('assassino', 1), p('arqueiro', 8), p('mago', 1), p('escudeiro', 80), p('guerreiro', 80, 95)]).toEqual([20, 17, 10, 25, 100]);
  });

  it('reflexo: mesma semente, mesmas armadilhas; movimento errado ou atraso levam o golpe', () => {
    const a = new ReflexRun(5);
    expect(a.notes).toEqual(new ReflexRun(5).notes);
    expect(a.hit(0)).toBeNull();
    const play = (delay: number, wrong = false) => {
      const r = new ReflexRun(9);
      for (let i = 0; i < 4000 && !r.done; i++) {
        r.update(1 / 120);
        const n = r.live;
        if (n && r.t - n.at >= delay) r.hit(wrong ? (n.track ? 0 : 1) : n.track);
      }
      return [r.strikes.length, r.strikes.filter((s) => s.hit).length, r.strikes.filter((s) => s.perfect).length];
    };
    expect(play(0.1)).toEqual([TRAPS, TRAPS, TRAPS]);
    expect(play(REFLEX_PERFECT + 0.1)).toEqual([TRAPS, TRAPS, 0]);
    expect(play(0.1, true)).toEqual([TRAPS, 0, 0]);
    expect(play(5)).toEqual([TRAPS, 0, 0]);
  });
});

describe('E.4: Manuais Táticos', () => {
  it('o chefe entra na lista quando a batalha começa; saves antigos recebem os já vencidos', () => {
    const s = { ...base([hero(0, { level: 40 })]), tower: { unlocked: 5, bestCleared: 4, clears: 4 } };
    const go = enterFloor(startExpedition(s, 5, ['h0'], undefined, NOW));
    expect(go.bestiary.seen).toEqual([bossOf(5)]);
    expect(seenUpTo(12)).toEqual([bossOf(5), bossOf(10)]);
    const old = { ...s, tower: { unlocked: 13, bestCleared: 12, clears: 1 } } as Partial<GameState>;
    delete old.bestiary;
    expect(normalizeState(old, NOW).bestiary).toEqual({ seen: [bossOf(5), bossOf(10)], manuals: {} });
    expect(bossOf(105)).toBe(bossOf(55));
  });

  it('escrever toma trabalho da Biblioteca, cada nível mais caro, até o 3', () => {
    const boss = bossOf(5);
    let s = base([hero(0)]);
    expect(manualError(s, boss)).toContain('enfrentou');
    s = { ...s, bestiary: { seen: [boss], manuals: {} } };
    const study = advanceTime(at(s, 'library'), NOW + HOUR).state.heroes[0].studyPoints;
    const writing = advanceTime(startManual(at(s, 'library'), boss, NOW), NOW + HOUR).state;
    expect(writing.heroes[0].studyPoints).toBeCloseTo(study / 2, 5);
    expect(writing.library.project!.progress).toBeCloseTo(study, 5);
    for (const [i, work] of MANUAL_WORK.entries()) {
      s = startManual(s, boss, NOW);
      expect(startManual(s, boss, NOW)).toBe(s);
      s = advanceManual(advanceManual(s, work - 1, NOW), 1, NOW);
      expect([s.bestiary.manuals[boss], s.library.project]).toEqual([i + 1, null]);
    }
    expect(manualError(s, boss)).toBe('Manual completo.');
    expect(battleOptionsFor(s, ['h0']).bestiary).toEqual({ [boss]: 3 });
    expect(battleOptionsFor(base([hero(0)]), ['h0'])).not.toHaveProperty('bestiary');
  });

  it('+5% de dano por nível só contra aquele chefe, e menos hesitação', () => {
    const first = (opts: BattleOptions) => {
      const e = new BattleEngine([hero(0, { level: 40 })], 5, 3, { config: { ...floorConfig(5), waves: [], scale: 1 }, ...opts });
      while (!e.boss && e.time < 30) e.update(1 / 30);
      const hp = e.boss!.hp;
      while (e.boss && e.boss.hp === hp && e.time < 60) e.update(1 / 30);
      return hp - e.boss!.hp;
    };
    const plain = first({});
    expect(first({ bestiary: { [bossOf(5)]: 2 } }) / plain).toBeCloseTo(1.1, 5);
    expect(first({ bestiary: { [bossOf(10)]: 3 } })).toBe(plain);

    const shaken = (level?: 3) => {
      const heroes = [0, 1, 2, 3].map((i) => hero(i, { level: 60 }));
      const e = new BattleEngine(heroes, 5, 3, { config: { ...floorConfig(5), waves: [], scale: 60 }, sanity: Object.fromEntries(heroes.map((h) => [h.id, 10])), ...(level ? { bestiary: { [bossOf(5)]: level } } : {}) });
      let n = 0;
      while (!e.done && e.time < 90) {
        e.update(1 / 30);
        if (e.boss) n += e.drainEvents().filter((x) => x.type === 'hesitate').length;
      }
      return n;
    };
    expect(shaken()).toBeGreaterThan(0);
    expect(shaken(3)).toBe(0);
  });

  it('encarar um Administrador custa Sanidade; o manual reduz e o Dossiê completo evita', () => {
    const s = { ...base([hero(0, { level: 80, sanity: 80 })]), tower: { unlocked: 55, bestCleared: 54, clears: 54 } };
    const after = (x: GameState) => resolveExpedition(startExpedition(x, 55, ['h0'], undefined, NOW), 'fled', [], false, NOW).heroes[0].sanity;
    const level = (n: 1 | 3) => ({ ...s, bestiary: { seen: [], manuals: { [bossOf(55)]: n } } });
    expect([after(s), after(level(1)), after(level(3))]).toEqual([74, 76, 80]);
    expect(after({ ...s, intel: { floor: 55, kind: 'completo' } })).toBe(80);
    expect(after({ ...s, intel: { floor: 55, kind: 'parcial' } })).toBe(74);
    expect([dreadOf(s, 50), dreadOf(s, 53)]).toEqual([0, 0]);
  });
});
