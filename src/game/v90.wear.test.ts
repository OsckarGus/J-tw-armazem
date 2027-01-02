import { describe, expect, it } from 'vitest';
import { MARKS_TO_NEXT, PERSONAL_RANKS, PERSONAL_SKILLS, RANK_STEP } from '../data/personalSkills';
import { RECIPES } from '../data/forge';
import type { GameState, Hero, HeroClass, ItemQuality, PersonalRank, Rarity } from '../types';
import { BattleEngine, simulateBattle, type BattleOptions, type Unit } from './battle/engine';
import { LOOT, SWAP_TIME } from './battle/arms';
import { battleOptionsFor } from './battleOptions';
import { bootState } from './boot';
import { resolveBattle } from './dungeons';
import { DURABILITY, applyGear, durabilityOf, isBroken, repairCost, repairItem } from './durability';
import { canUse, makeItem, setSpare } from './forge';
import { effectiveStats, gainHeroXp, generateHero } from './heroes';
import { openRift } from './forced';
import { resolveOperations } from './operations/operations';
import { panicReason } from './panic';
import { awardMarks, coldBlooded, personalMods, personalProgress, personalSkill, settleAwakened } from './personalSkill';
import { mulberry32 } from './rng';
import { changeSanity } from './sanity';
import { advanceTime, assignTask } from './simulation';
import { createInitialState } from './state';
import { techniqueMinutesFor } from '../data/techniques';
import { unarmedInfo, unarmedLevel, unarmedMult } from './technique';

const NOW = Date.UTC(2026, 6, 10, 15);
const HOUR = 3600_000;
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
const WEAPON: Record<HeroClass, string> = { guerreiro: 'espada_aco', assassino: 'espada_aco', mago: 'cajado_runico', escudeiro: 'escudo_pesado', arqueiro: 'arco_longo' };
const piece = (id: string, q: ItemQuality = 'comum') => makeItem(RECIPES.find((r) => r.id === id)!, q);
const hero = (id: string, cls: HeroClass = 'guerreiro', rarity: Rarity = 3, over: Partial<Hero> = {}): Hero => ({
  ...generateHero(mulberry32(id.charCodeAt(0) * 31 + id.length), rarity, new Set(), NOW, cls), id, name: id, traits: ['glutao', 'sociavel'], energy: 100, sanity: 100, ...over,
});
const world = (heroes: Hero[]): GameState => {
  const s = createInitialState(NOW);
  return { ...s, heroes, currency: { ...s.currency, gold: 1e5 }, inventory: { ...s.inventory, minerio_ferro: 99, minerio_cristal: 99, tonico_reparo: 1 } };
};
const withWeapon = (h: Hero, weapon: Hero['equipment']['weapon']): Hero => ({ ...h, equipment: { ...h.equipment, weapon } });
const unit = (e: BattleEngine, id: string) => e.heroes.find((u) => u.hero!.id === id)!;
const DT = 1 / 30;
/** Roda até a condição, juntando os eventos. */
function until(e: BattleEngine, ok: () => boolean, max = 120) {
  const seen: BattleEngine['events'] = [];
  for (let t = 0; t < max && !e.done && !ok(); t += DT) {
    e.update(DT);
    seen.push(...e.drainEvents());
  }
  return seen;
}

