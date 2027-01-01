import { drawIcon, type IconName } from './icons';
import type { Hero } from '../types';
import { CHAPTER_MONSTERS } from '../data/monsters';
import type { SiegeRole, SiegeWave } from '../game/tactics/siege';
import { MAX_ALERT, STEALTH_ZONES } from '../game/tactics/stealth';
import { chapterIndexOf } from '../game/towerLore';
import { FOOT, HEROIC_SCALE, attackFrame, castFrame, gearOf, heroSprite, silhouette, type Anim } from './heroSprite';
import { monsterSprite } from './monsterSprite';
import { rgba, shade } from './palette';
import { Particles } from './particles';

/** Cenas pequenas das preparações táticas. Só desenho: o resultado já vem decidido de `game/tactics`. */
export const TACTIC_W = 320;
export const TACTIC_H = 104;
export const TACTIC_SCALE = 3;

type Ctx = CanvasRenderingContext2D;
const px = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};
const FLOOR = 86;

function bake(draw: (c: Ctx) => void) {
  const c = document.createElement('canvas');
  c.width = TACTIC_W;
  c.height = TACTIC_H;
  draw(c.getContext('2d')!);
  return c;
}
function begin(ctx: Ctx, bg: HTMLCanvasElement) {
  ctx.save();
  ctx.setTransform(TACTIC_SCALE, 0, 0, TACTIC_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg, 0, 0);
}

function sprite(ctx: Ctx, h: Hero, x: number, y: number, anim: Anim, t: number, frame?: number, dark = false) {
  px(ctx, x - 8, y - 1, 16, 2, 'rgba(0,0,0,0.4)');
  const spr = heroSprite(h.appearance, h.heroClass, { size: 'heroic', anim, frame: frame ?? Math.floor(t / (anim === 'walk' ? 0.1 : 0.35)), gear: gearOf(h) });
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(HEROIC_SCALE, HEROIC_SCALE);
  ctx.drawImage(spr, -16, FOOT - 48);
  ctx.globalAlpha *= 0.65;
  if (dark) ctx.drawImage(silhouette(spr), -16, FOOT - 48);
  ctx.restore();
}

/** O que a cena precisa saber do percurso (Reconhecimento ou Investigação). */
type StealthView = { steps: { success: boolean }[]; alert: number; detected: boolean };

export class StealthScene {
  private t = 0;
  private x = 14;
  private flash = 0;
  private seen = 0;
  private zones: number;
  private gap: number;
  private bg: HTMLCanvasElement;

  /** `marks`: ícone de cada setor; sem eles, são as 5 zonas do Reconhecimento. */
  constructor(private heroes: Hero[], private marks: IconName[] = []) {
    this.zones = marks.length || STEALTH_ZONES;
    this.gap = TACTIC_W / (this.zones + 0.6);
    this.bg = this.corridor();
  }

  private corridor = () => bake((c) => {
    px(c, 0, 0, TACTIC_W, TACTIC_H, '#10142a');
    for (let y = 4; y < FLOOR - 8; y += 9) for (let x = (y % 2) * 9; x < TACTIC_W; x += 18) px(c, x, y, 17, 8, (x * 7 + y * 3) % 5 ? '#1a2040' : '#1f274c');
    px(c, 0, FLOOR - 8, TACTIC_W, TACTIC_H, '#0c1022');
    for (let x = 0; x < TACTIC_W; x += 16) px(c, x, FLOOR - 8, 15, 5, '#262e57');
    for (let i = 0; i < this.zones; i++) {
      const x = 30 + i * this.gap;
      // janela gradeada com luar, coluna e caixotes que servem de esconderijo
      px(c, x + 16, 14, 14, 18, '#38508f');
      px(c, x + 17, 15, 12, 16, '#6f8fd6');
      px(c, x + 20, 14, 2, 18, '#1a2040');
      px(c, x + 25, 14, 2, 18, '#1a2040');
      px(c, x + 47, 0, 9, FLOOR - 8, '#2b3464');
      px(c, x + 47, 0, 2, FLOOR - 8, '#3d4a86');
      px(c, x + 45, FLOOR - 14, 13, 6, '#2b3464');
      px(c, x + 2, FLOOR - 16, 11, 12, '#5b4023');
      px(c, x + 2, FLOOR - 16, 11, 2, '#7d5a31');
      px(c, x + 7, FLOOR - 14, 1, 10, '#3f2b16');
    }
  });

