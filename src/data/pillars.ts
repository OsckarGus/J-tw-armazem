import type { Pillar } from '../types';

export const PILLARS: Pillar[] = ['comunicacao', 'disciplina', 'foco', 'vitalidade', 'coragem', 'intelecto'];

export const PILLAR_INFO: Record<Pillar, { name: string; short: string; color: string; icon: string }> = {
  comunicacao: { name: 'Comunicação', short: 'COM', color: '#38bdf8', icon: '💬' },
  disciplina: { name: 'Disciplina', short: 'DIS', color: '#f59e0b', icon: '⛓' },
  foco: { name: 'Foco', short: 'FOC', color: '#a78bfa', icon: '◎' },
  vitalidade: { name: 'Vitalidade', short: 'VIT', color: '#22c55e', icon: '♥' },
  coragem: { name: 'Coragem', short: 'COR', color: '#ef4444', icon: '⚔' },
  intelecto: { name: 'Intelecto', short: 'INT', color: '#06b6d4', icon: '✦' },
};
