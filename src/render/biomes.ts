import { GROUND_TOP } from '../game/battle/engine';
import type { BiomeId } from '../game/towerLore';
import { mulberry32 } from '../game/rng';
import { shade } from './palette';
import { Particles } from './particles';

export const ARENA_W = 320;
export const ARENA_H = 180;

type Ctx = CanvasRenderingContext2D;

export interface BiomeDef {
  wall: string;
  floor: string;
  accent: string;
  pillar: string;
  /** Céu atrás da parede (muralha quebrada). */
  sky?: [string, string];
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  porto: { wall: '#4a4038', floor: '#6b5440', accent: '#f97316', pillar: '#5c4a3a' },
  minas: { wall: '#28303c', floor: '#3a3f4a', accent: '#67e8f9', pillar: '#4a3a2a' },
  muralha: { wall: '#6b6257', floor: '#5c5348', accent: '#f59e0b', pillar: '#7a7064', sky: ['#1e1b4b', '#f97316'] },
  catedral: { wall: '#2e3a4a', floor: '#3a4656', accent: '#38bdf8', pillar: '#4a5a6e' },
  trono: { wall: '#3a2430', floor: '#4a2e38', accent: '#fbbf24', pillar: '#6b5a2e' },
  arquivo: { wall: '#3b2f25', floor: '#4a3b2c', accent: '#fde68a', pillar: '#5c4632' },
  pantano: { wall: '#1f2e22', floor: '#2f3d2a', accent: '#84cc16', pillar: '#3a3a2a', sky: ['#0a1a10', '#1f3a24'] },
  invertida: { wall: '#2e2a3a', floor: '#3f4a32', accent: '#a78bfa', pillar: '#4a4458', sky: ['#1e1033', '#4c1d95'] },
  altar: { wall: '#d6d3d1', floor: '#e7e5e4', accent: '#facc15', pillar: '#f5f5f4' },
  nucleo: { wall: '#050b14', floor: '#0b1624', accent: '#22d3ee', pillar: '#0e2a3a' },
};

const px = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

// ------------------------------------------------------------------ texturas

export function makeWall(id: BiomeId): HTMLCanvasElement {
  const b = BIOMES[id];
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = GROUND_TOP;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(id.length * 31 + 7);
  if (id === 'porto') {
    // tábuas queimadas
    for (let x = 0; x < 64; x += 8) {
      px(ctx, x, 0, 8, GROUND_TOP, shade(b.wall, (rng() - 0.5) * 0.25));
      px(ctx, x, 0, 1, GROUND_TOP, shade(b.wall, -0.4));
      for (let k = 0; k < 3; k++) px(ctx, x + 3, Math.floor(rng() * GROUND_TOP), 1, 1, '#1c1917');
    }
    px(ctx, 0, 40, 64, 3, shade(b.wall, -0.3));
  } else {
    px(ctx, 0, 0, 64, GROUND_TOP, shade(b.wall, -0.35));
    for (let y = 0; y < GROUND_TOP; y += 8) {
      const off = (y / 8) % 2 ? 8 : 0;
      for (let x = -16; x < 64; x += 16) {
        px(ctx, x + off + 1, y + 1, 14, 6, shade(b.wall, (rng() - 0.5) * 0.25));
        px(ctx, x + off + 1, y + 1, 14, 1, shade(b.wall, 0.15));
      }
    }
  }
  if (id === 'muralha') {
    // brechas por onde se vê o céu
    ctx.clearRect(10, 0, 18, 22 + Math.floor(rng() * 10));
    ctx.clearRect(40, 0, 14, 12);
    for (let i = 0; i < 6; i++) ctx.clearRect(28 + i * 2, 0, 2, 14 - i * 2);
  }
  if (id === 'arquivo') {
    // estantes de livros
    for (let y = 8; y < GROUND_TOP - 10; y += 14) {
      px(ctx, 0, y + 11, 64, 2, '#2a1f17');
      for (let x = 1; x < 63; x += 3) px(ctx, x, y + 2 + ((x * 7) % 3), 2, 9 - ((x * 7) % 3), ['#7c2d12', '#1e3a8a', '#365314', '#78350f', '#4c1d95'][(x + y) % 5]);
    }
  }
  if (id === 'pantano' || id === 'invertida') {
    // muro baixo arruinado: o resto é céu
    ctx.clearRect(0, 0, 64, GROUND_TOP - 34 - Math.floor(rng() * 10));
    if (id === 'invertida') {
      // árvores e casas de cabeça para baixo penduradas
      px(ctx, 20, 0, 2, 14, '#6b4423');
      px(ctx, 15, 14, 12, 8, '#3a8f52');
      px(ctx, 44, 0, 12, 10, '#7a2e2e');
      px(ctx, 46, 10, 8, 8, '#8a8f98');
    }
  }
  if (id === 'nucleo') {
    // grade de circuito
    for (let y = 0; y < GROUND_TOP; y += 8) px(ctx, 0, y, 64, 1, 'rgba(34,211,238,0.18)');
    for (let x = 0; x < 64; x += 8) px(ctx, x, 0, 1, GROUND_TOP, 'rgba(34,211,238,0.12)');
    for (let i = 0; i < 12; i++) px(ctx, Math.floor(rng() * 64), Math.floor(rng() * GROUND_TOP), 2, 1, '#67e8f9');
  }
  if (id === 'catedral') {
    // linha de umidade
    px(ctx, 0, GROUND_TOP - 30, 64, 2, 'rgba(56,189,248,0.25)');
  }
  for (let i = 0; i < 10; i++) {
    px(ctx, Math.floor(rng() * 64), Math.floor(rng() * GROUND_TOP), 1, 2 + Math.floor(rng() * 3), rng() < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(60,120,60,0.3)');
  }
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, GROUND_TOP);
  return c;
}

