import type { Hero, Rarity } from '../types';
import { RARITY_INFO } from '../data/heroData';
import { heroSprite } from './heroSprite';
import { Particles } from './particles';
import { shade } from './palette';

export const SUMMON_W = 320;
export const SUMMON_H = 200;
const CELL = 36;
const REEL_Y = 76;
const TARGET = 40;

const easeOutQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const col = (r: number) => RARITY_INFO[r as Rarity].color;

/** Cena da roleta de invocação. O resultado já é conhecido; a animação só cria suspense. */
export class SummonScene {
  t = 0;
  revealed = false;
  readonly duration: number;
  private items: number[];
  private finalOffset: number;
  private particles = new Particles();
  private shake = 0;
  private flash = 0;
  private revealT = 0;
  private lastCell = -1;

  constructor(private hero: Hero) {
    const r = hero.rarity;
    this.duration = 4.4 + (r >= 4 ? 0.9 : 0);
    const weights = [38, 27, 18, 10, 4, 2, 1];
    this.items = Array.from({ length: TARGET + 6 }, () => {
      let x = Math.random() * 100;
      for (let i = 0; i < 7; i++) {
        if (x < weights[i]) return i + 1;
        x -= weights[i];
      }
      return 1;
    });
    this.items[TARGET] = r;
    // Quase-acerto: deixa uma raridade alta ao lado para aumentar a tensão.
    if (r < 5 && Math.random() < 0.6) this.items[TARGET + 1] = 5;
    if (r < 4 && Math.random() < 0.5) this.items[TARGET - 1] = 4;
    this.finalOffset = TARGET * CELL + CELL / 2 - SUMMON_W / 2 + (Math.random() - 0.5) * (CELL * 0.6);
  }

  skip() {
    if (!this.revealed) this.t = this.duration + 0.5;
  }

  /** Nível de "aura" atual: sobe gradualmente até a raridade real. */
  private aura(): number {
    const p = this.t / this.duration;
    const r = this.hero.rarity;
    if (this.revealed) return r;
    return Math.max(1, Math.min(r, 1 + Math.floor(Math.max(0, (p - 0.4) / 0.55) * (r - 1) + 0.0001)));
  }

  update(dt: number) {
    this.t += dt;
    const r = this.hero.rarity;
    const aura = col(this.aura());
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);

