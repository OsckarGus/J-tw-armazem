import type { BossKind, MonsterKind } from '../../../data/monsters';
import { mix } from '../../palette';
import { BEASTS, type BeastId } from './beasts';
import { FIGURES, figureFoe, type Figure, type FigureId, type Foe } from './figures';

const BEAST_COLOR: Record<BeastId, string> = {
  slime: '#4ade80', bat: '#7c3aed', spider: '#57536a', ghost: '#a5b4fc', rei_slime: '#22d3ee', dragao: '#dc2626', vigia: '#6d28d9', raiz: '#6b4e2e', leviata: '#2563eb',
};
/** Tom dos monstros comuns em cada um dos 20 capítulos (as mesmas variações da V8). */
const TINT = ['', '#67e8f9', '#f97316', '#38bdf8', '#a855f7', '#d6d3d1', '#65a30d', '#7c3aed', '#fef3c7', '#06b6d4',
  '#10b981', '#c084fc', '#f472b6', '#64748b', '#eab308', '#4d7c0f', '#3b82f6', '#ea580c', '#818cf8', '#f8fafc'];
/** Chefes de capítulo têm cor própria; o resto muda com o bioma. */
const COMMON: string[] = ['slime', 'bat', 'goblin', 'skeleton', 'spider', 'ghost', 'rei_slime', 'ogro', 'lich', 'cavaleiro', 'dragao'];

export const FOE_KINDS = [...Object.keys(BEASTS), ...Object.keys(FIGURES)] as (MonsterKind | BossKind)[];

const made = new Map<string, Foe>();
/** Monstro, elite ou chefe no estilo novo, já na cor do capítulo. */
export function foeOf(kind: MonsterKind | BossKind, chapter = 0): Foe {
  const tint = COMMON.includes(kind) ? TINT[chapter % TINT.length] : '';
  const key = `${kind}|${tint}`;
  let f = made.get(key);
  if (!f) {
    const dye = (c: string, k: number) => (tint ? mix(c, tint, k) : c);
    if (kind in BEASTS) f = BEASTS[kind as BeastId](key, dye(BEAST_COLOR[kind as BeastId], 0.35));
    else {
      const fig: Figure = FIGURES[kind as FigureId];
      f = figureFoe(kind as FigureId, fig, dye(fig.color, 0.2), fig.skin && dye(fig.skin, kind === 'skeleton' ? 0.2 : 0.3));
    }
    made.set(key, f);
  }
  return f;
}
