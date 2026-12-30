import { CELL, GH, GW, Ground, ISLAND_H, ISLAND_W, getIslandMap, isLand } from './layout';
import { paintBridges, paintDetail, paintHill } from './nature';
import { mulberry32 } from '../../game/rng';

const GRASS = ['#3f8f3a', '#459a3f', '#3a8434', '#4ca345'];
const SAND = ['#e6d394', '#dcc584', '#ecdba2'];
const DIRT = ['#9b7447', '#8f6a40', '#a67e50'];
const FLOWER = ['#f472b6', '#fde047', '#ffffff', '#a78bfa'];

let terrain: HTMLCanvasElement | null = null;

/** Terreno estático (sem água), desenhado uma única vez. */
export function getTerrainCanvas(): HTMLCanvasElement {
  if (terrain) return terrain;
  const m = getIslandMap();
  const c = document.createElement('canvas');
  c.width = ISLAND_W;
  c.height = ISLAND_H;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(31);

  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const g = m.ground[gy * GW + gx];
      // a ponte é pintada por cima; mar e rio são da WaterLayer
      if (!isLand(g) || g === Ground.Bridge) continue;
      const pal = g === Ground.Grass ? GRASS : g === Ground.Sand ? SAND : DIRT;
      // borda escura de areia molhada junto à água
      const wet = g === Ground.Sand && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !isLand(m.ground[(gy + dy) * GW + gx + dx] ?? 0));
      const bank = g !== Ground.Sand && [[1, 0], [-1, 0]].some(([dx, dy]) => m.ground[(gy + dy) * GW + gx + dx] === Ground.River);
      ctx.fillStyle = wet ? '#c9b475' : bank ? '#7d6a45' : pal[Math.floor(rng() * pal.length)];
      ctx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
      // detalhes de 1 px
      if (g === Ground.Grass && rng() < 0.12) {
        ctx.fillStyle = rng() < 0.5 ? '#5cb552' : '#2f7a2c';
        ctx.fillRect(gx * CELL + (rng() < 0.5 ? 0 : 1), gy * CELL, 1, 1);
      } else if (g === Ground.Dirt && rng() < 0.1) {
        ctx.fillStyle = '#6f5132';
        ctx.fillRect(gx * CELL, gy * CELL + 1, 1, 1);
      } else if (g === Ground.Sand && rng() < 0.06) {
        ctx.fillStyle = '#f5ebc4';
        ctx.fillRect(gx * CELL + 1, gy * CELL, 1, 1);
      }
    }
  }

  // sombra entre grama e areia (borda da grama)
  for (let gy = 1; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      if (m.ground[gy * GW + gx] === Ground.Sand && m.ground[(gy - 1) * GW + gx] === Ground.Grass) {
        ctx.fillStyle = '#2f6e2b';
        ctx.fillRect(gx * CELL, gy * CELL, CELL, 1);
      }
    }
  }

  for (const f of m.flowers) {
    ctx.fillStyle = FLOWER[f.c];
    ctx.fillRect(f.x, f.y, 1, 1);
    ctx.fillStyle = '#2f7a2c';
    ctx.fillRect(f.x, f.y + 1, 1, 1);
  }
  for (const r of m.rocks) {
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(r.x - 2, r.y - 1, 5, 3);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(r.x - 1, r.y - 2, 3, 2);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(r.x - 1, r.y - 2, 1, 1);
  }
  for (const d of [...m.details].sort((a, b) => a.y - b.y)) paintDetail(ctx, d);
  paintHill(ctx);
  paintBridges(ctx);
  terrain = c;
  return c;
}

/** Camada de água animada em resolução de célula (ISLAND / 2), escalada 2x ao desenhar. */
export class WaterLayer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private img: ImageData;
  private acc = 1;
  private noise: Float32Array;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = GW;
    this.canvas.height = GH;
    this.ctx = this.canvas.getContext('2d')!;
    this.img = this.ctx.createImageData(GW, GH);
    const rng = mulberry32(5);
    this.noise = Float32Array.from({ length: GW * GH }, () => rng());
  }

  update(dt: number, t: number) {
    this.acc += dt;
    if (this.acc < 0.08) return;
    this.acc = 0;
    const m = getIslandMap();
    const d = this.img.data;
    for (let i = 0; i < GW * GH; i++) {
      const p = i * 4;
      if (isLand(m.ground[i]) && m.ground[i] !== Ground.Bridge) {
        d[p + 3] = 0;
        continue;
      }
      const dist = m.shoreDist[i];
      const nz = this.noise[i];
      if (m.ground[i] >= Ground.River) {
        // correnteza: faixas claras descendo rumo ao mar
        const gx = i % GW;
        const gy = (i / GW) | 0;
        const flow = Math.sin(gy * 0.9 - t * 7 + Math.sin(gx * 2.3) * 1.6);
        const k = flow > 0.88 ? 90 : flow > 0.4 ? 22 : 0;
        d[p] = 58 + k;
        d[p + 1] = 142 + k * 0.8;
        d[p + 2] = 204 + k * 0.5;
        d[p + 3] = 255;
        continue;
      }
      const wave = Math.sin(t * 2.2 - dist * 0.55 + nz * 0.8);
      let r: number, g: number, b: number;
      if (dist <= 1 && wave > 0.2) {
        r = 220; g = 238; b = 255; // espuma
      } else if (dist <= 4) {
        const k = wave > 0.75 ? 18 : 0;
        r = 64 + k; g = 160 + k; b = 206 + k;
      } else if (dist <= 10) {
        const k = wave > 0.85 ? 16 : 0;
        r = 46 + k; g = 122 + k; b = 186 + k;
      } else {
        const k = wave > 0.92 ? 12 : 0;
        r = 30 + k; g = 82 + k; b = 150 + k;
      }
      // brilhos
      if (nz > 0.9985 && Math.sin(t * 3 + nz * 1000) > 0.7) {
        r = 235; g = 245; b = 255;
      }
      d[p] = r;
      d[p + 1] = g;
      d[p + 2] = b;
      d[p + 3] = 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
  }
}
