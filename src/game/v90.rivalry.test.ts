import { describe, expect, it } from 'vitest';
import { RECIPES } from '../data/forge';
import type { GameState, Hero, HeroClass } from '../types';
import { BattleEngine, type BattleOptions } from './battle/engine';
import { FEUD, type Rivals } from './battle/arms';
import { battleOptionsFor } from './battleOptions';
import { PARTNER_MIN, accrueBonds, bondKey } from './bonds';
import { serveBanquet } from './buildings';
import { resolveBattle } from './dungeons';
import { equipItem, makeItem } from './forge';
import { generateHero } from './heroes';
import { judge, judgmentTick } from './judgment';
import { setCaptain } from './lobby';
import { duel, duelWinner } from './plaza';
import { mulberry32 } from './rng';
import { RIVALRY, addRivalry, bandOf, partyRivals, reconcile, reconcileError, rivalryDay, rivalryOf } from './rivalry';
import { createInitialState, normalizeState } from './state';

const NOW = new Date(2026, 6, 10, 15).getTime();
const DAY = 24 * 3600_000;
const AB = bondKey('a', 'b');
const sword = (q: 'comum' | 'mitica' = 'comum') => makeItem(RECIPES.find((r) => r.id === 'espada_aco')!, q);
const hero = (id: string, over: Partial<Hero> = {}, cls: HeroClass = 'guerreiro'): Hero => ({
  ...generateHero(mulberry32(id.charCodeAt(0)), 4, new Set(), NOW, cls), id, name: id.toUpperCase(), traits: ['glutao', 'sociavel'], energy: 100, sanity: 100, ...over,
});
const world = (heroes: Hero[] = [hero('a'), hero('b'), hero('c')], points = 0): GameState => {
  const s = createInitialState(NOW);
  return { ...s, heroes, currency: { ...s.currency, gold: 1000 }, rivalries: points ? { [AB]: points } : {} };
};

