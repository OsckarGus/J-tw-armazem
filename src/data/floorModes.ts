/** Objetivo próprio do andar. Sem modo, o andar é de Aniquilação ou, nos múltiplos de 5, de Chefe. */
export type FloorMode = 'escolta' | 'extracao' | 'cerco' | 'investigacao';

/** Modo de qualquer andar, inclusive os da Torre Infinita. */
export function floorMode(floor: number): FloorMode | undefined {
  const pos = ((floor - 1) % 5) + 1;
  const chapter = Math.floor((floor - 1) / 5);
  if (pos === 4) return 'investigacao';
  if (chapter === 0) return undefined;
  if (pos === 2) return chapter % 2 ? 'escolta' : 'cerco';
  if (pos === 3) return chapter % 2 ? 'cerco' : 'extracao';
  return undefined;
}

/** Tabela pronta até o Andar 100. */
export const FLOOR_MODES: Record<number, FloorMode> = Object.fromEntries(
  Array.from({ length: 100 }, (_, i) => [i + 1, floorMode(i + 1)] as const).filter((e): e is [number, FloorMode] => !!e[1]),
);

export const MODE_INFO: Record<FloorMode, { name: string; desc: string }> = {
  escolta: { name: 'Escolta', desc: 'Um Sobrevivente Ferido de outro Lobby anda com o grupo. Se ele cair, a expedição acaba em derrota.' },
  cerco: { name: 'Cerco', desc: 'As ondas chegam a cada 12 s, sem esperar. Vença todas com a Barricada de pé.' },
  investigacao: { name: 'Investigação', desc: 'Atravesse 6 setores sem o Alerta chegar a 100. Se descobrirem o grupo, é emboscada.' },
  extracao: { name: 'Extração', desc: 'Depois da 2ª onda, pegue o Artefato e volte à saída em 30 s, com o teto caindo. Chegar já é vitória e rende +1 Pedra de Promoção.' },
};
/** Etiqueta da lista de andares, com os dois tipos que não têm modo. */
export type FloorKind = FloorMode | 'aniquilacao' | 'chefe';
export const floorKind = (floor: number): FloorKind => floorMode(floor) ?? (floor % 5 === 0 ? 'chefe' : 'aniquilacao');
export const KIND_INFO: Record<FloorKind, { name: string; desc: string }> = {
  ...MODE_INFO,
  aniquilacao: { name: 'Aniquilação', desc: 'Vença todas as ondas e o elite que guarda a saída.' },
  chefe: { name: 'Chefe', desc: 'Vença as ondas e o Administrador do capítulo.' },
};
