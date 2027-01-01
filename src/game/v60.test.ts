import { describe, expect, it } from 'vitest';
import type { GameState, Hero, Operation, TraitId } from '../types';
import { DUNGEONS, type DungeonId } from '../data/dungeons';
import { ITEMS, ITEM_ORDER } from '../data/items';
import { addItems, bagText, canSpend, spend } from './inventory';
import { SAVE_VERSION, createInitialState, normalizeState, validateSave } from './state';
import { floorRewards, floorScale } from './tower';
import { battleOptionsFor } from './battleOptions';
import { simulateBattle } from './battle/engine';
import { bootState } from './boot';
import { dungeonConfig, dungeonError, dungeonRewards, dungeonRuns, resolveDungeon, startDungeon } from './dungeons';
import { baseLevelCap, gainHeroXp, generateHero, heroXpToNext } from './heroes';
import { PROMOTE_STONES, promote, promoteError, promoteGold } from './promotion';
import { hashString, mulberry32 } from './rng';
import {
  MAX_GIFTS, draftOperation, giftError, operationHp, operationTimeline, sendGift, startOperation, successChance,
} from './operations/operations';
import { MAX_INFUSIONS, synthError, synthesize } from './synthesis';
import { worldTick } from './worldTick';

describe('inventário', () => {
  const s0 = () => addItems(createInitialState(0), { racao: 3, minerio_ferro: 5 });

  it('toda entrada tem ficha e lugar na ordem de exibição', () => {
    expect([...ITEM_ORDER].sort()).toEqual(Object.keys(ITEMS).sort());
    for (const id of ITEM_ORDER) expect(ITEMS[id].id).toBe(id);
  });

  it('addItems soma e ignora zeros', () => {
    const s = s0();
    expect(s.inventory).toMatchObject({ racao: 3, minerio_ferro: 5, pocao: 0 });
    expect(addItems(s, { racao: 0, pocao: 0 })).toBe(s);
    expect(addItems(s, { racao: 2 }).inventory.racao).toBe(5);
  });

  it('spend recusa sem saldo e não muda nada', () => {
    const s = { ...s0(), currency: { gold: 100, gems: 0 } };
    const copy = JSON.stringify(s);
    expect(canSpend(s, { racao: 3, gold: 100 })).toBe(true);
    expect(spend(s, { racao: 4 })).toBeNull();
    expect(spend(s, { racao: 1, gold: 101 })).toBeNull();
    expect(spend(s, { gems: 1 })).toBeNull();
    const paid = spend(s, { racao: 3, gold: 40 })!;
    expect(paid.inventory.racao).toBe(0);
    expect(paid.currency).toEqual({ gold: 60, gems: 0 });
    expect(JSON.stringify(s)).toBe(copy);
  });

  it('bagText pula o que está zerado', () => {
    expect(bagText({ pocao: 1, minerio_ferro: 3, racao: 0 })).toBe('+1 Poção de Cura, +3 Minério de Ferro');
  });

  it.each([
    [1, true, 'normal', [180, 20, 50, 2, 3, 3, 0, 0]],
    [1, false, 'inferno', [205, 0, 95, 1, 3, 6, 0, 0]],
    [5, true, 'normal', [630, 60, 130, 3, 7, 8, 0, 3]],
    [5, false, 'inferno', [718, 0, 247, 2, 7, 14, 0, 3]],
    [6, true, 'normal', [480, 45, 150, 4, 8, 5, 2, 0]],
    [6, false, 'inferno', [547, 0, 285, 3, 8, 10, 4, 0]],
    [10, true, 'normal', [1080, 98, 230, 5, 12, 11, 5, 4]],
    [10, false, 'inferno', [1231, 0, 437, 4, 12, 20, 9, 4]],
    [24, true, 'normal', [1560, 135, 510, 10, 26, 14, 5, 0]],
    [24, false, 'inferno', [1778, 0, 969, 9, 26, 27, 10, 0]],
    [50, true, 'normal', [4680, 398, 1030, 18, 52, 41, 17, 12]],
    [50, false, 'inferno', [5335, 0, 1957, 17, 52, 77, 31, 11]],
  ] as const)('floorRewards(%i, %s, %s) paga o mesmo que a V5.0, agora em itens', (floor, first, difficulty, old) => {
    const { gold, gems, xp, items: i } = floorRewards(floor, first, difficulty);
    expect([gold, gems, xp, i.livro_habilidade, i.racao, i.minerio_ferro, i.minerio_cristal, i.pedra_promocao]).toEqual(old);
  });
});

