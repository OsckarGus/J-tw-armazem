import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { CHAPTERS, CONNECTIONS, FLOOR_LORE, chapterOf, isBossFloor } from './towerLore';
import { floorConfig, resolveExpedition, startExpedition } from './tower';
import { BattleEngine, simulateBattle } from './battle/engine';
import { createInitialState, normalizeState, validateSave, SAVE_VERSION } from './state';
import { isVeteran, pickSpeaker } from './codex';
import { generateHero, gainHeroXp } from './heroes';
import { mulberry32 } from './rng';

const T = ['corajoso', 'sortudo'] as [TraitId, TraitId];

function party(level: number, rarity: 1 | 3 | 5 = 3, seed = 1): Hero[] {
  const rng = mulberry32(seed);
  return (['guerreiro', 'escudeiro', 'arqueiro', 'mago', 'assassino'] as const).map((c) => {
    // Teto 60: representa heróis que já passaram pela Síntese (V2.2).
    const h = { ...generateHero(rng, rarity, new Set(), 0, c), traits: T, levelCap: 60 };
    return gainHeroXp(h, 40 * Math.pow(level, 2.5)).hero;
  });
}

describe('história da torre', () => {
  it('tem 50 fragmentos, 10 capítulos e revelação nos chefes', () => {
    expect(FLOOR_LORE).toHaveLength(50);
    expect(CHAPTERS).toHaveLength(10);
    for (const l of FLOOR_LORE) {
      expect(l.chapter).toBe(Math.floor((l.floor - 1) / 5));
      expect(!!l.reveal).toBe(isBossFloor(l.floor));
    }
    for (const c of CONNECTIONS) for (const f of c.floors) expect(f).toBeLessThanOrEqual(c.unlockAt);
  });

  it('andares 1–4 fecham com elite e o 5º com o chefe do capítulo', () => {
    expect(floorConfig(3).final).toEqual({ kind: 'goblin', boss: false });
    expect(floorConfig(5).final).toEqual({ kind: 'sentinela', boss: true });
    expect(floorConfig(10).final.kind).toBe('capataz');
    expect(floorConfig(15).final.kind).toBe('vane');
    expect(floorConfig(20).final.kind).toBe('arcebispo');
    expect(floorConfig(25).final.kind).toBe('soberano');
    expect(chapterOf(12).biome).toBe('muralha');
  });
});

describe('chefes', () => {
  it('cada chefe é vencível por um grupo forte e o combate termina', () => {
    for (const f of [5, 10, 15, 20, 25]) {
      const r = simulateBattle(party(4 + f, 5), f, 7);
      expect(r.phase, `andar ${f}`).toBe('victory');
    }
  });

  it('andar 5 é um muro para um grupo de 1★ nível 1', () => {
    expect(simulateBattle(party(1, 1).slice(0, 2), 5, 3).phase).toBe('defeat');
  });

  it('o Soberano entra na segunda fase e Vane invoca arqueiros', () => {
    const e25 = new BattleEngine(party(30, 5), 25, 11);
    let phase2 = false;
    while (!e25.done) {
      e25.update(1 / 30);
      if (e25.drainEvents().some((ev) => ev.type === 'phase')) phase2 = true;
    }
    expect(phase2).toBe(true);

    const e15 = new BattleEngine(party(20, 5), 15, 11);
    let summoned = false;
    while (!e15.done) {
      e15.update(1 / 30);
      if (e15.units.some((u) => u.summoned)) summoned = true;
    }
    expect(summoned).toBe(true);
  });
});

describe('migração de save v1 → v2', () => {
  it('saves antigos ganham Códice com os andares já vencidos', () => {
    const v1 = JSON.parse(JSON.stringify(createInitialState())) as Partial<GameState> & { codex?: unknown };
    delete v1.codex;
    v1.version = 1;
    v1.tower = { unlocked: 8, bestCleared: 7, clears: 9 };
    expect(validateSave(v1)).toBeNull();
    const s = normalizeState(v1);
    expect(s.version).toBe(SAVE_VERSION);
    expect(Object.keys(s.codex.entries).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.codex.entries[5].recovered).toBe(true);
  });

  it('rejeita save de versão futura', () => {
    expect(validateSave({ ...createInitialState(), version: SAVE_VERSION + 1 })).toMatch(/versão mais nova/);
  });
});

describe('códice', () => {
  it('a primeira vitória arquiva a fala de um sobrevivente, só uma vez', () => {
    const heroes = party(3, 3).slice(0, 3);
    let s: GameState = { ...createInitialState(), heroes };
    s = startExpedition(s, 1, heroes.map((h) => h.id));
    s = resolveExpedition(s, 'victory', [heroes[0].id]);
    const e = s.codex.entries[1];
    expect(e.by).toBeDefined();
    expect(e.heroId).not.toBe(heroes[0].id);
    expect(e.quote).toBe(FLOOR_LORE[0].line);
    const again = resolveExpedition(startExpedition(s, 1, [heroes[1].id]), 'victory', []);
    expect(again.codex.entries[1]).toEqual(e);
  });

  it('veteranos de capítulos anteriores são priorizados e usam a fala de veterano', () => {
    const [a, b] = party(3, 3);
    const vet = { ...b, floorsSurvived: [{ floor: 4, at: 0, victory: true }] };
    expect(isVeteran(vet, 7)).toBe(true);
    expect(isVeteran(vet, 3)).toBe(false);
    expect(isVeteran({ ...a, floorsSurvived: [{ floor: 6, at: 0, victory: true }] }, 8)).toBe(false);
    expect(pickSpeaker([a, vet], 7)?.id).toBe(vet.id);
  });
});
