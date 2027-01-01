import type { StrikeResult } from '../game/forgeQuality';
import { TRAPS, type ReflexRun } from '../game/minigames/reflex';
import type { Track } from '../game/minigames/rhythm';
import { CRAFT_H, CRAFT_W, CraftScene } from './craftMinigames';

const HERO_X = 64;
const FLOOR = 82;

/** Corredor do Labirinto: o herói corre no lugar e as armadilhas saem da parede. */
export class ReflexScene extends CraftScene {
  private move: { track: Track; t: number } | null = null;
  constructor(private run: ReflexRun, calm = false) {
    super(calm);
  }
  protected results() {
    return { list: this.run.notes.map((n) => n.result).slice(0, TRAPS) };
  }

  onHit(track: Track, r: StrikeResult | null) {
    this.move = { track, t: 0 };
    if (!r) return;
    this.say(r);
    this.particles.emit(HERO_X, FLOOR - 14, r.hit ? 14 : 20, r.hit ? ['#5eead4', '#ffffff'] : ['#f87171', '#7f1d1d'], { speed: 55, life: 0.5, gravity: 90 });
  }
  onMiss() {
    this.say({ hit: false, perfect: false });
    this.particles.emit(HERO_X, FLOOR - 14, 20, ['#f87171', '#7f1d1d'], { speed: 55, life: 0.5, gravity: 90 });
  }

  protected paint(_: CanvasRenderingContext2D, px: (x: number, y: number, w: number, h: number, c: string) => void) {
    const run = this.run.t * (this.calm ? 12 : 42);
    px(0, 0, CRAFT_W, CRAFT_H, '#101a1c');
    for (let j = 0; j < 10; j++) for (let i = -1; i < 11; i++) {
      const x = i * 18 + (j % 2 ? 9 : 0) - (run % 18);
      px(x + 1, j * 8 + 1, 16, 6, (i * 7 + j * 3 + Math.floor(run / 18) * 7) % 5 ? '#1c2c2e' : '#23383a');
    }
    // tochas que passam
    for (let i = 0; i < 3; i++) {
      const x = CRAFT_W - ((run * 1 + i * 70) % 210) + 20;
      px(x, 26, 3, 9, '#6b4423');
      px(x - 1, 20 - Math.round(Math.sin(this.t * 9 + i)), 5, 7, '#f97316');
      px(x, 21, 3, 4, '#fde047');
    }
    px(0, FLOOR, CRAFT_W, CRAFT_H - FLOOR, '#2b3a3b');
    px(0, FLOOR, CRAFT_W, 1, '#4b6163');
    for (let i = 0; i < 9; i++) px(i * 20 - (run % 20), FLOOR + 1, 1, 14, '#1c2c2e');

    const live = this.run.live;
    if (live) {
      const k = Math.min(1, (this.run.t - live.at) / live.window);
      const x = CRAFT_W - 10 - k * (CRAFT_W - 10 - HERO_X);
      if (live.track === 0) {
        // lâmina rente ao chão
        for (let i = 0; i < 9; i++) px(x + i * 2 - 8, FLOOR - 2 - Math.round(Math.sin((i / 8) * Math.PI) * 9), 2, 2 + Math.round(Math.sin((i / 8) * Math.PI) * 9), i % 2 ? '#e5e7eb' : '#9ca3af');
        px(4, FLOOR - 4, 24, 3, '#fbbf24');
      } else {
        // dardo na altura da cabeça
        px(x - 10, FLOOR - 24, 20, 2, '#a16207');
        px(x - 14, FLOOR - 25, 5, 4, '#e5e7eb');
        px(x + 8, FLOOR - 26, 4, 6, '#ef4444');
        px(4, FLOOR - 26, 24, 3, '#fbbf24');
      }
    }
    if (this.move && (this.move.t += 1 / 60) > 0.45) this.move = null;
    const hop = this.move?.track === 0 ? Math.round(Math.sin((this.move.t / 0.45) * Math.PI) * 18) : 0;
    const duck = this.move?.track === 1 ? 9 : 0;
    const y = FLOOR - hop;
    const leg = Math.floor(this.t * 10) % 2;
    px(HERO_X - 6, FLOOR, 12, 2, 'rgba(0,0,0,0.45)');
    px(HERO_X - 4 + (leg ? 0 : 1), y - 7, 3, 7, '#3f2a1d');
    px(HERO_X + 1 + (leg ? 2 : 0), y - 7, 3, 7, '#3f2a1d');
    px(HERO_X - 5, y - 18 + duck, 10, 12 - duck, '#0f766e');
    px(HERO_X - 5, y - 18 + duck, 3, 12 - duck, '#115e59');
    px(HERO_X - 4, y - 27 + duck, 9, 9, '#e0ac7e');
    px(HERO_X - 5, y - 29 + duck, 10, 4, '#4a2c14');
    px(HERO_X + 2, y - 23 + duck, 2, 2, '#0b0b12');
    px(HERO_X - 9, y - 19 + duck, 5, 2, '#2dd4bf');
  }
}