describe('save v6 → v7: inventário', () => {
  const v6 = (extra: object = {}) => {
    const { inventory: _i, ...s } = createInitialState(1000);
    return JSON.parse(JSON.stringify({ ...s, version: 6, currency: { gold: 1234, gems: 56, tomes: 7, ingredients: 8, ferro: 9, cristal: 10, essence: 11 }, ...extra })) as Partial<GameState>;
  };

  it('preserva cada quantidade e não soma duas vezes ao reabrir', () => {
    expect(validateSave(v6())).toBeNull();
    const s = normalizeState(v6());
    const want = { livro_habilidade: 7, racao: 8, minerio_ferro: 9, minerio_cristal: 10, pedra_promocao: 11, pocao: 0, pergaminho: 0 };
    expect(s.currency).toEqual({ gold: 1234, gems: 56 });
    expect(s.inventory).toEqual(want);
    expect(normalizeState(JSON.parse(JSON.stringify(s))).inventory).toEqual(want);
  });

  it('converte relatórios de operação e fecha o resultado antigo', () => {
    const report = { id: 'r', templateId: 'ruinas_vale', at: 5, survivorIds: [], deadIds: [], woundedIds: [], seen: false, rewards: { gold: 700, ferro: 12, cristal: 3, essence: 1, xp: 320 } };
    const s = normalizeState(v6({ operations: { active: [], reports: [report] }, lastResult: { floor: 1, rewards: { gold: 1, tomes: 2 } } }));
    expect(s.lastResult).toBeNull();
    const { gold, gems, xp, items } = s.operations.reports[0].rewards;
    expect({ gold, gems, xp }).toEqual({ gold: 700, gems: 0, xp: 320 });
    expect(items).toMatchObject({ minerio_ferro: 12, minerio_cristal: 3, pedra_promocao: 1 });
  });
});

const toLevel = (lv: number) => { let x = 0; for (let l = 1; l < lv; l++) x += heroXpToNext(l); return x; };
const squad = (n: number, lvl: number, rarity: number, seed = 1): Hero[] => {
  const rng = mulberry32(seed);
  const cls = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
  return Array.from({ length: n }, (_, i) => ({
    ...gainHeroXp({ ...generateHero(rng, rarity as Hero['rarity'], new Set(), 0, cls[i]), traits: ['sortudo', 'teimoso'] as [TraitId, TraitId], levelCap: 80 }, toLevel(lvl)).hero,
    id: `h${i}`,
  }));
};
const NOW = new Date(2026, 5, 10, 12).getTime();
const HOUR = 3600_000;
const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, tower: { unlocked: 11, bestCleared: 10, clears: 10 }, ...extra });