describe('V9 J.1: durabilidade', () => {
  it('ausente = cheia, e cada qualidade tem a sua', () => {
    expect(DURABILITY).toEqual({ inicial: 40, comum: 60, refinada: 80, obra_prima: 100, lendaria: 130, mitica: 180 });
    expect([durabilityOf(hero('a').equipment.weapon), durabilityOf(piece('espada_aco', 'lendaria'))]).toEqual([40, 130]);
    expect(isBroken(piece('espada_aco'))).toBe(false);
  });

  it('só gasta com a opção, e sem ela a luta é a mesma de antes', () => {
    const party = CLASSES.map((c, i) => hero(`h${i}`, c));
    const off = simulateBattle(party, 2, 7);
    expect(off.report).toBeUndefined();
    const on = simulateBattle(party, 2, 7, { wear: true });
    expect(Object.keys(on.report!.gear).length).toBeGreaterThan(0);
    for (const g of Object.values(on.report!.gear)) for (const v of Object.values(g)) expect(v).toBeGreaterThanOrEqual(0);
    expect(simulateBattle(party, 2, 7, { wear: true })).toEqual(on);
  });

  it('quebra no meio da luta: o ATQ cai na hora, com ×0,85 de quem luta com as mãos', () => {
    const h = withWeapon(hero('a', 'guerreiro', 5), { ...piece('espada_aco'), durability: 1 });
    const e = new BattleEngine([h], 1, 3, { wear: true });
    const before = unit(e, 'a').atk;
    const seen = until(e, () => !!unit(e, 'a').bare);
    expect(seen.some((x) => x.type === 'shatter' && x.name === 'Espada de Aço')).toBe(true);
    const bare = effectiveStats(withWeapon(h, { ...h.equipment.weapon, durability: 0 })).atk;
    expect(unit(e, 'a').atk).toBeCloseTo(bare * 0.85, 6);
    expect(unit(e, 'a').atk).toBeLessThan(before);
    expect(e.report!.gear.a.weapon).toBe(0);
  });

  it('com reserva, troca em 1,5 s e segue com ela', () => {
    const h: Hero = { ...withWeapon(hero('a', 'guerreiro', 5), { ...piece('espada_aco'), durability: 1 }), spare: piece('espada_aco', 'lendaria') };
    const e = new BattleEngine([h], 1, 3, { wear: true });
    until(e, () => !!unit(e, 'a').bare);
    const at = e.time;
    const seen = until(e, () => !unit(e, 'a').bare);
    expect(seen.some((x) => x.type === 'rearm')).toBe(true);
    expect(e.time - at).toBeGreaterThanOrEqual(SWAP_TIME - DT);
    expect(e.time - at).toBeLessThan(SWAP_TIME + 0.1);
    expect(unit(e, 'a').atk).toBeCloseTo(effectiveStats(withWeapon(h, h.spare!)).atk, 6);
    // na luta seguinte, entra já com a reserva na mão
    const next = new BattleEngine([withWeapon(h, { ...h.equipment.weapon, durability: 0 })], 1, 3, { wear: true });
    expect(unit(next, 'a').arm!.slot).toBe('spare');
  });

  it('armadura quebrada tira a vida extra, e a vida atual não passa da nova máxima', () => {
    const armor = { ...piece('placas', 'lendaria'), durability: 0.1 };
    const base = hero('a', 'guerreiro', 1);
    const h: Hero = { ...base, equipment: { ...base.equipment, armor } };
    const e = new BattleEngine([h], 30, 3, { wear: true });
    const max = unit(e, 'a').maxHp;
    until(e, () => unit(e, 'a').maxHp < max);
    const u = unit(e, 'a');
    expect(u.maxHp).toBeCloseTo(effectiveStats({ ...h, equipment: { ...h.equipment, armor: { ...armor, durability: 0 } } }).hp, 6);
    expect(u.hp).toBeLessThanOrEqual(u.maxHp);
  });

  it('grava depois da luta; "Quebrado" fica no slot sem bônus', () => {
    const s = { ...world([withWeapon(hero('a'), piece('espada_aco')), hero('b', 'mago')]), expedition: { floor: 1, heroIds: ['a', 'b'], seed: 1, startedAt: NOW, phase: 'battle' as const } };
    const done = resolveBattle(s, 'victory', [], false, NOW, [], [], [], { gear: { a: { weapon: 0, armor: 12.34 } }, near: [], feuds: [] });
    const a = done.heroes[0];
    expect([a.equipment.weapon.durability, a.equipment.armor.durability, a.equipment.weapon.name]).toEqual([0, 12.3, 'Espada de Aço']);
    expect(effectiveStats(a).atk).toBeCloseTo(effectiveStats(withWeapon(a, { name: 'x', bonus: {} })).atk, 6);
    expect(done.heroes[1].equipment).toEqual(s.heroes[1].equipment);
    expect(done.lastResult!.notes!.join()).toMatch(/Espada de Aço/);
  });

  it('a batalha interrompida também gasta, e as Operações não', () => {
    const s = { ...world(CLASSES.map((c, i) => hero(`h${i}`, c, 5))), expedition: { floor: 1, heroIds: ['h0', 'h1', 'h2', 'h3', 'h4'], seed: 9, startedAt: NOW, phase: 'battle' as const } };
    expect(bootState(s, NOW).heroes.some((h) => h.equipment.weapon.durability !== undefined)).toBe(true);
    const op = openRift(world([hero('a', 'guerreiro', 5), hero('b')]), hero('a', 'guerreiro', 5), 1, 0.2, NOW);
    const back = resolveOperations(op, NOW + 2 * HOUR).heroes.find((h) => h.id === 'a')!;
    expect(back.equipment.weapon.durability).toBeUndefined();
  });

  it('reparo custa pelo que falta e pela qualidade; a Forja melhor barateia; o Tônico devolve metade', () => {
    const sword = { ...piece('espada_aco', 'lendaria'), durability: 65 };
    const s = world([withWeapon(hero('a'), sword)]);
    expect(repairCost(s, sword)).toEqual({ gold: 250, minerio_ferro: 4 });
    expect(repairCost(s, { ...sword, durability: 0 })).toEqual({ gold: 500, minerio_ferro: 7 });
    expect(repairCost(s, { ...piece('espada_aco', 'mitica'), durability: 0 })).toEqual({ gold: 900, minerio_ferro: 10, minerio_cristal: 3 });
    const better = { ...s, island: { ...s.island, buildings: { ...s.island.buildings, forge: 5 } } };
    expect(repairCost(better, sword).gold).toBe(190);
    const ref = { heroId: 'a', slot: 'weapon' } as const;
    const fixed = repairItem(s, ref, false, NOW);
    expect([fixed.heroes[0].equipment.weapon.durability, fixed.currency.gold, fixed.inventory.minerio_ferro]).toEqual([undefined, 1e5 - 250, 95]);
    const tonic = repairItem({ ...s, heroes: [withWeapon(s.heroes[0], { ...sword, durability: 0 })] }, ref, true, NOW);
    expect([tonic.heroes[0].equipment.weapon.durability, tonic.inventory.tonico_reparo, tonic.currency.gold]).toEqual([65, 0, 1e5]);
    expect(repairItem(fixed, ref, false, NOW)).toBe(fixed);
  });

  it('reserva sai do baú e volta para ele; ninguém perde peça', () => {
    const sword = piece('espada_aco');
    const s = { ...world([hero('a'), hero('m', 'mago')]), items: [sword] };
    expect(setSpare(s, 'm', sword.id!, NOW)).toBe(s);
    const ready = setSpare(s, 'a', sword.id!, NOW);
    expect([ready.items, ready.heroes[0].spare!.id]).toEqual([[], sword.id]);
    const back = setSpare(ready, 'a', null, NOW);
    expect(back.items.map((i) => i.id)).toEqual([sword.id]);
    expect('spare' in back.heroes[0]).toBe(false);
    expect(canUse(back.heroes[0], back.items[0])).toBe(true);
  });

  /** Andares até a arma quebrar, no Inferno e na faixa do grupo. */
  it.each<[string, Rarity, number, ItemQuality | null, number, number, number]>([
    ['inicial', 1, 10, null, 1, 3, 2], ['Comum', 4, 40, 'comum', 7, 13, 3], ['Lendária', 7, 80, 'lendaria', 32, 44, 8], ['Mítica', 7, 80, 'mitica', 36, 50, 15],
  ])('arma %s dura perto do combinado', (_, rarity, level, quality, from, to, target) => {
    const lives: number[] = [];
    for (let s = 0; s < 3; s++) {
      let st = world(CLASSES.map((c, i) => {
        const h = gainHeroXp({ ...generateHero(mulberry32(100 * s + i), rarity, new Set(), 0, c), id: `b${i}`, traits: ['glutao', 'sociavel'], potential: 'D', levelCap: level, energy: 100 }, 1e9).hero;
        return quality ? { ...h, equipment: { ...h.equipment, weapon: piece(WEAPON[c], quality), armor: piece(c === 'mago' ? 'manto_cristal' : 'placas', quality) } } : h;
      }));
      const done = new Set<string>();
      for (let f = 0; f < 40 && done.size < 5; f++) {
        const r = simulateBattle(st.heroes, from + (f % (to - from + 1)), s * 1000 + f, { wear: true, difficulty: 'inferno' });
        st = applyGear(st, r.report!.gear).state;
        for (const h of st.heroes) if (!done.has(h.id) && isBroken(h.equipment.weapon)) {
          done.add(h.id);
          lives.push(f + 1);
        }
      }
    }
    const mean = lives.reduce((a, b) => a + b, 0) / lives.length;
    expect(mean).toBeGreaterThan(target * 0.7);
    expect(mean).toBeLessThan(target * 1.3);
  }, 30_000);
});

