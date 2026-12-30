import { describe, expect, it } from 'vitest';
import type { GameState, Hero, Operation } from '../types';
import { OPERATIONS } from '../data/operations';
import { isAway, onIsland } from './availability';
import { bootState } from './boot';
import { PARTNER_MIN, accrueBonds, bondKey } from './bonds';
import { MAX_FEATS, addFeat, addScar } from './feats';
import { equipItem, makeItem } from './forge';
import { applySummon } from './gacha';
import { synthesize } from './synthesis';
import { RECIPES } from '../data/forge';
import { gainHeroXp, generateHero, heroXpToNext } from './heroes';
import { defenders, resolveDefense } from './invasion/invasion';
import {
  MAX_ACTIVE_OPERATIONS, OPERATION_ENERGY_COST, draftOperation, operationError, operationHp, operationTimeline, resolveOperations, sendSupply, startOperation, successChance, supplyError,
} from './operations/operations';
import { hashString, mulberry32 } from './rng';
import { advanceTime, assignTask } from './simulation';
import { SAVE_VERSION, createInitialState, normalizeState, validateSave } from './state';
import { simulateBattle, BattleEngine } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { siegeSnapshot, simulateSiege, type SiegeRole } from './tactics/siege';
import { MAX_ALERT, RUSH_ALERT, START_ALERT, stealthChance, stealthResult, stealthStep, startStealth, type StealthRun } from './tactics/stealth';
import { beginTactic, finishTactic, tacticError, tacticFor } from './tactics/tactics';
import { canJoin, floorConfig, resolveExpedition, startExpedition } from './tower';
import type { ItemBag } from './inventory';

const CLS = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
const HOUR = 3600_000;

/** Grupo determinístico (sem sorteio fora da semente). */
function squad(n: number, level: number, rarity: number, seed: number): Hero[] {
  const rng = mulberry32(seed);
  let xp = 0;
  for (let l = 1; l < level; l++) xp += heroXpToNext(l);
  return Array.from({ length: n }, (_, i) => gainHeroXp({ ...generateHero(rng, rarity as 1, new Set(), 0, CLS[i % 5]), id: `h${i}`, levelCap: 80 }, xp).hero);
}

const withHeroes = (heroes: Hero[], now = 1000): GameState => {
  const s = createInitialState(now);
  return { ...s, heroes, master: { ...s.master, energy: 5 } };
};

describe('Operações: linha do tempo', () => {
  const s = withHeroes(squad(3, 12, 2, 5));
  const op = draftOperation(s, 'ruinas_vale', ['h0', 'h1', 'h2'], 1000)!;

  it('é determinística', () => {
    expect(operationTimeline(op, op.endsAt)).toEqual(operationTimeline(op, op.endsAt));
  });

  it('pedir até mais tarde só acrescenta eventos ao fim', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const o = { ...op, seed, supplies: [{ at: op.startedAt + 47 * 60_000 }] };
      const full = operationTimeline(o, o.endsAt);
      for (let t = o.startedAt; t < o.endsAt; t += 7 * 60_000) {
        const part = operationTimeline(o, t);
        expect(full.slice(0, part.length)).toEqual(part);
        expect(part.every((e) => e.at <= t)).toBe(true);
      }
    }
  });

  it('os eventos vêm em ordem e um suprimento não muda o passado', () => {
    const mid = op.startedAt + 2 * HOUR;
    const before = operationTimeline(op, mid - 1);
    const after = operationTimeline({ ...op, supplies: [{ at: mid }] }, op.endsAt);
    expect(after.slice(0, before.length)).toEqual(before);
    for (let i = 1; i < after.length; i++) expect(after[i].at).toBeGreaterThanOrEqual(after[i - 1].at);
  });
});