describe('Masmorras Diárias', () => {
  const ids = ['h0', 'h1', 'h2'];

  it('configuração determinística, sem chefe, mais forte a cada nível', () => {
    for (const d of DUNGEONS) {
      for (let t = 1; t <= 5; t++) {
        const c = dungeonConfig(d.id, t);
        expect(dungeonConfig(d.id, t)).toEqual(c);
        expect(c.waves).toHaveLength(3);
        expect(c.final.boss).toBe(false);
        expect(c.chapter).toBe(d.chapter);
        expect(c.scale).toBe(floorScale(d.tiers[t - 1].floorEq));
      }
      const [a, b] = [dungeonConfig(d.id, 1), dungeonConfig(d.id, 5)];
      expect(b.scale).toBeGreaterThan(a.scale * 3);
      expect(b.waves.flat().length).toBeGreaterThan(a.waves.flat().length);
    }
  });

  it('recusa nível bloqueado, 4ª entrada e herói em operação; zera no dia seguinte', () => {
    let s = withHeroes(squad(5, 30, 4));
    expect(dungeonError(s, 'despensa', 3, ids, NOW)).toBeNull();
    expect(dungeonError(s, 'despensa', 4, ids, NOW)).toMatch(/Andar 20/);
    expect(startDungeon(s, 'despensa', 4, ids, NOW)).toBe(s);
    for (let i = 1; i <= 3; i++) {
      s = startDungeon(s, 'despensa', 1, ids, NOW + i);
      expect(s.expedition?.dungeon).toEqual({ id: 'despensa', tier: 1 });
      expect(dungeonError(s, 'despensa', 1, ids, NOW + i)).toMatch(/expedição/);
      s = { ...resolveDungeon(s, 'fled', [], false, NOW + i), heroes: s.heroes };
      expect(dungeonRuns(s, 'despensa', NOW)).toBe(i);
    }
    expect(dungeonError(s, 'despensa', 1, ids, NOW)).toMatch(/esgotadas/);
    expect(startDungeon(s, 'despensa', 1, ids, NOW)).toBe(s);
    expect(dungeonError(s, 'minas_minerio', 1, ids, NOW)).toBeNull(); // cada masmorra tem a sua conta
    const tomorrow = NOW + 24 * HOUR;
    expect(dungeonRuns(s, 'despensa', tomorrow)).toBe(0);
    expect(startDungeon(s, 'despensa', 1, ids, tomorrow).dungeons.runs).toEqual({ despensa: 1 });

    const busy = startOperation(withHeroes(squad(5, 40, 4)), 'patrulha_costa', ['h0', 'h1'], NOW);
    expect(dungeonError(busy, 'despensa', 1, ['h0', 'h2'], NOW)).toMatch(/operação/);
  });

  it('derrota não mata, não mexe em Memorial nem Torre e deixa 25% dos itens', () => {
    const s = startDungeon(withHeroes(squad(3, 1, 1)), 'minas_minerio', 2, ids, NOW);
    const r = resolveDungeon(s, 'defeat', ids, false, NOW);
    expect(r.heroes.every((h) => h.alive && h.energy === 0 && h.feats.length === s.heroes[0].feats.length)).toBe(true);
    expect(r.heroes[0].satiety).toBe(Math.max(0, s.heroes[0].satiety - 30));
    for (const k of ['memorial', 'tower', 'codex', 'relics', 'currency'] as const) expect(r[k]).toEqual(s[k]);
    expect(r.inventory.minerio_ferro).toBe(Math.round(Math.round(10 * 1.9) * 0.25));
    expect(r.lastResult).toMatchObject({ deadIds: [], exhaustedIds: ids, dungeon: { id: 'minas_minerio', tier: 2 } });
    expect(r.dungeons.best).toEqual({});
  });

  it.each([
    ['minas_minerio', 1, { minerio_ferro: 6, minerio_cristal: 2 }],
    ['despensa', 3, { racao: 14, pocao: 2, pergaminho: 1 }],
    ['camara_ascensao', 5, { pedra_promocao: 5, livro_habilidade: 2 }],
  ] as [DungeonId, number, object][])('vitória em %s nível %i paga a tabela; Saqueador e dificuldade multiplicam', (id, tier, drops) => {
    const base = withHeroes(squad(3, 30, 4), { tower: { unlocked: 31, bestCleared: 30, clears: 30 }, settings: { difficulty: 'normal', graphics: 'alto' } });
    const s = startDungeon(base, id, tier, ids, NOW);
    const r = resolveDungeon(s, 'victory', ['h2'], false, NOW);
    expect(r.inventory).toMatchObject(drops);
    expect(r.dungeons.best[id]).toBe(tier);
    expect(r.tower).toEqual(s.tower);
    expect(r.heroes.map((h) => h.feats.some((f) => f.kind === 'masmorra'))).toEqual([true, true, false]);
    const boosted = { ...s, master: { ...s.master, mastery: { fortificacoes: 3 } }, settings: { ...s.settings, difficulty: 'inferno' as const } };
    for (const [k, n] of Object.entries(drops)) expect(dungeonRewards(boosted, id, tier).items[k as 'racao']).toBe(Math.round(n * 1.6 * 1.9));
  });

  it('grupo 3★ Nv.20 vence o nível I no Inferno; recém-invocados perdem', () => {
    const wins = (id: DungeonId, lvl: number, rarity: number, n: number) => Array.from({ length: 8 }, (_, seed) => {
      const s = startDungeon(withHeroes(squad(n, lvl, rarity, seed + 1)), id, 1, squad(n, 1, 1).map((h) => h.id), NOW);
      return simulateBattle(s.heroes, s.expedition!.floor, seed, battleOptionsFor(s, s.expedition!.heroIds)).phase === 'victory';
    }).filter(Boolean).length;
    for (const d of DUNGEONS) {
      expect(wins(d.id, 20, 3, 4)).toBe(8);
      expect(wins(d.id, 1, 1, 3)).toBe(0);
    }
  });

  it('batalha interrompida é resolvida ao abrir, sem morte', () => {
    const s = startDungeon(withHeroes(squad(3, 1, 1)), 'despensa', 1, ids, NOW);
    const r = bootState(JSON.parse(JSON.stringify({ ...s, expedition: { ...s.expedition!, phase: 'battle' } })), NOW + 1000);
    expect(r.expedition).toBeNull();
    expect(r.heroes.every((h) => h.alive)).toBe(true);
    expect(r.lastResult).toMatchObject({ outcome: 'defeat', auto: true, deadIds: [] });
  });
});

