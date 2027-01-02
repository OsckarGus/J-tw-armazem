import { hashString, mulberry32 } from '../game/rng';
import { RIVER, riverX } from '../game/islandMap';
import { getIslandMap } from './island/layout';
import { heightAt } from './iso/isoGrid';
import { ISO_CANVAS, planeToWorld, worldToIso } from './iso/projection';

export type Weather = 'limpo' | 'chuva' | 'vento' | 'neblina';

export const WEATHER_INFO: Record<Weather, { name: string }> = {
  limpo: { name: 'Céu limpo' },
  chuva: { name: 'Chuva leve' },
  vento: { name: 'Vento' },
  neblina: { name: 'Neblina' },
};

/** Clima do dia (AAAA-MM-DD): sempre o mesmo para o mesmo dia. 55% limpo, 20% chuva, 15% vento, 10% neblina. */
export function weatherFor(day: string): Weather {
  const r = mulberry32(hashString(`clima:${day}`))();
  return r < 0.55 ? 'limpo' : r < 0.75 ? 'chuva' : r < 0.9 ? 'vento' : 'neblina';
}

type Ctx = CanvasRenderingContext2D;
const FOG_W = 240;
let fogTile: HTMLCanvasElement | null = null;

/** Faixa de neblina que se repete na horizontal, pintada uma vez. */
function fog(): HTMLCanvasElement {
  if (fogTile) return fogTile;
  const c = document.createElement('canvas');
  c.width = FOG_W;
  c.height = 120;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(77);
  for (let i = 0; i < 16; i++) {
    const x = rng() * FOG_W;
    const y = 30 + rng() * 60;
    const r = Math.min(y, 120 - y) * (0.8 + rng() * 0.2);
    // repete nas bordas para emendar sem costura
    for (const ox of [-FOG_W, 0, FOG_W]) {
      const g = ctx.createRadialGradient(x + ox, y, 2, x + ox, y, r);
      g.addColorStop(0, 'rgba(226,232,240,0.17)');
      g.addColorStop(1, 'rgba(226,232,240,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y - r, r * 2, r * 2);
    }
  }
  fogTile = c;
  return c;
}

/** Névoa rente ao chão do tema Niflheim: duas faixas que deslizam em sentidos opostos. */
export function drawMist(ctx: Ctx, t: number, a: number) {
  ctx.globalAlpha = a;
  for (const [y, v, off] of [[70, 4, 0], [150, -3, 90]]) {
    const x = (((t * v + off) % FOG_W) + FOG_W) % FOG_W;
    for (let k = -1; k * FOG_W + x < ISO_CANVAS.w; k++) ctx.drawImage(fog(), k * FOG_W + x, y);
  }
  ctx.globalAlpha = 1;
}

interface Drop { x: number; y: number; ty: number }
interface Splash { x: number; y: number; t: number; river: boolean }
interface Leaf { x: number; y: number; v: number; ph: number; c: string }
interface Fly { x: number; y: number; ph: number }

/** Efeitos do clima e vaga-lumes. `low` corta metade das partículas e a neblina. */
export class WeatherFx {
  low = false;
  private t = 0;
  private weather: Weather = 'limpo';
  private night = 0;
  private drops: Drop[] = [];
  private splashes: Splash[] = [];
  private leaves: Leaf[] = [];
  private flies: Fly[] | null = null;

  update(dt: number, weather: Weather, night: number) {
    this.t += dt;
    this.weather = weather;
    this.night = night;
    const k = this.low ? 0.5 : 1;
    if (weather === 'chuva') {
      let n = dt * 340 * k + Math.random();
      while (n-- >= 1) {
        const ty = Math.random() * (ISO_CANVAS.h + 20);
        this.drops.push({ x: Math.random() * (ISO_CANVAS.w + 60), y: ty - 90, ty });
      }
    }
    if (weather === 'vento' && Math.random() < dt * 5 * k) {
      const colors = ['#4d7c0f', '#65a30d', '#ea580c', '#d97706'];
      this.leaves.push({ x: -6, y: Math.random() * (ISO_CANVAS.h - 40), v: 55 + Math.random() * 45, ph: Math.random() * 6, c: colors[Math.floor(Math.random() * 4)] });
    }
    for (const d of this.drops) {
      d.y += 260 * dt;
      d.x -= 70 * dt;
      if (d.y < d.ty) continue;
      const w = planeToWorld(d.x, d.y, 0.5);
      const river = w.y > RIVER[0].y && Math.abs(w.x - riverX(w.y)) < 5 && heightAt(w.x, w.y) === 1;
      if (river || Math.random() < 0.4) this.splashes.push({ x: d.x, y: d.y, t: 0, river });
    }
    this.drops = this.drops.filter((d) => d.y < d.ty);
    for (const s of this.splashes) s.t += dt;
    this.splashes = this.splashes.filter((s) => s.t < (s.river ? 0.7 : 0.22));
    for (const l of this.leaves) {
      l.x += l.v * dt;
      l.y += (12 + Math.sin(this.t * 3 + l.ph) * 26) * dt;
    }
    this.leaves = this.leaves.filter((l) => l.x < ISO_CANVAS.w + 10);
  }

  /** Um ponto por árvore próxima e pela margem do rio, sempre nos mesmos lugares. */
  private spots(): Fly[] {
    if (this.flies) return this.flies;
    const rng = mulberry32(31);
    const at = (x: number, y: number) => {
      const p = worldToIso(x, y, heightAt(x, y));
      return { x: p.sx, y: p.sy };
    };
    const list: Fly[] = getIslandMap().trees.filter((_, i) => i % 2 === 0).map((t) => {
      const p = at(t.x, t.y);
      return { x: p.x + (rng() - 0.5) * 22, y: p.y - 4 - rng() * 14, ph: rng() * 20 };
    });
    for (let y = 120; y < 330; y += 18) {
      const p = at(riverX(y) + (rng() < 0.5 ? -11 : 11), y);
      list.push({ x: p.x, y: p.y - 5, ph: rng() * 20 });
    }
    this.flies = list;
    return list;
  }

  draw(ctx: Ctx, w: number, h: number) {
    if (this.weather === 'chuva') {
      ctx.fillStyle = 'rgba(30,58,95,0.12)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(191,219,254,0.6)';
      for (const d of this.drops) for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(d.x) - i + 1, Math.round(d.y) + i, 1, 1);
      for (const s of this.splashes) {
        const x = Math.round(s.x);
        const y = Math.round(s.y);
        if (s.river) {
          // anel abrindo na água
          const r = 1 + Math.floor(s.t * 6);
          ctx.fillStyle = `rgba(224,242,254,${0.75 * (1 - s.t / 0.7)})`;
          ctx.fillRect(x - r, y, 1, 1);
          ctx.fillRect(x + r, y, 1, 1);
          ctx.fillRect(x - r + 1, y - 1, r * 2 - 1, 1);
          ctx.fillRect(x - r + 1, y + 1, r * 2 - 1, 1);
        } else {
          ctx.fillStyle = 'rgba(224,242,254,0.55)';
          ctx.fillRect(x - 1, y, 1, 1);
          ctx.fillRect(x + 1, y, 1, 1);
          if (s.t < 0.1) ctx.fillRect(x, y - 1, 1, 1);
        }
      }
    }
    for (const l of this.leaves) {
      ctx.fillStyle = l.c;
      const flip = Math.sin(this.t * 7 + l.ph) > 0;
      ctx.fillRect(Math.round(l.x), Math.round(l.y), 2, flip ? 2 : 1);
    }
    if (this.weather === 'vento') {
      // riscos de rajada
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 4; i++) {
        const x = ((this.t * (110 + i * 23) + i * 190) % (w + 160)) - 80;
        ctx.fillRect(Math.round(x), 50 + i * 74, 34 + i * 6, 1);
      }
    }
    if (this.weather === 'neblina' && !this.low) {
      const f = fog();
      for (const [y, v, hh] of [[40, 5, 190], [170, -8, 210]]) {
        const off = (((this.t * v) % FOG_W) + FOG_W) % FOG_W;
        for (let x = off - FOG_W; x < w; x += FOG_W) ctx.drawImage(f, Math.round(x), y, FOG_W, hh);
      }
    }
    if (this.night > 0.3 && this.weather !== 'chuva') {
      const list = this.spots();
      for (let i = 0; i < list.length; i += this.low ? 2 : 1) {
        const f = list[i];
        const glow = Math.sin(this.t * 1.7 + f.ph);
        if (glow < 0.1) continue;
        const x = Math.round(f.x + Math.sin(this.t * 0.6 + f.ph) * 7);
        const y = Math.round(f.y + Math.cos(this.t * 0.8 + f.ph * 2) * 4);
        ctx.fillStyle = `rgba(190,242,100,${0.22 * glow * this.night})`;
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = `rgba(236,252,203,${glow * this.night})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}
