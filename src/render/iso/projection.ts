/**
 * Projeção isométrica da ilha (V6.0). Só o desenho e o ponteiro usam coordenadas de tela:
 * a lógica (`src/game/`, `AgentSystem`) continua em coordenadas de mundo, 480×360.
 */

/** 20 px de mundo por célula: grade de 24×18. */
export const TILE = 20;
/** Losango de uma célula na tela, e quanto cada nível de elevação sobe. */
export const ISO_W = 32;
export const ISO_H = 16;
export const LIFT = 8;
/** Nível mais alto do terreno. */
export const MAX_Z = 3;

const KX = ISO_W / 2 / TILE;
const KY = ISO_H / 2 / TILE;

/** Tela da ilha: recortada em volta da terra (os cantos do mundo são só mar aberto). */
export const ISO_CANVAS = { w: 480, h: 320, ox: 197, oy: 0 };

export function worldToIso(x: number, y: number, z = 0): { sx: number; sy: number } {
  return { sx: ISO_CANVAS.ox + (x - y) * KX, sy: ISO_CANVAS.oy + (x + y) * KY - z * LIFT };
}

/** Ponto do mundo que aparece em (sx, sy) se o chão ali estiver na altura `z`. */
export function planeToWorld(sx: number, sy: number, z = 0): { x: number; y: number } {
  const d = (sx - ISO_CANVAS.ox) / KX;
  const s = (sy - ISO_CANVAS.oy + z * LIFT) / KY;
  return { x: (s + d) / 2, y: (s - d) / 2 };
}

/**
 * Inverso da projeção: o ponto visível em (sx, sy). Desce do nível mais alto até achar o chão
 * (quem está na frente ganha) e corrige com a altura exata, para níveis quebrados.
 */
export function isoToWorld(sx: number, sy: number, heightAt: (x: number, y: number) => number): { x: number; y: number } {
  for (let z = MAX_Z; z > 0; z--) {
    const p = planeToWorld(sx, sy, z);
    const h = heightAt(p.x, p.y);
    if (h < z) continue;
    const q = planeToWorld(sx, sy, h);
    // na face de um degrau não existe chão nessa altura: fica o pé da parede
    return heightAt(q.x, q.y) === h ? q : p;
  }
  const p = planeToWorld(sx, sy, 0);
  const h = heightAt(p.x, p.y);
  const q = planeToWorld(sx, sy, h);
  return h > 0 && heightAt(q.x, q.y) === h ? q : p;
}

/** Ordem de desenho: mais ao sul ou a leste fica na frente. */
export const isoDepth = (x: number, y: number) => x + y;

export interface Footprint {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Profundidade do volume de um prédio (centro da base). */
export const boxDepth = (r: Footprint) => isoDepth(r.x + r.w / 2, r.y + r.h / 2);

/**
 * Profundidade de um ponto perto de prédios: a soma x + y sozinha erra junto das pontas de uma base comprida,
 * então quem está na frente de uma face fica na frente do volume, e quem está atrás fica atrás.
 */
export function depthAmong(x: number, y: number, boxes: Footprint[]): number {
  let d = isoDepth(x, y);
  for (const r of boxes) {
    const b = boxDepth(r);
    if (x >= r.x + r.w || y >= r.y + r.h) d = Math.max(d, near(x, y, r) ? b + 0.01 : d);
    else if (x <= r.x || y <= r.y) d = Math.min(d, near(x, y, r) ? b - 0.01 : d);
  }
  return d;
}

const near = (x: number, y: number, r: Footprint) => x > r.x - 24 && x < r.x + r.w + 24 && y > r.y - 24 && y < r.y + r.h + 24;