describe('ilha Santuário', () => {
  it('save v6 com Fenda pendente e prédio danificado abre limpo, sem penalidade', () => {
    const base = withHeroes(squad(2, 10, 2), { version: 6 });
    const raw = JSON.parse(JSON.stringify({
      ...base,
      invasion: { pending: { level: 5, since: 0, seed: 1, started: true }, lastAt: 0, milestone: 1, defended: 2, damaged: { library: { since: 0, repairEndsAt: null } }, lastResult: null },
    }));
    const s = bootState(raw, NOW);
    expect(s).not.toHaveProperty('invasion');
    expect(s.heroes.map((h) => h.energy)).toEqual(base.heroes.map((h) => h.energy));
    expect(s.island.buildings).toEqual(base.island.buildings);
    expect(s.log.filter((l) => l.text.includes('Santuário'))).toHaveLength(1);
    expect(bootState(JSON.parse(JSON.stringify(s)), NOW).log.filter((l) => l.text.includes('Santuário'))).toHaveLength(1);
  });

  it('o relógio do mundo não abre mais Fendas', () => {
    const s = worldTick(withHeroes(squad(2, 10, 2)), NOW + 30 * 24 * HOUR);
    expect(s).not.toHaveProperty('invasion');
    expect(s.log.some((l) => /Fenda/.test(l.text))).toBe(false);
  });
});

