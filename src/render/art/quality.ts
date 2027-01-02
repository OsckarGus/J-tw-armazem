import type { GameState } from '../../types';

export type ArtLevel = GameState['settings']['graphics'];

export interface ArtQuality {
  level: ArtLevel;
  label: string;
  desc: string;
  /** Pixels reais por ponto da tela. */
  resolution: number;
  /** Quantas fontes de luz projetam sombra de cada boneco. */
  shadows: number;
  /** Fração das partículas que nascem. */
  particles: number;
  /** Luz que tremula. Desligada, a luz é assada uma vez só. */
  liveLight: boolean;
  /** Animações de espera: tudo, ou só andar, dormir e trabalhar. */
  idle: 'completas' | 'essenciais';
  antialias: boolean;
  /** Quadros por segundo em que o esqueleto é resolvido de novo. */
  poseFps: number;
}

/** O que cada nível desenha nas cenas novas (V10.0). O valor gravado em `settings.graphics` é o mesmo de antes. */
export const ART_QUALITY: Record<ArtLevel, ArtQuality> = {
  ultra: {
    level: 'ultra', label: 'Ultra', desc: 'Tudo ligado: sombras de todas as luzes, partículas cheias e imagem em dobro.',
    resolution: 2, shadows: Infinity, particles: 1, liveLight: true, idle: 'completas', antialias: true, poseFps: 60,
  },
  alto: {
    level: 'alto', label: 'Alto', desc: 'Sombras das três luzes mais próximas e metade das partículas.',
    resolution: 1.5, shadows: 3, particles: 0.5, liveLight: true, idle: 'completas', antialias: false, poseFps: 60,
  },
  baixo: {
    level: 'baixo', label: 'Baixo', desc: 'Luz parada, sem partículas e só as animações essenciais. Para quando o celular travar ou esquentar.',
    resolution: 1, shadows: 0, particles: 0, liveLight: false, idle: 'essenciais', antialias: false, poseFps: 30,
  },
};

/** Luzes que projetam a sombra de um ponto: as mais próximas, até o limite do nível. */
export function castingLights<T extends { x: number; y: number }>(q: ArtQuality, lights: readonly T[], x: number, y: number): T[] {
  if (!q.shadows) return [];
  const near = [...lights].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  return near.slice(0, Math.min(near.length, q.shadows));
}
