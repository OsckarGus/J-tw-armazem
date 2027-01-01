import type { StrikeResult } from '../game/forgeQuality';
import type { AlignRun } from '../game/minigames/align';
import { ALIGN_HALF, ALIGN_PERFECT } from '../game/minigames/align';
import { FALL, NOTES, type RhythmRun, type Track } from '../game/minigames/rhythm';
import { Particles } from './particles';

export const CRAFT_W = 160;
export const CRAFT_H = 104;
/** Cenário do minigame de ritmo. */
export type CraftMood = 'alquimia' | 'cozinha';

const verdict = (r: StrikeResult) => (r.perfect ? { text: 'PERFEITO!', color: '#fde047' } : r.hit ? { text: 'BOM!', color: '#4ade80' } : { text: 'ERROU', color: '#f87171' });

/** Base comum: partículas, palavra do golpe, clarão e marcadores. */
export abstract class CraftScene {
  protected particles = new Particles();
  protected t = 0;
  protected flash = 0;
  private word: { text: string; color: string; t: number } | null = null;
  constructor(protected calm: boolean) {}

  protected say(r: StrikeResult) {
    this.word = { ...verdict(r), t: 0 };
    if (r.perfect) this.flash = 1;
  }

  protected abstract paint(ctx: CanvasRenderingContext2D, px: (x: number, y: number, w: number, h: number, c: string) => void): void;
  protected abstract results(): { list: (StrikeResult | null)[] };

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    this.t += dt;
    this.particles.update(dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    ctx.imageSmoothingEnabled = false;
    const px = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    this.paint(ctx, px);
    this.particles.draw(ctx);
    const { list } = this.results();
    const x0 = CRAFT_W / 2 - list.length * 5 + 2;
    list.forEach((s, i) => {
      px(x0 + i * 10 - 1, 97, 8, 6, '#0b0b12');
      px(x0 + i * 10, 98, 6, 4, !s ? '#44403c' : s.perfect ? '#fde047' : s.hit ? '#4ade80' : '#ef4444');
    });
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(254,249,195,${this.flash * (this.calm ? 0.12 : 0.4)})`;
      ctx.fillRect(0, 0, CRAFT_W, CRAFT_H);
    }
    if (!this.word) return;
    this.word.t += dt;
    if (this.word.t > 0.8) return void (this.word = null);
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const y = 20 - Math.min(1, this.word.t * 6) * 4;
    ctx.fillStyle = '#0b0b12';
    ctx.fillText(this.word.text, CRAFT_W / 2 + 1, y + 1);
    ctx.fillStyle = this.word.color;
    ctx.fillText(this.word.text, CRAFT_W / 2, y);
  }
}

/** Canteiro de obras: a viga pende do guindaste e se encaixa entre os pilares. */
export class AlignScene extends CraftScene {
  constructor(private run: AlignRun, calm = false) {
    super(calm);
  }
  protected results() {
    return { list: [0, 1, 2].map((i) => this.run.strikes[i] ?? null) };
  }

  onStrike(r: StrikeResult) {
    this.say(r);
    this.particles.emit(CRAFT_W / 2, 62 - this.run.strikes.length * 7, r.hit ? 26 : 10, r.hit ? ['#fde68a', '#d6d3d1', '#ffffff'] : ['#78716c', '#57534e'], { speed: r.hit ? 70 : 24, life: 0.6, gravity: 120 });
  }

  protected paint(ctx: CanvasRenderingContext2D, px: (x: number, y: number, w: number, h: number, c: string) => void) {
    const cx = CRAFT_W / 2;
    // céu do fim da tarde, serra e ilha ao longe
    const sky = ctx.createLinearGradient(0, 0, 0, 74);
    sky.addColorStop(0, '#1e2a52');
    sky.addColorStop(0.6, '#8a4b6b');
    sky.addColorStop(1, '#f2a65a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CRAFT_W, 76);
    for (let i = 0; i < CRAFT_W; i += 2) {
      const h = 9 + Math.round(Math.sin(i * 0.07) * 5 + Math.sin(i * 0.19) * 3);
      px(i, 74 - h, 2, h, '#4a2f4e');
    }
    px(0, 72, CRAFT_W, 32, '#4d7a38');
    for (let i = 0; i < 40; i++) px((i * 37) % CRAFT_W, 73 + ((i * 13) % 20), 2, 1, i % 2 ? '#5f9145' : '#3d632d');
    // fundação e pilares de pedra
    px(cx - 42, 70, 84, 8, '#57534e');
    px(cx - 42, 70, 84, 2, '#a8a29e');
    for (let i = 0; i < 12; i++) px(cx - 42 + i * 7, 73, 1, 5, '#3f3a37');
    for (const x of [cx - 38, cx + 28]) {
      px(x, 42, 10, 28, '#8b909a');
      px(x, 42, 2, 28, '#b6bac2');
      px(x + 8, 42, 2, 28, '#5f646e');
      for (let j = 0; j < 4; j++) px(x, 48 + j * 6, 10, 1, '#5f646e');
    }
    // vigas já assentadas: tortas quando o golpe errou
    this.run.strikes.forEach((s, i) => {
      if (i === this.run.strikes.length - 1 && !this.run.ready && !this.run.done) return;
      this.beam(ctx, cx, 38 - i * 7, s.hit ? 0 : i % 2 ? 0.09 : -0.09, s.perfect);
    });
    // guindaste
    px(6, 2, 4, 72, '#6b4423');
    px(6, 2, 1, 72, '#9a6a3a');
    px(6, 3, cx + 8, 3, '#7a4b25');
    px(6, 3, cx + 8, 1, '#a9753d');
    if (!this.run.done) {
      const resting = !this.run.ready;
      const o = this.run.offset;
      const y = 38 - (this.run.strikes.length - (resting ? 1 : 0)) * 7 - (resting ? 0 : 5);
      const bx = cx + o * 24;
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, 5);
      ctx.lineTo(bx - 16, y - 2);
      ctx.moveTo(cx, 5);
      ctx.lineTo(bx + 16, y - 2);
      ctx.stroke();
      this.beam(ctx, bx, y, o * 0.16, false);
    }
    // régua de prumo
    const w = 120;
    const x = cx - w / 2;
    px(x - 2, 83, w + 4, 11, '#0b0b12');
    px(x, 85, w, 7, '#292524');
    px(cx - (ALIGN_HALF * w) / 2, 85, ALIGN_HALF * w, 7, '#15803d');
    px(cx - (ALIGN_PERFECT * w) / 2, 85, ALIGN_PERFECT * w, 7, '#eab308');
    if (!this.run.done) {
      const m = cx + (this.run.offset * w) / 2;
      px(m - 2, 82, 4, 13, '#0b0b12');
      px(m - 1, 83, 2, 11, this.run.ready ? '#ffffff' : '#94a3b8');
    }
  }

  private beam(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, gold: boolean) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(a);
    for (const [dy, h, c] of [[-1, 8, '#2b1a0e'], [0, 6, '#8f6032'], [0, 2, gold ? '#fde047' : '#c08a4e'], [5, 1, '#5c3a1e']] as const) {
      ctx.fillStyle = c;
      ctx.fillRect(-36 - (dy < 0 ? 1 : 0), dy, 72 + (dy < 0 ? 2 : 0), h);
    }
    ctx.fillStyle = '#6b4423';
    for (let i = -28; i < 32; i += 14) ctx.fillRect(i, 3, 6, 1);
    ctx.restore();
  }
}

const TRACK_X = [56, 104];
const LINE_Y = 80;
const MOODS = {
  alquimia: { wall: '#211832', brick: '#2c2143', light: '#a855f7', liquid: ['#a3e635', '#e879f9'], notes: ['#a3e635', '#e879f9'] },
  cozinha: { wall: '#2b1a10', brick: '#3a2416', light: '#f97316', liquid: ['#f59e0b', '#ef4444'], notes: ['#fbbf24', '#fb7185'] },
} as const;

/** Dois caldeirões; cada ingrediente cai na sua trilha e precisa entrar no ritmo. */
export class RhythmScene extends CraftScene {
  private splash = [0, 0];
  constructor(private run: RhythmRun, private mood: CraftMood, calm = false) {
    super(calm);
  }
  protected results() {
    return { list: this.run.notes.map((n) => n.result).slice(0, NOTES) };
  }

  onHit(track: Track, r: StrikeResult | null) {
    this.splash[track] = 1;
    if (!r) return;
    this.say(r);
    if (r.hit) this.particles.emit(TRACK_X[track], LINE_Y, r.perfect ? 34 : 18, [MOODS[this.mood].liquid[track], '#ffffff'], { speed: r.perfect ? 90 : 60, life: 0.6, angle: -Math.PI / 2, spread: 1.8, gravity: 190 });
  }
  onMiss() {
    this.say({ hit: false, perfect: false });
  }

  protected paint(ctx: CanvasRenderingContext2D, px: (x: number, y: number, w: number, h: number, c: string) => void) {
    const m = MOODS[this.mood];
    const t = this.t;
    px(0, 0, CRAFT_W, CRAFT_H, m.wall);
    for (let j = 0; j < 9; j++) for (let i = -1; i < 11; i++) px(i * 16 + (j % 2 ? 8 : 0) + 1, j * 8 + 1, 14, 6, m.brick);
    // prateleiras nas laterais
    for (const [x, flip] of [[4, 0], [128, 1]] as const) for (let s = 0; s < 3; s++) {
      const y = 22 + s * 17;
      px(x, y, 28, 2, '#8b5a2b');
      px(x, y + 2, 28, 1, '#4a2c14');
      for (let i = 0; i < 4; i++) {
        const c = ['#22d3ee', '#a3e635', '#f472b6', '#fbbf24', '#f87171'][(i + s * 2 + flip) % 5];
        const h = 5 + ((i * 3 + s) % 4);
        if (this.mood === 'alquimia') {
          px(x + 2 + i * 7, y - h, 5, h, '#e0f2fe');
          px(x + 3 + i * 7, y - h + 2, 3, h - 2, c);
          px(x + 3 + i * 7, y - h - 2, 3, 2, '#a16207');
        } else {
          px(x + 2 + i * 7, y - h, 5, h, ['#a16207', '#9a3412', '#4d7c0f', '#b45309'][(i + s) % 4]);
          px(x + 2 + i * 7, y - h, 5, 2, '#fde68a');
        }
      }
    }
    // trilhas
    for (const k of [0, 1] as const) {
      const x = TRACK_X[k];
      px(x - 11, 0, 22, LINE_Y, 'rgba(0,0,0,0.38)');
      px(x - 11, 0, 1, LINE_Y, m.notes[k]);
      px(x + 10, 0, 1, LINE_Y, m.notes[k]);
      this.splash[k] = Math.max(0, this.splash[k] - 0.08);
      // caldeirão
      for (let i = -9; i <= 9; i++) {
        const h = 3 + Math.round(Math.abs(Math.sin(t * 9 + i * 1.4 + k)) * 3);
        px(x + i, 97 - h, 1, h, i % 2 ? '#f97316' : '#fde047');
      }
      px(x - 15, LINE_Y, 30, 4, '#71717a');
      px(x - 13, LINE_Y + 4, 26, 8, '#3f3f46');
      px(x - 11, LINE_Y + 12, 22, 3, '#27272a');
      px(x - 13, LINE_Y + 4, 4, 7, '#52525b');
      px(x - 12, LINE_Y - 1 - this.splash[k] * 2, 24, 3 + this.splash[k] * 2, m.liquid[k]);
      for (let i = 0; i < 3; i++) if (Math.sin(t * 5 + i * 2 + k) > 0.2) px(x - 7 + i * 6, LINE_Y - 2, 2, 2, '#ffffff');
    }
    // ingredientes caindo; o anel mostra a linha
    for (const n of this.run.notes) {
      if (n.result) continue;
      const y = LINE_Y - ((n.at - this.run.t) / FALL) * (LINE_Y + 8);
      if (y < -8) continue;
      const x = TRACK_X[n.track];
      const near = Math.abs(n.at - this.run.t) < 0.2;
      px(x - 7, y - 5, 14, 11, near ? '#ffffff' : '#0b0b12');
      px(x - 6, y - 4, 12, 9, m.notes[n.track]);
      px(x - 6, y - 4, 12, 2, '#ffffff');
      px(x - 2, y - 7, 4, 3, '#4d7c0f');
    }
    const g = ctx.createRadialGradient(CRAFT_W / 2, 100, 4, CRAFT_W / 2, 100, 90);
    g.addColorStop(0, m.light + '55');
    g.addColorStop(1, m.light + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CRAFT_W, CRAFT_H);
  }
}
