import type { Hero } from '../types';
import { RARITY_INFO } from '../data/heroData';
import { gearOf, heroSprite } from './heroSprite';
import { Particles } from './particles';

export const RITUAL_W = 320;
export const RITUAL_H = 180;
const CX = 160;
const CY = 96;

/**
 * Ritual de Síntese: os sacrifícios ficam num círculo de runas, se desfazem em partículas
 * que fluem para o herói principal, e um clarão marca a fusão.
 */
export class RitualScene {
  t = 0;
  readonly duration = 3.4;
  done = false;
  private p = new Particles();
  private flash = 0;
  private flashed = false;

  constructor(private main: Hero, private fodder: Hero[], private color: string) {}

  update(dt: number) {
    this.t += dt;
    this.p.update(dt);
    this.flash = Math.max(0, this.flash - dt * 1.8);
    const n = this.fodder.length;
    // Fase 1 (0.6–2.4 s): cada sacrifício se dissolve em sequência
    for (let i = 0; i < n; i++) {
      const start = 0.6 + (i * 1.6) / n;
      const life = this.t - start;
      if (life > 0 && life < 0.8 && Math.random() < 0.9) {
        const { x, y } = this.seat(i);
        for (let k = 0; k < 3; k++) {
          const ang = Math.atan2(CY - 8 - y, CX - x) + (Math.random() - 0.5) * 0.5;
          this.p.emit(x + (Math.random() - 0.5) * 10, y - 10 + (Math.random() - 0.5) * 12, 1, [this.color, '#ffffff', RARITY_INFO[this.fodder[i].rarity].color], {
            speed: 80, life: 1, angle: ang, spread: 0.2,
          });
        }
      }
    }
    if (this.t > 2.6 && !this.flashed) {
      this.flashed = true;
      this.flash = 1;
      this.p.emit(CX, CY - 10, 90, [this.color, '#ffffff', '#fde68a'], { speed: 140, life: 1.2, size: 2 });
    }
    if (this.t >= this.duration) this.done = true;
  }

  private seat(i: number) {
    const a = (i / Math.max(1, this.fodder.length)) * Math.PI * 2 - Math.PI / 2 + this.t * 0.25;
    return { x: CX + Math.cos(a) * 86, y: CY + 20 + Math.sin(a) * 30 };
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, RITUAL_W, RITUAL_H);
    const g = ctx.createRadialGradient(CX, CY, 4, CX, CY, 170);
    g.addColorStop(0, this.color + '55');
    g.addColorStop(1, '#07090f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, RITUAL_W, RITUAL_H);

    // círculos de runas
    for (const [r, n, dir] of [[100, 56, 1], [72, 40, -1], [44, 24, 1]] as const) {
      for (let i = 0; i < n; i++) {
        const a = this.t * 0.9 * dir + (i / n) * Math.PI * 2;
        ctx.globalAlpha = 0.35 + 0.4 * ((i % 3) / 3);
        ctx.fillStyle = i % 5 === 0 ? '#ffffff' : this.color;
        ctx.fillRect(Math.round(CX + Math.cos(a) * r), Math.round(CY + 20 + Math.sin(a) * r * 0.32), i % 5 === 0 ? 2 : 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    // sacrifícios (somem um por um)
    const n = this.fodder.length;
    this.fodder.forEach((f, i) => {
      const start = 0.6 + (i * 1.6) / n;
      const alpha = Math.max(0, Math.min(1, 1 - (this.t - start) / 0.7));
      if (alpha <= 0) return;
      const { x, y } = this.seat(i);
      ctx.globalAlpha = alpha;
      const spr = heroSprite(f.appearance, f.heroClass, { size: 16, frame: Math.floor(this.t * 3 + i), gray: this.t > start, gear: gearOf(f) });
      ctx.drawImage(spr, Math.round(x - 16), Math.round(y - 30), 32, 32);
    });
    ctx.globalAlpha = 1;

    // herói principal ao centro, flutuando
    const bob = Math.round(Math.sin(this.t * 3) * 2);
    const scale = this.flashed ? 3 : 2;
    const spr = heroSprite(this.main.appearance, this.main.heroClass, {
      size: 32, anim: this.flashed ? 'cast' : 'idle', frame: this.flashed ? 2 : Math.floor(this.t * 3), gear: gearOf(this.main), blink: this.t % 2 < 0.1,
    });
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(CX - 16, CY + 18, 32, 3);
    ctx.drawImage(spr, CX - 16 * scale, CY + 18 - 32 * scale + bob, 32 * scale, 32 * scale);

    this.p.draw(ctx);
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, RITUAL_W, RITUAL_H);
      ctx.globalAlpha = 1;
    }
  }
}