export function makeFloor(id: BiomeId): HTMLCanvasElement {
  const b = BIOMES[id];
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = ARENA_H - GROUND_TOP;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(id.length * 13 + 50);
  if (id === 'porto') {
    for (let y = 0; y < c.height; y += 6) {
      px(ctx, 0, y, 32, 5, shade(b.floor, (rng() - 0.5) * 0.2 - y * 0.004));
      px(ctx, 0, y + 5, 32, 1, shade(b.floor, -0.45));
      px(ctx, Math.floor(rng() * 28), y + 2, 2, 1, shade(b.floor, -0.3));
    }
    for (let i = 0; i < 14; i++) px(ctx, Math.floor(rng() * 32), Math.floor(rng() * c.height), 1, 1, '#9ca3af'); // cinza
  } else {
    for (let y = 0; y < c.height; y += 10) {
      for (let x = -8; x < 32; x += 16) {
        const ox = (y / 10) % 2 ? 8 : 0;
        px(ctx, x + ox, y, 15, 9, shade(b.floor, (rng() - 0.5) * 0.18 - y * 0.004));
        px(ctx, x + ox, y, 15, 1, shade(b.floor, 0.12));
      }
    }
  }
  if (id === 'trono') {
    px(ctx, 0, 18, 32, 26, '#7f1d1d');
    px(ctx, 0, 18, 32, 1, '#fbbf24');
    px(ctx, 0, 43, 32, 1, '#fbbf24');
    for (let x = 0; x < 32; x += 8) px(ctx, x + 3, 30, 2, 2, '#991b1b');
  }
  if (id === 'pantano') {
    px(ctx, 0, 14, 32, 40, 'rgba(77,124,15,0.35)');
    for (let x = 0; x < 32; x += 7) px(ctx, x, 20 + (x % 3) * 9, 4, 1, '#a3e635');
  }
  if (id === 'invertida') {
    for (let x = 0; x < 32; x += 4) px(ctx, x, 0, 2, 3, '#4d7c0f');
  }
  if (id === 'altar') {
    px(ctx, 0, 24, 32, 1, '#facc15');
    px(ctx, 14, 26, 4, 18, 'rgba(250,204,21,0.25)');
  }
  if (id === 'nucleo') {
    for (let y = 0; y < c.height; y += 8) px(ctx, 0, y, 32, 1, 'rgba(34,211,238,0.3)');
    for (let x = 0; x < 32; x += 8) px(ctx, x, 0, 1, c.height, 'rgba(34,211,238,0.2)');
  }
  if (id === 'minas') {
    // trilhos
    px(ctx, 0, 30, 32, 1, '#78716c');
    px(ctx, 0, 38, 32, 1, '#78716c');
    for (let x = 0; x < 32; x += 6) px(ctx, x, 29, 2, 11, '#57351e');
  }
  px(ctx, 0, 0, 32, 2, 'rgba(0,0,0,0.4)');
  return c;
}