describe('V9 J.3: Luta Desarmada e saque', () => {
  it('×0,85 sem treino, subindo por nível até ×1', () => {
    expect([unarmedLevel({}), unarmedMult({})]).toEqual([0, 0.85]);
    expect(unarmedMult({ unarmed: 1 })).toBeCloseTo(0.8575);
    expect(unarmedMult({ unarmed: techniqueMinutesFor(6) })).toBeCloseTo(0.85 + 7 * 0.0075);
    expect(unarmedInfo({ unarmed: techniqueMinutesFor(6) }).label).toBe('Luta Desarmada Intermediária Nvl. 2');
    expect(unarmedMult({ unarmed: 1e9 })).toBeCloseTo(1);
  });

  it('sobe com minutos no Labirinto, e só nele', () => {
    const s = world([hero('a')]);
    const built = { ...s, island: { ...s.island, buildings: { ...s.island.buildings, maze: 1 } } };
    const after = (b: 'maze' | 'training') => advanceTime({ ...assignTask(built, 'a', b, HOUR, NOW), lastTick: NOW }, NOW + HOUR).state.heroes[0].unarmed;
    expect(after('maze')).toBeCloseTo(60);
    expect(after('training')).toBeUndefined();
  });

  it('só desarmado, só de inimigo armado, chance pela semente, e a arma some ao sair', () => {
    const bare = withWeapon(hero('a', 'guerreiro', 6, { level: 30 }), { ...piece('espada_aco'), durability: 0 });
    const kinds = (kind: 'goblin' | 'slime', h: Hero) => {
      let n = 0;
      for (let seed = 0; seed < 40; seed++) {
        const e = new BattleEngine([h], 1, seed, { wear: true, config: { floor: 1, waves: [[kind]], final: { kind: 'slime', boss: false }, scale: 0.2, chapter: 0 } });
        const seen = until(e, () => e.done);
        if (seen.some((x) => x.type === 'loot')) {
          n++;
          expect(e.heroes[0].arm?.item).toMatchObject({ name: LOOT.name, bonus: { atk: LOOT.atk } });
          expect(e.report!.gear.a?.weapon).toBeUndefined();
        }
      }
      return n;
    };
    const got = kinds('goblin', bare);
    expect(got).toBeGreaterThan(5);
    expect(got).toBeLessThan(25);
    expect(kinds('goblin', { ...bare, unarmed: 1e9 })).toBeGreaterThan(got);
    expect(kinds('slime', bare)).toBe(0);
    expect(kinds('goblin', withWeapon(bare, piece('espada_aco', 'mitica')))).toBe(0);
  });
});

