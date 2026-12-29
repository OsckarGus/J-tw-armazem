import type { BattleEngine, BattleEvent, Unit } from '../game/battle/engine';
import { GROUND_TOP } from '../game/battle/engine';
import { heroSprite, type Pose } from './heroSprite';
import { monsterSprite } from './monsterSprite';
import { Particles } from './particles';
import { mulberry32 } from '../game/rng';
import { shade } from './palette';

export const ARENA_W = 320;
export const ARENA_H = 180;

const TIER_COLORS = [
  { wall: '#3a3f4b', floor: '#4a4f5c', accent: '#22d3ee' },
  { wall: '#4a3a2e', floor: '#5c4a3a', accent: '#f97316' },
  { wall: '#2e2a45', floor: '#3c3758', accent: '#a855f7' },
  { wall: '#452a2e', floor: '#583a3e', accent: '#ef4444' },
];

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
  big: boolean;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  t: number;
}

function makeWall(tier: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = GROUND_TOP;
  const ctx = c.getContext('2d')!;
  const col = TIER_COLORS[tier % TIER_COLORS.length];
  const rng = mulberry32(tier + 1);
  ctx.fillStyle = shade(col.wall, -0.35);
  ctx.fillRect(0, 0, 64, GROUND_TOP);
  for (let y = 0; y < GROUND_TOP; y += 8) {
    const off = (y / 8) % 2 ? 8 : 0;
    for (let x = -16; x < 64; x += 16) {
      ctx.fillStyle = shade(col.wall, (rng() - 0.5) * 0.25);
      ctx.fillRect(x + off + 1, y + 1, 14, 6);
      ctx.fillStyle = shade(col.wall, 0.15);
      ctx.fillRect(x + off + 1, y + 1, 14, 1);
    }
  }
  // musgo / rachaduras
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(60,120,60,0.35)';
    ctx.fillRect(Math.floor(rng() * 64), Math.floor(rng() * GROUND_TOP), 1, 2 + Math.floor(rng() * 3));
  }
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
  g.addColorStop(0, 'rgba(0,0,0,0.65)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, GROUND_TOP);
  return c;
}

