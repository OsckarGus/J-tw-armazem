import { describe, expect, it } from 'vitest';
import type { DoctrineId, GameState, Hero, HeroClass, InvestigationRun, Rarity, SectorChoice } from '../types';
import { FLOOR_MODES, MODE_INFO, floorKind, floorMode } from '../data/floorModes';
import { BattleEngine, simulateBattle, type BattleOptions } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bootState } from './boot';
import { INTEL, alertRange, investigate, sectorsOf, startInvestigation } from './tactics/investigation';
import { endInvestigation, enterFloor, floorRewards, floorThreat, resolveExpedition, startExpedition } from './tower';
import { FLOOR_LORE } from './towerLore';
import { gainHeroXp, generateHero } from './heroes';
import { promoteLabel } from './promotion';
import { mulberry32 } from './rng';
import { createInitialState, normalizeState } from './state';
import { QUESTIONS } from '../data/questions';
import { TUTORIAL_STEPS } from '../data/tutorial';
import { reducer, type Action } from '../store/reducer';
import { startTutorial, veteranTutorial } from './tutorial';

const NOW = Date.UTC(2026, 9, 10, 12);
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];

/** Um herói de cada classe, com traços neutros e Rank D. */
export const party = (n: number, level: number, rarity: Rarity): Hero[] => Array.from({ length: n }, (_, i) => {
  const h = generateHero(mulberry32(900 + i), rarity, new Set(), NOW, CLASSES[i % 5]);
  return { ...gainHeroXp({ ...h, id: `h${i}`, potential: 'D', traits: ['glutao', 'sociavel'], levelCap: level }, 1e9).hero, levelCap: Math.max(h.levelCap, level), energy: 100, satiety: 100 };
});
export const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, ...extra });

const ESCORT_V7 = ['victory 37.53 0', 'victory 36.67 0', 'victory 37.53 0', 'victory 53.97 3', 'victory 51.90 2', 'victory 52.47 2'];

describe('A: coerência', () => {
  it('na Escolta anda um Sobrevivente Ferido, com os mesmos números de antes', () => {
    const team = party(5, 20, 3);
    const e = new BattleEngine(team, 7, 2, { mode: 'escolta' });
    expect(e.ally).toMatchObject({ name: 'Sobrevivente Ferido', atk: 0 });
    expect(e.ally!.maxHp).toBeCloseTo((e.heroes.reduce((n, h) => n + h.maxHp, 0) / 5) * 0.6);
    // gravado no código da V7
    const runs = [7, 17].flatMap((f) => [1, 2, 3].map((s) => simulateBattle(team, f, s, { mode: 'escolta' }))).map((r) => `${r.phase} ${r.time.toFixed(2)} ${r.deadIds.length}`);
    expect(runs).toEqual(ESCORT_V7);
  });

  it('nenhum texto da Torre oferece troca', () => {
    const texts = [...Object.values(MODE_INFO).flatMap((m) => [m.name, m.desc]), ...FLOOR_LORE.map((l) => JSON.stringify(l)), ...Object.keys(FLOOR_MODES).map((f) => floorThreat(Number(f)))];
    for (const t of texts) expect(t).not.toMatch(/negoci|comprar|vender|\bloja\b|mercador ferido/i);
  });

  it('a frase de promoção usa o nível da estrela, não o teto antigo', () => {
    const h: Hero = { ...party(1, 32, 4)[0], rarity: 4, potential: 'B', levelCap: 60 };
    expect(promoteLabel(h)).toBe('Promove a partir do Nv.46');
    expect(promoteLabel({ ...h, level: 52 })).toBe('Pronto para promover (Nv.52/60)');
    expect(promoteLabel({ ...h, rarity: 7 })).toBe('No topo');
  });
});

