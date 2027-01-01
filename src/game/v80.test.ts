import { describe, expect, it } from 'vitest';
import type { DoctrineId, GameState, Hero, HeroClass, InvestigationRun, Rarity, SectorChoice } from '../types';
import { FLOOR_MODES, MODE_INFO, floorKind, floorMode } from '../data/floorModes';
import { BattleEngine, simulateBattle, type BattleOptions } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { bootState } from './boot';
import { INTEL, alertRange, investigate, sectorsOf, startInvestigation } from './tactics/investigation';
import { endInvestigation, enterFloor, floorConfig, floorRewards, floorScale, floorThreat, resolveExpedition, startExpedition } from './tower';
import { ALL_CHAPTERS, ALL_CONNECTIONS, FLOOR_LORE, chapterIndexOf, loreFor } from './towerLore';
import { BET_IDS, type BetId } from '../data/bets';
import { betFor, betRewards, expeditionBet } from './bets';
import { addChronicle, chronicle } from './chronicle';
import { infiniteOpen, recordInfinite } from './infinite';
import { bossAct } from './battle/bossAi';
import { gainHeroXp, generateHero } from './heroes';
import { promoteLabel } from './promotion';
import { hashString, mulberry32 } from './rng';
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

  it('a primeira subida do tutorial não mata: quem cai volta exausto e fora do Memorial', () => {
    const [h] = party(1, 1, 1);
    let s = act(createInitialState(NOW), { type: 'DIAGNOSE', answers });
    s = { ...s, heroes: [h], tutorial: { ...s.tutorial, step: 'andar1' } };
    s = act(s, { type: 'START_EXPEDITION', floor: 1, heroIds: [h.id] });
    expect(s.expedition!.guided).toBe(true);
    expect(step(s)).toBe('fim');
    const r = resolveExpedition(s, 'defeat', [h.id], false, NOW);
    expect(r.heroes[0]).toMatchObject({ alive: true, energy: 0 });
    expect([r.memorial.length, r.relics.length, r.lastResult!.deadIds, r.lastResult!.exhaustedIds, r.lastResult!.guided]).toEqual([0, 0, [], [h.id], true]);
    expect(r.log.some((l) => l.text.includes('A Isel puxou'))).toBe(true);
    // a segunda subida já é de verdade
    const again = startExpedition({ ...r, heroes: r.heroes.map((x) => ({ ...x, energy: 100 })) }, 1, [h.id], undefined, NOW);
    expect(again.expedition!.guided).toBeUndefined();
    expect(resolveExpedition(again, 'defeat', [h.id], false, NOW).heroes[0].alive).toBe(false);
  });

  it('sem tutorial ativo, no replay ou em outro andar, a subida não é protegida', () => {
    const [h] = party(1, 10, 2);
    const on = (t: Partial<GameState['tutorial']>, floor = 1) => startExpedition(withHeroes([h], { tutorial: { ...createInitialState(NOW).tutorial, active: true, step: 'andar1', ...t }, tower: { unlocked: 5, bestCleared: 4, clears: 4 } }), floor, [h.id], undefined, NOW).expedition!.guided;
    expect([on({}), on({ replay: true }), on({ active: false }), on({ step: 'grade' }), on({}, 2)]).toEqual([true, undefined, undefined, undefined, undefined]);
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

describe('D: andares 51 a 100', () => {
  it('1–50 são idênticos aos da V7', () => {
    const all = Array.from({ length: 50 }, (_, i) => floorConfig(i + 1));
    // Math.pow pode variar no último dígito entre versões do Node (22 × 24): compara com 12 algarismos significativos.
    const stable = JSON.stringify(all, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(12)) : v));
    expect(hashString(stable)).toBe(156560931);
    const want = [1, 2.773078757450189, 3.036521239407957, 10.818672936669536, 11.19732648945297, 18.125051054739334, 25.567174554009853];
    [1, 10, 11, 25, 26, 40, 50].forEach((f, i) => expect(floorScale(f)).toBeCloseTo(want[i], 10));
  });

  it('a curva sobe sempre e a Torre Infinita cresce 4% por andar', () => {
    for (let f = 1; f < 130; f++) expect(floorScale(f + 1)).toBeGreaterThan(floorScale(f));
    expect(floorScale(101) / floorScale(100)).toBeCloseTo(1.04);
    expect(floorScale(130) / floorScale(129)).toBeCloseTo(1.04);
  });

  it('os capítulos 11–20 se repetem depois do Andar 100', () => {
    expect([1, 50, 51, 100, 101, 125, 150, 151].map(chapterIndexOf)).toEqual([0, 9, 10, 19, 10, 14, 19, 10]);
  });

  it('todo andar tem história; todo capítulo tem chefe com IA, bioma e conexão', () => {
    for (let f = 1; f <= 100; f++) expect(loreFor(f)).toMatchObject({ floor: f, chapter: chapterIndexOf(f) });
    expect(ALL_CHAPTERS.map((c) => c.index)).toEqual(ALL_CHAPTERS.map((_, i) => i));
    expect(new Set(ALL_CHAPTERS.map((c) => c.biome)).size).toBe(20);
    for (const ch of ALL_CHAPTERS.slice(10)) {
      expect(!!loreFor(ch.floors[1])!.reveal).toBe(true);
      expect(ALL_CONNECTIONS.filter((c) => c.unlockAt === ch.floors[1])).toHaveLength(1);
      const names = skillsOf(ch.floors[1]);
      expect(names.size, ch.bossName).toBeGreaterThanOrEqual(['leviata', 'tecela'].includes(ch.boss) ? 1 : 2);
      expect(names.has('Pisão')).toBe(false);
    }
    for (const c of ALL_CONNECTIONS) for (const f of c.floors) expect(f).toBeLessThanOrEqual(c.unlockAt);
  });
});

