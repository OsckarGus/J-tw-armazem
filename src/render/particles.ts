export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
}

/** Sistema simples de partículas quadradas (pixel art). */
export class Particles {
  list: Particle[] = [];
  /** 1 = normal; 0,5 = metade das partículas (qualidade gráfica baixa). */
  density = 1;

  emit(x: number, y: number, n: number, color: string | string[], o: { speed?: number; life?: number; size?: number; gravity?: number; spread?: number; angle?: number } = {}) {
    const { speed = 60, life = 0.8, size = 1, gravity = 0, spread = Math.PI * 2, angle = 0 } = o;
    for (let i = 0; i < n; i++) {
      if (this.density < 1 && Math.random() > this.density) continue;
      const a = angle - spread / 2 + Math.random() * spread;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: life * (0.5 + Math.random() * 0.5), max: life,
        color: Array.isArray(color) ? color[Math.floor(Math.random() * color.length)] : color,
        size, gravity,
      });
    }
  }

  update(dt: number) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.98;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D, ox = 0, oy = 0) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.5));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
