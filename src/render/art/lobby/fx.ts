import { Container, Sprite, type Texture } from 'pixi.js';
import type { Stage } from '../pixiApp';
import type { Emitter, FxKind } from './rooms';

interface Mote { s: Sprite; vx: number; vy: number; g: number; t: number; life: number; grow: number; a: number }
const LOOK: Record<FxKind, { rate: number; tint: number; v: [number, number]; g: number; life: number; size: number; grow: number; a: number }> = {
  vapor: { rate: 2.4, tint: 0xeef4ff, v: [5, -15], g: 0, life: 2.1, size: 0.16, grow: 0.16, a: 0.34 },
  fumaca: { rate: 2, tint: 0x8d8797, v: [5, -18], g: 0, life: 2.6, size: 0.2, grow: 0.2, a: 0.3 },
  faisca: { rate: 9, tint: 0xffc15a, v: [46, -58], g: 150, life: 0.6, size: 0.035, grow: 0, a: 1 },
  bolha: { rate: 3, tint: 0xc4b5fd, v: [6, -13], g: 0, life: 1, size: 0.05, grow: 0.03, a: 0.8 },
  poeira: { rate: 1.3, tint: 0xfff0cf, v: [6, -4], g: 0, life: 3, size: 0.03, grow: 0, a: 0.45 },
};

/** Partículas do Lobby: um só desenho redondo, reaproveitado. No Baixo nenhuma nasce. */
export class Fx {
  view = new Container();
  private live: Mote[] = [];
  private idle: Sprite[] = [];
  private tex: Texture;
  constructor(private stage: Stage) {
    this.tex = stage.textures.draw({ kind: 'lobby:mote' }, 64, 64, 1, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.5, 'rgba(255,255,255,.7)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
  }
  private spawn(x: number, y: number, tint: number, size: number, m: Omit<Mote, 's' | 't'>) {
    if (this.live.length > 220) return;
    const s = this.idle.pop() ?? new Sprite(this.tex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.scale.set(size);
    s.tint = tint;
    s.visible = true;
    this.view.addChild(s);
    this.live.push({ s, t: 0, ...m });
  }
  burst(x: number, y: number, tint: number, n: number) {
    const k = Math.max(0.25, this.stage.quality.particles);
    for (let i = 0; i < n * k; i++) { const a = Math.random() * Math.PI * 2; this.spawn(x, y, tint, 0.07, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 - 20, g: 40, life: 0.9, grow: 0, a: 1 }); }
  }
  /** `birth`: tempo de nascimento, quando a chamada só quer emitir. */
  update(dt: number, emitters: Emitter[], birth = dt) {
    const k = this.stage.calm ? 0 : this.stage.quality.particles;
    for (const e of emitters) {
      const l = LOOK[e.kind];
      if (Math.random() > birth * l.rate * k) continue;
      const side = Math.random() - 0.5;
      const n = e.kind === 'faisca' ? 4 : 1;
      for (let i = 0; i < n; i++) this.spawn(e.x + (Math.random() - 0.5) * 18, e.y, l.tint, l.size, { vx: (i ? Math.random() - 0.5 : side) * 2 * l.v[0], vy: l.v[1] * (0.6 + Math.random() * 0.6), g: l.g, life: l.life, grow: l.grow, a: l.a });
    }
    if (!dt) return;
    this.live = this.live.filter((m) => {
      m.t += dt;
      if (m.t >= m.life) { m.s.visible = false; this.view.removeChild(m.s); this.idle.push(m.s); return false; }
      m.vy += m.g * dt;
      m.s.x += m.vx * dt;
      m.s.y += m.vy * dt;
      if (m.grow) m.s.scale.set(m.s.scale.x + m.grow * dt);
      const p = m.t / m.life;
      m.s.alpha = m.a * (p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85);
      return true;
    });
  }
}
