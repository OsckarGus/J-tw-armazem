import type { Pillar } from '../types';

export const PILLARS: Pillar[] = ['comunicacao', 'disciplina', 'foco', 'vitalidade', 'coragem', 'intelecto'];

export const PILLAR_INFO: Record<Pillar, { name: string; short: string; color: string }> = {
  comunicacao: { name: 'Comunicação', short: 'COM', color: '#38bdf8' },
  disciplina: { name: 'Disciplina', short: 'DIS', color: '#f59e0b' },
  foco: { name: 'Foco', short: 'FOC', color: '#a78bfa' },
  vitalidade: { name: 'Vitalidade', short: 'VIT', color: '#22c55e' },
  coragem: { name: 'Coragem', short: 'COR', color: '#ef4444' },
  intelecto: { name: 'Intelecto', short: 'INT', color: '#06b6d4' },
};
