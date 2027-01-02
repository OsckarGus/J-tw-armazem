import { Container, Sprite, type Texture } from 'pixi.js';
import type { Balloon } from '../../game/lobbyLife';
import { flat, line, outline, oval, pen, shape, type Ctx } from './brush';
import type { TextureBook } from './textures';

/** Balões de humor desenhados pelo jogo: saem iguais em qualquer aparelho. Cabem em 30 × 30, com o centro na origem. */
const INK = '#2a1f38';
const z = (c: Ctx, s: number) => { const p = line([-5 * s, -5 * s], [5 * s, -5 * s], [-5 * s, 5 * s], [5 * s, 5 * s]); outline(c, p, INK, 5.2 * s); outline(c, p, '#dbeafe', 2.8 * s); };
const DRAW: Record<Balloon, (c: Ctx) => void> = {
  zzz: (c) => z(c, 1),
  suor: (c) => { for (const [x, y, k] of [[-4, 1, 1], [6, -4, 0.66]]) { const p = shape([x, y - 9 * k], [x + 6.5 * k, y + 1 * k, x + 5 * k, y + 5 * k], [x, y + 9.5 * k, x - 5 * k, y + 5 * k], [x - 6.5 * k, y + 1 * k, x, y - 9 * k]); flat(c, p, '#7dd3fc'); flat(c, oval(x - 1.6 * k, y + 3 * k, 1.5 * k, 2.4 * k), '#f0f9ff'); outline(c, p, INK, 1.6); } },
  nota: (c) => { const p = line([-3.5, 6], [-3.5, -8], [6.5, -10], [6.5, 4]); for (const [w, col] of [[5, INK], [2.4, '#fde047']] as const) { outline(c, p, col, w); outline(c, line([-3.5, -5], [6.5, -7]), col, w); } for (const [x, y] of [[-6, 6.5], [4, 4.5]]) { flat(c, oval(x, y, 3.8, 2.9, -0.3), '#fde047'); outline(c, oval(x, y, 3.8, 2.9, -0.3), INK, 1.5); } },
  raiva: (c) => { for (const [w, col] of [[6.4, INK], [3.4, '#ef4444']] as const) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) outline(c, line([a * 9.5, b * 3], [a * 3.4, b * 3.4, a * 3, b * 9.5]), col, w); },
  nuvem: (c) => { const p = shape([-10, 1], [-14, -3, -9, -6], [-8, -12, -1, -9], [5, -13, 8, -6], [14, -4, 10, 1]); flat(c, p, '#64748b'); flat(c, oval(-3, -5, 4, 2.4), '#94a3b8'); outline(c, p, INK, 1.7); for (const x of [-6, 0, 6]) outline(c, line([x, 4], [x - 2, 9.5]), '#7dd3fc', 2); },
  alerta: (c) => { for (const [w, col] of [[7, '#fff1f2'], [4, '#dc2626']] as const) { outline(c, line([0, -9], [0, 2.5]), col, w); outline(c, line([0, 8.4], [0, 8.6]), col, w + 0.6); } },
  coracao: (c) => { const p = shape([0, 9], [-13, 0, -11, -8, -5, -9], [-1.5, -9.4, 0, -5.5], [1.5, -9.4, 5, -9], [11, -8, 13, 0, 0, 9]); flat(c, p, '#f43f5e'); flat(c, oval(-5, -4.6, 2.2, 1.6, -0.6), '#fecdd3'); outline(c, p, INK, 1.7); },
  prato: (c) => { flat(c, oval(0, 0, 7.6), '#f8fafc'); outline(c, oval(0, 0, 7.6), INK, 1.6); outline(c, oval(0, 0, 4.4), '#94a3b8', 1.2); for (const [w, col] of [[4, INK], [1.9, '#cbd5e1']] as const) { outline(c, line([-12, -8], [-12, 9]), col, w); outline(c, line([12, -8], [12, 9]), col, w); } for (const x of [-14, -10]) outline(c, line([x, -9], [x, -4]), '#cbd5e1', 1.4); flat(c, oval(12, -5.5, 2.3, 4), '#cbd5e1'); },
  reticencias: (c) => { const p = shape([-12, 0], [-12, -8, 0, -8], [12, -8, 12, 0], [12, 7, 2, 7.4], [-3, 12], [-3, 7.4], [-12, 7, -12, 0]); flat(c, p, '#f8fafc'); outline(c, p, INK, 1.6); for (const x of [-5.5, 0, 5.5]) flat(c, oval(x, 0, 1.7), INK); },
  estrela: (c) => { const pts = Array.from({ length: 10 }, (_, i): [number, number] => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 4.8 : 11; return [Math.cos(a) * r, Math.sin(a) * r]; }); const p = shape(...pts); flat(c, p, '#fbbf24'); flat(c, oval(-2, -3, 2, 2.6), '#fef3c7'); outline(c, p, INK, 1.8); },
};
export const BALLOONS = Object.keys(DRAW) as Balloon[];
export function paintBalloon(c: Ctx, kind: Balloon) { pen.k = 1; DRAW[kind](c); }

const SIDE = 34;
const textureOf = (book: TextureBook, kind: Balloon): Texture => book.draw({ kind: `balao:${kind}` }, SIDE, SIDE, 3, (c) => { c.translate(SIDE / 2, SIDE / 2); paintBalloon(c, kind); });

/** Estes ficam o tempo todo; os outros vêm e vão, para a sala não virar um mural. */
const STEADY: Balloon[] = ['zzz', 'alerta', 'estrela'];

/** O balão de alguém, no Lobby ou numa missão. A origem é o ponto logo acima da cabeça. */
export class Bubble extends Container {
  private kind: Balloon | null = null;
  private t: number;
  private letters: Sprite[];
  constructor(private book: TextureBook, seed: number, private calm = false) {
    super();
    this.t = seed % 8;
    this.letters = [0, 1, 2].map(() => { const s = new Sprite(); s.anchor.set(0.5); this.addChild(s); return s; });
  }
  show(kind: Balloon | null) {
    if (kind === this.kind) return;
    this.kind = kind;
    if (kind) for (const s of this.letters) s.texture = textureOf(this.book, kind);
    this.visible = !!kind;
  }
  update(dt: number) {
    if (!this.kind) return void (this.visible = false);
    this.t += dt;
    const [a, ...rest] = this.letters;
    if (this.kind === 'zzz') {
      // três letras que sobem, crescem e somem, uma atrás da outra
      this.visible = true;
      this.letters.forEach((s, i) => {
        const p = this.calm ? 0.2 + i * 0.28 : ((this.t * 0.32 + i / 3) % 1);
        s.visible = true;
        s.position.set(p * 15 + Math.sin(p * 7) * 2.4, 4 - p * 24);
        s.scale.set(0.32 + p * 0.5);
        s.alpha = Math.min(1, p * 5) * Math.min(1, (1 - p) * 2.6);
      });
      return;
    }
    for (const s of rest) s.visible = false;
    const cycle = this.t % 8;
    const on = STEADY.includes(this.kind) || this.calm || cycle < 3.6;
    this.visible = on;
    const grow = this.calm || STEADY.includes(this.kind) ? 1 : Math.min(1, cycle * 6, (3.6 - cycle) * 6);
    a.visible = on;
    a.alpha = 1;
    a.position.set(0, this.calm ? -6 : -6 + Math.sin(this.t * 3) * 1.6);
    a.scale.set(0.86 * Math.max(0.01, grow) * (this.kind === 'alerta' && !this.calm ? 1 + Math.sin(this.t * 10) * 0.08 : 1));
  }
}
