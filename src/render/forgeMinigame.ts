import { STRIKES, type StrikeResult } from '../game/forgeQuality';
import { mulberry32, randRange, type Rng } from '../game/rng';
import { Particles } from './particles';

/** Pausa depois de cada golpe, com o cursor parado, para ver o resultado. */
const REST = 0.65;

/** Cursor da têmpera, sem DOM: vai e volta de 0 a 1 e acelera a cada golpe. */
export class TemperRun {
  pos = 0;
  dir: 1 | -1 = 1;
  strikes: StrikeResult[] = [];
  /** Centro da zona de têmpera; muda de lugar a cada golpe. */
  center = 0.5;
  /** Meia largura da zona verde: receitas mais trabalhosas têm zona menor. */
  readonly half: number;
  /** Meia largura do centro perfeito. */
  readonly perfectHalf: number;
  private rest = 0;
  private rng: Rng;

  constructor(work: number, seed = 1) {
    this.half = Math.max(0.07, Math.min(0.17, 0.21 - work * 0.002));
    this.perfectHalf = this.half * 0.32;
    this.rng = mulberry32(seed);
    this.place();
  }

  private place() {
    this.center = randRange(this.rng, 0.25, 0.75);
  }

  get done() {
    return this.strikes.length >= STRIKES;
  }
  /** Aceita golpe agora? (não durante a pausa nem depois do terceiro) */
  get ready() {
    return !this.done && this.rest <= 0;
  }
  /** Larguras da barra por segundo. */
  get speed() {
    return 0.75 + this.strikes.length * 0.3;
  }

  update(dt: number) {
    if (this.done) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.place();
      return;
    }
    let p = this.pos + this.dir * this.speed * dt;
    // reflete nas pontas (vale para qualquer dt)
    while (p < 0 || p > 1) {
      p = p < 0 ? -p : 2 - p;
      this.dir = this.dir > 0 ? -1 : 1;
    }
    this.pos = p;
  }

  /** Martelada na posição atual. Fora de hora não conta. */
  strike(): StrikeResult {
    if (!this.ready) return { hit: false, perfect: false };
    const d = Math.abs(this.pos - this.center);
    const r = { hit: d <= this.half, perfect: d <= this.perfectHalf };
    this.strikes.push(r);
    this.rest = REST;
    return r;
  }

  /** Desistiu depois de começar: os golpes que faltam contam como erro. */
  giveUp(): StrikeResult[] {
    while (this.strikes.length < STRIKES) this.strikes.push({ hit: false, perfect: false });
    return this.strikes;
  }
}

export const TEMPER_W = 160;
export const TEMPER_H = 104;

const BAR = { x: 14, y: 82, w: 132, h: 10 };
const ANVIL_Y = 60;

/** Desenho do minigame: fornalha, bigorna, lingote e barra de têmpera. */
export class TemperScene {
  private particles = new Particles();
  private t = 0;
  /** Descida do martelo (1 = no alto). */
  private swing = 1;
  private flash = 0;
  private shake = 0;
  private word: { text: string; color: string; t: number } | null = null;

  constructor(private run: TemperRun, private calm = false) {}

  onStrike(r: StrikeResult) {
    this.swing = 0;
    const x = TEMPER_W / 2 + 4;
    if (r.hit) {
      this.particles.emit(x, ANVIL_Y - 8, r.perfect ? 46 : 24, ['#fde047', '#f97316', '#ffffff'], { speed: r.perfect ? 130 : 90, life: 0.7, angle: -Math.PI / 2, spread: 2.6, gravity: 240 });
      this.word = { text: r.perfect ? 'PERFEITO!' : 'CLANG!', color: r.perfect ? '#fde047' : '#fb923c', t: 0 };
      this.shake = r.perfect ? 0.25 : 0.12;
      if (r.perfect) this.flash = 1;
    } else {
      this.particles.emit(x, ANVIL_Y - 9, 16, ['#57534e', '#78716c', '#a8a29e'], { speed: 22, life: 1.1, angle: -Math.PI / 2, spread: 1.4, size: 2 });
      this.word = { text: 'FUMAÇA…', color: '#a8a29e', t: 0 };
    }
  }

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    this.t += dt;
    this.particles.update(dt);
    this.swing = Math.min(1, this.swing + dt * 3);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.shake = Math.max(0, this.shake - dt);
    const px = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const t = this.t;
    const cx = TEMPER_W / 2;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (this.shake > 0 && !this.calm) ctx.translate(Math.round((Math.random() - 0.5) * 12 * this.shake), Math.round((Math.random() - 0.5) * 12 * this.shake));