    if (!this.revealed) {
      // Faíscas ao passar por cada célula.
      const cell = Math.floor((this.offset() + SUMMON_W / 2) / CELL);
      if (cell !== this.lastCell) {
        this.lastCell = cell;
        this.particles.emit(SUMMON_W / 2, REEL_Y - 26, 3, aura, { speed: 40, life: 0.4, angle: -Math.PI / 2, spread: 1.2 });
      }
      if (Math.random() < 0.4) this.particles.emit(Math.random() * SUMMON_W, 160 + Math.random() * 20, 1, aura, { speed: 18, life: 1.2, angle: -Math.PI / 2, spread: 0.4 });
      if (this.t >= this.duration + 0.5) {
        this.revealed = true;
        this.flash = 1;
        this.shake = r >= 4 ? 0.8 : 0.3;
        const c = [col(r), RARITY_INFO[r].glow, '#ffffff'];
        this.particles.emit(SUMMON_W / 2, 100, 30 + r * 25, c, { speed: 60 + r * 30, life: 1.4, size: r >= 4 ? 2 : 1, gravity: 40 });
      }
    } else {
      this.revealT += dt;
      if (Math.random() < 0.3 + r * 0.12) {
        this.particles.emit(SUMMON_W / 2 + (Math.random() - 0.5) * 70, 150, 1, [col(r), RARITY_INFO[r].glow], { speed: 30, life: 1.6, angle: -Math.PI / 2, spread: 0.3 });
      }
    }
  }

  private offset() {
    return this.finalOffset * easeOutQuint(Math.min(1, this.t / this.duration));
  }

  draw(ctx: CanvasRenderingContext2D) {
    const r = this.hero.rarity;
    const level = this.aura();
    const aura = col(level);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (this.shake > 0) {
      const a = (r >= 4 ? 4 : 1.5) * this.shake;
      ctx.translate(Math.round((Math.random() - 0.5) * a * 2), Math.round((Math.random() - 0.5) * a * 2));
    }

    // Fundo
    ctx.fillStyle = '#07090f';
    ctx.fillRect(-8, -8, SUMMON_W + 16, SUMMON_H + 16);
    const g = ctx.createRadialGradient(160, 150, 4, 160, 150, 190);
    g.addColorStop(0, shade(aura, -0.55));
    g.addColorStop(1, '#07090f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SUMMON_W, SUMMON_H);

    this.drawCircle(ctx, aura);
    if (this.revealed) this.drawReveal(ctx);
    else this.drawReel(ctx, aura);

    this.particles.draw(ctx);

    if (this.flash > 0) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -8, SUMMON_W + 16, SUMMON_H + 16);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private drawCircle(ctx: CanvasRenderingContext2D, color: string) {
    const cx = 160;
    const cy = 168;
    const rot = this.t * (this.revealed ? 0.6 : 1.4);
    for (const [rx, n, dir] of [[90, 48, 1], [64, 32, -1], [38, 20, 1]] as const) {
      for (let i = 0; i < n; i++) {
        const a = rot * dir + (i / n) * Math.PI * 2;
        const x = Math.round(cx + Math.cos(a) * rx);
        const y = Math.round(cy + Math.sin(a) * rx * 0.28);
        ctx.fillStyle = i % 4 === 0 ? '#ffffff' : color;
        ctx.globalAlpha = 0.35 + 0.5 * ((i % 4) / 4);
        ctx.fillRect(x, y, 2, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, c: string) {
    const rows = ['..X..', '.XLX.', 'XLXXX', 'XXXXD', 'XXXDD', '.XDD.', '..D..'];
    const map: Record<string, string> = { X: c, L: shade(c, 0.6), D: shade(c, -0.35) };
    rows.forEach((row, j) =>
      row.split('').forEach((ch, i) => {
        if (ch === '.') return;
        ctx.fillStyle = map[ch];
        ctx.fillRect(x + i * 2, y + j * 2, 2, 2);
      }),
    );
  }

  private drawReel(ctx: CanvasRenderingContext2D, aura: string) {
    const off = this.offset();
    const top = REEL_Y - 22;
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(0, top - 3, SUMMON_W, 50);
    const first = Math.max(0, Math.floor(off / CELL) - 1);
    const landed = this.t >= this.duration;
    for (let i = first; i < Math.min(this.items.length, first + 12); i++) {
      const x = Math.round(i * CELL - off);
      const rr = this.items[i];
      const c = col(rr);
      const hl = landed && i === TARGET;
      ctx.fillStyle = hl ? shade(c, -0.5) : '#141a28';
      ctx.fillRect(x + 2, top, CELL - 4, 44);
      ctx.fillStyle = c;
      ctx.fillRect(x + 2, top + 42, CELL - 4, 2);
      ctx.globalAlpha = hl ? 1 : 0.85;
      this.drawCrystal(ctx, x + CELL / 2 - 5, top + 10, c);
      ctx.globalAlpha = 1;
    }
    // Vinheta nas bordas
    const v = ctx.createLinearGradient(0, 0, SUMMON_W, 0);
    v.addColorStop(0, 'rgba(7,9,15,1)');
    v.addColorStop(0.25, 'rgba(7,9,15,0)');
    v.addColorStop(0.75, 'rgba(7,9,15,0)');
    v.addColorStop(1, 'rgba(7,9,15,1)');
    ctx.fillStyle = v;
    ctx.fillRect(0, top - 3, SUMMON_W, 50);
    // Ponteiro
    ctx.fillStyle = aura;
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(160 - 5 + i, top - 8 + i, 10 - i * 2, 1);
      ctx.fillRect(160 - 5 + i, top + 51 - i, 10 - i * 2, 1);
    }
    ctx.fillRect(159, top - 3, 2, 50);
    // Texto de suspense
    ctx.fillStyle = aura;
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    const dots = '.'.repeat(1 + (Math.floor(this.t * 3) % 3));
    ctx.fillText(landed ? 'CONVERGINDO' + dots : 'CANALIZANDO ENERGIA' + dots, 160, 30);
  }

  private drawReveal(ctx: CanvasRenderingContext2D) {
    const r = this.hero.rarity;
    const c = col(r);
    const t = this.revealT;
    // Pilar de luz
    const w = 30 + r * 6;
    const pg = ctx.createLinearGradient(0, 0, 0, 170);
    pg.addColorStop(0, 'rgba(0,0,0,0)');
    pg.addColorStop(1, c + '88');
    ctx.fillStyle = pg;
    ctx.fillRect(160 - w / 2, 0, w, 170);
    // Raios (4★+)
    if (r >= 4) {
      ctx.save();
      ctx.translate(160, 92);
      ctx.rotate(t * 0.5);
      ctx.fillStyle = c + '33';
      for (let i = 0; i < (r === 5 ? 12 : 8); i++) {
        ctx.rotate((Math.PI * 2) / (r === 5 ? 12 : 8));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-6, -150);
        ctx.lineTo(6, -150);
        ctx.fill();
      }
      ctx.restore();
    }
    // Herói subindo do altar
    const rise = Math.min(1, t / 0.6);
    // ergue os braços ao surgir e depois só respira
    const anim = t < 1.1 ? 'cast' : 'idle';
    const frame = anim === 'cast' ? Math.min(1, Math.floor(t / 0.3)) : Math.floor(t * 3);
    const spr = heroSprite(this.hero.appearance, this.hero.heroClass, { size: 'heroic', anim, frame, blink: t % 3 < 0.12 });
    const scale = 3;
    const y = Math.round(251 - 80 * rise);
    ctx.globalAlpha = rise;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(160 - 20, 166, 40, 3);
    ctx.drawImage(spr, 160 - 16 * scale, y - 48 * scale, 32 * scale, 48 * scale);
    ctx.globalAlpha = 1;
    // Estrelas
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = c;
    ctx.fillText('★'.repeat(r), 160, 18);
  }
}
