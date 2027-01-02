/** Arco de golpe: nasce no impacto e some em 150 ms. */
export const SLASH_TIME = 0.15;

interface Slash {
  x: number;
  y: number;
  dir: 1 | -1;
  size: number;
  color: string;
  t: number;
}

export class Slashes {
  list: Slash[] = [];

  add(x: number, y: number, dir: 1 | -1, size: number, color: string) {
    this.list.push({ x, y, dir, size, color, t: 0 });
  }

  update(dt: number) {
    for (const s of this.list) s.t += dt;
    this.list = this.list.filter((s) => s.t < SLASH_TIME);
  }

  draw(ctx: CanvasRenderingContext2D, ox: number) {
    for (const s of this.list) {
      const k = s.t / SLASH_TIME;
      const sweep = -1.9 + Math.min(1, k * 2.2) * 2.9;
      for (let i = 0; i < 30; i++) {
        const back = i / 30;
        const a = sweep - back * 2;
        if (a < -1.9) break;
        const width = Math.max(1, Math.round((s.size / 5) * (1 - back)));
        for (let r = 0; r < width; r++) {
          ctx.globalAlpha = (1 - k) * (1 - back * 0.8);
          ctx.fillStyle = r ? s.color : '#ffffff';
          ctx.fillRect(Math.round((s.x - ox + Math.cos(a) * (s.size - r) * s.dir) * 2) / 2, Math.round((s.y + Math.sin(a) * (s.size - r) * 0.8) * 2) / 2, 1.5, 1.5);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Tremor de tela: o deslocamento cresce com o quadrado do impacto acumulado. Parado com menos movimento. */
export class Shake {
  trauma = 0;

  constructor(private calm: boolean, private amp: number) {}

  add(v: number) {
    this.trauma = Math.min(1, this.trauma + v);
  }

  update(dt: number) {
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
  }

  offset(t: number): [number, number] {
    if (this.calm || this.trauma <= 0) return [0, 0];
    const k = this.trauma * this.trauma * this.amp;
    // ruído suave: soma de senos sem período comum
    return [Math.round((Math.sin(t * 41) * 0.6 + Math.sin(t * 67 + 1.3) * 0.4) * k), Math.round((Math.sin(t * 53 + 2.1) * 0.6 + Math.sin(t * 71 + 0.4) * 0.4) * k)];
  }
}

/** Golpe pesado: bem acima da média dos últimos. A média se ajusta sozinha a qualquer andar. */
export class HeavyBlow {
  private mean = 0;

  hit(amount: number): boolean {
    const heavy = this.mean > 0 && amount > this.mean * 2;
    this.mean = this.mean ? this.mean * 0.92 + amount * 0.08 : amount;
    return heavy;
  }
}
