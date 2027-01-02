import { describe, expect, it } from 'vitest';
import { DECOR } from '../data/decor';
import { heightAt, wallPieces } from '../render/iso/isoGrid';
import { Ground, getIslandMap, groundAt, isWalkable } from '../render/island/layout';
import { reducer } from '../store/reducer';
import type { BuildingId, GameState, PlotId } from '../types';
import { killHeroes } from './death';
import { DECOR_SPOTS, HOME_LAYOUT, PLOTS, applyStyle, buildingDoor, buildingRect, confirmStyle, decorError, defaultIslandStyle, homePlot, layoutOf, plotOf, plotSize, sellPrice, styleError, swapCost, swapError } from './islandLayout';
import { ALEMBICS, ANVIL, BONFIRE, BRIDGES, BUILDINGS, CAULDRON, DOCK, DUMMIES, HILL, MONUMENT_SLOTS, PLAZA, PORTAL, RIVER, RIVER_HALF, SECTORS, inRect, riverX } from './islandMap';
import { createInitialState, normalizeState } from './state';
import { party, withHeroes } from './v90.test';

const NOW = Date.UTC(2026, 9, 10, 12);
const IDS = Object.keys(BUILDINGS) as BuildingId[];
const rich = (extra: Partial<GameState> = {}) => withHeroes(party(3, 20, 3), { currency: { gold: 1e5, gems: 0 }, ...extra });
const ranked = (s: GameState, rank: GameState['lobby']['rank']): GameState => ({ ...s, lobby: { ...s.lobby, rank } });

describe('F.2: lotes', () => {
  it('sem trocas, tudo fica exatamente onde islandMap.ts diz', () => {
    const s = createInitialState(NOW);
    for (const b of IDS) {
      expect(buildingRect(s, b)).toEqual(BUILDINGS[b].rect);
      expect(buildingDoor(s, b)).toEqual(BUILDINGS[b].door);
      expect(layoutOf(s).sites[b].slots).toEqual(BUILDINGS[b].slots);
      expect(layoutOf(s).sites[b].sector).toEqual(SECTORS[b]);
    }
    const { anvil, cauldron, alembics, dummies } = HOME_LAYOUT;
    expect([anvil, cauldron, alembics, dummies]).toEqual([ANVIL, CAULDRON, ALEMBICS, DUMMIES]);
  });

  it('três lotes grandes e cinco médios; só troca entre iguais', () => {
    expect(IDS.filter((b) => plotSize(b) === 'grande')).toEqual(['training', 'mansion', 'maze']);
    const s = rich();
    for (const b of IDS) for (const p of Object.keys(PLOTS) as PlotId[]) {
      const no = swapError(s, b, p);
      if (p === homePlot(b)) expect(no).toMatch(/já está/);
      else if (PLOTS[p].size === plotSize(b)) expect(no).toBeNull();
      else expect(no).toMatch(/mesmo tamanho/);
    }
  });

  it('a troca cobra 200 × nível médio, põe um no lugar do outro e volta ao zero ao desfazer', () => {
    const s0 = rich();
    const s = { ...s0, island: { ...s0.island, buildings: { ...s0.island.buildings, library: 4, kitchen: 1 } } };
    expect(swapCost(s, 'library', 'kitchen')).toBe(500);
    const a = applyStyle(s, { kind: 'swap', building: 'library', plot: homePlot('kitchen') });
    expect([plotOf(a, 'library'), plotOf(a, 'kitchen'), a.currency.gold]).toEqual(['p3', 'p2', 1e5 - 500]);
    expect(a.island).toBe(s.island);
    expect(applyStyle(a, { kind: 'swap', building: 'library', plot: 'p2' }).islandStyle.plots).toEqual({});
    expect(swapError({ ...s, currency: { gold: 499, gems: 0 } }, 'library', 'p3')).toBe('Falta Ouro.');
  });

  it('não troca com gente trabalhando em nenhum dos dois', () => {
    const s0 = rich();
    const s = { ...s0, heroes: s0.heroes.map((h, i) => (i ? h : { ...h, task: { building: 'kitchen' as const, endsAt: NOW + 1e6, startedAt: NOW } })) } as GameState;
    expect(swapError(s, 'library', 'p3')).toMatch(/trabalhando/);
    expect(swapError(s, 'kitchen', 'p2')).toMatch(/trabalhando/);
    expect(swapError(s, 'library', 'p4')).toBeNull();
  });

  it('em qualquer troca possível, prédio, porta e postos cabem nos muros e em chão firme', () => {
    for (const a of IDS) for (const b of IDS) {
      if (a >= b || plotSize(a) !== plotSize(b)) continue;
      const s = applyStyle(rich(), { kind: 'swap', building: a, plot: homePlot(b) });
      const layout = layoutOf(s);
      for (const id of [a, b]) {
        const { rect: r, door, slots, sector } = layout.sites[id];
        const tag = `${a}/${b}: ${id}`;
        expect([r.w, r.h], tag).toEqual([BUILDINGS[id].rect.w, BUILDINGS[id].rect.h]);
        expect(r.x >= sector.x0 && r.y >= sector.y0 && r.x + r.w <= sector.x1 && r.y + r.h <= sector.y1, tag).toBe(true);
        for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) expect(heightAt(x, y), tag).toBe(1);
        expect(slots).toHaveLength(6);
        for (const p of [door, ...slots]) {
          expect(isWalkable(p.x, p.y, layout), `${tag} ${p.x},${p.y}`).toBe(true);
          expect(inRect({ x: sector.x0, y: sector.y0, w: sector.x1 - sector.x0, h: sector.y1 - sector.y0 }, p.x, p.y), tag).toBe(true);
        }
        slots.forEach((p, i) => slots.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y), tag).toBeGreaterThanOrEqual(7)));
      }
    }
  });
});

