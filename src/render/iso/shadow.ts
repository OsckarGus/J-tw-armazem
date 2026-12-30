import { ISO_H, ISO_W, worldToIso, type Footprint } from './projection';

type Ctx = CanvasRenderingContext2D;

const sun = { pos: 0, cast: true };

/** Posição do sol neste quadro (`dayPhase().sun`, -1 a 1). Sem `cast` (qualidade baixa) sobra só a sombra do pé. */
export function setSun(pos: number, cast: boolean) {
  sun.pos = pos;
  sun.cast = cast;
}

/** Deslocamento no mundo da sombra de algo com `h` px de altura: para oeste de manhã, para leste à tarde. */
export function castOffset(h: number, pos = sun.pos) {
  return { dx: pos * h * 1.25, dy: h * 0.3 };
}

const SLOPE = ISO_H / ISO_W;

/** Sombra redonda no pé, esticada pelo sol (`h` = altura do objeto em px). */
export function isoShadow(ctx: Ctx, sx: number, sy: number, w: number, h: number) {
  const x = Math.round(sx);
  const y = Math.round(sy);
  ctx.fillStyle = 'rgba(8,16,24,0.28)';
  for (const [dy, k] of [[-1.5, 0.6], [-0.5, 1], [0.5, 0.94], [1.5, 0.55]]) ctx.fillRect(x - (w * k) / 2, y + dy, w * k, 1);
  if (!sun.cast) return;
  const reach = Math.abs(sun.pos) * h;
  if (reach < 4) return;
  // leste-oeste no mundo é a diagonal da tela
  const dir = Math.sign(sun.pos);
  const n = Math.round(reach / 2);
  for (let i = 0; i < n; i++) {
    const d = w / 2 - 1 + i * 2;
    ctx.fillStyle = `rgba(8,16,24,${0.24 * (1 - i / n)})`;
    const th = i < n * 0.6 ? 3 : 2;
    ctx.fillRect(x + (dir > 0 ? d : -d - 2), y + Math.round(dir * d * SLOPE) - th / 2, 2, th);
  }
}

/** Sombra projetada de um volume: o contorno da base mais o da base deslocada pelo sol. */
export function boxShadow(ctx: Ctx, r: Footprint, z: number, h: number) {
  if (!sun.cast) return;
  const { dx, dy } = castOffset(h);
  const pts: { sx: number; sy: number }[] = [];
  for (const [ox, oy] of [[0, 0], [dx, dy]]) for (const [cx, cy] of [[0, 0], [r.w, 0], [r.w, r.h], [0, r.h]]) pts.push(worldToIso(r.x + cx + ox, r.y + cy + oy, z));
  ctx.fillStyle = 'rgba(8,16,24,0.26)';
  ctx.beginPath();
  hull(pts).forEach((p, i) => (i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy)));
  ctx.fill();
}

/** Envoltória convexa (varredura de Andrew). */
export function hull(pts: { sx: number; sy: number }[]): { sx: number; sy: number }[] {
  const s = [...pts].sort((a, b) => a.sx - b.sx || a.sy - b.sy);
  const half = (list: typeof s) => {
    const out: typeof s = [];
    for (const p of list) {
      while (out.length > 1) {
        const a = out[out.length - 2];
        const b = out[out.length - 1];
        if ((b.sx - a.sx) * (p.sy - a.sy) - (b.sy - a.sy) * (p.sx - a.sx) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(s), ...half(s.reverse())];
}
