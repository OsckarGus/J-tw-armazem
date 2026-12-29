export type SkillKind = 'strike' | 'aoe' | 'heal' | 'shield' | 'taunt' | 'dot';

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  kind: SkillKind;
  /** Atributo que escala o efeito. */
  scale: 'atk' | 'int';
  power: number;
  cooldown: number;
  ranged: boolean;
  color: string;
  /** Pontos de estudo necessários (magias da Biblioteca). */
  study?: number;
}

export const SKILLS: Record<string, SkillDef> = {
  golpe_pesado: { id: 'golpe_pesado', name: 'Golpe Pesado', desc: 'Ataque com 2x de dano.', kind: 'strike', scale: 'atk', power: 2, cooldown: 6, ranged: false, color: '#f97316' },
  giro_lamina: { id: 'giro_lamina', name: 'Giro de Lâmina', desc: 'Atinge todos os inimigos próximos.', kind: 'aoe', scale: 'atk', power: 1.3, cooldown: 9, ranged: false, color: '#fb923c' },
  tiro_perfurante: { id: 'tiro_perfurante', name: 'Tiro Perfurante', desc: 'Flecha com 1,8x de dano.', kind: 'strike', scale: 'atk', power: 1.8, cooldown: 6, ranged: true, color: '#facc15' },
  chuva_flechas: { id: 'chuva_flechas', name: 'Chuva de Flechas', desc: 'Dano em todos os inimigos.', kind: 'aoe', scale: 'atk', power: 0.9, cooldown: 11, ranged: true, color: '#fde047' },
  missil_arcano: { id: 'missil_arcano', name: 'Míssil Arcano', desc: 'Projétil mágico (2x INT).', kind: 'strike', scale: 'int', power: 2, cooldown: 5, ranged: true, color: '#c084fc' },
  nova_gelo: { id: 'nova_gelo', name: 'Nova de Gelo', desc: 'Explosão gélida em todos.', kind: 'aoe', scale: 'int', power: 1.4, cooldown: 12, ranged: true, color: '#67e8f9' },
  provocar: { id: 'provocar', name: 'Provocar', desc: 'Atrai inimigos e ganha escudo.', kind: 'taunt', scale: 'atk', power: 2.5, cooldown: 10, ranged: false, color: '#60a5fa' },
  muralha: { id: 'muralha', name: 'Muralha', desc: 'Escudo em todo o grupo.', kind: 'shield', scale: 'atk', power: 1.5, cooldown: 16, ranged: false, color: '#93c5fd' },
  golpe_sombrio: { id: 'golpe_sombrio', name: 'Golpe Sombrio', desc: 'Crítico garantido de 2,2x.', kind: 'strike', scale: 'atk', power: 2.2, cooldown: 7, ranged: false, color: '#a855f7' },
  veneno: { id: 'veneno', name: 'Lâmina Venenosa', desc: 'Envenena o alvo por 5 s.', kind: 'dot', scale: 'atk', power: 0.5, cooldown: 9, ranged: false, color: '#84cc16' },
  // Magias da Biblioteca (qualquer classe)
  faisca: { id: 'faisca', name: 'Faísca', desc: 'Raio pequeno (1,5x INT).', kind: 'strike', scale: 'int', power: 1.5, cooldown: 7, ranged: true, color: '#fde047', study: 20 },
  cura_menor: { id: 'cura_menor', name: 'Cura Menor', desc: 'Cura o aliado mais ferido.', kind: 'heal', scale: 'int', power: 2.2, cooldown: 10, ranged: true, color: '#4ade80', study: 60 },
  bola_fogo: { id: 'bola_fogo', name: 'Bola de Fogo', desc: 'Explosão em todos os inimigos.', kind: 'aoe', scale: 'int', power: 1.3, cooldown: 12, ranged: true, color: '#f97316', study: 120 },
  escudo_arcano: { id: 'escudo_arcano', name: 'Escudo Arcano', desc: 'Escudo mágico no grupo.', kind: 'shield', scale: 'int', power: 1.6, cooldown: 18, ranged: true, color: '#818cf8', study: 200 },
  meteoro: { id: 'meteoro', name: 'Meteoro', desc: 'Impacto devastador em área.', kind: 'aoe', scale: 'int', power: 3, cooldown: 22, ranged: true, color: '#ef4444', study: 320 },
};

export const LIBRARY_SPELLS = Object.values(SKILLS)
  .filter((s) => s.study !== undefined)
  .sort((a, b) => (a.study ?? 0) - (b.study ?? 0));