/** Põe o grupo direto diante do chefe. */
const facing = (floor: number, team = party(5, 80, 7), opts: BattleOptions = {}) => {
  const e = new BattleEngine(team, floor, 3, { config: { ...floorConfig(floor), waves: [], scale: 12 }, ...opts });
  while (!e.boss) e.update(1 / 30);
  return e;
};
const skillsOf = (floor: number) => {
  const e = facing(floor);
  for (const u of e.enemies) u.hp = u.maxHp *= 8;
  const names = new Set<string>();
  while (!e.done && e.time < 60) {
    e.update(1 / 30);
    for (const ev of e.drainEvents()) if (ev.type === 'bossSkill') names.add(ev.name);
  }
  return names;
};
/** Roda só a IA do chefe até `skill` sair. */
const cast = (e: BattleEngine, skill: string) => {
  const u = e.boss!;
  for (let t = 0; t < 900; t++) {
    e.time += 1 / 30;
    e.drainEvents();
    bossAct(e, u, 1 / 30, true);
    for (const h of e.heroes) if (!h.dead) h.hp = Math.max(h.hp, h.maxHp * 0.5);
    if (e.events.some((x) => x.type === 'bossSkill' && x.name === skill)) return;
  }
  throw new Error(`${skill} não saiu`);
};

describe('D: mecânicas dos chefes novos', () => {
  it('Crupiê troca dois de lugar e Leviatã empurra a grade, que depois volta', () => {
    const c = facing(55);
    const before = c.heroes.map((h) => h.formX);
    cast(c, 'Embaralhar');
    const after = c.heroes.map((h) => h.formX);
    expect(after.filter((x, i) => x !== before[i])).toHaveLength(2);
    expect([...after].sort()).toEqual([...before].sort());

    const l = facing(85);
    const rows = l.heroes.map((h) => h.cell!.row);
    cast(l, 'Onda sem Margem');
    expect(l.heroes.map((h) => h.cell!.row)).toEqual(rows.map((r) => Math.min(2, r + 1)));
    l.time += 7;
    bossAct(l, l.boss!, 1 / 30, false);
    expect(l.heroes.map((h) => h.cell!.row)).toEqual(rows);
  });

  it('Vigia marca um herói para receber 50% mais dano e a Raiz prende por 3 s', () => {
    const v = facing(60);
    cast(v, 'Olhar Fixo');
    const marked = v.heroes.filter((h) => h.timers.marked > v.time);
    expect(marked).toHaveLength(1);
    const r = facing(80);
    cast(r, 'Abraço da Raiz');
    const held = r.heroes.filter((h) => h.timers.rooted > r.time);
    expect(held).toHaveLength(1);
    expect(held[0].timers.rooted - r.time).toBeCloseTo(3);
    const x = held[0].x;
    for (let i = 0; i < 30; i++) r.update(1 / 30);
    expect(Math.abs(held[0].x - x)).toBeLessThan(8);
  });

  it('Tecelã levanta cada morto uma vez, com metade da vida', () => {
    const t = facing(65);
    t.spawnSummon('goblin', 200, 130);
    const dead = t.enemies.find((e) => !e.boss)!;
    Object.assign(dead, { dead: true, hp: 0 });
    cast(t, 'Costurar Almas');
    expect([dead.dead, dead.hp]).toEqual([false, dead.maxHp * 0.5]);
    Object.assign(dead, { dead: true, hp: 0 });
    for (let i = 0; i < 600; i++) bossAct(t, t.boss!, 1 / 30, false);
    expect(dead.dead).toBe(true);
  });

  it('o 6º Mestre usa as quatro Ordens e o Juiz iguala a vida pela média', () => {
    const m = facing(70);
    for (const o of ['Ordem: Focar', 'Ordem: Postura Defensiva', 'Ordem: Avançar!', 'Ordem: Pulso de Cura']) cast(m, o);
    const j = facing(75);
    j.boss!.timers.scales = 0.01;
    j.boss!.timers.gavel = j.boss!.timers.exec = 99;
    j.heroes.forEach((h, i) => (h.hp = h.maxHp * (0.2 + i * 0.2)));
    bossAct(j, j.boss!, 1 / 30, true);
    for (const h of j.heroes) expect(h.hp / h.maxHp).toBeCloseTo(0.6);
  });

  it('Escriba escreve duas Apostas, os Gêmeos são dois e o Primeiro tem três fases', () => {
    const s = facing(90);
    cast(s, 'Contrato Duplo');
    expect(new Set(s.bets).size).toBe(2);
    const g = facing(95);
    expect(g.enemies.filter((e) => e.boss)).toHaveLength(2);
    Object.assign(g.enemies.find((e) => e.boss)!, { dead: true, hp: 0 });
    expect(g.boss!.dead).toBe(false);
    cast(g, 'Luto do Gêmeo');
    const p = facing(100);
    const u = p.boss!;
    u.hp = u.maxHp * 0.5;
    bossAct(p, u, 1 / 30, true);
    expect(u.phase).toBe(2);
    u.hp = u.maxHp * 0.2;
    bossAct(p, u, 1 / 30, true);
    expect(u.phase).toBe(3);
    cast(p, 'Nova Aposta');
    expect(p.bets).toHaveLength(1);
  });
});