describe('Operações: sobrevivência', () => {
  const chance = (hero: Hero, id: string, difficulty: 'normal' | 'inferno') => {
    const s = withHeroes([hero]);
    return successChance(draftOperation({ ...s, settings: { ...s.settings, difficulty } }, id, [hero.id], 1000)!);
  };
  it('herói forte sobrevive à Provação de 2 h', () => {
    expect(chance(squad(1, 30, 4, 3)[0], 'provacao_floresta', 'inferno')).toBe(1);
  });
  it('herói 1★ nível 1 cai na Provação de 8 h no Inferno', () => {
    expect(chance(squad(1, 1, 1, 3)[0], 'provacao_neve', 'inferno')).toBe(0);
  });
  it('suprimentos aumentam a sobrevivência num cenário no limite', () => {
    const s = withHeroes(squad(1, 20, 2, 7));
    const base = draftOperation(s, 'provacao_ruinas', ['h0'], 1000)!;
    let without = 0;
    let withS = 0;
    for (let i = 1; i <= 10; i++) {
      const o: Operation = { ...base, seed: i * 9973 };
      if (operationHp(o, o.endsAt).h0 > 0) without++;
      // o Mestre envia assim que o herói cai abaixo de 60%
      let live = o;
      for (let t = o.startedAt; t < o.endsAt; t += 2 * 60_000) {
        const hp = operationHp(live, t).h0;
        if (hp > 0 && hp < 0.6 && live.supplies.length < 3) live = { ...live, supplies: [...live.supplies, { at: t }] };
      }
      if (operationHp(live, live.endsAt).h0 > 0) withS++;
    }
    expect(without).toBeGreaterThan(0);
    expect(without).toBeLessThan(10);
    expect(withS).toBeGreaterThan(without);
  });
});