describe('B: tutorial da Isel', () => {
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, 3]));
  const act = (s: GameState, a: Action) => reducer(s, a)!;
  const step = (s: GameState) => s.tutorial.step;
  const tick = (s: GameState) => act(s, { type: 'TICK', now: s.lastTick });

  it('save novo: o diagnóstico abre o tutorial e cada condição avança um passo só', () => {
    const [h] = party(1, 5, 2);
    let s = act(createInitialState(), { type: 'DIAGNOSE', answers });
    expect(s.tutorial).toEqual({ active: true, step: 'lobby', done: false, replay: false });
    expect(step(tick(s))).toBe('lobby');
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    expect(step(s)).toBe('invocacao');
    // sem invocar, o botão não avança
    expect(step(act(s, { type: 'TUTORIAL', step: 'next' }))).toBe('invocacao');
    s = act(s, { type: 'SUMMON', source: 'gold', hero: h });
    expect(step(s)).toBe('treino');
    expect(step(tick(s))).toBe('treino');
    s = act(s, { type: 'ASSIGN', heroId: h.id, building: 'training', ms: 60_000 });
    expect(step(s)).toBe('cozinha');
    s = act(act(s, { type: 'CANCEL_TASK', heroId: h.id }), { type: 'ASSIGN', heroId: h.id, building: 'kitchen', ms: 60_000 });
    expect(step(s)).toBe('grade');
    expect(step(tick(s))).toBe('grade');
    s = act(s, { type: 'TUTORIAL', step: 'grid' });
    expect(step(s)).toBe('andar1');
    s = act(act(s, { type: 'CANCEL_TASK', heroId: h.id }), { type: 'START_EXPEDITION', floor: 1, heroIds: [h.id] });
    expect(step(s)).toBe('fim');
    const gems = s.currency.gems;
    s = act(s, { type: 'TUTORIAL', step: 'next' });
    expect([s.tutorial.active, s.tutorial.done, s.currency.gems]).toEqual([false, true, gems + 10]);
    expect(act(s, { type: 'TUTORIAL', step: 'next' }).currency.gems).toBe(gems + 10);
  });

  it('rever: sem condição e sem Gemas; pular encerra', () => {
    let s = act({ ...createInitialState(NOW), tutorial: veteranTutorial() }, { type: 'TUTORIAL', step: 'replay' });
    for (const t of TUTORIAL_STEPS) {
      expect(step(s)).toBe(t);
      s = act(s, { type: 'TUTORIAL', step: 'next' });
    }
    expect([s.tutorial.active, s.currency.gems]).toEqual([false, 0]);
    const open = startTutorial(createInitialState(NOW));
    expect(act(open, { type: 'TUTORIAL', step: 'skip' }).tutorial).toMatchObject({ active: false, done: true });
  });

  it('veterano não é interrompido', () => {
    const { tutorial: _, ...old } = { ...createInitialState(NOW), version: 8 };
    const s = normalizeState({ ...old, master: { ...old.master, diagnosedAt: NOW } }, NOW);
    expect(s.tutorial).toMatchObject({ active: false, done: true });
  });
});

describe('C: tipos de andar', () => {
  it('a tabela vale para a Torre inteira e mantém os andares especiais da V7', () => {
    const at = (p: number, c: number) => floorMode(c * 5 + p);
    for (let c = 0; c < 22; c++) {
      expect(at(1, c)).toBeUndefined();
      expect(at(2, c)).toBe(c === 0 ? undefined : c % 2 ? 'escolta' : 'cerco');
      expect(at(3, c)).toBe(c === 0 ? undefined : c % 2 ? 'cerco' : 'extracao');
      expect(at(4, c)).toBe('investigacao');
      expect(floorKind(c * 5 + 5)).toBe('chefe');
    }
    for (const f of [7, 17, 27, 37, 47]) expect(FLOOR_MODES[f]).toBe('escolta');
    for (const f of [13, 23, 33, 43]) expect(FLOOR_MODES[f]).toBe('extracao');
    for (const f of [1, 5, 10, 25, 50]) expect(FLOOR_MODES[f]).toBeUndefined();
  });

  it('Cerco: Barricada no chão é derrota com o grupo de pé, e as ondas vêm pelo relógio', () => {
    const team = party(5, 30, 4);
    const e = new BattleEngine(team, 8, 3, { mode: 'cerco' });
    expect(e.ally!.name).toBe('Barricada');
    expect(e.ally!.maxHp).toBeCloseTo((e.heroes.reduce((n, h) => n + h.maxHp, 0) / 5) * 1.5);
    while (e.waveIndex < 1 && e.time < 60) e.update(1 / 30);
    expect([e.fightT > 11.9, e.fightT < 12.2, e.camX]).toEqual([true, true, 0]);
    expect(simulateBattle(team, 8, 3, { mode: 'cerco' })).toMatchObject({ phase: 'victory', deadIds: [] });
    e.ally!.dead = true;
    e.update(1 / 30);
    expect([e.phase, e.deadHeroIds]).toEqual(['defeat', []]);
  });

  it('Emboscada: inimigos batem primeiro e mais forte, sem recuo no começo', () => {
    const team = party(3, 14, 3);
    const open = (ambush: boolean) => {
      const e = new BattleEngine(team, 9, 5, ambush ? { ambush } : {});
      while (e.phase === 'advance') e.update(1 / 30);
      return e;
    };
    const [a, b] = [open(true), open(false)];
    expect(a.enemies[0].atk).toBeCloseTo(b.enemies[0].atk * 1.25);
    expect(Math.max(...a.enemies.map((u) => u.cd))).toBeLessThanOrEqual(0);
    a.flee();
    b.flee();
    expect([a.phase, b.phase]).toEqual(['fight', 'fled']);
    a.time = 11;
    a.flee();
    expect(a.phase).toBe('fled');
    expect(simulateBattle(team, 9, 5, { ambush: false })).toEqual(simulateBattle(team, 9, 5));
  });

  it('Dossiê: chefe com menos vida e mais dano contra ele; sem a opção, nada muda', () => {
    const team = party(5, 30, 4);
    const boss = (o: BattleOptions) => {
      const e = new BattleEngine(team, 10, 4, o);
      while (!e.boss && !e.done) e.update(1 / 30);
      return e;
    };
    const [plain, full] = [boss({}), boss({ intel: INTEL.completo })];
    expect(full.boss!.maxHp).toBeCloseTo(plain.boss!.maxHp * 0.8);
    expect(full.heroes.filter((h) => !h.dead).every((h) => h.cd <= 0)).toBe(true);
  });
});