describe('D: Apostas dos Administradores', () => {
  it('dependem só do andar e da semente; chefe a partir do 51 sempre tem, até o 50 nunca', () => {
    let hits = 0;
    for (let s = 1; s <= 500; s++) {
      for (const f of [1, 5, 47, 50]) expect(betFor(f, s)).toBeUndefined();
      for (const f of [55, 100, 105]) expect(BET_IDS).toContain(betFor(f, s));
      if (betFor(51, s)) hits++;
      expect(betFor(51, s)).toBe(betFor(51, s));
    }
    expect(hits / 500).toBeGreaterThan(0.34);
    expect(hits / 500).toBeLessThan(0.46);
  });

  it('Masmorra, Prova e Investigação sem luta não têm; a emboscada pode ter', () => {
    const seed = Array.from({ length: 50 }, (_, i) => i + 1).find((s) => betFor(54, s))!;
    expect(expeditionBet({ floor: 54, seed })).toBeUndefined();
    expect(expeditionBet({ floor: 54, seed, ambush: true })).toBeDefined();
    expect(expeditionBet({ floor: 55, seed, trial: { heroId: 'x', toRarity: 3 } })).toBeUndefined();
    expect(expeditionBet({ floor: 55, seed, dungeon: { id: 'minas', tier: 1 } as never })).toBeUndefined();
  });

  const team = party(5, 80, 7);
  const play = (bet?: BetId) => {
    const e = new BattleEngine(team, 51, 7, bet ? { bet } : {});
    let casts = 0;
    while (!e.done) {
      e.update(1 / 30);
      casts += e.drainEvents().filter((x) => x.type === 'cast').length;
    }
    return { casts, time: e.time };
  };

  it('cada Aposta muda o que promete, e sem a opção nada muda', () => {
    const base = play();
    expect(base.casts).toBeGreaterThan(0);
    expect(play()).toEqual(base);
    expect(play('sem_magia').casts).toBe(0);
    expect(play('gravidade').time).toBeGreaterThan(base.time * 1.2);

    const healed = (bet?: BetId) => {
      const e = facing(55, team, bet ? { bet } : {});
      e.drainEvents();
      e.heroes.forEach((h) => (h.hp = 10));
      e.order('heal');
      return e.events.reduce((n, x) => n + (x.type === 'heal' ? x.amount : 0), 0);
    };
    expect(healed('cura') / healed()).toBeCloseTo(0.5, 2);

    const fog = new BattleEngine(team, 51, 7, { bet: 'nevoa' });
    const [tank, archer] = (['escudeiro', 'arqueiro'] as const).map((c) => fog.heroes.find((h) => h.hero!.heroClass === c)!);
    expect([fog.reach(tank), fog.reach(archer)]).toEqual([tank.range, archer.range * 0.6]);

    expect(new BattleEngine(team, 51, 7, { bet: 'silencio' }).order('focus')).toBe(false);
    expect(new BattleEngine(team, 51, 7, { bet: 'cura' }).order('focus')).toBe(true);
  });

  it('vencer sob Aposta paga mais', () => {
    const base = floorRewards(55, true);
    const r = betRewards(base, 55);
    expect([r.gold, r.gems, r.items.pedra_alma, r.items.minerio_mitico]).toEqual([Math.round(base.gold * 1.5), base.gems + 47, 2, 1]);
    expect(betRewards(floorRewards(53, true), 53).items.minerio_mitico).toBeUndefined();
    const s = { ...withHeroes(party(1, 80, 7)), tower: { unlocked: 55, bestCleared: 54, clears: 54 } };
    const won = resolveExpedition(startExpedition(s, 55, ['h0'], undefined, NOW), 'victory', [], false, NOW);
    expect(won.lastResult!.bet).toBeDefined();
    expect([won.inventory.pedra_alma, won.inventory.minerio_mitico]).toEqual([2, 1]);
    expect(won.codex.entries[55].quote).toBeTruthy();
  });
});