describe('V9 J.3: Rivalidade na Ilha', () => {
  it('cada motivo soma o certo', () => {
    // perder duas vezes para a mesma pessoa
    const strong = hero('a', { level: 50, stats: { hp: 900, atk: 200, def: 90, agi: 50, int: 20 } });
    expect(duelWinner(strong, hero('b'), 'x').id).toBe('a');
    const once = duel(world([strong, hero('b')]), 'a', 'b', NOW);
    expect(rivalryOf(once, 'a', 'b')).toBe(0);
    expect(rivalryOf(duel(once, 'a', 'b', NOW), 'a', 'b')).toBe(RIVALRY.duel);
    // tirar de um e dar a outro
    const s = { ...world(), items: [sword(), sword()] };
    const [x, y] = s.items.map((i) => i.id!);
    const swapped = equipItem(equipItem(s, 'a', x, NOW), 'a', y, NOW);
    expect(rivalryOf(equipItem(swapped, 'a', x, NOW), 'a', 'b')).toBe(0);
    const given = equipItem(swapped, 'b', x, NOW);
    expect(rivalryOf(given, 'a', 'b')).toBe(RIVALRY.gear);
    expect(given.heroes[1].equipment.weapon.from).toBeUndefined();
    // um virar Capitão no lugar do outro
    const cap = setCaptain(world(), 'a', NOW);
    expect(cap.rivalries).toEqual({});
    expect(rivalryOf(setCaptain(cap, 'b', NOW), 'a', 'b')).toBe(RIVALRY.captain);
    expect(setCaptain(cap, null, NOW).rivalries).toEqual({});
    // traços e espiões, por dia
    const day = (p: Partial<Hero>, q: Partial<Hero>) => rivalryOf(rivalryDay(world([hero('a', p), hero('b', q)]), NOW), 'a', 'b');
    expect([
      day({ traits: ['teimoso', 'glutao'] }, { traits: ['teimoso', 'glutao'] }), day({ traits: ['medroso', 'glutao'] }, { traits: ['berserker', 'glutao'] }), day({ traits: ['preguicoso', 'glutao'] }, { traits: ['esforcado', 'glutao'] }),
      day({ traits: ['teimoso', 'glutao'] }, { traits: ['medroso', 'glutao'] }), day({ spy: 'Farol Cinza' }, {}),
    ]).toEqual([1, 1, 1, 0, 2]);
  });

  it('Parceiros nunca são rivais, e virar Parceiro zera', () => {
    const s = { ...world(undefined, 90), bonds: { [AB]: PARTNER_MIN } };
    expect([rivalryOf(s, 'a', 'b'), rivalryDay(s, NOW).rivalries]).toEqual([0, {}]);
    expect(addRivalry({ ...s, rivalries: {} }, 'a', 'b', 50).rivalries).toEqual({});
    const near = { ...world(undefined, 90), bonds: { [AB]: PARTNER_MIN - 1 } };
    expect(accrueBonds(near, new Map([['a', { building: 'training', min: 5 }], ['b', { building: 'training', min: 5 }]]), NOW).rivalries).toEqual({});
  });

  it('faixas, aviso no registro e pares do grupo', () => {
    expect([59, 60, 84, 85].map(bandOf)).toEqual([null, 'rival', 'rival', 'inimigo']);
    expect(addRivalry(world(undefined, 55), 'a', 'b', 8, NOW).log.at(-1)!.text).toMatch(/rivais/);
    expect(partyRivals(world(undefined, 90), ['a', 'b', 'c'])).toEqual([{ a: 'a', b: 'b', band: 'inimigo' }]);
    expect(addRivalry(world(undefined, 95), 'a', 'b', 50).rivalries[AB]).toBe(100);
  });

  it('vencer junto e o Banquete do Mestre aliviam; Reconciliar, uma vez por semana', () => {
    const s = world(undefined, 70);
    const won = resolveBattle({ ...s, expedition: { floor: 1, heroIds: ['a', 'b'], seed: 1, startedAt: NOW, phase: 'battle' } }, 'victory', [], false, NOW);
    expect(rivalryOf(won, 'a', 'b')).toBe(67);
    expect(rivalryOf(serveBanquet({ ...s, island: { ...s.island, masterBanquets: ['comum'] } }, NOW), 'a', 'b')).toBe(65);
    const talk = reconcile(s, 'a', 'b', NOW);
    expect([rivalryOf(talk, 'a', 'b'), talk.currency.gold]).toEqual([50, 700]);
    expect(reconcile(talk, 'a', 'b', NOW + 6 * DAY)).toBe(talk);
    expect(rivalryOf(reconcile(talk, 'a', 'b', NOW + 7 * DAY), 'a', 'b')).toBe(30);
    expect(reconcileError({ ...s, currency: { ...s.currency, gold: 0 } }, 'a', 'b', NOW)).toMatch(/Ouro/);
  });

  it('save antigo começa sem rivalidades', () => {
    const { rivalries: _, ...old } = world();
    expect(normalizeState({ ...old, version: 9 }, NOW).rivalries).toEqual({});
    expect(normalizeState(world(undefined, 42), NOW).rivalries).toEqual({ [AB]: 42 });
  });
});

