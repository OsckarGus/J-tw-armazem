import type { Ctx } from './brush';
import type { Joint } from './doll/skeleton';

/** Uma peça presa a um osso. `box` é a área desenhada, em unidades do boneco, com a junta na origem. */
export interface Part {
  id: string;
  bone: string;
  /** Ordem de desenho: maior fica na frente. */
  z: number;
  box: [x: number, y: number, w: number, h: number];
  draw(ctx: Ctx): void;
}

/** Um corpo pronto para animar: as peças e a altura em pé. */
export interface Puppet {
  key: string;
  parts: Part[];
  tall: number;
}

/** Desenha o corpo todo num canvas, com o chão na origem. Serve às fotos da interface (ficha, listas, rostos). */
export function drawPuppet(ctx: Ctx, puppet: Puppet, joints: Record<string, Joint>, hidden: (id: string) => boolean = () => false) {
  for (const p of puppet.parts) {
    const j = joints[p.bone];
    if (!j || hidden(p.id)) continue;
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.rotate(j.r);
    if (j.sx !== undefined) ctx.scale(j.sx, j.sy ?? 1);
    p.draw(ctx);
    ctx.restore();
  }
}
export const byDepth = (parts: Part[]) => [...parts].sort((a, b) => a.z - b.z);