describe('D: Torre Infinita e Crônicas', () => {
  const at = (best: number) => ({ ...withHeroes(party(2, 80, 7)), tower: { unlocked: best + 1, bestCleared: best, clears: best } });

  it('fica fechada até o 100 e depois segue com registros genéricos e ecos dos chefes', () => {
    expect([infiniteOpen(at(99)), infiniteOpen(at(100))]).toEqual([false, true]);
    expect(startExpedition(at(99), 101, ['h0'], undefined, NOW).expedition).toBeNull();
    const s = resolveExpedition(startExpedition(at(100), 101, ['h0', 'h1'], undefined, NOW), 'victory', [], false, NOW);
    expect(s.infinite).toEqual({ best: 101, records: [{ floor: 101, at: NOW, heroNames: s.heroes.map((h) => h.name) }] });
    expect(s.codex.entries[101]).toMatchObject({ floor: 101, at: NOW });
    expect(s.log.some((l) => l.text.includes('Registro do Andar 101'))).toBe(true);
    expect(floorThreat(105)).toContain('Eco de O Crupiê');
    expect(new Set(['aniquilacao', 'extracao', 'cerco', 'investigacao', 'chefe'])).toContain(floorKind(103));
  });

  it('o placar guarda os dez melhores em ordem', () => {
    let s: GameState = at(100);
    for (const f of [103, 101, 110, 102, 107, 104, 101, 112, 105, 106, 108, 109]) s = recordInfinite(s, f, ['A'], NOW + f);
    expect(s.infinite.best).toBe(112);
    expect(s.infinite.records.map((r) => r.floor)).toEqual([112, 110, 109, 108, 107, 106, 105, 104, 103, 102]);
    expect(recordInfinite(s, 100, ['A'], NOW)).toBe(s);
  });

  it('save vazio só tem a Fundação; save vivido enche o livro, sempre igual', () => {
    expect(chronicle(createInitialState(NOW)).map((c) => c.id)).toEqual(['fundacao']);
    let s: GameState = at(100);
    s = { ...s, codex: { entries: { 5: { floor: 5, at: NOW, by: 'Ana', quote: 'Ela protegia a cidade.' } } },
      memorial: [{ heroId: 'z', name: 'Bruno', level: 9, rarity: 3, heroClass: 'mago', appearance: s.heroes[0].appearance, traits: ['glutao', 'sociavel'], floor: 7, diedAt: NOW }] };
    s = addChronicle(s, 'julgamento', 'Caio foi perdoado.', NOW);
    s = addChronicle(s, 'desperto', 'Duda voltou para casa.', NOW);
    const book = chronicle(s);
    expect(book.map((c) => c.id)).toEqual(['fundacao', 'herois', 'andares', 'caidos', 'julgamentos', 'casa', 'infinita']);
    expect(book[2].lines[0]).toContain('Sentinela de Ferro Oxidado. Ana disse');
    expect(book[3].lines[0]).toContain('Bruno, Mago de 3 estrelas');
    expect(chronicle(s)).toEqual(book);
  });

  it('save da V7 acima do 50 ganha os registros dos andares novos', () => {
    const old = { ...at(63), version: 8, codex: { entries: {} } } as Partial<GameState>;
    delete old.infinite;
    delete old.chronicle;
    const s = normalizeState(old, NOW);
    expect(Object.keys(s.codex.entries)).toHaveLength(63);
    expect([s.infinite, s.chronicle]).toEqual([{ best: 0, records: [] }, []]);
    expect(normalizeState({ ...old, tower: { unlocked: 121, bestCleared: 120, clears: 1 } }, NOW).infinite.best).toBe(120);
  });
});
