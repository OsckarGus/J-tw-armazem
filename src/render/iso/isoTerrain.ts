import type { IslandTheme } from '../../types';
import { HOME_LAYOUT, type IslandLayout } from '../../game/islandLayout';
import { SKINS } from './themes';
import { BONFIRE, BRIDGES, ISLAND_H, ISLAND_W, RIVER_HALF, riverX } from '../../game/islandMap';
import { Ground, getIslandMap, groundAt } from '../island/layout';
import type { GraphicsQuality } from '../lighting';
import { SPRING, STREAM_HALF, TERRACE_EDGES, heightAt, inPlaza } from './isoGrid';
import { ISO_CANVAS, LIFT, planeToWorld, worldToIso } from './projection';
import { Pix, RES, grain, lit, rgb, type IsoSprite } from './pix';
import { boulder, bush, mushrooms, stump } from './isoNature';

/** Tipo de chão por px de mundo. */
const T = { None: 0, Grass: 1, Sand: 2, Path: 3, River: 4, Bridge: 5, Stream: 6, Plaza: 7, Soil: 8 } as const;

const SAND = ['#d3ba7a', '#dfca8c', '#e8d69c', '#f0e2b0'];
const DIRT = ['#6b4a2e', '#7a5636', '#8a633f'];
const ROCK = ['#4b525d', '#59616d', '#68717d', '#7a838f'];
const WOOD = ['#8b5a2b', '#a06a35', '#b57d43'];
const FLOWERS = ['#f472b6', '#fde047', '#ffffff', '#a78bfa'];

const pick = (pal: string[], k: number) => rgb(pal[Math.max(0, Math.min(pal.length - 1, Math.floor(k * pal.length)))]);

/** Altura e tipo do chão em cada px de mundo (o rio corre meio nível abaixo do campo). */
function surface({ garden, farm: plot }: IslandLayout) {
  const H = new Float32Array(ISLAND_W * ISLAND_H);
  const K = new Uint8Array(ISLAND_W * ISLAND_H);
  for (let y = 0; y < ISLAND_H; y++) {
    for (let x = 0; x < ISLAND_W; x++) {
      const i = y * ISLAND_W + x;
      const z = heightAt(x, y);
      // as bordas do mapa andam em passos de 2 px: um empurrãozinho quebra a escadinha
      const jx = x + Math.round((grain(x, y, 3) - 0.5) * 2.4);
      const jy = y + Math.round((grain(x, y, 4) - 0.5) * 2.4);
      const g = groundAt(x, y);
      const soft = groundAt(jx, jy);
      let h: number = z;
      let k: number = T.Grass;
      if (z >= 2 || (z === 1 && y < 104 && y >= 100 && Math.abs(x - SPRING.x) < STREAM_HALF)) {
        if (Math.abs(x + 0.5 - SPRING.x) < STREAM_HALF && y >= SPRING.y) {
          k = z === 1 ? T.River : T.Stream;
          h = z === 1 ? 0.5 : z - 0.25;
        }
      } else if (g === Ground.Bridge) k = T.Bridge;
      else if (g === Ground.River || (z > 0 && y > 104 && Math.abs(x - riverX(y)) < RIVER_HALF - 1)) {
        k = z ? T.River : T.None;
        h = z ? z - 0.5 : 0;
      } else if (!z) k = g === Ground.Deep || g === Ground.Water ? T.None : T.Sand;
      else if (inPlaza(x, y)) k = T.Plaza;
      else if (soft === Ground.Dirt) k = T.Path;
      else if (garden && x > garden.x1 - 9 && x < garden.x1 - 2 && y > garden.y0 + 6 && y < garden.y1 - 4) k = T.Soil;
      else if (plot && x > plot.x0 + 3 && x < plot.x0 + 17 && y > plot.y0 + 5 && y < plot.y1 - 5 && (y - plot.y0) % 9 > 2) k = T.Soil;
      H[i] = h;
      K[i] = k;
    }
  }
  return { H, K };
}

const cache = new Map<string, HTMLCanvasElement>();
/** Terrenos guardados: trocar de tema ou de lote não acumula telas. */
const KEEP = 4;

/**
 * Terreno pronto, feito uma vez por qualidade, tema e arranjo de lotes: para cada pixel da tela, desce do nível mais alto até tocar o chão,
 * e pinta o topo da célula ou a face do degrau. Mar e rio ficam transparentes (a água animada passa por baixo).
 */
