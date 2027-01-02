import type { ItemBag } from '../game/inventory';
import type { BuildingId, RoomId } from '../types';

/** Um andar do prédio (V10.0): −1 é o subsolo e 0 o térreo. */
export interface RoomDef {
  name: string;
  desc: string;
  /** Prédio de antes que virou esta sala; o nível continua nele. */
  building?: BuildingId;
  /** Andar de sempre. A Mansão fica no último construído. */
  floor: number | 'topo';
  /** Ordem de sempre dentro do andar. */
  slot: number;
}

/** Salas do Lobby. Um prédio de hoje é uma sala com nível; as outras não têm nível nem entram em `BuildingId`. */
export const ROOMS: Record<RoomId, RoomDef> = {
  training: { name: 'Centro de Treino', desc: 'XP, Ataque e Agilidade.', building: 'training', floor: 0, slot: 0 },
  kitchen: { name: 'Restaurante', desc: 'Refeições para todo o Lobby.', building: 'kitchen', floor: 0, slot: 1 },
  forge: { name: 'Oficina de Equipamentos', desc: 'Forja armas e armaduras com materiais da Torre.', building: 'forge', floor: 0, slot: 2 },
  carpentry: { name: 'Marcenaria', desc: 'Madeira e armas leves.', building: 'carpentry', floor: 0, slot: 3 },
  armazem: { name: 'Armazém', desc: 'O que você tem guardado, nas prateleiras.', floor: 0, slot: 4 },
  library: { name: 'Biblioteca', desc: 'XP, Intelecto e magias.', building: 'library', floor: 1, slot: 0 },
  alchemy: { name: 'Laboratório de Magia', desc: 'Elixires, poções e pergaminhos.', building: 'alchemy', floor: 1, slot: 1 },
  banhos: { name: 'Banhos', desc: 'Quem descansa aqui recupera Sanidade 1,5× mais rápido.', floor: 1, slot: 2 },
  praca: { name: 'Praça de Duelos', desc: 'O pátio interno dos duelos.', floor: 2, slot: 0 },
  capela: { name: 'Capela do Memorial', desc: 'Uma vela para cada um que caiu.', floor: 2, slot: 1 },
  mansion: { name: 'Mansão do 1º Esquadrão', desc: 'Descanso melhor para os titulares.', building: 'mansion', floor: 'topo', slot: 9 },
  maze: { name: 'Labirinto de Armadilhas', desc: 'Agilidade e Percepção.', building: 'maze', floor: -1, slot: 0 },
  salao3: { name: 'Sala dos Troféus', desc: 'O que sobrou dos chefes, para quem sobe aprender a olhar.', floor: 3, slot: 0 },
  salao4: { name: 'Mirante', desc: 'Janelas de parede inteira. Dá para ver a Torre.', floor: 4, slot: 0 },
};
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];

/** Andares acima do térreo: o prédio nasce com 2 e vai até 5. */
export const START_FLOORS = 2;
export const MAX_FLOORS = 5;
/** O que cada andar novo pede: andar da Torre já vencido e custo da obra. */
export const FLOOR_WORKS: Record<number, { tower: number; cost: ItemBag & { gold: number } }> = {
  3: { tower: 20, cost: { gold: 3000, madeira: 25, minerio_ferro: 20 } },
  4: { tower: 50, cost: { gold: 9000, madeira: 50, minerio_cristal: 20 } },
  5: { tower: 80, cost: { gold: 20000, madeira: 80, minerio_cristal: 40, minerio_mitico: 3 } },
};

/** Quem sobe ao 1º andar: estrelas ou andares vencidos. E ao 2º: estrelas, Capitão ou 1º Esquadrão. */
export const ACCESS = { first: { rarity: 3, floors: 5 }, second: { rarity: 4 } } as const;
/** Recuperação de Sanidade de quem descansa nos Banhos. */
export const BATH = { mult: 1.5 };
/** Enfeites por sala e no pátio. */
export const DECOR_PER_ROOM = 2;
export const YARD_DECOR = 3;

// ---------------------------------------------------------------- lugares dentro das salas

/** O pátio da frente não é sala: fica ao lado do prédio, no chão. */
export type Place = RoomId | 'patio';
export type SpotKind = 'work' | 'seat' | 'bed' | 'stand' | 'window' | 'lie' | 'bath' | 'kneel' | 'duel' | 'guard';
/** `at`: fração da largura da sala. `face`: 1 olha para a direita. A mobília é pintada nos mesmos pontos. */
export interface PlaceSpot { kind: SpotKind; at: number; face: 1 | -1 }
const s = (kind: SpotKind, ...list: number[]): PlaceSpot[] => list.map((v) => ({ kind, at: Math.abs(v), face: v < 0 ? -1 : 1 }));
/** Negativo = olhando para a esquerda. */
export const SPOTS: Record<Place, PlaceSpot[]> = {
  training: [...s('work', 0.12, 0.44, 0.75), ...s('stand', 0.6), ...s('lie', 0.5)],
  kitchen: [...s('work', 0.09, -0.36), ...s('seat', 0.54, 0.72, -0.9)],
  forge: [...s('work', 0.38, -0.7), ...s('stand', -0.9), ...s('lie', 0.84)],
  carpentry: [...s('work', 0.3, -0.72), ...s('stand', 0.1), ...s('lie', 0.5)],
  armazem: [...s('stand', 0.26, -0.56), ...s('lie', 0.72, 0.4), ...s('seat', -0.9)],
  library: [...s('work', 0.16, 0.37, 0.58, 0.79), ...s('window', 0.48), ...s('seat', -0.94), ...s('stand', 0.28)],
  alchemy: [...s('work', 0.18, -0.44, 0.62, -0.88), ...s('stand', 0.06)],
  banhos: [...s('bath', 0.34, -0.5, -0.66), ...s('seat', 0.1, -0.92)],
  praca: [...s('duel', 0.38, -0.62), ...s('seat', 0.09, 0.2, -0.8, -0.91), ...s('stand', 0.28, -0.72)],
  capela: [...s('kneel', 0.26, 0.42, 0.56, 0.68), ...s('seat', 0.1)],
  mansion: [...s('bed', 0.14, 0.32, 0.5, 0.68, 0.86), ...s('window', 0.41), ...s('stand', 0.05)],
  maze: [...s('work', 0.14, -0.32, 0.5, -0.68, 0.86)],
  salao3: [...s('stand', 0.14, 0.38, -0.62, -0.86), ...s('seat', 0.5), ...s('lie', 0.26)],
  salao4: [...s('window', 0.14, 0.38, 0.62, 0.86), ...s('seat', 0.26, -0.74), ...s('lie', 0.5)],
  patio: [...s('guard', 0.27), ...s('seat', 0.49, -0.65), ...s('stand', 0.42, -0.72, 0.56), ...s('lie', 0.34)],
};
/** O que fica fixo no pátio: fração da largura. */
export const YARD = { gate: 0.14, fairy: 0.35, fire: 0.57, cart: 0.86 };
/** Hora em que o Lobby vai dormir, e quantos por cento dormem. */
export const NIGHT = { from: 22, to: 6, asleep: 80 };