  draw(ctx: Ctx, dt: number, run: StealthView) {
    this.t += dt;
    if (run.steps.length !== this.seen) {
      const last = run.steps[run.steps.length - 1];
      this.seen = run.steps.length;
      if (last && !last.success) this.flash = 1.2;
    }
    this.flash = Math.max(0, this.flash - dt);
    const target = 14 + run.steps.length * this.gap - (run.detected ? this.gap * 0.5 : 0);
    const moving = target - this.x > 1;
    if (moving) this.x = Math.min(target, this.x + dt * 38);
    begin(ctx, this.bg);
    const suspicion = run.alert / MAX_ALERT;
    this.marks.forEach((m, i) => {
      const step = run.steps[i];
      drawIcon(ctx, m, Math.round(36 + i * this.gap), 40, !step ? '#64748b' : step.success ? '#34d399' : '#f87171');
    });
    for (let i = 0; i < this.zones; i++) this.guard(ctx, 62 + i * this.gap, i, suspicion, run);
    this.heroes.slice(0, 5).forEach((h, i) => sprite(ctx, h, this.x - i * 9 + (this.heroes.length - 1) * 4, FLOOR + 3 + (i % 2) * 5, moving ? 'walk' : 'idle', this.t + i * 0.1, undefined, !run.detected));
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(239,68,68,${0.22 * Math.min(1, this.flash)})`;
      ctx.fillRect(0, 0, TACTIC_W, TACTIC_H);
    }
    ctx.restore();
  }

  private guard(ctx: Ctx, x: number, i: number, suspicion: number, run: StealthView) {
    const alarmed = run.detected || (this.flash > 0 && i === run.steps.length - 1);
    const dir = Math.sin(this.t * 0.7 + i * 1.9);
    const y = FLOOR - 26;
    // cone de visão: varre o corredor e avermelha com o alerta
    const len = 44;
    const ang = Math.PI * 0.5 + dir * 0.75;
    ctx.fillStyle = alarmed ? 'rgba(248,113,113,0.32)' : rgba(suspicion > 0.6 ? '#fb923c' : '#fde68a', 0.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang + 0.32) * len, y + Math.sin(ang + 0.32) * len);
    ctx.lineTo(x + Math.cos(ang - 0.32) * len, y + Math.sin(ang - 0.32) * len);
    ctx.fill();
    // guarda de lanterna numa plataforma
    px(ctx, x - 8, y + 6, 16, 3, '#3d4a86');
    px(ctx, x - 3, y - 4, 6, 10, '#7f1d1d');
    px(ctx, x - 3, y - 10, 6, 6, '#94a3b8');
    px(ctx, x - 2 + (dir > 0 ? 0 : 1), y - 8, 4, 2, '#0b1020');
    px(ctx, x + (dir > 0 ? 4 : -6), y - 2, 2, 3, '#fde68a');
    if (alarmed) {
      px(ctx, x - 1, y - 20, 2, 5, '#f87171');
      px(ctx, x - 1, y - 14, 2, 2, '#f87171');
    }
  }
}

/** Duração de cada onda na animação do cerco. */
export const SIEGE_WAVE_TIME = 1.6;
const POST: Record<SiegeRole, number> = { defesa: 132, area: 84, suporte: 40 };

export class SiegeScene {
  private t = 0;
  private particles = new Particles();
  private burst = -1;
  private bg: HTMLCanvasElement;
  private kinds;

  constructor(private heroes: Hero[], private roles: Record<string, SiegeRole>, private waves: SiegeWave[], floor: number) {
    this.kinds = CHAPTER_MONSTERS[chapterIndexOf(floor)];
    this.bg = bake((c) => {
      for (let y = 0; y < 60; y++) px(c, 0, y, TACTIC_W, 1, shade('#5a2a3f', -0.55 + y / 110));
      for (let x = 0; x < TACTIC_W; x++) px(c, x, 48 - Math.round(Math.abs(Math.sin(x * 0.021)) * 14), 1, 40, '#2a1830');
      px(c, 0, 62, TACTIC_W, TACTIC_H - 62, '#4a3a34');
      for (let i = 0; i < 120; i++) px(c, (i * 71) % TACTIC_W, 64 + ((i * 29) % 40), 2 + (i % 3), 1, i % 2 ? '#3a2c28' : '#5c4a41');
      // paliçada, com brecha onde a linha de defesa segura
      for (let x = 150; x < 158; x += 4) for (const [y, h] of [[44, 26], [94, 10]]) px(c, x, y, 3, h, x % 8 ? '#6b4a2b' : '#83603a');
      for (const y of [62, 98]) px(c, 146, y, 18, 3, '#3f2b16');
      px(c, 20, 40, 3, 34, '#3f2b16');
      px(c, 23, 41, 16, 10, '#b91c1c');
      px(c, 23, 41, 16, 2, '#ef4444');
    });
  }

  /** Onda sendo encenada (índice) ou o total, quando terminou. */
  get wave() {
    return Math.min(this.waves.length, Math.floor(this.t / SIEGE_WAVE_TIME));
  }

  draw(ctx: Ctx, dt: number) {
    this.t += dt;
    this.particles.update(dt);
    const w = this.wave;
    const k = (this.t % SIEGE_WAVE_TIME) / SIEGE_WAVE_TIME;
    const cur = this.waves[w];
    const clash = !!cur && k > 0.4 && k < 0.85;
    begin(ctx, this.bg);
    this.heroes.forEach((h, i) => {
      const role = this.roles[h.id] ?? 'area';
      const same = this.heroes.filter((x) => (this.roles[x.id] ?? 'area') === role);
      const row = same.indexOf(h);
      const y = 82 + row * 9 - (same.length - 1) * 4;
      const left = 0.25 - ((this.t + i * 0.13) % 0.5);
      const swing = clash && left > 0;
      const caster = role !== 'defesa';
      sprite(ctx, h, POST[role] - row * 5 + (swing && !caster ? 6 : 0), y, swing ? (caster ? 'cast' : 'attack') : clash ? 'guard' : 'idle', this.t + i, swing ? (caster ? castFrame(left * 1.8) : attackFrame(left)) : undefined);
    });
    if (cur) {
      const n = 3 + w;
      const reach = Math.min(1, k / 0.4);
      for (let i = 0; i < n; i++) {
        let x = 340 - reach * 172 + i * 13;
        let a = 1;
        if (k > 0.85) {
          a = cur.won ? 1 - (k - 0.85) / 0.15 : 1;
          x += cur.won ? (k - 0.85) * 160 : -(k - 0.85) * 420;
        }
        ctx.globalAlpha = Math.max(0, a);
        const spr = monsterSprite(this.kinds[(i + w) % this.kinds.length], w, clash && (this.t * 6 + i) % 3 < 0.7, clash ? 'attack' : 'idle', Math.floor(this.t * 5 + i));
        ctx.save();
        ctx.translate(Math.round(x), 80 + ((i * 11) % 24));
        ctx.scale(-HEROIC_SCALE, HEROIC_SCALE);
        ctx.drawImage(spr, -16, FOOT - 32);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (clash && Math.random() < dt * 24) this.particles.emit(158 + Math.random() * 30, 66 + Math.random() * 24, 3, ['#fde68a', '#f97316', '#ffffff'], { speed: 50, life: 0.35 });
      if (k > 0.85 && this.burst !== w) {
        this.burst = w;
        this.particles.emit(170, 80, 34, cur.won ? ['#4ade80', '#fde68a', '#ffffff'] : ['#ef4444', '#7f1d1d'], { speed: 80, life: 0.7 });
      }
    }
    this.particles.draw(ctx);
    ctx.restore();
  }
}