describe('F.2: enfeites', () => {
  it('24 pontos que não cruzam prédio, muro, rio, ponte, praça, Portal nem cais', () => {
    const spots = Object.values(DECOR_SPOTS);
    expect(spots).toHaveLength(24);
    const m = getIslandMap();
    for (const p of spots) {
      const tag = `${p.x},${p.y}`;
      expect(groundAt(p.x, p.y), tag).toBe(Ground.Grass);
      expect(heightAt(p.x, p.y), tag).toBe(1);
      // nos setores de prédio não cabe enfeite, com ou sem trocas
      for (const [id, s] of Object.entries(SECTORS)) if (id !== 'vila') expect(inRect({ x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0 }, p.x, p.y, 5), `${tag} ${id}`).toBe(false);
      for (const w of wallPieces()) expect(inRect(w.axis === 'x' ? { x: w.x, y: w.y, w: w.len, h: 0 } : { x: w.x, y: w.y, w: 0, h: w.len }, p.x, p.y, 5), tag).toBe(false);
      if (p.y > RIVER[0].y) expect(Math.abs(p.x - riverX(p.y)), tag).toBeGreaterThan(RIVER_HALF + 6);
      for (const r of [...BRIDGES, DOCK, HILL]) expect(inRect(r, p.x, p.y, 6), tag).toBe(false);
      for (const [o, far] of [[PLAZA, 26], [PORTAL, 30], [BONFIRE, 26], ...MONUMENT_SLOTS.map((q) => [q, 13] as const)] as const) expect(Math.hypot(o.x - p.x, o.y - p.y), tag).toBeGreaterThan(far);
      for (const o of [...m.trees, ...m.lamps]) expect(Math.hypot(o.x - p.x, o.y - p.y), tag).toBeGreaterThan(8);
    }
    spots.forEach((p, i) => spots.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(14)));
  });

  it('custa Ouro, pede Patente e a venda devolve metade', () => {
    const s = rich();
    const a = applyStyle(s, { kind: 'decor', spot: 'd1', id: 'canteiro' });
    expect([a.currency.gold, a.islandStyle.decor]).toEqual([1e5 - DECOR.canteiro.gold, { d1: 'canteiro' }]);
    expect(decorError(a, 'd1', 'lanterna')).toMatch(/Venda/);
    const b = applyStyle(a, { kind: 'sell', spot: 'd1' });
    expect([b.currency.gold, b.islandStyle.decor]).toEqual([1e5 - DECOR.canteiro.gold + sellPrice('canteiro'), {}]);
    expect(sellPrice('canteiro')).toBe(50);
    for (const [id, rank, below] of [['fonte', 'C', 'D'], ['estatua:h0', 'B', 'C'], ['runa', 'A', 'B']] as const) {
      expect(decorError(ranked(s, below), 'd2', id)).toBe(`Libera na Patente ${rank}.`);
      expect(decorError(ranked(s, rank), 'd2', id)).toBeNull();
    }
    expect(decorError({ ...s, currency: { gold: 0, gems: 999 } }, 'd2', 'canteiro')).toBe('Falta Ouro.');
    expect(decorError(s, 'd99', 'canteiro')).not.toBeNull();
  });

  it('estátua é de alguém vivo ou do Memorial, e é só pedra', () => {
    const s = ranked(killHeroes(rich(), ['h1'], { floor: 3, witnessIds: [] }, NOW), 'S');
    expect(decorError(s, 'd1', 'estatua:ninguem')).toMatch(/Escolha/);
    const a = applyStyle(s, { kind: 'decor', spot: 'd1', id: 'estatua:h1' });
    expect(a.islandStyle.decor.d1).toBe('estatua:h1');
    expect(a.heroes).toBe(s.heroes);
    expect(a.memorial).toBe(s.memorial);
  });
});

