import type { DecorKind, IslandTheme, LobbyRank } from '../types';

export interface DecorDef {
  name: string;
  desc: string;
  gold: number;
  /** Patente do Lobby que libera o enfeite. */
  rank?: LobbyRank;
}

/** Enfeites do Lobby (V9.0): só aparência. */
export const DECOR: Record<DecorKind, DecorDef> = {
  estandarte: { name: 'Estandarte', desc: 'As suas cores, à vista de quem chega.', gold: 150 },
  lanterna: { name: 'Lanterna', desc: 'Acende sozinha quando escurece.', gold: 120 },
  canteiro: { name: 'Canteiro', desc: 'Alguém rega. Ninguém admite quem.', gold: 100 },
  caixotes: { name: 'Pilha de Caixotes', desc: 'Suprimentos que ainda não têm dono.', gold: 80 },
  braseiro: { name: 'Braseiro', desc: 'Fogo aceso dia e noite.', gold: 250 },
  arvore: { name: 'Árvore Antiga', desc: 'Já estava velha quando a Torre apareceu.', gold: 400 },
  fonte: { name: 'Fonte', desc: 'A água volta sempre ao mesmo lugar.', gold: 900, rank: 'C' },
  estatua: { name: 'Estátua de Herói', desc: 'Pedra com o rosto de alguém do seu Lobby ou do Memorial. Só pedra.', gold: 1500, rank: 'B' },
  runa: { name: 'Pedra Rúnica', desc: 'As runas mudam quando ninguém olha.', gold: 2200, rank: 'A' },
};
export const DECOR_ORDER = Object.keys(DECOR) as DecorKind[];

export const ISLAND_THEMES: Record<IslandTheme, { name: string; desc: string }> = {
  livre: { name: 'Livre', desc: 'Madeira, pedra cinza e as cores que você escolher.' },
  niflheim: { name: 'Niflheim', desc: 'Pedra negra, aço escovado, névoa fria e tochas azul-violeta.' },
  eldorado: { name: 'El Dorado', desc: 'Mármore branco, telhados de ouro e luz de fim de tarde.' },
};

/** Cor de hoje: com ela, cada prédio guarda o próprio estandarte. */
export const BANNER_TODAY = '#fbbf24';
export const BANNER_COLORS = [BANNER_TODAY, '#dc2626', '#2563eb', '#16a34a', '#7c3aed', '#0891b2', '#f8fafc', '#1f2937'];