describe('Operações: início', () => {
  const heroes = squad(8, 20, 3, 9);
  const s = withHeroes(heroes);
  it('parte, cobra energia e congela os atributos', () => {
    const r = startOperation(s, 'patrulha_costa', ['h0', 'h1'], 2000);
    expect(r.operations.active).toHaveLength(1);
    expect(r.heroes[0].energy).toBe(heroes[0].energy - OPERATION_ENERGY_COST);
    expect(r.operations.active[0].snapshot.map((x) => x.heroId)).toEqual(['h0', 'h1']);
    expect(r.operations.active[0].endsAt).toBe(2000 + 2 * HOUR);
  });
  it('recusa herói ocupado, cansado, na Torre, repetido e número errado', () => {
    const patch = (p: Partial<Hero>): GameState => ({ ...s, heroes: s.heroes.map((h) => (h.id === 'h0' ? { ...h, ...p } : h)) });
    expect(operationError(patch({ task: { building: 'training', startedAt: 0, endsAt: 9e9, processedUntil: 0 } }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/ocupado/);
    expect(operationError(patch({ energy: 49 }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/energia/);
    expect(operationError(patch({ alive: false }), 'patrulha_costa', ['h0', 'h1'])).toMatch(/vivo/);
    const tower: GameState = { ...s, expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'marching' } };
    expect(operationError(tower, 'patrulha_costa', ['h0', 'h1'])).toMatch(/Torre/);
    expect(operationError(s, 'patrulha_costa', ['h0', 'h0'])).toMatch(/repetido/);
    expect(operationError(s, 'provacao_floresta', ['h0', 'h1'])).toMatch(/exatamente 1/);
    expect(startOperation(s, 'provacao_floresta', ['h0', 'h1'], 5)).toBe(s);
  });
  it('recusa a 3ª operação ao mesmo tempo', () => {
    let r = startOperation(s, 'patrulha_costa', ['h0', 'h1'], 2000);
    r = startOperation(r, 'provacao_floresta', ['h2'], 2000);
    expect(r.operations.active).toHaveLength(MAX_ACTIVE_OPERATIONS);
    expect(startOperation(r, 'provacao_ruinas', ['h3'], 2000)).toBe(r);
  });
});

describe('Operações: herói ausente', () => {
  const s = startOperation(withHeroes(squad(4, 20, 3, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
  it('não entra na Torre, não trabalha, não defende e não aparece na ilha', () => {
    expect(isAway(s, 'h0')).toBe(true);
    expect(canJoin(s.heroes[0], s)).toBe('Em operação');
    expect(assignTask(s, 'h0', 'training', HOUR, 2000)).toBe(s);
    expect(defenders(s).map((h) => h.id)).toEqual(['h2', 'h3']);
    expect(onIsland(s).map((h) => h.id)).toEqual(['h2', 'h3']);
    const later = advanceTime(s, 1000 + HOUR).state;
    expect(later.heroes[0]).toEqual(s.heroes[0]);
    expect(later.heroes[2].satiety).toBeLessThan(s.heroes[2].satiety);
  });
});

describe('Operações: desfecho', () => {
  it('paga uma vez só, mesmo fechado, e devolve o herói com 20 de energia', () => {
    const s = startOperation(withHeroes(squad(3, 40, 4, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
    const end = s.operations.active[0].endsAt;
    expect(resolveOperations(s, end - 1)).toBe(s);
    const r = resolveOperations(s, end);
    expect(r.currency.gold).toBe(Math.round(300 * 1.9));
    expect(r.heroes[0].energy).toBe(20);
    expect(r.operations.active).toHaveLength(0);
    expect(r.operations.reports[0].survivorIds).toEqual(['h0', 'h1']);
    expect(resolveOperations(r, end + HOUR)).toBe(r);
    // abrir o jogo depois do fim resolve no boot, sem pagar de novo no worldTick
    const b = bootState(s, end + HOUR);
    expect(b.operations.reports).toHaveLength(1);
    expect(b.currency.gold).toBe(r.currency.gold);
    // e quem voltou descansou na ilha pela hora que faltava
    expect(b.heroes[0].energy).toBeGreaterThan(20);
    expect(bootState(b, end + 2 * HOUR).currency.gold).toBe(r.currency.gold);
  });

  it('quem cai vai ao Memorial com o lugar, deixa Relíquia e enluta o Parceiro', () => {
    const base = withHeroes(squad(3, 1, 1, 9));
    const s = startOperation({ ...base, bonds: { [bondKey('h0', 'h2')]: PARTNER_MIN } }, 'provacao_neve', ['h0'], 1000);
    const r = resolveOperations(s, s.operations.active[0].endsAt);
    expect(r.heroes[0].alive).toBe(false);
    expect(r.memorial).toHaveLength(1);
    expect(r.memorial[0].place).toBe('Provação Solitária: Neve');
    expect(r.relics[0]).toMatchObject({ heroId: 'h0', place: 'Provação Solitária: Neve' });
    expect(r.heroes[2].marks).toHaveLength(1);
    expect(r.currency.gold).toBe(0);
    expect(r.operations.reports[0].deadIds).toEqual(['h0']);
  });

  it('todos os modelos têm biomas e recompensas crescentes por duração', () => {
    expect(OPERATIONS).toHaveLength(6);
    expect(OPERATIONS.filter((o) => o.solo)).toHaveLength(3);
    for (const solo of [true, false]) {
      const g = OPERATIONS.filter((o) => o.solo === solo).map((o) => o.rewards.gold);
      expect([...g].sort((a, b) => a - b)).toEqual(g);
    }
  });
});

describe('Operações: suprimento', () => {
  const s = startOperation(withHeroes(squad(2, 20, 3, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
  const id = s.operations.active[0].id;
  it('custa 1 de energia do Mestre e tem limite de 3', () => {
    let r = s;
    for (let i = 1; i <= 3; i++) {
      r = sendSupply(r, id, 1000 + i * 60_000);
      expect(r.master.energy).toBe(5 - i);
    }
    expect(sendSupply(r, id, 1000 + HOUR)).toBe(r);
    expect(r.operations.active[0].supplies).toHaveLength(3);
  });
  it('recusa fora da janela, sem energia e sem ninguém vivo', () => {
    expect(sendSupply(s, id, 999)).toBe(s);
    expect(sendSupply(s, id, s.operations.active[0].endsAt)).toBe(s);
    expect(supplyError({ ...s, master: { ...s.master, energy: 0 } }, id, 2000)).toMatch(/Energia/);
    const weak = startOperation(withHeroes(squad(1, 1, 1, 9)), 'provacao_neve', ['h0'], 1000);
    const wid = weak.operations.active[0].id;
    expect(supplyError(weak, wid, weak.operations.active[0].endsAt - 1)).toMatch(/ninguém/);
  });
});

describe('a Torre não mudou com a morte centralizada', () => {
  /** Tudo o que `resolveExpedition` altera, sem ids sorteados. Impressões digitais tiradas da V4.0. */
  const project = (s: GameState) => {
    // O inventário da V6 volta ao formato da V5 só para comparar: mesmas quantidades, mesma ordem e mesmo texto.
    const old = (b: ItemBag) => ({ ferro: b.minerio_ferro ?? 0, cristal: b.minerio_cristal ?? 0, essence: b.pedra_promocao ?? 0, tomes: b.livro_habilidade ?? 0, ingredients: b.racao ?? 0 });
    const inv = old(s.inventory);
    const r = s.lastResult!;
    const { gold, gems, xp, items } = r.rewards;
    const w = old(items);
    const rewards = r.outcome === 'victory'
      ? { gold, gems, tomes: w.tomes, ingredients: w.ingredients, xp, ferro: w.ferro, cristal: w.cristal, essence: w.essence }
      : { gold, gems, tomes: 0, ingredients: 0, ferro: 0, cristal: 0, essence: 0, xp };
    const won = `Andar ${r.floor} conquistado!`;
    return JSON.stringify({
      heroes: s.heroes.map((h) => ({ id: h.id, lv: h.level, xp: h.xp, alive: h.alive, e: h.energy, sat: h.satiety, marks: h.marks, fl: h.floorsSurvived, relic: h.equipment.relic?.heroName ?? null })),
      memorial: s.memorial.map((m) => [m.heroId, m.floor, m.level, m.diedAt]),
      relics: s.relics.map((r) => [r.heroId, r.floor, r.bonus]),
      currency: { ferro: inv.ferro, cristal: inv.cristal, essence: inv.essence, ...s.currency, tomes: inv.tomes, ingredients: inv.ingredients }, tower: s.tower, buildings: s.island.buildings,
      log: s.log.map((l) => [l.text.startsWith(won) ? `${won} +${gold} Ouro, +${w.tomes} Tomos, +${w.ingredients} Ingredientes${gems ? `, +${gems} Gemas` : ''}.` : l.text, l.tone]),
      result: { ...r, rewards, relicIds: r.relicIds.length },
    });
  };
  it.each([['victory', 2609077090], ['defeat', 1838250957], ['fled', 3892481997]] as const)('%s com uma morte, relíquia carregada e Parceiros', (outcome, print) => {
    const heroes = squad(4, 12, 3, 9);
    heroes[1].equipment.relic = { id: 'r0', heroName: 'Antigo', heroId: 'x', heroClass: 'mago', rarity: 2, floor: 1, bonus: { int: 3 }, at: 0 };
    const s: GameState = {
      ...createInitialState(0), heroes, bonds: { [bondKey('h0', 'h1')]: 500, [bondKey('h1', 'h3')]: 500 },
      expedition: { floor: 5, heroIds: ['h0', 'h1', 'h2'], seed: 1, startedAt: 0, phase: 'battle' }, tower: { unlocked: 5, bestCleared: 4, clears: 4 },
    };
    const r = resolveExpedition(s, outcome, ['h1'], false, 1000);
    expect(r.lastResult!.relicIds).toHaveLength(1);
    expect(hashString(project(r))).toBe(print);
  });
});

describe('Reconhecimento Furtivo', () => {
  const heroes = squad(5, 15, 3, 4);
  const play = (seed: number, c: 'sombras' | 'distracao' | 'avancar') => {
    let r = startStealth(heroes, 5, seed);
    while (!r.done) r = stealthStep(r, c);
    return r;
  };
  it('é determinístico e a chance cresce com AGI e INT', () => {
    expect(play(7, 'sombras')).toEqual(play(7, 'sombras'));
    const base = startStealth(heroes, 5, 1);
    expect(stealthChance({ ...base, agi: 80 }, 'sombras')).toBeGreaterThan(stealthChance({ ...base, agi: 10 }, 'sombras'));
    expect(stealthChance({ ...base, int: 80 }, 'distracao')).toBeGreaterThan(stealthChance({ ...base, int: 10 }, 'distracao'));
    expect(stealthChance({ ...base, agi: 1e6 }, 'sombras')).toBe(0.92);
  });
  it('cinco sucessos dão a vantagem', () => {
    let run: StealthRun | undefined;
    for (let s = 1; s < 60 && !run; s++) {
      const r = play(s, 'distracao');
      if (r.steps.every((x) => x.success)) run = r;
    }
    expect(run!.steps).toHaveLength(5);
    expect(run!.steps.every((x) => x.alert >= 5 && x.alert <= 10)).toBe(true);
    expect(stealthResult(run!)).toEqual({ kind: 'furtivo', bossHpMult: 0.85, firstStrike: true });
  });
  it('alerta 100 é detecção e encerra', () => {
    const r = stealthStep({ ...startStealth(heroes, 5, 1), alert: 95 }, 'avancar');
    expect(r).toMatchObject({ alert: MAX_ALERT, detected: true, done: true });
    expect(stealthResult(r)).toEqual({ kind: 'furtivo', bossAtkMult: 1.1 });
    expect(stealthStep(r, 'sombras')).toBe(r);
  });
  it('avançar soma sempre 18, e só correr não basta', () => {
    for (let s = 0; s < 10; s++) expect(stealthStep(startStealth(heroes, 5, s), 'avancar').alert).toBe(START_ALERT + RUSH_ALERT);
    expect(play(1, 'avancar').detected).toBe(true);
  });
});

describe('Cerco de Ondas', () => {
  const snap = siegeSnapshot(squad(5, 15, 3, 4));
  const good: Record<string, SiegeRole> = { h0: 'defesa', h1: 'defesa', h2: 'area', h3: 'area', h4: 'suporte' };
  const loss = (r: { hpLoss: Record<string, number> }) => Object.values(r.hpLoss).reduce((a, b) => a + b, 0);
  it('sem defesa perde tudo; bem distribuído repele as 3', () => {
    const none = Object.fromEntries(snap.map((h) => [h.heroId, 'area' as const]));
    for (let s = 0; s < 8; s++) {
      expect(simulateSiege(none, snap, 5, s).repelled).toBe(0);
      expect(simulateSiege(good, snap, 5, s).repelled).toBe(3);
    }
  });
  it('suporte reduz a perda e ninguém morre', () => {
    expect(loss(simulateSiege(good, snap, 5, 3))).toBeLessThan(loss(simulateSiege({ ...good, h4: 'area' }, snap, 5, 3)));
    for (const v of Object.values(simulateSiege(good, snap, 50, 3).hpLoss)) expect(v).toBeLessThan(1);
  });
});

describe('Táticas na batalha', () => {
  const heroes = squad(5, 22, 3, 11);
  const boss = (eng: BattleEngine) => {
    while (!eng.finalSpawned && !eng.done) eng.update(1 / 30);
    return eng.boss!;
  };
  it('o chefe nasce com 85% do HP e o grupo ataca primeiro', () => {
    const base = boss(new BattleEngine(heroes, 5, 7));
    const eng = new BattleEngine(heroes, 5, 7, { tactic: { kind: 'furtivo', bossHpMult: 0.85, firstStrike: true } });
    expect(boss(eng).maxHp).toBeCloseTo(base.maxHp * 0.85, 6);
    expect(eng.heroes.filter((h) => !h.dead).every((h) => h.cd === 0)).toBe(true);
    expect(boss(new BattleEngine(heroes, 5, 7, { tactic: { kind: 'furtivo', bossAtkMult: 1.1 } })).atk).toBeCloseTo(base.atk * 1.1, 6);
  });
  it('pula as ondas repelidas e entra com a vida que sobrou', () => {
    const eng = new BattleEngine(heroes, 5, 7, { tactic: { kind: 'cerco', skipWaves: 2, startHp: { h0: 0.5 } } });
    const full = new BattleEngine(heroes, 5, 7);
    const hp = (e: BattleEngine) => e.heroes.find((u) => u.hero!.id === 'h0')!.hp;
    expect(hp(eng)).toBeCloseTo(hp(full) * 0.5, 6);
    let waves = 0;
    while (!eng.finalSpawned && !eng.done) {
      eng.update(1 / 30);
      waves += eng.events.filter((e) => e.type === 'wave' && !e.boss).length;
      eng.events.length = 0;
    }
    expect(waves).toBe(floorConfig(5).waves.length - 2);
  });
  // [heróis, nível, estrelas, andar, semente] → [desfecho, mortos, tempo em ms], medidos na V4.0
  it.each([
    [[5, 22, 3, 5, 11], ['victory', '', 36333]],
    [[5, 30, 4, 10, 22], ['victory', '', 45367]],
    [[4, 8, 2, 3, 33], ['victory', '', 37367]],
    [[5, 45, 5, 20, 44], ['victory', 'h0,h1,h4', 54233]],
    [[5, 80, 7, 50, 55], ['victory', '', 51500]],
  ] as const)('sem tática, idêntica à V4.0: %j', ([n, lv, r, floor, sd], expected) => {
    const b = simulateBattle(squad(n, lv, r, sd), floor, sd * 101, { difficulty: 'inferno' });
    expect([b.phase, b.deadIds.join(), Math.round(b.time * 1000)]).toEqual(expected);
  });
});

describe('Preparação antes do chefe', () => {
  const s0 = withHeroes(squad(5, 22, 3, 11));
  const s: GameState = { ...s0, tower: { ...s0.tower, unlocked: 6 } };
  const ids = ['h0', 'h1', 'h2'];
  const win = { kind: 'furtivo', bossHpMult: 0.85, firstStrike: true } as const;
  it('só em andar de chefe, uma por expedição, e abandonar conta como detecção', () => {
    expect(tacticError(s, 6, ids)).toMatch(/chefe/);
    const open = beginTactic(s, 5, ids, null);
    expect(tacticFor(open, 5, ids)).toEqual({ kind: 'furtivo', bossAtkMult: 1.1 });
    expect(beginTactic(open, 5, ids, win)).toBe(open);
    const done = finishTactic(open, win);
    expect(tacticFor(done, 5, ids)).toEqual(win);
    expect(finishTactic(done, { kind: 'furtivo', bossAtkMult: 1.1 })).toBe(done);
    // outro grupo não aproveita
    expect(tacticFor(done, 5, ['h0', 'h1'])).toBeUndefined();
  });
  it('vai junto na expedição e chega ao motor', () => {
    const done = beginTactic(s, 5, ids, win);
    const exp = startExpedition(done, 5, ids, tacticFor(done, 5, ids), 1000);
    expect(exp.expedition!.tactic).toEqual(win);
    expect(exp.tactic).toBeNull();
    expect(battleOptionsFor(exp, ids).tactic).toEqual(win);
    expect('tactic' in startExpedition(s, 5, ids, undefined, 1000).expedition!).toBe(false);
  });
});

describe('Feitos e cicatrizes', () => {
  const kinds = (h: Hero) => h.feats.map((f) => f.kind);
  const tower = (floor: number): GameState => ({
    ...withHeroes(squad(3, 22, 3, 11)),
    tower: { unlocked: floor, bestCleared: floor - 1, clears: 0 },
    expedition: { floor, heroIds: ['h0', 'h1'], seed: 1, startedAt: 0, phase: 'battle' },
  });

  it('a linha do tempo guarda 40 feitos, em ordem, e descarta os mais antigos', () => {
    let h = squad(1, 1, 1, 1)[0];
    for (let i = 0; i < 55; i++) h = addFeat(h, { at: i, kind: 'andar', text: `${i}` });
    expect(h.feats).toHaveLength(MAX_FEATS);
    expect(h.feats.map((f) => f.at)).toEqual(Array.from({ length: 40 }, (_, i) => i + 15));
  });

  it('quem vence por um fio ganha cicatriz e o feito; os outros, não', () => {
    const r = resolveExpedition(tower(5), 'victory', [], false, 1000, ['h0']);
    expect(r.heroes[0].scars).toHaveLength(1);
    expect(r.heroes[0].scars[0].from).toMatch(/^Andar 5, contra /);
    expect(kinds(r.heroes[0])).toEqual(['chefe', 'quase_morte']);
    expect(r.heroes[1].scars).toHaveLength(0);
    expect(kinds(r.heroes[1])).toEqual(['chefe']);
    expect(r.heroes[2].feats).toHaveLength(0);
    // vencer de novo o mesmo andar não repete o feito
    const again = resolveExpedition({ ...r, expedition: tower(5).expedition }, 'victory', [], false, 2000);
    expect(kinds(again.heroes[1])).toEqual(['chefe']);
    expect(kinds(resolveExpedition(tower(3), 'victory', [], false, 1000).heroes[0])).toEqual(['andar']);
  });

  it('o motor aponta quem ficou abaixo de 20% e sobreviveu', () => {
    const eng = new BattleEngine(squad(3, 22, 3, 11), 3, 7);
    const [a, b, c] = eng.heroes;
    a.minHpRatio = 0.1;
    b.minHpRatio = 0.5;
    c.minHpRatio = 0;
    c.dead = true;
    expect(eng.lowHpHeroIds(0.2)).toEqual([a.hero!.id]);
    // numa batalha de verdade: alguém que apanhou muito aparece, ninguém morto aparece
    const runs = Array.from({ length: 8 }, (_, i) => simulateBattle(squad(5, 22, 3, i + 1), 10, i * 77 + 5, { difficulty: 'inferno' }));
    expect(runs.some((r) => r.lowHpIds.length > 0)).toBe(true);
    for (const r of runs) expect(r.lowHpIds.filter((id) => r.deadIds.includes(id))).toEqual([]);
  });

  it('no máximo 5 cicatrizes, todas diferentes', () => {
    let h = squad(1, 1, 1, 1)[0];
    for (let i = 0; i < 8; i++) h = addScar(h, `Andar ${i}`, i);
    expect(new Set(h.scars.map((s) => s.kind)).size).toBe(5);
    expect(h.scars).toHaveLength(5);
    expect(h.feats).toHaveLength(8);
    expect(addScar(squad(1, 1, 1, 1)[0], 'x', 9).scars).toEqual(addScar(squad(1, 1, 1, 1)[0], 'x', 9).scars);
  });

  it('Operação concluída, Fenda, invocação, promoção, item Lendário e Parceiro registram feitos', () => {
    const op = startOperation(withHeroes(squad(2, 40, 4, 9)), 'patrulha_costa', ['h0', 'h1'], 1000);
    expect(kinds(resolveOperations(op, op.operations.active[0].endsAt).heroes[0])).toEqual(['operacao']);

    const base = withHeroes(squad(2, 40, 4, 9));
    const inv: GameState = { ...base, invasion: { ...base.invasion, pending: { level: 1, since: 0, seed: 1 } } };
    expect(kinds(resolveDefense(inv, { victory: true, destroyed: [], ko: [] }, 5).heroes[0])).toEqual(['fenda']);

    const rich: GameState = { ...base, currency: { ...base.currency, gold: 1e6 }, inventory: { ...base.inventory, pedra_promocao: 99 } };
    const extra = { ...squad(1, 1, 2, 77)[0], id: 'novo' };
    expect(kinds(applySummon(rich, 'gold', extra, 5).heroes[2])).toEqual(['invocado']);

    const ready: GameState = { ...rich, heroes: rich.heroes.map((h) => ({ ...h, level: 80 })) };
    const up = synthesize(ready, 'h0', [], { kind: 'promote' }, 5).heroes[0];
    expect(up.rarity).toBe(5);
    expect(up.feats).toEqual([{ at: 5, kind: 'promovido', text: 'Ascendeu para 5★.' }]);

    const recipe = RECIPES.find((r) => r.slot === 'weapon' && (!r.classes || r.classes.includes('escudeiro')))!;
    const item = makeItem(recipe, 'lendaria');
    const armed = equipItem({ ...base, items: [item] }, 'h0', item.id!, 5);
    expect(kinds(armed.heroes[0])).toEqual(['lendaria']);

    const met = accrueBonds(base, new Map([['h0', { building: 'training', min: PARTNER_MIN }], ['h1', { building: 'training', min: PARTNER_MIN }]]), 5);
    expect(met.heroes[0].feats[0]).toMatchObject({ kind: 'parceiro', at: 5 });
    expect(kinds(met.heroes[1])).toEqual(['parceiro']);
  });
});

describe('save v5 → v6', () => {
  const old = () => {
    const s = { ...withHeroes(squad(3, 20, 3, 9)), version: 5, bonds: { [bondKey('h0', 'h1')]: 200 } } as GameState;
    s.currency = { ...s.currency, gold: 1234 };
    (s.currency as Record<string, number>).essence = 7;
    s.codex = { entries: { 3: { floor: 3 } } } as unknown as GameState['codex'];
    s.discipline = { ...s.discipline };
    s.heroes[0].createdAt = 50;
    s.heroes[0].floorsSurvived = [{ floor: 1, at: 100, victory: true }, { floor: 2, at: 200, victory: false }, { floor: 2, at: 300, victory: true }];
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.operations;
    delete raw.tactic;
    for (const h of raw.heroes) { delete h.scars; delete h.feats; }
    return raw;
  };
  it('preenche os campos novos e preserva todo o resto', () => {
    const raw = old();
    expect(validateSave(raw)).toBeNull();
    const s = normalizeState(raw);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(6);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.currency).toEqual({ gold: 1234, gems: 0 });
    expect(s.inventory.pedra_promocao).toBe(7);
    expect(s.operations).toEqual({ active: [], reports: [] });
    expect(s.tactic).toBeNull();
    expect(s.heroes.every((h) => h.scars.length === 0)).toBe(true);
    expect(s.heroes[0].feats.map((f) => [f.at, f.kind])).toEqual([[50, 'invocado'], [100, 'andar'], [300, 'andar']]);
    expect(s.heroes[1].feats.map((f) => f.kind)).toEqual(['invocado']);
    for (const k of ['bonds', 'discipline', 'tower', 'invasion', 'settings', 'memorial', 'relics', 'gacha'] as const) expect(s[k]).toEqual(raw[k]);
    expect(s.codex.entries).toEqual(raw.codex.entries);
    const { scars: _s, feats: _f, ...h0 } = s.heroes[0];
    expect(h0).toEqual(raw.heroes[0]);
  });
  it('avisa uma vez só e continua igual ao salvar e abrir de novo', () => {
    const s = bootState(old(), 5000);
    const notice = (x: GameState) => x.log.filter((l) => l.text.startsWith('Atualização 5.0')).length;
    expect(notice(s)).toBe(1);
    const again = bootState(JSON.parse(JSON.stringify(s)), 6000);
    expect(notice(again)).toBe(1);
    expect(again.heroes[0].feats).toEqual(s.heroes[0].feats);
  });
});