describe('V9 J.3: Rivalidade na luta', () => {
  /** A entra desarmado; B, com uma Mítica. Inimigos fracos e que duram. */
  const party = (b: Partial<Hero> = {}) => {
    const a = hero('a');
    const armed = hero('b', b);
    return [{ ...a, equipment: { ...a.equipment, weapon: { ...sword(), durability: 0 } } }, { ...armed, equipment: { ...armed.equipment, weapon: sword('mitica') } }, hero('c', {}, 'mago')];
  };
  const config = { floor: 1, waves: [['slime' as const]], final: { kind: 'slime' as const, boss: false, hp: 400, atk: 0.01 }, scale: 1, chapter: 0 };
  const rivals = (over: Partial<Rivals> = {}): Rivals => ({ pairs: [{ a: 'a', b: 'b', band: 'inimigo' }], restless: [], cold: [], ...over });
  const engine = (seed: number, over: Partial<Rivals> = {}, opts: BattleOptions = {}, heroes = party()) => new BattleEngine(heroes, 1, seed, { wear: true, config, rivals: rivals(over), ...opts });
  const run = (e: BattleEngine, ok: (e: BattleEngine) => boolean, max = 100) => {
    const seen: BattleEngine['events'] = [];
    for (let t = 0; t < max && !e.done && !ok(e); t += 1 / 30) {
      e.update(1 / 30);
      seen.push(...e.drainEvents());
    }
    return seen;
  };
  const attacked = (e: BattleEngine) => !!e.report!.feuds.length;
  /** Em quantas de 40 sementes houve agressão nos primeiros 6 s de combate (um sorteio só). */
  const rate = (over?: Partial<Rivals>, opts?: BattleOptions, heroes?: Hero[]) => {
    let n = 0;
    for (let seed = 0; seed < 40; seed++) {
      const e = engine(seed, over, opts, heroes);
      run(e, (x) => attacked(x) || x.fightT > 6);
      if (attacked(e)) n++;
    }
    return n;
  };
  const firstFeud = (b?: Partial<Hero>) => {
    for (let seed = 0; ; seed++) {
      const e = engine(seed, {}, {}, party(b));
      run(e, attacked, 20);
      if (attacked(e)) return e;
    }
  };

  it('só dispara nas condições, e Capitão e Sangue Frio seguram', () => {
    const enemy = rate();
    expect(enemy).toBeGreaterThan(8);
    expect(enemy).toBeLessThan(26);
    const rival = { pairs: [{ a: 'a', b: 'b', band: 'rival' as const }] };
    expect(rate(rival)).toBe(0);
    expect(rate({ ...rival, restless: ['a'] })).toBeGreaterThan(0);
    expect(rate(rival, { panic: ['a'] })).toBeGreaterThan(0);
    expect(rate({ captainId: 'c' })).toBeLessThan(enemy);
    expect(rate({ cold: ['a'] })).toBe(0);
    expect(rate({ pairs: [] })).toBe(0);
    const [a, b, c] = party();
    expect(rate({}, {}, [{ ...a, spare: sword() }, b, c])).toBe(0);
    expect(rate({}, {}, [{ ...a, equipment: b.equipment }, b, c])).toBe(0);
  });

  it('sem `rivals`, nada muda na luta', () => {
    const trace = (e: BattleEngine) => {
      run(e, () => false, 60);
      return e.units.map((u) => [u.x, u.hp]);
    };
    const plain = new BattleEngine(party(), 1, 5, { wear: true, config });
    expect(trace(engine(5, { pairs: [] }))).toEqual(trace(plain));
  });

  it('B abaixo de 30% perde a arma para A e fica desarmado', () => {
    const e = firstFeud();
    const b = e.heroes[1];
    b.hp = b.maxHp * 0.31;
    const atk = b.atk;
    const seen = run(e, () => !!e.heroes[0].arm, 30);
    expect(seen.some((x) => x.type === 'seize')).toBe(true);
    expect([e.heroes[0].arm!.owner, e.heroes[0].assault, b.arm, b.dead]).toEqual(['b', undefined, undefined, false]);
    expect(b.atk).toBeLessThan(atk);
    // a arma continua sendo de B na hora de gravar o desgaste
    expect(e.report!.gear.a?.weapon).toBeUndefined();
  });

  it('Contenção para na hora, atordoa por 2 s e só vale uma vez', () => {
    const e = firstFeud();
    const a = e.heroes[0];
    expect([e.canContain, e.order('contain'), a.assault, e.canContain]).toEqual([true, true, undefined, false]);
    const x = a.x;
    run(e, () => false, FEUD.stun - 0.1);
    expect(a.x).toBe(x);
    a.assault = e.heroes[1].id;
    expect(e.order('contain')).toBe(false);
    const sealed = new BattleEngine(party(), 1, 1, { wear: true, config, rivals: rivals(), sealed: true });
    sealed.heroes[0].assault = sealed.heroes[1].id;
    expect(sealed.canContain).toBe(false);
  });

  it('um golpe pode matar: B cai como qualquer morto', () => {
    const e = firstFeud();
    const b = e.heroes[1];
    b.maxHp = 3;
    b.hp = 2;
    b.def = 0;
    run(e, () => b.dead, 30);
    expect([b.dead, e.deadHeroIds, e.heroes[0].assault]).toEqual([true, ['b'], undefined]);
  });

  it('opções: rivais só com par na faixa, e nunca na subida protegida', () => {
    const s = world([hero('a', { loyalty: 20 }), hero('b', { spy: 'Farol Cinza' }), hero('c')], 70);
    expect(battleOptionsFor(s, ['a', 'b', 'c']).rivals).toMatchObject({ pairs: [{ band: 'rival' }], restless: ['a', 'b'], cold: [] });
    expect(battleOptionsFor(s, ['a', 'c']).rivals).toBeUndefined();
    const guided = { ...s, expedition: { floor: 1, heroIds: ['a', 'b'], seed: 1, startedAt: NOW, phase: 'battle' as const, guided: true } };
    expect(battleOptionsFor(guided, ['a', 'b']).rivals).toBeUndefined();
  });
});

