import { GROUND_BOTTOM, GROUND_TOP } from '../../game/battle/engine';

/**
 * Câmera 2.5D. A luta continua nas coordenadas da arena (`x`, `y`); aqui elas só viram tela.
 * O ponto de fuga fica acima do quadro: quem está no fundo aparece menor, mais alto e mais perto do centro.
 */
export const VIEW_W = 320;
export const VIEW_H = 180;
const MID_Y = (GROUND_TOP + GROUND_BOTTOM) / 2;
/** Coluna do ponto de fuga e altura do horizonte, na tela. */
export const VANISH = { x: VIEW_W / 2, y: -20 };
const SLOPE = 68 / (GROUND_BOTTOM - GROUND_TOP);
/** Onde o meio do chão cai na tela: ali a escala é 1. */
const MID_SCREEN = GROUND_TOP + SLOPE * (MID_Y - GROUND_TOP);
const REACH = MID_SCREEN - VANISH.y;

export interface Spot {
  x: number;
  y: number;
  /** Escala na profundidade (1 = meio do chão). */
  s: number;
}

/** Escala do chão numa linha da tela. */
export const scaleAt = (screenY: number) => (screenY - VANISH.y) / REACH;

/** Ponto do chão da arena na tela. */
export function project(x: number, y: number, cam = 0): Spot {
  const sy = GROUND_TOP + SLOPE * (y - GROUND_TOP);
  const s = scaleAt(sy);
  return { x: VANISH.x + (x - cam - VANISH.x) * s, y: sy, s };
}

/** Velocidade da parede do fundo: a do chão onde ela encosta. */
export const WALL_SPEED = scaleAt(GROUND_TOP);
/** Planos atrás da parede, do mais distante ao mais próximo, e as colunas na frente de tudo. */
export const PLANE_SPEED = { deep: 0.14, colonnade: 0.38, wall: WALL_SPEED, front: 1.5 };

/** Repete uma faixa de `w` px a partir do deslocamento da câmera. */
export function* tiles(cam: number, speed: number, w: number): Generator<[x: number, index: number]> {
  const off = cam * speed;
  const first = Math.floor(off / w);
  for (let i = first; i * w - off < VIEW_W; i++) yield [Math.round(i * w - off), i];
}
