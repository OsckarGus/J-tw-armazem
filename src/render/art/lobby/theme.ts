import type { IslandTheme } from '../../../types';

/** Cores do prédio por tema. Livre é quartel de pedra; Niflheim, frio e aço; El Dorado, mármore e ouro. */
export interface HallTheme {
  wall: string; brick: string; mortar: string; slab: string; trim: string;
  wood: string; woodDark: string; floor: string; metal: string; cloth: string;
  flame: string; roof: string; ground: string; grass: string;
}
export const HALL_THEMES: Record<IslandTheme, HallTheme> = {
  livre: { wall: '#6f6a78', brick: '#7d7887', mortar: '#57525f', slab: '#4b4655', trim: '#8d8797', wood: '#9a6a3f', woodDark: '#5f3f28', floor: '#a4774a', metal: '#9aa6b8', cloth: '#b33a3a', flame: '#ffb347', roof: '#4a5568', ground: '#6d665a', grass: '#5c7a3e' },
  niflheim: { wall: '#3b4257', brick: '#474f67', mortar: '#2b3043', slab: '#252a3b', trim: '#8fa3c4', wood: '#56607a', woodDark: '#333a50', floor: '#525d78', metal: '#b9c9e3', cloth: '#5b4bb5', flame: '#9f8cff', roof: '#1f2536', ground: '#4b5468', grass: '#6b7c94' },
  eldorado: { wall: '#d9cdb6', brick: '#e7ddc9', mortar: '#bfae8f', slab: '#a98a52', trim: '#e9c46a', wood: '#b07b45', woodDark: '#7a5230', floor: '#cfa873', metal: '#f1d17a', cloth: '#a3263a', flame: '#ffd36b', roof: '#d4a12f', ground: '#b79f74', grass: '#8c9a4a' },
};