function makeFloor(tier: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = ARENA_H - GROUND_TOP;
  const ctx = c.getContext('2d')!;
  const col = TIER_COLORS[tier % TIER_COLORS.length];
  const rng = mulberry32(tier + 50);
  for (let y = 0; y < c.height; y += 10) {
    for (let x = 0; x < 32; x += 16) {
      const ox = (y / 10) % 2 ? 8 : 0;
      ctx.fillStyle = shade(col.floor, (rng() - 0.5) * 0.18 - y * 0.004);
      ctx.fillRect(x + ox, y, 15, 9);
      ctx.fillStyle = shade(col.floor, 0.12);
      ctx.fillRect(x + ox, y, 15, 1);
      if (x + ox + 15 > 32) {
        ctx.fillStyle = shade(col.floor, (rng() - 0.5) * 0.18);
        ctx.fillRect(x + ox - 32, y, 15, 9);
      }
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0, 0, 32, 2);
  return c;
}

/** Desenha a arena e transforma eventos do motor em efeitos visuais. */
export class DungeonRenderer {
  private wall: HTMLCanvasElement;
  private floor: HTMLCanvasElement;
  private col: (typeof TIER_COLORS)[number];
  private particles = new Particles();
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private casts: { unit: Unit; name: string; color: string; t: number }[] = [];
  private banner: { text: string; sub: string; color: string; t: number } | null = null;
  private shake = 0;
  private redFlash = 0;
  private lastWalk = new Map<string, number>();
  private graves: { x: number; y: number; name: string }[] = [];
  t = 0;

  constructor(private eng: BattleEngine) {
    const tier = eng.cfg.tier;
    this.wall = makeWall(tier);
    this.floor = makeFloor(tier);
    this.col = TIER_COLORS[tier % TIER_COLORS.length];
    this.banner = { text: `ANDAR ${eng.cfg.floor}`, sub: 'A expedição começa', color: this.col.accent, t: 0 };
  }

  private consume(events: BattleEvent[]) {
    for (const e of events) {
      switch (e.type) {
        case 'damage':
          this.floaters.push({ x: e.x, y: e.y, text: e.crit ? `${e.amount}!` : String(e.amount), color: e.side === 'hero' ? '#f87171' : e.crit ? '#fde047' : '#f8fafc', t: 0, big: e.crit });
          this.particles.emit(e.x, e.y + 6, e.crit ? 8 : 3, e.side === 'hero' ? ['#ef4444', '#b91c1c'] : ['#ffffff', '#fde68a'], { speed: 40, life: 0.35 });
          if (e.crit) this.shake = Math.max(this.shake, 0.12);
          break;
        case 'heal':
          this.floaters.push({ x: e.x, y: e.y, text: `+${e.amount}`, color: '#4ade80', t: 0, big: false });
          this.particles.emit(e.x, e.y + 8, 10, ['#4ade80', '#bbf7d0'], { speed: 20, life: 0.8, angle: -Math.PI / 2, spread: 1 });
          break;
        case 'shield':
          this.floaters.push({ x: e.x, y: e.y, text: `⛨${e.amount}`, color: '#93c5fd', t: 0, big: false });
          break;
        case 'aoe':
          this.rings.push({ x: e.x, y: e.y, r: e.radius, color: e.color, t: 0 });
          this.particles.emit(e.x, e.y, 30, [e.color, '#ffffff'], { speed: 90, life: 0.5 });
          this.shake = Math.max(this.shake, 0.25);
          break;
        case 'cast':
          this.casts.push({ unit: e.unit, name: e.skill.name, color: e.skill.color, t: 0 });
          this.particles.emit(e.unit.x, e.unit.y - 10, 10, [e.skill.color, '#ffffff'], { speed: 30, life: 0.5 });
          break;
        case 'death':
          if (e.unit.side === 'hero') {
            this.redFlash = 1;
            this.shake = 0.5;
            this.banner = { text: `✝ ${e.unit.name.toUpperCase()}`, sub: 'caiu em combate', color: '#ef4444', t: 0 };
            this.particles.emit(e.unit.x, e.unit.y - 10, 40, ['#ffffff', '#e5e7eb', '#ef4444'], { speed: 70, life: 1 });
          } else {
            this.particles.emit(e.unit.x, e.unit.y - 8, e.unit.boss ? 70 : 16, [shade(this.col.accent, 0.3), '#ffffff', '#6b7280'], { speed: e.unit.boss ? 110 : 50, life: 0.7 });
            if (e.unit.boss) this.shake = 0.8;
          }
          break;
        case 'wave':
          this.banner = e.boss
            ? { text: `CHEFE: ${this.eng.boss?.name.toUpperCase() ?? ''}`, sub: 'Prepare-se', color: '#ef4444', t: 0 }
            : { text: `ONDA ${e.index + 1}/${e.total}`, sub: 'Inimigos à frente', color: this.col.accent, t: 0 };
          if (e.boss) this.shake = 0.6;
          break;
        case 'end':
          this.banner =
            e.phase === 'victory'
              ? { text: 'VITÓRIA', sub: `Andar ${this.eng.cfg.floor} conquistado`, color: '#fbbf24', t: 0 }
              : e.phase === 'defeat'
                ? { text: 'DERROTA', sub: 'O grupo foi aniquilado', color: '#ef4444', t: 0 }
                : { text: 'RECUAR', sub: 'O grupo volta à ilha', color: '#94a3b8', t: 0 };
          break;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    this.t += dt;
    this.consume(this.eng.drainEvents());
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.redFlash = Math.max(0, this.redFlash - dt * 1.2);
    const cam = this.eng.camX;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (this.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 6 * this.shake), Math.round((Math.random() - 0.5) * 6 * this.shake));
    ctx.fillStyle = '#05060a';
    ctx.fillRect(-6, -6, ARENA_W + 12, ARENA_H + 12);

    // parede (parallax 0.5) e chão (1.0)
    const wo = -Math.floor((cam * 0.5) % 64);
    for (let x = wo - 64; x < ARENA_W + 64; x += 64) ctx.drawImage(this.wall, x, 0);
    // pilares (0.8)
    for (let i = Math.floor((cam * 0.8) / 110) - 1; i < Math.floor((cam * 0.8) / 110) + 5; i++) {
      const x = Math.round(i * 110 - cam * 0.8);
      ctx.fillStyle = shade(this.col.wall, 0.05);
      ctx.fillRect(x, 0, 14, GROUND_TOP);
      ctx.fillStyle = shade(this.col.wall, 0.22);
      ctx.fillRect(x, 0, 2, GROUND_TOP);
      ctx.fillStyle = shade(this.col.wall, -0.4);
      ctx.fillRect(x + 12, 0, 2, GROUND_TOP);
      ctx.fillRect(x - 2, GROUND_TOP - 6, 18, 6);
    }
    // tochas (1.0)
    for (let i = Math.floor(cam / 90) - 1; i < Math.floor(cam / 90) + 5; i++) {
      const x = Math.round(i * 90 + 45 - cam);
      const g = ctx.createRadialGradient(x, 48, 1, x, 48, 30);
      g.addColorStop(0, 'rgba(255,160,60,0.35)');
      g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 30, 18, 60, 60);
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(x - 1, 50, 3, 8);
      const f = Math.sin(this.t * 12 + i) > 0 ? 1 : 0;
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x - 1, 45 - f, 3, 5 + f);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x, 47 - f, 1, 3);
    }
    const fo = -Math.floor(cam % 32);
    for (let x = fo - 32; x < ARENA_W + 32; x += 32) ctx.drawImage(this.floor, x, GROUND_TOP);

    // lápides de quem caiu
    for (const g of this.graves) this.drawGrave(ctx, g.x - cam, g.y);

    // anéis de área
    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / 0.45;
      const rad = r.r * Math.min(1, k);
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = r.color;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.fillRect(Math.round(r.x - cam + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad * 0.35), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    this.rings = this.rings.filter((r) => r.t < 0.45);

    // unidades ordenadas por y
    const units = [...this.eng.units].sort((a, b) => a.y - b.y);
    for (const u of units) this.drawUnit(ctx, u, cam);

    // projéteis
    for (const p of this.eng.projectiles) {
      const x = Math.round(p.x - cam);
      const y = Math.round(p.y);
      ctx.fillStyle = p.color;
      if (p.magic) {
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
        if (Math.random() < 0.5) this.particles.emit(p.x, p.y, 1, p.color, { speed: 8, life: 0.25 });
      } else {
        ctx.fillRect(x - 4, y, 5, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 1, y, 1, 1);
      }
    }

    this.particles.draw(ctx, cam, 0);

    // números flutuantes
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      f.t += dt;
      const y = f.y - f.t * 22;
      ctx.globalAlpha = Math.max(0, 1 - f.t / 0.9);
      ctx.font = f.big ? 'bold 9px monospace' : '7px monospace';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, Math.round(f.x - cam) + 1, Math.round(y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x - cam), Math.round(y));
    }
    ctx.globalAlpha = 1;
    this.floaters = this.floaters.filter((f) => f.t < 0.9);

    for (const c of this.casts) {
      c.t += dt;
      ctx.globalAlpha = Math.max(0, 1 - c.t / 0.9);
      ctx.font = '6px monospace';
      ctx.fillStyle = c.color;
      ctx.fillText(c.name, Math.round(c.unit.x - cam), Math.round(c.unit.y - 34 - c.t * 6));
    }
    ctx.globalAlpha = 1;
    this.casts = this.casts.filter((c) => c.t < 0.9);

    this.drawBossBar(ctx);
    this.drawBanner(ctx, dt);

    // vinheta
    const v = ctx.createRadialGradient(ARENA_W / 2, ARENA_H / 2, 60, ARENA_W / 2, ARENA_H / 2, 200);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    if (this.redFlash > 0) {
      ctx.fillStyle = `rgba(220,38,38,${this.redFlash * 0.35})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }
    ctx.restore();
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, cam: number) {
    const sx = Math.round(u.x - cam);
    if (sx < -60 || sx > ARENA_W + 60) return;
    const sy = Math.round(u.y);

    if (u.dead) {
      if (u.side === 'enemy') {
        if (u.deathT > 0.5) return;
        ctx.globalAlpha = 1 - u.deathT / 0.5;
      } else if (u.deathT > 1.6 && !this.graves.some((g) => g.name === u.name)) {
        this.graves.push({ x: u.x, y: u.y, name: u.name });
      }
    }

    const scale = u.boss ? 3 : 2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(sx - 5 * scale, sy - 1, 10 * scale, 3);

    let spr: HTMLCanvasElement;
    let w: number;
    let h: number;
    if (u.hero) {
      const prev = this.lastWalk.get(u.id) ?? 0;
      const walking = u.walkT !== prev;
      this.lastWalk.set(u.id, u.walkT);
      const pose: Pose = u.dead ? 'stand' : u.attackT > 0 || u.castT > 0 ? 'attack' : walking ? (Math.floor(u.walkT / 0.14) % 2 ? 'walk' : 'stand') : 'stand';
      spr = heroSprite(u.hero.appearance, u.hero.heroClass, { size: 12, pose, gray: u.dead && u.deathT > 0.15 });
      w = 12;
      h = 12;
    } else {
      spr = monsterSprite(u.monster!, this.eng.cfg.tier, u.hurtT > 0.1 || (u.dead && u.deathT < 0.15));
      w = spr.width;
      h = spr.height;
    }

    // aura de conjuração
    if (u.castT > 0 && !u.dead) {
      ctx.fillStyle = 'rgba(192,132,252,0.25)';
      ctx.fillRect(sx - 8 * (scale / 2) - 2, sy - h * scale, 16 * (scale / 2) + 4, h * scale);
    }
    // escudo
    if (u.shield > 1 && !u.dead) {
      ctx.strokeStyle = 'rgba(147,197,253,0.55)';
      ctx.strokeRect(sx - w * scale * 0.5 - 2, sy - h * scale - 2, w * scale + 4, h * scale + 3);
    }

    ctx.save();
    const lunge = u.attackT > 0 ? (u.side === 'hero' ? 2 : -2) : 0;
    ctx.translate(sx + lunge, sy);
    if (u.dead && u.side === 'hero') {
      // queda dramática
      const k = Math.min(1, Math.max(0, (u.deathT - 0.15) / 0.5));
      ctx.rotate((-Math.PI / 2) * k);
      if (u.deathT < 0.15) ctx.globalAlpha = 0.4 + Math.sin(u.deathT * 80) * 0.4;
      if (u.deathT > 1.6) ctx.globalAlpha = Math.max(0, 1 - (u.deathT - 1.6));
    }
    if (u.side === 'enemy') ctx.scale(-1, 1);
    if (u.hero && u.hurtT > 0) ctx.globalAlpha = 0.55;
    if (u.fleeing) ctx.scale(-1, 1);
    const bob = !u.dead && !u.hero ? (Math.floor((this.t + u.x * 0.01) / 0.3) % 2) : 0;
    ctx.drawImage(spr, Math.round((-w * scale) / 2), -h * scale + bob, w * scale, h * scale);
    ctx.restore();
    ctx.globalAlpha = 1;

    // alma subindo
    if (u.dead && u.side === 'hero' && u.deathT > 0.4 && u.deathT < 2.4) {
      const k = (u.deathT - 0.4) / 2;
      ctx.globalAlpha = 1 - k;
      const ay = sy - 18 - k * 50;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(sx - 2, ay, 5, 5);
      ctx.fillRect(sx - 1, ay + 5, 3, 2);
      ctx.fillRect(sx + (Math.floor(u.deathT * 6) % 2 ? -1 : 1), ay + 7, 1, 2);
      ctx.fillStyle = '#0b0b12';
      ctx.fillRect(sx - 1, ay + 1, 1, 1);
      ctx.fillRect(sx + 1, ay + 1, 1, 1);
      ctx.globalAlpha = 1;
    }

    // barra de vida
    if (!u.dead && !u.boss) {
      const bw = u.hero ? 18 : 16;
      const by = sy - h * scale - 5;
      ctx.fillStyle = '#0b0b12';
      ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#3f1d1d';
      ctx.fillRect(sx - bw / 2, by, bw, 2);
      const pct = u.hp / u.maxHp;
      ctx.fillStyle = u.side === 'hero' ? (pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#facc15' : '#ef4444') : '#ef4444';
      ctx.fillRect(sx - bw / 2, by, Math.ceil(bw * pct), 2);
      if (u.shield > 1) {
        ctx.fillStyle = '#bfdbfe';
        ctx.fillRect(sx - bw / 2, by - 1, Math.min(bw, Math.ceil(bw * (u.shield / u.maxHp))), 1);
      }
      if (u.poison) {
        ctx.fillStyle = '#84cc16';
        ctx.fillRect(sx + bw / 2 + 2, by, 2, 2);
      }
    }
  }

  private drawGrave(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(gx - 7, gy - 1, 14, 3);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(gx - 5, gy - 14, 10, 14);
    ctx.fillRect(gx - 4, gy - 15, 8, 1);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(gx - 5, gy - 14, 1, 14);
    ctx.fillStyle = '#374151';
    ctx.fillRect(gx - 1, gy - 12, 2, 8);
    ctx.fillRect(gx - 3, gy - 10, 6, 2);
  }

  private drawBossBar(ctx: CanvasRenderingContext2D) {
    const b = this.eng.boss;
    if (!b || b.dead) return;
    const w = 180;
    const x = (ARENA_W - w) / 2;
    ctx.fillStyle = 'rgba(7,9,15,0.8)';
    ctx.fillRect(x - 4, 6, w + 8, 16);
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(b.name.toUpperCase(), ARENA_W / 2, 12);
    ctx.fillStyle = '#3f1d1d';
    ctx.fillRect(x, 15, w, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x, 15, Math.ceil(w * (b.hp / b.maxHp)), 4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(x, 15, Math.ceil(w * (b.hp / b.maxHp)), 1);
  }

  private drawBanner(ctx: CanvasRenderingContext2D, dt: number) {
    const b = this.banner;
    if (!b) return;
    b.t += dt;
    const final = this.eng.done;
    const dur = final ? 99 : 1.8;
    if (b.t > dur) {
      this.banner = null;
      return;
    }
    const a = Math.min(1, b.t * 4, (dur - b.t) * 3);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(7,9,15,0.75)';
    ctx.fillRect(0, 58, ARENA_W, 34);
    ctx.fillStyle = b.color;
    ctx.fillRect(0, 58, ARENA_W, 1);
    ctx.fillRect(0, 91, ARENA_W, 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(b.text, ARENA_W / 2, 77);
    ctx.font = '7px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(b.sub, ARENA_W / 2, 87);
    ctx.globalAlpha = 1;
  }
}