export function getIsoTerrain(quality: GraphicsQuality, theme: IslandTheme = 'livre', layout: IslandLayout = HOME_LAYOUT): HTMLCanvasElement {
  // só Baixo tem terreno próprio, e dele só o canteiro e a horta mudam com os lotes
  const key = `${quality === 'baixo'}|${theme}|${layout.garden?.x0}|${layout.farm?.x0}`;
  const done = cache.get(key);
  if (done) return done;
  const { grass: GRASS, stone: STONE, joint: JOINT } = SKINS[theme];
  const { H, K } = surface(layout);
  const rich = quality !== 'baixo';
  const pix = new Pix(ISO_CANVAS.w * RES, ISO_CANVAS.h * RES);
  const idx = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    return ix < 0 || iy < 0 || ix >= ISLAND_W || iy >= ISLAND_H ? -1 : iy * ISLAND_W + ix;
  };
  const h = (x: number, y: number) => {
    const i = idx(x, y);
    return i < 0 ? 0 : H[i];
  };

  const top = (x: number, y: number, k: number, z: number, px: number, py: number): number => {
    const n = grain(px, py);
    const patch = (Math.sin(x * 0.061 + Math.sin(y * 0.043) * 2) + Math.sin(y * 0.077 + x * 0.021)) * 0.12;
    let c: number;
    if (k === T.Grass) {
      const tuft = grain(px >> 1, py >> 1, 9);
      c = pick(GRASS, 0.5 + patch + (n - 0.5) * 0.24 + (tuft > 0.95 ? 0.3 : tuft < 0.05 ? -0.28 : 0));
    } else if (k === T.Sand) c = pick(SAND, 0.55 + patch + (n - 0.5) * 0.4);
    else if (k === T.Path) {
      // lajotas desencontradas, com rejunte e uma ou outra faltando
      const row = Math.floor(y / 5);
      const u = x / 7 + (row & 1) * 0.5;
      const col = Math.floor(u);
      const id = grain(col, row, 21);
      const joint = u - col < 0.13 || y / 5 - row < 0.17;
      c = joint ? rgb(JOINT) : id < 0.08 ? pick(DIRT, n) : pick(STONE, id * 0.8 + n * 0.2);
      if (!joint && rich && (u - col < 0.26 || y / 5 - row < 0.34)) c = lit(c, 1.1);
    } else if (k === T.Plaza) {
      const dx = x - BONFIRE.x;
      const dy = y - BONFIRE.y;
      const r = Math.hypot(dx, dy) / 6;
      const ring = Math.floor(r);
      const a = ((Math.atan2(dy, dx) / Math.PI + 1) / 2) * (6 + ring * 7);
      const joint = r - ring < 0.16 || a - Math.floor(a) < 0.09 + 0.05 / (ring + 1);
      c = joint ? rgb(JOINT) : pick(STONE, grain(Math.floor(a), ring, 22) * 0.75 + n * 0.2);
    } else if (k === T.Bridge) {
      const plank = Math.floor(x / 4);
      c = x / 4 - plank < 0.2 ? rgb('#5c3a1e') : pick(WOOD, grain(plank, 1, 23) * 0.7 + n * 0.3);
    } else if (k === T.Stream) c = rgb(n > 0.7 ? '#7cc4ee' : '#4c9fd8');
    else if (k === T.Soil) c = pick(DIRT, 0.2 + n * 0.5);
    else return 0;
    if (z >= 2 && k === T.Grass) c = pick(n > 0.35 ? GRASS : ROCK, 0.42 + patch + (n - 0.5) * 0.3);
    if (!rich) return c;
    // xadrez quase invisível das células e sombra no pé do degrau de trás
    if (k === T.Grass && (Math.floor(x / 20) + Math.floor(y / 20)) & 1) c = lit(c, 0.965);
    if (h(x - 2.5, y) > z + 0.6 || h(x, y - 2.5) > z + 0.6) c = lit(c, 0.78);
    else if (h(x + 1.3, y) < z || h(x, y + 1.3) < z) c = lit(c, 1.14);
    // areia molhada
    if (k === T.Sand) {
      for (const [ex, ey] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) {
        const j = idx(x + ex, y + ey);
        if (j >= 0 && K[j] === T.None) return lit(rgb('#c2a566'), 0.95 + n * 0.1);
      }
    }
    return c;
  };

  const wall = (x: number, y: number, k: number, z: number, depth: number, right: boolean, px: number, py: number): number => {
    const f = right ? 0.92 : 0.72;
    const u = Math.floor((right ? y : x) * 1.6);
    if (k === T.Stream) return rgb(grain(u, 0, 5) > 0.5 ? '#7cc4ee' : '#4c9fd8');
    if (k === T.Bridge) return lit(rgb('#7a4b25'), f);
    const hill = H[idx(x, y)] >= 2;
    if (!rich) return lit(rgb(hill ? ROCK[1] : DIRT[1]), f);
    const d = Math.floor(depth * LIFT * RES);
    if (k !== T.Sand && d < 3 + grain(u >> 1, 7, 6) * 4) return lit(pick(GRASS, 0.4 + grain(px, py, 8) * 0.3), f);
    if (hill || z < 0.45) {
      // blocos de rocha
      const row = Math.floor(d / 5);
      const v = (u + row * 5) / 9;
      const crack = d % 5 === 0 || v - Math.floor(v) < 0.12;
      return lit(crack ? rgb('#363c46') : pick(ROCK, 0.15 + grain(Math.floor(v), row, 11) * 0.6 + grain(px, py, 12) * 0.2), f);
    }
    return lit(grain(u >> 1, d >> 1, 13) > 0.92 ? rgb('#a8a29e') : pick(DIRT, grain(px >> 1, py, 14)), f);
  };

  for (let py = 0; py < pix.h; py++) {
    for (let px = 0; px < pix.w; px++) {
      const sx = (px + 0.5) / RES;
      const sy = (py + 0.5) / RES;
      const base = planeToWorld(sx, sy, 0);
      // cada 1/16 de nível desce meio px lógico e recua (x, y) o mesmo tanto
      const per = LIFT / 16 / 0.4 / 2;
      const start = Math.abs(base.x - 140) < 90 && base.y < 170 ? 48 : 16;
      for (let s = start; s >= 0; s--) {
        const x = base.x + per * s;
        const y = base.y + per * s;
        const i = idx(x, y);
        const z = s / 16;
        if (i < 0 || H[i] < z || (H[i] === 0 && s > 0)) continue;
        const k = K[i];
        if (H[i] - z < 1 / 16) pix.set(px, py, top(x, y, k, H[i], px, py));
        else {
          // qual face: a que dá para o vizinho mais baixo, a leste ou ao sul
          let right = false;
          for (let e = 0.3; e < 2; e += 0.3) {
            if (h(x, y + e) <= z) break;
            if (h(x + e, y) <= z) {
              right = true;
              break;
            }
          }
          pix.set(px, py, wall(x, y, k, z, H[i] - z, right, px, py));
        }
        break;
      }
    }
  }

  const m = getIslandMap();
  const at = (x: number, y: number) => {
    const p = worldToIso(x, y, h(x, y));
    return [Math.round(p.sx * RES), Math.round(p.sy * RES)] as const;
  };
  const clear = (x: number, y: number) => {
    const k = K[idx(x, y)];
    return k === T.Grass && heightAt(x, y) === 1;
  };
  for (const f of m.flowers) {
    if (!clear(f.x, f.y)) continue;
    const [x, y] = at(f.x, f.y);
    pix.rect(x, y - 1, 1, 3, '#2f7a34');
    pix.rect(x - 1, y - 3, 3, 1, FLOWERS[f.c]);
    pix.rect(x, y - 4, 1, 3, FLOWERS[f.c]);
    pix.set(x, y - 3, rgb('#fef9c3'));
  }
  // canteiro da Biblioteca e horta da Cozinha
  const bed = layout.garden;
  if (bed) for (let y = bed.y0 + 9; y < bed.y1 - 5; y += 5) for (const dx of [7, 4]) {
    const [x, yy] = at(bed.x1 - dx, y);
    pix.rect(x, yy - 3, 1, 4, '#2f7a34');
    pix.rect(x - 1, yy - 5, 3, 3, FLOWERS[Math.floor(grain(y, dx, 40) * 4)]);
    pix.set(x, yy - 4, rgb('#fef9c3'));
  }
  const plot = layout.farm;
  if (plot) for (let y = plot.y0 + 10; y < plot.y1 - 5; y += 9) for (let x0 = plot.x0 + 5; x0 < plot.x0 + 17; x0 += 4) {
    if (K[idx(x0, y)] !== T.Soil) continue;
    const [x, yy] = at(x0, y);
    const row = Math.floor((y - plot.y0) / 9) % 3;
    pix.rect(x - 2, yy - 3, 4, 3, row === 1 ? '#65a30d' : '#3f8f3a');
    pix.rect(x - 1, yy - 5, 2, 2, row === 0 ? '#ea580c' : row === 1 ? '#a3e635' : '#ef4444');
  }
  for (const r of m.rocks) boulder(pix, ...at(r.x, r.y), 6, r.x);
  for (const d of [...m.details].sort((a, b) => a.x + a.y - b.x - b.y)) {
    const p = at(d.x, d.y);
    if (d.kind === 'boulder') boulder(pix, ...p, 11, d.x);
    else if (d.kind === 'bush') bush(pix, ...p, d.x + d.y);
    else if (d.kind === 'mushroom') mushrooms(pix, ...p);
    else stump(pix, ...p);
  }
  // rochas soltas nos patamares da colina
  for (const [x, y, r] of [[124, 66, 13], [131, 75, 8], [155, 65, 11], [106, 86, 11], [113, 95, 8], [172, 92, 12], [165, 73, 8], [153, 95, 7]]) boulder(pix, ...at(x, y), r, x);

  // corrimãos do lado de trás; os da frente entram na lista de objetos
  for (const b of BRIDGES) {
    const [x, y] = at(b.x, b.y);
    rail(pix, x, y, Math.round(b.w * 1.6));
  }
  const c = pix.canvas();
  cache.set(key, c);
  if (cache.size > KEEP) cache.delete(cache.keys().next().value!);
  return c;
}

