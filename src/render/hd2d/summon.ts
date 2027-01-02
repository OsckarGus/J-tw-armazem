import type { Hero, Rarity } from '../../types';
import { CLASS_INFO, RARITY_INFO } from '../../data/heroData';
import { gearOf, heroSprite } from '../heroSprite';
import { drawIcon } from '../icons';
import { prefersReducedMotion, type GraphicsQuality } from '../lighting';
import { mix, rgba, shade } from '../palette';
import { Particles } from '../particles';
import { Shake } from './fx';
import { QUALITY } from './quality';

export const SUMMON_W = 320;
export const SUMMON_H = 200;
export const SUMMON_SCALE = 3;
export const CARD_W = 72;
export const CARD_H = 104;
type Ctx = CanvasRenderingContext2D;
/** Fases: a coluna desce, as cartas dançam, uma avança e vira. */
const COLUMN = 1.1;
const SHUFFLE = 2.6;
const FLIP = 0.55;
const CX = SUMMON_W / 2;
const ALTAR_Y = 168;
const CARD_Y = 76;
const PRISM = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#a78bfa'];
const GOLD = { dark: '#6b4410', mid: '#c98a1e', light: '#fbd34d', shine: '#fff7cc' };

const px = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

const cards = new Map<string, HTMLCanvasElement>();
export const cardKey = (side: 'frente' | 'verso', rarity: Rarity) => `${side}|${rarity}`;

/** Moldura dourada com cantos trabalhados. A raridade muda o esmalte; no 7★ a borda é prismática. */
export function summonCard(side: 'frente' | 'verso', rarity: Rarity): HTMLCanvasElement {
  const key = cardKey(side, rarity);
  let card = cards.get(key);
  if (card) return card;
  card = document.createElement('canvas');
  card.width = CARD_W;
  card.height = CARD_H;
  const c = card.getContext('2d')!;
  const color = side === 'verso' ? '#7c3aed' : RARITY_INFO[rarity].color;
  const edge = (i: number) => (side === 'frente' && rarity === 7 ? PRISM[Math.floor(i / 9) % PRISM.length] : GOLD.mid);
  // contorno, aro externo e filete
  px(c, 1, 0, CARD_W - 2, CARD_H, '#1c1206');
  px(c, 0, 1, CARD_W, CARD_H - 2, '#1c1206');
  for (let x = 1; x < CARD_W - 1; x++) { px(c, x, 1, 1, 4, edge(x)); px(c, x, CARD_H - 5, 1, 4, edge(x + 40)); }
  for (let y = 1; y < CARD_H - 1; y++) { px(c, 1, y, 4, 1, edge(y + 20)); px(c, CARD_W - 5, y, 4, 1, edge(y + 60)); }
  px(c, 2, 1, CARD_W - 4, 1, GOLD.shine);
  px(c, 1, 2, 1, CARD_H - 4, GOLD.light);
  px(c, CARD_W - 2, 2, 1, CARD_H - 3, GOLD.dark);
  px(c, 2, CARD_H - 2, CARD_W - 4, 1, GOLD.dark);
  // miolo
  for (let y = 5; y < CARD_H - 5; y++) px(c, 5, y, CARD_W - 10, 1, mix(shade(color, -0.55), '#090b14', Math.abs(y / CARD_H - 0.45) * 1.7));
  px(c, 7, 7, CARD_W - 14, 1, GOLD.mid); px(c, 7, CARD_H - 8, CARD_W - 14, 1, GOLD.mid);
  px(c, 7, 7, 1, CARD_H - 14, GOLD.mid); px(c, CARD_W - 8, 7, 1, CARD_H - 14, GOLD.mid);
  // cantos: voluta em degraus com uma gema
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const at = (x: number, y: number, w: number, h: number, col: string) => px(c, fx ? CARD_W - x - w : x, fy ? CARD_H - y - h : y, w, h, col);
    at(0, 0, 14, 7, GOLD.mid); at(0, 0, 7, 14, GOLD.mid);
    at(0, 0, 14, 1, GOLD.light); at(0, 0, 1, 14, GOLD.light);
    at(14, 2, 5, 3, GOLD.mid); at(2, 14, 3, 5, GOLD.mid); at(19, 3, 3, 1, GOLD.light); at(3, 19, 1, 3, GOLD.light);
    at(8, 8, 4, 1, GOLD.light); at(8, 8, 1, 4, GOLD.light); at(11, 9, 1, 3, GOLD.mid); at(9, 11, 2, 1, GOLD.mid);
    at(2, 2, 4, 4, shade(color, 0.1)); at(2, 2, 2, 2, shade(color, 0.6)); at(5, 5, 1, 1, shade(color, -0.4));
  }
  if (side === 'verso') {
    // selo do Sistema: losangos e um olho
    const [mx, my] = [CARD_W / 2, CARD_H / 2];
    for (const [r, col] of [[26, GOLD.mid], [23, '#1e1245'], [18, GOLD.light], [16, '#2e1a6b']] as const) for (let y = -r; y <= r; y++) { const w = r - Math.abs(y); px(c, mx - w * 0.85, my + y * 1.3, w * 1.7, 1.3, col); }
    for (let y = -5; y <= 5; y++) { const w = Math.sqrt(25 - y * y) * 2; px(c, mx - w, my + y, w * 2, 1, '#f8fafc'); }
    px(c, mx - 4, my - 5, 8, 11, '#7c3aed'); px(c, mx - 2, my - 3, 4, 7, '#0b0716'); px(c, mx - 3, my - 4, 2, 2, '#ffffff');
  } else {
    // raios atrás do herói e faixa do nome
    c.globalAlpha = 0.28;
    for (let k = 0; k < 14; k++) for (let d = 8; d < 62; d += 1) { const a = (k / 14) * Math.PI * 2; const x = CARD_W / 2 + Math.cos(a) * d; const y = 48 + Math.sin(a) * d; if (x > 8 && x < CARD_W - 9 && y > 8 && y < CARD_H - 22) px(c, x, y, 1 + d / 22, 1, color); }
    c.globalAlpha = 1;
    px(c, 8, CARD_H - 24, CARD_W - 16, 15, '#0b0d17'); px(c, 8, CARD_H - 24, CARD_W - 16, 1, GOLD.light);
  }
  cards.set(key, card);
  return card;
}