// ------------------------------------------------------------------ cenário animado

/** Desenha céu, decoração de parede e efeitos do bioma (com parallax). */
export class BiomeScenery {
  readonly def: BiomeDef;
  private wall: HTMLCanvasElement;
  private floor: HTMLCanvasElement;
  private ambient = new Particles();

  constructor(readonly id: BiomeId) {
    this.def = BIOMES[id];
    this.wall = makeWall(id);
    this.floor = makeFloor(id);
  }

  drawBack(ctx: Ctx, cam: number, t: number) {
    const b = this.def;
    if (b.sky) {
      const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
      g.addColorStop(0, b.sky[0]);
      g.addColorStop(1, b.sky[1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, ARENA_W, GROUND_TOP);
      // fumaça distante
      for (let i = 0; i < 4; i++) {
        const x = Math.round(((i * 97 - cam * 0.2) % 360 + 360) % 360 - 20);
        px(ctx, x, 20 + i * 4, 18, 6, 'rgba(30,27,75,0.35)');
      }
    }
    const wo = -Math.floor((cam * 0.5) % 64);
    for (let x = wo - 64; x < ARENA_W + 64; x += 64) ctx.drawImage(this.wall, x, 0);

    // pilares (parallax 0.8)
    const base = Math.floor((cam * 0.8) / 110);
    for (let i = base - 1; i < base + 5; i++) {
      const x = Math.round(i * 110 - cam * 0.8);
      if (this.id === 'muralha' && i % 2) {
        // pilar quebrado
        px(ctx, x, 40, 14, GROUND_TOP - 40, b.pillar);
        px(ctx, x, 40, 6, 4, shade(b.pillar, 0.2));
        continue;
      }
      px(ctx, x, 0, 14, GROUND_TOP, b.pillar);
      px(ctx, x, 0, 2, GROUND_TOP, shade(b.pillar, 0.22));
      px(ctx, x + 12, 0, 2, GROUND_TOP, shade(b.pillar, -0.4));
      px(ctx, x - 2, GROUND_TOP - 6, 18, 6, shade(b.pillar, -0.4));
      if (this.id === 'trono') px(ctx, x - 2, 10, 18, 2, '#fbbf24');
    }

    // decoração de parede (parallax 1.0)
    const d0 = Math.floor(cam / 90);
    for (let i = d0 - 1; i < d0 + 5; i++) this.decor(ctx, Math.round(i * 90 + 45 - cam), t, i);

    const fo = -Math.floor(cam % 32);
    for (let x = fo - 32; x < ARENA_W + 32; x += 32) ctx.drawImage(this.floor, x, GROUND_TOP);
    if (this.id === 'catedral') this.water(ctx, cam, t);
  }

  private torch(ctx: Ctx, x: number, t: number, i: number, color = '#f97316') {
    const g = ctx.createRadialGradient(x, 48, 1, x, 48, 30);
    g.addColorStop(0, 'rgba(255,160,60,0.35)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, 18, 60, 60);
    px(ctx, x - 1, 50, 3, 8, '#4b5563');
    const f = Math.sin(t * 12 + i) > 0 ? 1 : 0;
    px(ctx, x - 1, 45 - f, 3, 5 + f, color);
    px(ctx, x, 47 - f, 1, 3, '#fde047');
  }

  private decor(ctx: Ctx, x: number, t: number, i: number) {
    switch (this.id) {
      case 'porto': {
        if (i % 2) this.torch(ctx, x, t, i);
        else {
          // corda e boia
          px(ctx, x, 20, 1, 30, '#a16207');
          px(ctx, x - 3, 50, 7, 7, '#dc2626');
          px(ctx, x - 1, 52, 3, 3, '#f5f5f4');
        }
        // barris
        px(ctx, x + 18, GROUND_TOP - 12, 9, 12, '#78350f');
        px(ctx, x + 18, GROUND_TOP - 9, 9, 1, '#44403c');
        px(ctx, x + 18, GROUND_TOP - 4, 9, 1, '#44403c');
        break;
      }
      case 'minas': {
        // aglomerado de cristal que pulsa
        const glow = 0.25 + 0.2 * Math.sin(t * 2 + i);
        const g = ctx.createRadialGradient(x, 60, 1, x, 60, 26);
        g.addColorStop(0, `rgba(103,232,249,${glow})`);
        g.addColorStop(1, 'rgba(103,232,249,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 26, 34, 52, 52);
        for (const [dx, h] of [[-5, 10], [0, 16], [5, 8], [9, 5]] as const) {
          px(ctx, x + dx - 1, 70 - h, 3, h, '#a5f3fc');
          px(ctx, x + dx - 1, 70 - h, 1, h, '#ecfeff');
          px(ctx, x + dx + 1, 70 - h + 2, 1, h - 2, '#22d3ee');
        }
        // vigas de madeira
        if (i % 2) px(ctx, x + 20, 0, 4, GROUND_TOP, '#57351e');
        break;
      }
      case 'muralha': {
        // flechas cravadas e bandeira rasgada
        for (let k = 0; k < 3; k++) {
          px(ctx, x - 6 + k * 5, 64 + k * 3, 6, 1, '#78350f');
          px(ctx, x - 7 + k * 5, 63 + k * 3, 1, 3, '#e5e7eb');
        }
        if (i % 2 === 0) {
          px(ctx, x + 14, 30, 1, 30, '#57534e');
          const w = Math.sin(t * 3 + i) > 0 ? 1 : 0;
          px(ctx, x + 15, 30, 9, 6, '#1e3a8a');
          px(ctx, x + 15 + w, 36, 6, 3, '#1e3a8a');
          px(ctx, x + 18, 32, 2, 2, '#fbbf24');
        }
        break;
      }
      case 'catedral': {
        // vitral
        const cols = ['#f472b6', '#38bdf8', '#fde047', '#a78bfa'];
        px(ctx, x - 9, 14, 18, 34, '#1e293b');
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) px(ctx, x - 8 + c * 6, 16 + r * 8, 5, 7, cols[(r + c + i) % 4]);
        px(ctx, x - 9, 12, 18, 2, '#64748b');
        const g = ctx.createLinearGradient(0, 48, 0, GROUND_TOP);
        g.addColorStop(0, 'rgba(186,230,253,0.18)');
        g.addColorStop(1, 'rgba(186,230,253,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 9, 48, 18, GROUND_TOP - 48);
        break;
      }
      case 'arquivo': {
        // vela acesa sobre pilha de livros
        px(ctx, x - 5, 66, 11, 4, '#7c2d12');
        px(ctx, x - 4, 62, 9, 4, '#1e3a8a');
        px(ctx, x - 1, 54, 2, 8, '#f5f5f4');
        const f = Math.sin(t * 10 + i) > 0 ? 1 : 0;
        px(ctx, x - 1, 50 - f, 2, 4 + f, '#fbbf24');
        const g = ctx.createRadialGradient(x, 52, 1, x, 52, 22);
        g.addColorStop(0, 'rgba(253,230,138,0.3)');
        g.addColorStop(1, 'rgba(253,230,138,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 22, 30, 44, 44);
        break;
      }
      case 'pantano': {
        // juncos e um rosto na água
        for (let k = 0; k < 4; k++) px(ctx, x - 6 + k * 4, GROUND_TOP - 14 - (k % 2) * 4, 1, 14 + (k % 2) * 4, '#4d7c0f');
        if (i % 2 === 0) {
          ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 1.5 + i);
          px(ctx, x + 14, GROUND_TOP - 22, 8, 8, '#d9f99d');
          px(ctx, x + 16, GROUND_TOP - 19, 1, 1, '#1a2e05');
          px(ctx, x + 19, GROUND_TOP - 19, 1, 1, '#1a2e05');
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'invertida': {
        // fogueira apagada da ilha de cabeça para baixo
        px(ctx, x - 6, 6, 13, 3, '#6b7280');
        px(ctx, x - 3, 9, 7, 5 + Math.round(Math.sin(t * 2 + i)), '#4b5563');
        if (i % 2) px(ctx, x + 18, GROUND_TOP - 20, 10, 20, '#57534e');
        break;
      }
      case 'altar': {
        // feixe de luz e pena dourada
        const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
        g.addColorStop(0, 'rgba(254,249,195,0.5)');
        g.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 8, 0, 16, GROUND_TOP);
        px(ctx, x - 1, 40 + Math.round(Math.sin(t + i) * 4), 2, 6, '#facc15');
        break;
      }
      case 'nucleo': {
        // monólito de dados
        px(ctx, x - 6, 30, 12, GROUND_TOP - 30, '#0e2a3a');
        for (let k = 0; k < 6; k++) if (Math.sin(t * 6 + k + i) > 0) px(ctx, x - 4 + (k % 3) * 3, 36 + k * 6, 2, 2, '#22d3ee');
        break;
      }
      case 'trono': {
        // estandarte real
        px(ctx, x - 6, 8, 12, 2, '#fbbf24');
        px(ctx, x - 5, 10, 10, 34, '#991b1b');
        px(ctx, x - 5, 44, 4, 3, '#991b1b');
        px(ctx, x + 1, 44, 4, 3, '#991b1b');
        px(ctx, x - 2, 20, 4, 4, '#fbbf24');
        px(ctx, x - 1, 24, 2, 6, '#fbbf24');
        if (i % 2) this.torch(ctx, x + 30, t, i, '#fbbf24');
        break;
      }
    }
  }

  private water(ctx: Ctx, cam: number, t: number) {
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    ctx.fillRect(0, GROUND_TOP + 6, ARENA_W, ARENA_H - GROUND_TOP - 6);
    for (let i = 0; i < 26; i++) {
      const x = Math.round(((i * 37 - cam) % 340 + 340) % 340 - 10);
      const y = GROUND_TOP + 10 + ((i * 23) % 60);
      const w = 6 + Math.round(Math.sin(t * 2 + i) * 2);
      px(ctx, x, y, w, 1, 'rgba(224,242,254,0.35)');
    }
  }

  /** Partículas ambientes (cinza, poeira de cristal, brasas, gotas, pó dourado). */
  updateAmbient(dt: number) {
    const a = this.ambient;
    const r = Math.random;
    switch (this.id) {
      case 'porto':
        if (r() < dt * 12) a.emit(r() * ARENA_W, -2, 1, ['#9ca3af', '#d1d5db', '#6b7280'], { speed: 12, life: 6, angle: Math.PI / 2 + 0.3, spread: 0.4 });
        break;
      case 'minas':
        if (r() < dt * 6) a.emit(r() * ARENA_W, ARENA_H - r() * 70, 1, ['#a5f3fc', '#67e8f9'], { speed: 8, life: 3, angle: -Math.PI / 2, spread: 0.6 });
        break;
      case 'muralha':
        if (r() < dt * 7) a.emit(r() * ARENA_W, ARENA_H, 1, ['#f97316', '#fbbf24', '#ef4444'], { speed: 22, life: 4, angle: -Math.PI / 2 - 0.2, spread: 0.5 });
        break;
      case 'catedral':
        if (r() < dt * 5) a.emit(r() * ARENA_W, 0, 1, '#bae6fd', { speed: 50, life: 2, angle: Math.PI / 2, spread: 0.05, gravity: 40 });
        break;
      case 'arquivo':
        if (r() < dt * 5) a.emit(r() * ARENA_W, r() * GROUND_TOP, 1, ['#d6d3d1', '#a8a29e'], { speed: 3, life: 5, spread: Math.PI * 2 });
        break;
      case 'pantano':
        if (r() < dt * 6) a.emit(r() * ARENA_W, GROUND_TOP + r() * 60, 1, ['#d9f99d', '#bef264'], { speed: 6, life: 3, spread: Math.PI * 2 });
        break;
      case 'invertida':
        if (r() < dt * 7) a.emit(r() * ARENA_W, ARENA_H, 1, ['#a78bfa', '#c4b5fd'], { speed: 14, life: 5, angle: -Math.PI / 2, spread: 0.3 });
        break;
      case 'altar':
        if (r() < dt * 4) a.emit(r() * ARENA_W, -2, 1, ['#fef9c3', '#facc15'], { speed: 8, life: 7, angle: Math.PI / 2, spread: 0.6 });
        break;
      case 'nucleo':
        if (r() < dt * 10) a.emit(r() * ARENA_W, r() * ARENA_H, 1, ['#22d3ee', '#67e8f9', '#ffffff'], { speed: 30, life: 0.3, angle: 0, spread: 0.1 });
        break;
      case 'trono':
        if (r() < dt * 6) a.emit(r() * ARENA_W, r() * GROUND_TOP, 1, ['#fde68a', '#fbbf24'], { speed: 4, life: 4, spread: Math.PI * 2 });
        break;
    }
    a.update(dt);
  }

  drawAmbient(ctx: Ctx) {
    this.ambient.draw(ctx);
  }
}