describe('F.4: confirmar a edição', () => {
  it('aplica todos os passos de uma vez, ou nenhum', () => {
    const s = rich();
    const ok = reducer(s, { type: 'ISLAND_STYLE', steps: [{ kind: 'theme', theme: 'niflheim' }, { kind: 'banner', color: '#dc2626' }, { kind: 'swap', building: 'maze', plot: 'p7' }] })!;
    expect(ok.islandStyle).toMatchObject({ theme: 'niflheim', banner: '#dc2626', plots: { maze: 'p7', mansion: 'p8' } });
    expect(confirmStyle(s, [{ kind: 'theme', theme: 'eldorado' }, { kind: 'sell', spot: 'd1' }])).toBe(s);
    expect(styleError(s, { kind: 'banner', color: 'red' })).not.toBeNull();
  });
});

describe('F.5: save e textos', () => {
  it('save antigo ganha o estilo de sempre e guarda a ilha intacta', () => {
    const { islandStyle: _, ...old } = { ...createInitialState(NOW), version: 9 };
    const s = normalizeState(old, NOW);
    expect(s.islandStyle).toEqual(defaultIslandStyle());
    expect(s.island).toEqual(old.island);
    const styled = applyStyle(rich(), { kind: 'swap', building: 'forge', plot: 'p2' });
    expect(normalizeState(JSON.parse(JSON.stringify(styled)), NOW).islandStyle).toEqual(styled.islandStyle);
  });

  it('arranjo impossível num save editado volta ao de sempre, sem derrubar o jogo', () => {
    const bad = { ...createInitialState(NOW), islandStyle: { theme: 'x', plots: { maze: 'p2' }, decor: { d1: 'nada', d2: 'canteiro' }, banner: '#dc2626' } } as unknown as GameState;
    expect(normalizeState(bad, NOW).islandStyle).toEqual({ theme: 'livre', plots: {}, decor: { d2: 'canteiro' }, banner: '#dc2626' });
  });

  it('a interface chama o lugar do jogador de Lobby, nunca de Ilha ou Base', () => {
    const files = import.meta.glob<string>(['../components/**/*.tsx', '../data/*.ts', './!(*.test).ts'], { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(100);
    const bad: string[] = [];
    for (const [file, text] of Object.entries(files)) {
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const line of code.split('\n')) {
        // desde a V10.0 o lugar é o Lobby. Só os registros da Torre falam de ilhas: são o chão onde os Lobbies ficam
        // e os três textos que outros testes fixam, trocados por `lobbyText` na hora de mostrar
        const fixed = file.endsWith('data/place.ts') || (/gemShop|data\/tutorial/.test(file) && /Só na Ilha|sua Ilha/.test(line));
        if ((/\bIlhas?\b|[^/\w]ilhas?\b/.test(line) && !file.includes('towerLore') && !fixed) || /\b(sua|na|da|a) Base\b/.test(line)) bad.push(`${file}: ${line.trim().slice(0, 120)}`);
      }
    }
    expect(bad).toEqual([]);
    expect(Object.values(files).filter((t) => /\bLobby\b/.test(t)).length).toBeGreaterThan(20);
  });
});
