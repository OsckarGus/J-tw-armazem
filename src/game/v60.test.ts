import { describe, expect, it } from 'vitest';
import type { GameState } from '../types';
import { ITEMS, ITEM_ORDER } from '../data/items';
import { addItems, bagText, canSpend, spend } from './inventory';
import { createInitialState, normalizeState, validateSave } from './state';
import { floorRewards } from './tower';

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