describe('Câmara de Promoção', () => {
  const ready = (rarity: number, stones: number, gold = 1e6) => {
    const s = withHeroes(squad(3, baseLevelCap(rarity), rarity));
    return addItems({ ...s, currency: { gold, gems: 0 } }, { pedra_promocao: stones });
  };

  it('exige nível máximo, Pedras e Ouro; recusar não muda nada', () => {
    const low = addItems(withHeroes(squad(1, 5, 2)), { pedra_promocao: 99 });
    expect(promoteError(low, 'h0')).toMatch(/Nv\.20/);
    expect(promote(low, 'h0')).toBe(low);
    expect(promoteError(ready(3, 5), 'h0')).toMatch(/precisa de 6/);
    expect(promoteError(ready(3, 6, 10), 'h0')).toMatch(/Ouro/);
  });

  it('gasta Pedras e Ouro, sobe atributos e teto e não consome ninguém', () => {
    const s = ready(3, 10);
    const r = promote(s, 'h0', 7);
    expect(r.heroes).toHaveLength(3);
    expect(r.heroes.slice(1)).toEqual(s.heroes.slice(1));
    expect(r.heroes[0]).toMatchObject({ rarity: 4, level: s.heroes[0].level });
    expect(r.heroes[0].stats.atk).toBeGreaterThan(s.heroes[0].stats.atk);
    expect(r.heroes[0].feats.at(-1)).toMatchObject({ at: 7, kind: 'promovido' });
    expect(r.inventory.pedra_promocao).toBe(10 - PROMOTE_STONES[3]);
    expect(r.currency.gold).toBe(1e6 - promoteGold(3));
  });

  it('6★ → 7★ funciona e 7★ recusa', () => {
    const r = promote(ready(6, 20), 'h0');
    expect(r.heroes[0].rarity).toBe(7);
    expect(promoteError(addItems(r, { pedra_promocao: 99 }), 'h0')).toMatch(/7★/);
  });
});

describe('Câmara de Síntese: infundir', () => {
  const infuse = { kind: 'infuse' } as const;
  const start = () => ({ ...withHeroes(squad(5, 10, 3)), currency: { gold: 5000, gems: 0 } });

  it('soma 2% × raridade dos atributos base, remove doadores e devolve o que eles usavam', () => {
    const s = start();
    s.heroes[1].equipment.weapon = { id: 'it1', name: 'Espada de Aço', bonus: { atk: 12 }, slot: 'weapon', classes: [] };
    const r = synthesize(s, 'h0', ['h1', 'h2'], infuse, 5);
    for (const k of ['hp', 'atk', 'def', 'agi', 'int'] as const) {
      expect(r.heroes[0].stats[k]).toBeCloseTo(s.heroes[0].stats[k] + 0.06 * (s.heroes[1].stats[k] + s.heroes[2].stats[k]), 6);
    }
    expect(r.heroes.map((h) => h.id)).toEqual(['h0', 'h3', 'h4']);
    expect(r.heroes[0].infusions).toBe(2);
    expect(r.items.map((i) => i.id)).toEqual(['it1']);
    expect(r.memorial).toEqual([]);
    expect(r.currency.gold).toBe(4600);
  });

  it('respeita o limite por herói e exige ao menos 1 doador', () => {
    const s = start();
    expect(synthError(s, 'h0', [], infuse)).toMatch(/doador/);
    s.heroes[0].infusions = MAX_INFUSIONS - 1;
    expect(synthError(s, 'h0', ['h1', 'h2'], infuse)).toMatch(/mais 1/);
    const r = synthesize(s, 'h0', ['h1'], infuse);
    expect(r.heroes[0].infusions).toBe(MAX_INFUSIONS);
    expect(synthError(r, 'h0', ['h2'], infuse)).toMatch(/já recebeu/);
  });
});