/** Coluna digital que desce sobre o Altar, cartas douradas e a revelação. O resultado já está decidido. */
export class SummonScene {
  t = 0;
  revealed = false;
  readonly duration: number;
  private revealT = 0;
  private flash = 0;
  private particles = new Particles();
  private calm = prefersReducedMotion();
  private shake: Shake;
  /** Chuva de dados: posição, velocidade e símbolo de cada faixa. */
  private bits = Array.from({ length: 46 }, (_, i) => ({ x: (i * 37) % 64, y: (i * 53) % 200, v: 50 + ((i * 29) % 90), h: 2 + ((i * 7) % 12) }));

  constructor(private hero: Hero, quality: GraphicsQuality = 'alto') {
    this.duration = COLUMN + SHUFFLE + (hero.rarity >= 4 ? 0.9 : 0);
    this.particles.density = QUALITY[quality].particles;
    this.shake = new Shake(this.calm, 5);
  }

  skip() {
    if (!this.revealed) this.t = this.duration + FLIP;
  }

  /** A cor sobe aos poucos até a raridade real. */
  private aura(): Rarity {
    const r = this.hero.rarity;
    if (this.t >= this.duration) return r;
    const k = Math.max(0, (this.t - COLUMN * 0.8) / (this.duration - COLUMN));
    return Math.max(1, Math.min(r, 1 + Math.floor(k * (r - 1) + 0.0001))) as Rarity;
  }

  update(dt: number) {
    this.t += dt;
    const { color, glow } = RARITY_INFO[this.aura()];
    this.particles.update(dt);
    this.shake.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    if (this.t > COLUMN && Math.random() < 0.6) this.particles.emit(CX + (Math.random() - 0.5) * 110, ALTAR_Y, 1, [color, glow, '#ffffff'], { speed: 26, life: 1.4, angle: -Math.PI / 2, spread: 0.3 });
    if (this.revealed) return void (this.revealT += dt);
    if (this.t >= this.duration + FLIP) {
      this.revealed = true;
      this.flash = 1;
      const r = this.hero.rarity;
      this.shake.add(r >= 4 ? 1 : 0.5);
      this.particles.emit(CX, CARD_Y, 40 + r * 24, [color, glow, GOLD.light, '#ffffff'], { speed: 60 + r * 26, life: 1.4, size: r >= 4 ? 2 : 1, gravity: 40 });
    }
  }

