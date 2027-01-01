export type FloorMode = 'escolta' | 'extracao' | 'cerco' | 'investigacao';

/** Andares com objetivo próprio (V7.0). Os outros seguem a regra de sempre: vencer as ondas e o guardião. */
export const FLOOR_MODES: Record<number, FloorMode> = {
  7: 'escolta', 17: 'escolta', 27: 'escolta', 37: 'escolta', 47: 'escolta',
  13: 'extracao', 23: 'extracao', 33: 'extracao', 43: 'extracao',
};

export const MODE_INFO: Record<FloorMode, { name: string; desc: string }> = {
  escolta: { name: 'Escolta', desc: 'Um Sobrevivente Ferido de outro Lobby anda com o grupo. Parte dos inimigos vai atrás dele: se ele morrer, é derrota.' },
  cerco: { name: 'Cerco', desc: 'As ondas chegam a cada 12 s, sem esperar. Vença todas com a Barricada de pé.' },
  investigacao: { name: 'Investigação', desc: 'Atravesse 6 setores sem soar o Alerta. Se descobrirem o grupo, é emboscada.' },
  extracao: { name: 'Extração', desc: 'Depois da 2ª onda, pegue o Artefato e volte à saída em 30 s, com o teto caindo. Chegar já é vitória e rende +1 Pedra de Promoção.' },
};