    // oficina
    px(-4, -4, TEMPER_W + 8, TEMPER_H + 8, '#1c1512');
    for (let j = 0; j < 9; j++) for (let i = -1; i < 11; i++) px(i * 16 + (j % 2 ? 8 : 0) + 1, j * 8 + 1, 14, 6, (i * 3 + j * 5) % 7 === 0 ? '#332823' : '#2a201c');
    // fornalha ao fundo
    const glow = 0.5 + 0.12 * Math.sin(t * 7);
    px(10, 14, 38, 50, '#3f3a37');
    px(14, 24, 30, 30, '#120c0a');
    for (let i = 0; i < 15; i++) {
      const h = 7 + Math.round(Math.abs(Math.sin(t * 8 + i * 1.7)) * 9);
      px(14 + i * 2, 54 - h, 2, h, '#ea580c');
      px(14 + i * 2, 54 - h * 0.55, 2, h * 0.55, '#fde047');
    }
    px(8, 10, 42, 5, '#57534e');
    // ferramentas na parede
    for (const [x, c] of [[118, '#9ca3af'], [128, '#78716c'], [138, '#9ca3af']] as const) {
      px(x, 16, 1, 16, '#6b4423');
      px(x - 2, 13, 5, 5, c);
    }
    px(110, 11, 38, 2, '#6b4423');
    px(-4, 68, TEMPER_W + 8, 40, '#17110e');
    const g = ctx.createRadialGradient(29, 42, 4, 29, 42, 80);
    g.addColorStop(0, `rgba(251,146,60,${glow * 0.6})`);
    g.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TEMPER_W, 76);

    // bigorna
    px(cx - 6, ANVIL_Y + 6, 14, 6, '#374151');
    px(cx - 12, ANVIL_Y + 11, 26, 5, '#1f2937');
    px(cx - 18, ANVIL_Y - 2, 38, 8, '#4b5563');
    px(cx - 26, ANVIL_Y - 2, 8, 4, '#4b5563');
    px(cx - 26, ANVIL_Y - 2, 46, 1, '#9ca3af');
    // lingote: esfria um pouco a cada golpe e vai virando lâmina
    const n = this.run.strikes.length;
    const len = 20 + n * 5;
    const hgt = 6 - n;
    const heat = ['#fff7c2', '#fde047', '#fb923c', '#e2e8f0'][n];
    px(cx - len / 2 + 2, ANVIL_Y - 2 - hgt, len, hgt, heat);
    px(cx - len / 2 + 2, ANVIL_Y - 3, len, 1, n > 2 ? '#94a3b8' : '#ea580c');
    if (n < 3) {
      const h = ctx.createRadialGradient(cx + 2, ANVIL_Y - 5, 2, cx + 2, ANVIL_Y - 5, 24);
      h.addColorStop(0, `rgba(253,186,116,${0.5 - n * 0.12})`);
      h.addColorStop(1, 'rgba(253,186,116,0)');
      ctx.fillStyle = h;
      ctx.fillRect(cx - 24, ANVIL_Y - 30, 52, 50);
    }

    // martelo
    const k = this.swing < 0.15 ? 0 : (this.swing - 0.15) / 0.85;
    const hy = ANVIL_Y - 16 - k * 20;
    ctx.save();
    ctx.translate(cx + 30, hy + 4);
    ctx.rotate(k * 0.5);
    px(-24, -1, 26, 3, '#8b5a2b');
    px(-24, -1, 26, 1, '#b98549');
    px(-34, -6, 11, 13, '#6b7280');
    px(-34, -6, 11, 2, '#cbd5e1');
    px(-34, 5, 11, 2, '#374151');
    ctx.restore();
    this.particles.draw(ctx);

    // barra
    const run = this.run;
    const at = (v: number) => BAR.x + v * BAR.w;
    px(BAR.x - 2, BAR.y - 2, BAR.w + 4, BAR.h + 4, '#0b0b12');
    px(BAR.x - 1, BAR.y - 1, BAR.w + 2, BAR.h + 2, '#78716c');
    px(BAR.x, BAR.y, BAR.w, BAR.h, '#292524');
    if (!run.done) {
      px(at(run.center - run.half), BAR.y, run.half * 2 * BAR.w, BAR.h, '#15803d');
      px(at(run.center - run.half), BAR.y, run.half * 2 * BAR.w, 2, '#4ade80');
      px(at(run.center - run.perfectHalf), BAR.y, Math.max(3, run.perfectHalf * 2 * BAR.w), BAR.h, '#eab308');
      px(at(run.center - run.perfectHalf), BAR.y, Math.max(3, run.perfectHalf * 2 * BAR.w), 2, '#fef08a');
      const x = at(run.pos);
      px(x - 2, BAR.y - 4, 4, BAR.h + 8, '#0b0b12');
      px(x - 1, BAR.y - 3, 2, BAR.h + 6, run.ready ? '#ffffff' : '#94a3b8');
    }
    // golpes dados
    for (let i = 0; i < STRIKES; i++) {
      const s = run.strikes[i];
      px(cx - 13 + i * 10, 97, 6, 5, '#0b0b12');
      px(cx - 12 + i * 10, 98, 4, 3, !s ? '#44403c' : s.perfect ? '#fde047' : s.hit ? '#4ade80' : '#ef4444');
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(254,249,195,${this.flash * (this.calm ? 0.2 : 0.65)})`;
      ctx.fillRect(0, 0, TEMPER_W, TEMPER_H);
    }
    if (this.word) {
      this.word.t += dt;
      if (this.word.t > 0.9) this.word = null;
      else {
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        const y = 24 - Math.min(1, this.word.t * 6) * 4;
        ctx.fillStyle = '#0b0b12';
        ctx.fillText(this.word.text, cx + 1, y + 1);
        ctx.fillStyle = this.word.color;
        ctx.fillText(this.word.text, cx, y);
      }
    }
  }
}