describe('C: Investigação', () => {
  const team = () => party(4, 20, 4);
  const play = (run: InvestigationRun, pick: (s: string) => SectorChoice) => {
    let r = run;
    while (!r.done) r = investigate(r, pick(r.sectors[r.steps.length]));
    return r;
  };
  const greedy = (s: string): SectorChoice => (s === 'arquivo' ? 'investigar' : s === 'armadilha' ? 'desarmar' : 'esgueirar');
  const on = (floor: number, extra: Partial<GameState> = {}) => withHeroes(team(), { tower: { unlocked: floor, bestCleared: floor - 1, clears: 0 }, ...extra });

  it('é determinística e todo mapa tem 2 arquivos, armadilha e sentinela', () => {
    expect(play(startInvestigation(team(), 9, 42), greedy)).toEqual(play(startInvestigation(team(), 9, 42), greedy));
    for (let f = 4; f < 110; f += 5) {
      const s = sectorsOf(f);
      expect(s).toHaveLength(6);
      expect(s.filter((x) => x === 'arquivo').length).toBeGreaterThanOrEqual(2);
      expect(s).toContain('armadilha');
      expect(s).toContain('sentinela');
    }
  });

  it('doutrina, berserker e grupo grande mudam o Alerta', () => {
    const run = (heroes: Hero[], d?: DoctrineId) => alertRange(startInvestigation(heroes, 9, 1, d), 'avancar', true)[0];
    const trio = party(3, 20, 4);
    expect([run(trio), run(trio, 'emboscada'), run(trio, 'falange'), run(trio, 'pinca')]).toEqual([15, 12, 18, 15]);
    expect(run(party(5, 20, 4))).toBe(19);
    expect(run(trio.map((h, i) => (i ? h : { ...h, traits: ['berserker', 'sociavel'] as Hero['traits'] })))).toBe(20);
    // correr por todos os setores sempre termina em alarme
    expect(play(startInvestigation(trio, 9, 1), () => 'avancar')).toMatchObject({ detected: true, alert: 100 });
  });

  it('passar limpo vence o andar sem luta, guarda o Dossiê e ele é gasto no chefe', () => {
    let s = enterFloor(startExpedition(on(9), 9, ['h0', 'h1', 'h2', 'h3'], undefined, NOW));
    expect(s.expedition!.phase).toBe('investigacao');
    const clean: InvestigationRun = { ...s.expedition!.investigation!, done: true, clues: 2, traps: 1, alert: 60 };
    s = { ...s, expedition: { ...s.expedition!, investigation: clean } };
    const end = endInvestigation(s, false, NOW);
    expect(end.tower).toMatchObject({ unlocked: 10, bestCleared: 9 });
    expect(end.codex.entries[9]).toBeDefined();
    expect(end.heroes.every((h) => h.alive)).toBe(true);
    expect(end.intel).toEqual({ floor: 10, kind: 'completo' });
    expect(end.lastResult!.rewards.gold).toBe(Math.round(floorRewards(9, true, s.settings.difficulty).gold * 0.8));
    const fresh = { ...end, heroes: end.heroes.map((h) => ({ ...h, energy: 100 })) };
    const fight = startExpedition(fresh, 10, ['h0'], undefined, NOW);
    expect([fight.intel, fight.expedition!.intel]).toEqual([null, 'completo']);
    expect(battleOptionsFor(fight, ['h0']).intel).toEqual(INTEL.completo);
    // outro andar não gasta
    expect(startExpedition(fresh, 1, ['h0'], undefined, NOW).intel).toEqual(end.intel);
  });

  it('Alerta 100 ou desistência viram emboscada; vencer a luta não rende Dossiê', () => {
    const s = enterFloor(startExpedition(on(9), 9, ['h0', 'h1', 'h2', 'h3'], undefined, NOW));
    const caught = endInvestigation(s, false, NOW);
    expect(caught.expedition).toMatchObject({ phase: 'battle', ambush: true });
    expect(battleOptionsFor(caught, ['h0']).ambush).toBe(true);
    const won = resolveExpedition(caught, 'victory', [], false, NOW);
    expect([won.intel, won.tower.bestCleared]).toEqual([null, 9]);
  });

  it('fechar o app no meio do mapa resolve a emboscada ao voltar', () => {
    const s = { ...enterFloor(startExpedition(on(4), 4, ['h0', 'h1', 'h2', 'h3'], undefined, NOW)), master: { ...createInitialState(NOW).master, diagnosedAt: NOW, weaknesses: ['foco', 'coragem'] as GameState['master']['weaknesses'] } };
    const back = bootState(JSON.parse(JSON.stringify(s)), NOW + 1000);
    expect(back.expedition).toBeNull();
    expect([back.lastResult!.auto, back.lastResult!.floor, back.lastResult!.intel]).toEqual([true, 4, undefined]);
  });
});