  draw(ctx: Ctx) {
    const level = this.aura();
    const color = RARITY_INFO[level].color;
    ctx.save();
    ctx.setTransform(SUMMON_SCALE, 0, 0, SUMMON_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#05060d';
    ctx.fillRect(0, 0, SUMMON_W, SUMMON_H);
    ctx.translate(...this.shake.offset(this.t));
    this.stage(ctx, color);
    this.column(ctx, color);
    this.particles.draw(ctx);
    if (this.t > COLUMN) this.cards(ctx, level);
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * (this.calm ? 0.4 : 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -8, SUMMON_W + 16, SUMMON_H + 16);
    }
    ctx.restore();
  }

  /** Salão do Altar em perspectiva. */
  private stage(ctx: Ctx, color: string) {
    const g = ctx.createRadialGradient(CX, 130, 6, CX, 130, 190);
    g.addColorStop(0, shade(color, -0.62));
    g.addColorStop(1, '#05060d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SUMMON_W, SUMMON_H);
    for (const [d, w, a] of [[62, 9, 0.5], [102, 14, 0.75], [150, 22, 1]] as const) for (const side of [-1, 1]) {
      const x = CX + side * d - w / 2;
      const base = 132 + (d - 62) * 0.35;
      ctx.globalAlpha = a;
      for (let i = 0; i < w; i++) px(ctx, x + i, 0, 1, base, mix('#1b2136', color, (side > 0 ? 1 - i / w : i / w) * 0.34));
      px(ctx, x - 2, base - 4, w + 4, 4, '#2a3350');
      px(ctx, x - 2, base - 4, w + 4, 1, mix('#46527a', color, 0.35));
    }
    ctx.globalAlpha = 1;
    // lajes que convergem para o Altar
    for (let y = 128; y < SUMMON_H; y++) px(ctx, 0, y, SUMMON_W, 1, mix('#0c101c', shade(color, -0.55), (y - 128) / 150));
    for (let k = 0; k < 7; k++) px(ctx, 0, 128 + Math.pow(k / 6, 1.7) * 70, SUMMON_W, 1, rgba(color, 0.16));
    for (let i = -9; i <= 9; i++) for (let y = 128; y < SUMMON_H; y++) px(ctx, CX + i * 22 * ((y - 60) / 90), y, 1, 1, rgba(color, 0.14));
    // três degraus e o círculo
    for (const [w, y, h] of [[132, ALTAR_Y + 4, 10], [104, ALTAR_Y - 3, 8], [78, ALTAR_Y - 9, 7]]) {
      px(ctx, CX - w / 2, y, w, h, '#232b45');
      px(ctx, CX - w / 2, y, w, 2, mix('#5b6896', color, 0.4));
      px(ctx, CX - w / 2, y + h - 2, w, 2, '#12172a');
    }
    for (const [rx, n, dir] of [[62, 44, 1], [42, 28, -1]]) for (let i = 0; i < n; i++) {
      const a = this.t * 0.9 * dir + (i / n) * Math.PI * 2;
      ctx.globalAlpha = 0.35 + 0.5 * ((i % 4) / 4);
      px(ctx, CX + Math.cos(a) * rx, ALTAR_Y + Math.sin(a) * rx * 0.24, 2, 1, i % 4 ? color : '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  /** Coluna de luz digitalizada: faixas de dados que sobem dentro do facho, com falhas leves. */
  private column(ctx: Ctx, color: string) {
    const fall = ease(this.t / COLUMN);
    const bottom = ALTAR_Y * fall;
    const half = 26 + this.hero.rarity * (this.revealed ? 3 : 1);
    const slip = (y: number) => (this.calm || Math.sin(this.t * 9 + y * 0.05) < 0.93 ? 0 : Math.round(Math.sin(y * 3 + this.t * 50) * 5));
    for (let y = 0; y < bottom; y += 4) {
      const x = CX + slip(y);
      px(ctx, x - half, y, half * 2, 4, rgba(color, 0.13));
      px(ctx, x - half * 0.6, y, half * 1.2, 4, rgba(color, 0.16));
      px(ctx, x - half * 0.25, y, half * 0.5, 4, rgba('#ffffff', 0.2));
      px(ctx, x - half, y, 1, 4, rgba(color, 0.7));
      px(ctx, x + half - 1, y, 1, 4, rgba(color, 0.7));
    }
    for (const b of this.bits) {
      const y = ((b.y - this.t * b.v) % 200 + 200) % 200;
      if (y > bottom) continue;
      const x = CX - half + 2 + (b.x / 64) * (half * 2 - 5) + slip(y);
      px(ctx, x, y, 2, b.h, rgba(b.v > 105 ? '#ffffff' : shade(color, 0.35), 0.75));
      if (b.h > 8) px(ctx, x + 3, y + 2, 1, 3, rgba(color, 0.8));
    }
    if (fall < 1) px(ctx, CX - half - 6, bottom - 2, half * 2 + 12, 3, '#ffffff');
  }

  private cards(ctx: Ctx, level: Rarity) {
    const k = this.t - COLUMN;
    const span = this.duration - COLUMN;
    const pick = ease((k - span * 0.72) / (span * 0.28));
    // seis cartas em órbita; a escolhida sai do anel
    const ring = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + ease(k / span) * Math.PI * 6 + Math.PI / 2;
      return { i, x: Math.cos(a) * 104, z: Math.sin(a) };
    }).sort((a, b) => a.z - b.z);
    for (const c of ring) {
      if (c.i === 0) continue;
      const s = 0.36 + c.z * 0.1;
      ctx.globalAlpha = (1 - pick) * Math.min(1, k * 3) * (0.75 + c.z * 0.25);
      if (ctx.globalAlpha > 0.02) this.card(ctx, summonCard('verso', 1), CX + c.x, CARD_Y + c.z * 12, s, Math.max(0.18, Math.abs(Math.cos((c.x / 104) * 1.2))));
    }
    ctx.globalAlpha = Math.min(1, k * 3);
    const mine = ring.find((c) => c.i === 0)!;
    const x = CX + mine.x * (1 - pick);
    const s = (0.36 + mine.z * 0.1) * (1 - pick) + pick;
    const turn = this.revealed ? 1 : Math.max(0, (this.t - this.duration) / FLIP);
    const front = turn > 0.5;
    const width = Math.max(0.04, Math.abs(Math.cos(turn * Math.PI)));
    const y = CARD_Y + mine.z * 12 * (1 - pick) + (this.revealed && !this.calm ? Math.sin(this.revealT * 2) * 1.5 : 0);
    if (pick > 0.5) this.halo(ctx, x, y, level, pick);
    this.card(ctx, summonCard(front ? 'frente' : 'verso', front ? this.hero.rarity : 1), x, y, s, width);
    if (front) this.face(ctx, x, y, width);
    ctx.globalAlpha = 1;
  }

  private card(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, s: number, width: number) {
    const w = CARD_W * s * width;
    ctx.drawImage(img, x - w / 2, y - (CARD_H * s) / 2, w, CARD_H * s);
  }

  /** Brilho atrás da carta, mais forte a cada estrela. */
  private halo(ctx: Ctx, x: number, y: number, level: Rarity, a: number) {
    const base = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      const c = level === 7 ? PRISM[(i + Math.floor(this.t * (this.calm ? 0 : 5))) % PRISM.length] : RARITY_INFO[level].color;
      const grow = 3 + i * (2 + level * 0.7) + (this.calm ? 0 : Math.sin(this.t * 4 + i) * 1.5);
      ctx.globalAlpha = base * a * (0.1 + level * 0.025);
      px(ctx, x - CARD_W / 2 - grow, y - CARD_H / 2 - grow, CARD_W + grow * 2, CARD_H + grow * 2, c);
    }
    ctx.globalAlpha = base;
  }

  /** O herói, as estrelas e a classe na frente da carta. */
  private face(ctx: Ctx, x: number, y: number, width: number) {
    const h = this.hero;
    const t = this.revealT;
    const anim = t < 1.1 ? 'cast' : 'idle';
    const spr = heroSprite(h.appearance, h.heroClass, { size: 'heroic', anim, frame: anim === 'cast' ? Math.min(1, Math.floor(t / 0.3)) : Math.floor(t * 3), blink: t % 3 < 0.12, gear: gearOf(h) });
    const s = 5 / SUMMON_SCALE;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-16, 27, 32, 2);
    ctx.drawImage(spr, -16 * s, 30 - 48 * s, 32 * s, 48 * s);
    for (let i = 0; i < h.rarity; i++) drawIcon(ctx, 'star', -h.rarity * 4 + i * 8, 31, RARITY_INFO[h.rarity].color);
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(CLASS_INFO[h.heroClass].name.toUpperCase(), 0, CARD_H / 2 - 4 - 4);
    ctx.restore();
  }
}
