export type Difficulty = 'normal' | 'pesadelo' | 'inferno';

export interface DifficultyDef {
  label: string;
  desc: string;
  /** Multiplicadores dos inimigos. */
  hp: number;
  atk: number;
  /** Agilidade extra dos inimigos (ataques mais rápidos). */
  agi: number;
  /** Multiplicador de Ouro, materiais e XP da Torre. */
  reward: number;
  color: string;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  normal: {
    label: 'Normal', color: '#22c55e', hp: 1, atk: 1, agi: 0, reward: 1,
    desc: 'Para conhecer a história. Ainda exige treino.',
  },
  pesadelo: {
    label: 'Pesadelo', color: '#f97316', hp: 1.45, atk: 1.3, agi: 3, reward: 1.4,
    desc: 'Monstros mais fortes e rápidos. Erros custam heróis.',
  },
  inferno: {
    label: 'Inferno Manhwa', color: '#ef4444', hp: 1.9, atk: 1.6, agi: 6, reward: 1.9,
    desc: 'Recomendado. A Torre não perdoa: treine, forje e monte a formação antes de subir.',
  },
};

export const DEFAULT_DIFFICULTY: Difficulty = 'inferno';

/** Rebalanceamento V3.0: base dos monstros em todas as dificuldades. */
export const ENEMY_BASE = { hp: 2.2, atk: 1.8 };