describe('Presentes nas Operações', () => {
  const MIN = 60_000;
  const op: Operation = {
    id: 'op1', templateId: 'ruinas_vale', heroIds: ['h0', 'h1'], startedAt: 1000, endsAt: 1000 + 4 * HOUR, seed: 1, difficulty: 'inferno', chapter: 0,
    snapshot: [
      { heroId: 'h0', name: 'Pyasan', hp: 330, atk: 44, def: 25, agi: 15, int: 9 },
      { heroId: 'h1', name: 'Noae', hp: 190, atk: 12, def: 10, agi: 14, int: 40 },
    ],
    gifts: [],
  };
  /** Estado com a operação em andamento e a mochila cheia. */
  const live = (o: Operation = op): GameState => {
    const s = withHeroes(squad(2, 10, 2));
    return addItems({ ...s, operations: { ...s.operations, active: [o] } }, { racao: 9, pocao: 9, pergaminho: 9 });
  };
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

  it('os suprimentos da V5 viram Rações e a linha do tempo fica idêntica à gravada na V5', () => {
    const { gifts: _, ...v5 } = op;
    // hash da linha do tempo inteira, gravado rodando o código da V5.0
    for (const [seed, hash] of [[1, 43250893], [4, 949260155], [7, 2398866131], [9, 984855516], [13, 3797944984], [14, 2529649268], [21, 351820906], [30, 1492973586], [39, 2335125275]]) {
      const raw = { ...createInitialState(0), version: 6, operations: { active: [{ ...v5, seed, supplies: [{ at: 1000 + 50 * MIN }, { at: 1000 + 125 * MIN }] }], reports: [] } };
      const moved = normalizeState(JSON.parse(JSON.stringify(raw))).operations.active[0];
      expect(moved.gifts).toEqual([{ at: 1000 + 50 * MIN, item: 'racao', targetId: null }, { at: 1000 + 125 * MIN, item: 'racao', targetId: null }]);
      expect('supplies' in moved).toBe(false);
      expect(hashString(JSON.stringify(operationTimeline(moved, moved.endsAt)))).toBe(hash);
    }
  });

  it('um presente não muda o passado, e pedir mais tempo só acrescenta eventos', () => {
    const mid = 1000 + 100 * MIN;
    for (const seed of seeds.slice(0, 12)) {
      const o = { ...op, seed };
      const past = operationTimeline(o, mid - 1);
      for (const item of ['racao', 'pocao', 'pergaminho'] as const) {
        const g = { ...o, gifts: [{ at: mid, item, targetId: item === 'pocao' ? 'h0' : null }] };
        const full = operationTimeline(g, g.endsAt);
        expect(full.slice(0, past.length)).toEqual(past);
        for (let t = g.startedAt; t < g.endsAt; t += 11 * MIN) {
          const part = operationTimeline(g, t);
          expect(full.slice(0, part.length)).toEqual(part);
        }
      }
    }
  });

  it('a Poção cura só o alvo', () => {
    const o = { ...op, seed: 4 };
    const at = 1000 + 100 * MIN;
    const before = operationHp(o, at);
    const after = operationHp({ ...o, gifts: [{ at, item: 'pocao', targetId: 'h1' }] }, at);
    expect(after.h1).toBeCloseTo(Math.min(1, before.h1 + 0.6), 9);
    expect(after.h0).toBe(before.h0);
  });

  it('o Pergaminho corta 40% do dano por 1 hora, e só depois de enviado', () => {
    let seen = 0;
    for (const seed of seeds) {
      const o = { ...op, seed };
      const gifts = [{ at: 1000 + 1, item: 'pergaminho' as const, targetId: null }];
      const bare = operationTimeline(o, 1000 + 59 * MIN).find((e) => e.kind === 'combate');
      if (!bare) continue;
      const guarded = operationTimeline({ ...o, gifts }, 1000 + 59 * MIN).find((e) => e.kind === 'combate')!;
      if (bare.hp.h0 <= 0.01 || bare.hp.h0 === 1) continue;
      expect(1 - guarded.hp.h0).toBeCloseTo((1 - bare.hp.h0) * 0.6, 9);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('Poção no meio do combate salva quem acabou de cair', () => {
    let saved = 0;
    for (const seed of seeds) {
      const o = { ...op, seed, snapshot: op.snapshot.map((h) => ({ ...h, hp: 90 })) };
      const fall = operationTimeline(o, o.endsAt).find((e) => e.kind === 'queda');
      if (!fall) continue;
      const g = { ...o, gifts: [{ at: fall.at - 2 * MIN, item: 'pocao' as const, targetId: fall.heroId! }] };
      expect(operationHp(g, fall.at)[fall.heroId!]).toBeGreaterThan(0);
      saved++;
    }
    expect(saved).toBeGreaterThan(5);
  });

  it('gasta o item, respeita o limite e recusa sem estoque, sem ferido e com alvo errado', () => {
    const s = live();
    expect(giftError(s, 'op1', 'racao', null, 1000)).toMatch(/ferido/);
    expect(giftError(s, 'op1', 'pocao', 'h0', 1000)).toMatch(/ferido/);
    expect(giftError(s, 'op1', 'pergaminho', null, 1000)).toBeNull();
    expect(sendGift(s, 'nada', 'pergaminho', null, 2000)).toBe(s);
    // momento em que há alguém ferido
    const at = operationTimeline({ ...op, seed: 4 }, op.endsAt).find((e) => e.kind === 'combate')!.at + MIN;
    const w = live({ ...op, seed: 4 });
    expect(giftError(w, 'op1', 'pocao', null, at)).toMatch(/Escolha/);
    expect(giftError(w, 'op1', 'pocao', 'h9', at)).toMatch(/Escolha/);
    expect(giftError({ ...w, inventory: { ...w.inventory, pocao: 0 } }, 'op1', 'pocao', 'h1', at)).toMatch(/inventário/);
    let r = sendGift(w, 'op1', 'pocao', 'h1', at);
    expect(r.inventory.pocao).toBe(8);
    expect(r.master.energy).toBe(w.master.energy);
    expect(r.operations.active[0].gifts).toEqual([{ at, item: 'pocao', targetId: 'h1' }]);
    while (r.operations.active[0].gifts.length < MAX_GIFTS) r = sendGift(r, 'op1', 'pergaminho', null, at + 1);
    expect(giftError(r, 'op1', 'pergaminho', null, at + 2)).toMatch(/Limite de 5/);
  });
});

describe('Provação dos Gêmeos de Elite', () => {
  it('sempre tem o duelo e é mais letal que a Provação das Ruínas', () => {
    let twins = 0;
    let ruins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = withHeroes(squad(1, 16, 2, seed));
      const g = draftOperation(s, 'provacao_gemeos', ['h0'], 1000)!;
      twins += successChance(g);
      ruins += successChance(draftOperation(s, 'provacao_ruinas', ['h0'], 1000)!);
      const strong = { ...g, snapshot: g.snapshot.map((h) => ({ ...h, hp: 1e6 })) };
      expect(operationTimeline(strong, g.endsAt).some((e) => e.kind === 'elite')).toBe(true);
    }
    expect(twins).toBeLessThan(ruins);
    const two = withHeroes(squad(2, 24, 3));
    expect(startOperation(two, 'provacao_gemeos', ['h0', 'h1'], 5)).toBe(two);
  });
});

describe('save v6 completo → v7', () => {
  const MIN = 60_000;
  /** Save como a V5.0 gravava: recursos em `currency`, Fenda aberta, prédio danificado, operação com suprimento. */
  const save = () => {
    const heroes = squad(4, 20, 2).map((h, i): Hero => ({
      ...h, levelCap: baseLevelCap(h.rarity),
      scars: i === 1 ? [{ id: 'c1', kind: 'olho', from: 'Andar 5', at: 7 }] : [],
      feats: [{ at: 3, kind: 'chefe', text: 'Venceu o Andar 5' }],
      floorsSurvived: [{ floor: 5, at: 3, victory: true }],
    }));
    const base = withHeroes(heroes, {
      version: 6,
      codex: { entries: { 1: { floor: 1, at: 2, text: 'Pista' } as unknown as GameState['codex']['entries'][number] } },
      bonds: { 'h0|h1': 40 },
    });
    base.master = { ...base.master, level: 8, xp: 77, mastery: { fortificacoes: 2 } };
    base.discipline = { ...base.discipline, log: { '2026-06': { d1: 'c' } }, names: { d1: 'Treino' }, lastClosedDay: '2026-06-09' };
    base.island = { ...base.island, buildings: { training: 3, library: 4, kitchen: 2, forge: 1 } };
    const started = NOW - 90 * MIN;
    const op = draftOperation(base, 'ruinas_vale', ['h2', 'h3'], started)!;
    const { gifts: _g, ...old } = { ...op, seed: 14 };
    const { inventory: _i, dungeons: _d, ...rest } = base;
    return {
      op: old, base,
      raw: JSON.parse(JSON.stringify({
        ...rest,
        heroes: heroes.map(({ infusions: _n, ...h }) => h),
        currency: { gold: 90_000, gems: 321, tomes: 4, ingredients: 13, ferro: 55, cristal: 21, essence: 12 },
        operations: { active: [{ ...old, supplies: [{ at: started + 50 * MIN }] }], reports: [] },
        invasion: { pending: { level: 10, since: NOW - HOUR, seed: 3, started: true }, lastAt: 1, milestone: 2, defended: 4, damaged: { kitchen: { since: NOW - HOUR, repairEndsAt: NOW + HOUR } }, lastResult: null },
        lastResult: { floor: 9, victory: true, rewards: { gold: 5, tomes: 1 } },
      })) as Partial<GameState>,
    };
  };

  it('recursos, operação e regras novas entram; Fenda e dano saem', () => {
    const { raw, op } = save();
    expect(validateSave(raw)).toBeNull();
    const s = normalizeState(raw);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(7);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.currency).toEqual({ gold: 90_000, gems: 321 });
    expect(s.inventory).toEqual({ livro_habilidade: 4, racao: 13, minerio_ferro: 55, minerio_cristal: 21, pedra_promocao: 12, pocao: 0, pergaminho: 0 });
    expect(s).not.toHaveProperty('invasion');
    expect(s.lastResult).toBeNull();
    expect(s.dungeons).toEqual({ day: '', runs: {}, best: {} });
    expect(s.heroes.every((h) => h.infusions === 0)).toBe(true);
    const moved = s.operations.active[0];
    const gifts = [{ at: op.startedAt + 50 * MIN, item: 'racao' as const, targetId: null }];
    expect(moved).toEqual({ ...op, gifts });
    expect(operationTimeline(moved, moved.endsAt)).toEqual(operationTimeline({ ...op, gifts }, op.endsAt));
  });

  it('heróis, Códice, Disciplina, Maestria, feitos, cicatrizes e prédios ficam intactos', () => {
    const { raw, base } = save();
    const s = normalizeState(raw);
    expect(s.heroes).toEqual(base.heroes);
    for (const k of ['codex', 'discipline', 'bonds', 'island', 'tower', 'memorial', 'relics', 'missions', 'settings', 'gacha', 'powers'] as const) expect(s[k]).toEqual(normalizeState(JSON.parse(JSON.stringify(base)))[k]);
    expect(s.master).toEqual(base.master);
    expect(s.discipline.log).toEqual({ '2026-06': { d1: 'c' } });
    expect(s.codex.entries).toHaveProperty('1');
  });

  it('abre com um só aviso, promove quem está no máximo e reabre igual', () => {
    const s = bootState(save().raw, NOW);
    expect(s.log.filter((l) => l.text.startsWith('Atualização 6.0'))).toHaveLength(1);
    expect(promoteError(s, 'h0')).toBeNull();
    expect(promote(s, 'h0').heroes[0].rarity).toBe(3);
    const again = bootState(JSON.parse(JSON.stringify(s)), NOW);
    expect(again.inventory).toEqual(s.inventory);
    expect(again.log.filter((l) => l.text.startsWith('Atualização 6.0'))).toHaveLength(1);
  });
});