/** Corrimão de madeira ao longo do eixo x, a partir de (x, y). */
export function rail(pix: Pix, x: number, y: number, len: number) {
  for (let i = 0; i <= len; i++) {
    const yy = y + (i >> 1);
    pix.set(x + i, yy - 8, rgb('#d1a066'));
    pix.set(x + i, yy - 7, rgb('#8b5a2b'));
    if (i % Math.max(6, Math.round(len / 3)) < 3) for (let k = 0; k < 11; k++) pix.set(x + i, yy - k, rgb(i % 3 ? '#6b4423' : '#523319'));
  }
}

let rails: IsoSprite | null = null;
/** Corrimão da frente das pontes (todas têm a mesma largura). */
export function railSprite(w: number): IsoSprite {
  if (!rails) {
    const len = Math.round(w * 1.6);
    const p = new Pix(len + 4, (len >> 1) + 16);
    rail(p, 1, 12, len);
    rails = { canvas: p.canvas(), ax: 1, ay: 12 };
  }
  return rails;
}

/** Linhas de espuma descendo os degraus da colina. */
export function drawWaterfall(ctx: CanvasRenderingContext2D, t: number) {
  for (const { y, z } of TERRACE_EDGES) {
    for (let i = 0; i < STREAM_HALF * 4 - 1; i++) {
      const x = SPRING.x - STREAM_HALF + 0.4 + i / 2;
      const p = worldToIso(x, y, z - 0.25);
      const drop = z === 2 ? 1.25 * LIFT : LIFT;
      ctx.fillStyle = i % 3 ? '#8fd0f3' : '#5eaede';
      ctx.fillRect(p.sx, p.sy, 0.5, drop);
      const k = (t * (1.7 + (i % 3) * 0.35) + i * 0.37) % 1;
      const a = Math.max(0, k * (drop + 4) - 4);
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(p.sx, p.sy + a, 0.5, Math.min(4, drop - a));
      // espuma no pé
      if (Math.sin(t * 9 + i * 2.1) > -0.3) ctx.fillRect(p.sx, p.sy + drop - 0.5 + (i % 2), 1, 1);
    }
  }
  // névoa
  const foot = worldToIso(SPRING.x, TERRACE_EDGES[1].y + 2, 0.6);
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.5 + i / 5) % 1;
    ctx.fillStyle = `rgba(240,249,255,${0.35 * (1 - k)})`;
    ctx.fillRect(Math.round(foot.sx - 8 + ((i * 7) % 14)), Math.round(foot.sy - k * 9), 2, 1);
  }
}

