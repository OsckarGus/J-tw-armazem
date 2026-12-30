import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { DUNGEONS, type DungeonId } from '../data/dungeons';
import { ITEMS, ITEM_ORDER } from '../data/items';
import { addItems, bagText, canSpend, spend } from './inventory';
import { createInitialState, normalizeState, validateSave } from './state';
import { floorRewards, floorScale } from './tower';
import { battleOptionsFor } from './battleOptions';
import { simulateBattle } from './battle/engine';
import { bootState } from './boot';
import { dungeonConfig, dungeonError, dungeonRewards, dungeonRuns, resolveDungeon, startDungeon } from './dungeons';
import { baseLevelCap, gainHeroXp, generateHero, heroXpToNext } from './heroes';
import { startOperation } from './operations/operations';
import { PROMOTE_STONES, promote, promoteError, promoteGold } from './promotion';
import { mulberry32 } from './rng';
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