describe('V9 J.2: Habilidades Pessoais', () => {
  const owner = (skill: string, rank: PersonalRank, cls: HeroClass = 'guerreiro'): Hero => {
    for (let i = 0; ; i++) if (personalSkill({ id: `p${i}`, heroClass: cls }).id === skill) return { ...hero('a', cls), id: `p${i}`, personal: { rank, marks: 0 } };
  };

  it('a mesma para o mesmo id, dentro da classe; todas aparecem', () => {
    expect(PERSONAL_SKILLS).toHaveLength(12);
    const seen = new Set<string>();
    for (const cls of CLASSES) for (let i = 0; i < 200; i++) {
      const s = personalSkill({ id: `x${i}`, heroClass: cls });
      expect(personalSkill({ id: `x${i}`, heroClass: cls })).toBe(s);
      expect(s.classes).toContain(cls);
      seen.add(s.id);
    }
    expect(seen.size).toBe(12);
  });

  it('rank F sem efeito; cada rank soma um degrau; EX vale o dobro do S', () => {
    expect(PERSONAL_RANKS.map((r) => RANK_STEP[r])).toEqual([0, 1, 2, 3, 4, 5, 6, 12]);
    const f = owner('pele_ferro', 'F');
    const { personal: _, ...none } = f;
    expect(personalMods(f)).toBeUndefined();
    expect(effectiveStats(f)).toEqual(effectiveStats(none));
    expect(effectiveStats(owner('pele_ferro', 'S')).def / effectiveStats(f).def).toBeCloseTo(1.09);
    expect(effectiveStats(owner('pele_ferro', 'EX')).def / effectiveStats(f).def).toBeCloseTo(1.18);
    expect(100 - changeSanity(owner('vontade', 'A'), -20).sanity).toBeCloseTo(15);
    expect(100 - changeSanity(owner('vontade', 'F'), -20).sanity).toBe(20);
  });

  it('limiares das marcas, e EX só para Desperto', () => {
    expect(PERSONAL_RANKS.map((r) => MARKS_TO_NEXT[r])).toEqual([1, 2, 3, 4, 5, 6, 8, null]);
    let s = world([hero('a')]);
    const ranks: string[] = [];
    for (let i = 0; i < 40; i++) {
      s = awardMarks(s, ['a', 'a'], 'teste', NOW);
      const r = s.heroes[0].personal!.rank;
      if (r !== ranks.at(-1)) ranks.push(r);
      if (i === 0) expect(r).toBe('E');
      if (i === 1) expect(personalProgress(s.heroes[0])).toMatchObject({ rank: 'E', marks: 1, need: 2 });
    }
    expect(ranks).toEqual(['E', 'D', 'C', 'B', 'A', 'S']);
    expect(personalProgress(s.heroes[0])).toMatchObject({ marks: 8, locked: true });
    const woke = settleAwakened({ ...s, heroes: [{ ...s.heroes[0], awakened: true }] }, 'a', NOW);
    expect(woke.heroes[0].personal!.rank).toBe('EX');
    expect(woke.heroes[0].feats.at(-1)!.text).toMatch(/subiu para o rank EX/);
    expect(s.log.some((l) => /subiu para o rank C/.test(l.text))).toBe(true);
  });

  it('cada provação dá uma marca a quem voltou vivo', () => {
    const s = { ...world([hero('a', 'guerreiro', 7), hero('b', 'mago', 7), hero('c', 'arqueiro', 7)]), expedition: { floor: 5, heroIds: ['a', 'b', 'c'], seed: 1, startedAt: NOW, phase: 'battle' as const } };
    const inferno = { ...s, settings: { ...s.settings, difficulty: 'inferno' as const } };
    const report = { gear: {}, near: ['b', 'c'], feuds: [] };
    const marks = (x: GameState) => x.heroes.map((h) => ({ F: 0, E: 1, D: 3 } as Record<string, number>)[h.personal?.rank ?? 'F'] + (h.personal?.marks ?? 0));
    expect(marks(resolveBattle(inferno, 'victory', ['c'], false, NOW, [], [], [], report))).toEqual([1, 2, 0]);
    expect(marks(resolveBattle({ ...s, settings: { ...s.settings, difficulty: 'normal' } }, 'victory', [], false, NOW, [], [], [], report))).toEqual([0, 1, 1]);
    expect(marks(resolveBattle(inferno, 'fled', [], false, NOW, [], [], [], report))).toEqual([0, 0, 0]);
    const red = { ...s, expedition: { ...s.expedition, dungeon: { id: 'minas_minerio' as const, tier: 3 }, redPortal: true } };
    expect(marks(resolveBattle(red, 'victory', ['c'], false, NOW))).toEqual([1, 1, 0]);
    const rift = openRift(world([hero('a', 'guerreiro', 6), hero('b')]), hero('a', 'guerreiro', 6), 1, 0.1, NOW);
    expect(resolveOperations(rift, NOW + 2 * HOUR).heroes.find((h) => h.id === 'a')!.personal?.rank).toBe('E');
  });

  it('Sangue Frio do rank B em diante não entra em Pânico', () => {
    const calm = (r: PersonalRank) => ({ ...owner('sangue_frio', r), sanity: 10 });
    expect([coldBlooded(calm('C')), coldBlooded(calm('B')), coldBlooded(owner('pele_ferro', 'S'))]).toEqual([false, true, false]);
    expect([panicReason(calm('C'), false), panicReason(calm('B'), false)]).toEqual(['sanidade', null]);
  });

  it('a luta ao vivo leva desgaste e rivais pelas mesmas opções', () => {
    const o: BattleOptions = battleOptionsFor(world([hero('a')]), ['a']);
    expect([o.wear, o.rivals]).toEqual([true, undefined]);
    const u: Unit = new BattleEngine([hero('a')], 1, 1, o).heroes[0];
    expect(u.arm!.slot).toBe('weapon');
  });
});