describe('V9 J.3: depois da briga', () => {
  const report = { gear: {}, near: [], feuds: [{ from: 'a', to: 'b' }] };
  const after = (dead: string[], over: Partial<GameState> = {}) =>
    resolveBattle({ ...world(undefined, 90), ...over, expedition: { floor: 1, heroIds: ['a', 'b', 'c'], seed: 1, startedAt: NOW, phase: 'battle' } }, 'victory', dead, false, NOW, [], [], [], report);

  it('vítima viva: Julgamento por agressão, com os vereditos de sempre', () => {
    const s = after([]);
    expect(s.lobby.trial).toMatchObject({ heroId: 'a', victim: 'b', crime: 'agressao' });
    expect(s.lastResult!.notes!.join()).toMatch(/se voltou contra/);
    expect(judge(s, 'banir', NOW).heroes.map((h) => h.id)).toEqual(['b', 'c']);
    const pardon = judge(s, 'perdoar', NOW);
    expect([pardon.lobby.trial, pardon.lobby.judgments.at(-1)!.crime]).toEqual([undefined, 'agressao']);
  });

  it('vítima morta: Memorial, assassinato, Fé e Sanidade antes do veredito', () => {
    const s = after(['b']);
    const plain = resolveBattle({ ...world(undefined, 90), expedition: { floor: 1, heroIds: ['a', 'b', 'c'], seed: 1, startedAt: NOW, phase: 'battle' } }, 'victory', ['b'], false, NOW);
    expect(s.memorial.map((m) => m.heroId)).toEqual(['b']);
    expect(s.heroes[1].alive).toBe(false);
    expect(s.lobby.trial!.crime).toBe('assassinato');
    expect(s.lobby.faith).toBe(plain.lobby.faith - 10);
    expect(plain.heroes[2].sanity - s.heroes[2].sanity).toBe(15);
    expect(s.heroes[0].sanity).toBe(plain.heroes[0].sanity);
  });

  it('agressor morto não é julgado; com o tribunal ocupado, o caso espera', () => {
    expect(after(['a']).lobby.trial).toBeUndefined();
    const busy = world();
    const trial = { heroId: 'c', crime: 'sabotagem' as const, at: NOW, taken: {}, stolen: {} };
    const s = after([], { lobby: { ...busy.lobby, trial } });
    expect([s.lobby.trial!.heroId, s.lobby.docket!.length]).toEqual(['c', 1]);
    const next = judgmentTick(judge(s, 'perdoar', NOW), NOW + 1000);
    expect([next.lobby.trial!.heroId, next.lobby.trial!.at, next.lobby.docket]).toEqual(['a', NOW + 1000, []]);
  });
});
