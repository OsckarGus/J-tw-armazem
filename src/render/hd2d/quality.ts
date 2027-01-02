import type { GraphicsQuality } from '../lighting';

export interface QualitySpec {
  label: string;
  desc: string;
  /** Planos de fundo que se movem em velocidades diferentes. */
  planes: number;
  /** Quantas fontes de luz projetam a sombra de cada unidade. */
  shadows: number;
  /** Fração das partículas que nascem. */
  particles: number;
  /** Escuridão furada por luzes que tremulam. */
  liveLight: boolean;
  /** Pixels reais por pixel lógico da arena. */
  scale: number;
}

/** O que cada nível desenha (V9.0). Vale para a Torre, as Operações e a Ilha. */
export const QUALITY: Record<GraphicsQuality, QualitySpec> = {
  ultra: { label: 'Ultra', desc: 'Tudo ligado: três planos de fundo, sombras de todas as luzes e partículas cheias.', planes: 3, shadows: Infinity, particles: 1, liveLight: true, scale: 4 },
  alto: { label: 'Alto', desc: 'Dois planos de fundo, sombras das duas luzes mais próximas e metade das partículas.', planes: 2, shadows: 2, particles: 0.5, liveLight: true, scale: 4 },
  baixo: { label: 'Baixo', desc: 'Sem planos, sombras projetadas nem partículas, com luz parada. Para quando o celular travar ou esquentar.', planes: 0, shadows: 0, particles: 0, liveLight: false, scale: 3 },
};
