import type { BossKind, MonsterKind } from '../data/monsters';
import { mix, shade } from './palette';
import { outline, paint } from './pixel';
import { MONSTER_FRAMES, buildMonsterGrid, isChapterBoss, type MonsterAnim } from './sprites/monsterGrid';

const BASE: Record<MonsterKind | BossKind, string> = {
  slime: '#4ade80', bat: '#7c3aed', goblin: '#65a30d', skeleton: '#e7e5e4', spider: '#52525b', ghost: '#a5b4fc',
  rei_slime: '#22d3ee', ogro: '#6b8e23', lich: '#6d28d9', cavaleiro: '#374151', dragao: '#dc2626',
  sentinela: '#8b6b4a', capataz: '#7c8794', vane: '#4b5563', arcebispo: '#52525b', soberano: '#3f3f5a',
  arquivista: '#57534e', reflexo: '#6366f1', comandante: '#7f1d1d', valquiria: '#e5e7eb', arquiteto: '#0f172a',
  crupie: '#0f766e', vigia: '#6d28d9', tecela: '#9d174d', mestre_caido: '#334155', juiz: '#78716c',
  raiz: '#5b4226', leviata: '#1d4ed8', escriba: '#9a3412', gemeos: '#475569', primeiro: '#e7e5e4',
};

/** Tom aplicado aos monstros comuns de cada capítulo (20 capítulos). */
const TIER_TINT = ['#000000', '#67e8f9', '#f97316', '#38bdf8', '#a855f7', '#d6d3d1', '#65a30d', '#7c3aed', '#fef3c7', '#06b6d4',
  '#10b981', '#c084fc', '#f472b6', '#64748b', '#eab308', '#4d7c0f', '#3b82f6', '#ea580c', '#818cf8', '#f8fafc'];

const cache = new Map<string, HTMLCanvasElement>();

/** Frame do golpe conforme `attackT`: recua no preparo e bate. */
export const monsterAttackFrame = (attackT: number) => (attackT > 0.17 ? 0 : 1);

/** Sprite de monstro (32×32) ou chefe (48×48), virado para a direita, em cache. */
export function monsterSprite(kind: MonsterKind | BossKind, tier: number, flash = false, anim: MonsterAnim = 'idle', frame = 0): HTMLCanvasElement {
  const n = MONSTER_FRAMES[anim];
  const f = ((frame % n) + n) % n;
  const key = `${kind}|${tier}|${flash ? 1 : 0}|${anim}|${f}`;
  let c = cache.get(key);
  if (c) return c;
  let main = BASE[kind];
  if (tier > 0 && !isChapterBoss(kind)) main = mix(main, TIER_TINT[tier % TIER_TINT.length], 0.35);
  const colors: Record<string, string> = {
    M: main, m: shade(main, -0.35), l: shade(main, 0.35), n: shade(main, -0.6), Y: '#fde047', k: '#111827',
    W: kind === 'skeleton' || kind === 'lich' ? '#f5f5f4' : '#ffffff', w: '#a8b0bd',
    G: '#fbbf24', g: '#b45309', K: '#8b5a2b', L: '#78350f', A: '#c084fc', a: '#7e22ce', O: '#0b0b12', C: '#a5f3fc', c: '#0891b2', R: '#dc2626', r: '#7f1d1d',
  };
  if (kind === 'skeleton') colors.W = mix('#e7e5e4', TIER_TINT[tier % TIER_TINT.length], tier ? 0.2 : 0);
  if (kind === 'skeleton') colors.w = shade(colors.W, -0.3);
  if (flash) for (const k of Object.keys(colors)) if (k !== 'O') colors[k] = '#ffffff';
  c = paint(outline(buildMonsterGrid(kind, anim, f, 'heroic')), colors);
  cache.set(key, c);
  return c;
}
