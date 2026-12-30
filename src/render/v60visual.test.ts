import { describe, expect, it } from 'vitest';
import { BONFIRE, BUILDINGS, PORTAL, SECTORS } from '../game/islandMap';
import { mulberry32 } from '../game/rng';
import { getIslandMap } from './island/layout';
import { COLS, ROWS, elevationGrid, heightAt, riverCells, wallPieces } from './iso/isoGrid';
import { ISO_CANVAS, MAX_Z, boxDepth, depthAmong, isoDepth, isoToWorld, planeToWorld, worldToIso } from './iso/projection';

const points = (n: number) => {
  const rng = mulberry32(60);
  return Array.from({ length: n }, () => ({ x: rng() * 480, y: rng() * 360 }));
};

describe('projeção isométrica', () => {
  it('ida e volta com erro menor que 0,5 px, no plano e em qualquer altura', () => {
    for (const z of [0, 1, 2, 3, 0.5, 1.75]) {
      for (const p of points(200)) {
        const s = worldToIso(p.x, p.y, z);
        const q = isoToWorld(s.sx, s.sy, () => z);
        expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.5);
      }
    }
  });

  it('no terreno da ilha, todo ponto visível volta para o mesmo lugar', () => {
    let seen = 0;
    for (const p of points(400)) {
      const z = heightAt(p.x, p.y);
      const s = worldToIso(p.x, p.y, z);
      // atrás de um degrau mais alto o ponto não aparece na tela: ali vale o da frente
      let hidden = false;
      for (let k = MAX_Z; k > z; k -= 0.05) {
        const f = planeToWorld(s.sx, s.sy, k);
        if (heightAt(f.x, f.y) >= k) hidden = true;
      }
      if (hidden) continue;
      seen++;
      const q = isoToWorld(s.sx, s.sy, heightAt);
      expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.5);
    }
    expect(seen).toBeGreaterThan(200);
  });

  it('isoDepth: mais ao sul ou a leste desenha por cima', () => {
    expect(isoDepth(100, 110)).toBeGreaterThan(isoDepth(100, 100));
    expect(isoDepth(110, 100)).toBeGreaterThan(isoDepth(100, 100));
  });

  it('junto de um prédio, quem está na frente da face fica por cima e quem está atrás fica por baixo', () => {
    for (const { rect } of Object.values(BUILDINGS)) {
      const at = (x: number, y: number) => depthAmong(x, y, [rect]);
      const b = boxDepth(rect);
      for (const k of [0.02, 0.5, 0.98]) {
        expect(at(rect.x + rect.w * k, rect.y + rect.h + 1)).toBeGreaterThan(b);
        expect(at(rect.x + rect.w + 1, rect.y + rect.h * k)).toBeGreaterThan(b);
        expect(at(rect.x + rect.w * k, rect.y - 1)).toBeLessThan(b);
        expect(at(rect.x - 1, rect.y + rect.h * k)).toBeLessThan(b);
      }
    }
  });
});

describe('ilha isométrica', () => {
  const inside = (x: number, y: number, up = 0) => {
    const p = worldToIso(x, y, heightAt(x, y));
    return p.sx >= 0 && p.sx <= ISO_CANVAS.w && p.sy - up >= 0 && p.sy <= ISO_CANVAS.h;
  };

  it('prédios, portal, fogueira, árvores e lampiões cabem na tela', () => {
    for (const { rect, slots, door } of Object.values(BUILDINGS)) {
      for (const [x, y] of [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h], [rect.x + rect.w, rect.y + rect.h]]) expect(inside(x, y, 50)).toBe(true);
      for (const s of [...slots, door]) expect(inside(s.x, s.y, 24)).toBe(true);
    }
    expect(inside(PORTAL.x, PORTAL.y, 50)).toBe(true);
    expect(inside(BONFIRE.x, BONFIRE.y, 20)).toBe(true);
    const m = getIslandMap();
    for (const t of [...m.trees, ...m.lamps]) expect(inside(t.x, t.y, 26)).toBe(true);
  });

  it('a água só desce, da nascente na colina até o mar', () => {
    const g = elevationGrid();
    const cells = riverCells();
    expect(g[cells[0]]).toBe(3);
    expect(g[cells[cells.length - 1]]).toBe(0);
    for (let i = 1; i < cells.length; i++) expect(g[cells[i]]).toBeLessThanOrEqual(g[cells[i - 1]]);
  });

  it('elevação entre 0 e 3; prédios, postos, portal e fogueira no nível do campo', () => {
    const g = elevationGrid();
    expect(g).toHaveLength(COLS * ROWS);
    expect(Math.max(...g)).toBe(3);
    const flat = [PORTAL, BONFIRE, ...Object.values(BUILDINGS).flatMap((b) => [b.door, ...b.slots, { x: b.rect.x, y: b.rect.y }, { x: b.rect.x + b.rect.w - 1, y: b.rect.y + b.rect.h - 1 }])];
    for (const p of flat) expect(heightAt(p.x, p.y)).toBe(1);
  });

  it('cada setor tem cerca ou mureta, com passagem', () => {
    const pieces = wallPieces();
    for (const kind of ['cerca', 'cerquinha', 'mureta', 'muro', 'vila']) expect(pieces.filter((p) => p.kind === kind).length).toBeGreaterThan(6);
    for (const s of Object.values(SECTORS)) {
      const side = (s.x1 - s.x0 + s.y1 - s.y0) * 2;
      const len = pieces.filter((p) => p.kind === s.kind).reduce((a, p) => a + p.len, 0);
      expect(len).toBeLessThan(side - 14);
    }
  });
});
