import type { GameState, Hero, HeroMark, TraitId } from '../types';
import { addFeat, addFeatTo } from './feats';
import { addLog } from './jarvis';
import { chapterIndexOf } from './towerLore';

/** Afinidade = minutos treinando ou estudando juntos no mesmo prédio. */
export const BOND_LEVELS = [
  { name: 'Conhecidos', min: 0 },
  { name: 'Amigos', min: 60 },
  { name: 'Parceiros', min: 180 },
] as const;
export const PARTNER_MIN = BOND_LEVELS[2].min;
export const PARTNER_BONUS = 0.1;
export const VONTADE_CRIT = 0.15;
export const LUTO_MS = 12 * 3600_000;
export const LUTO_TRAIN_MULT = 0.5;

export const bondKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function bondLevel(points: number) {
  let lv = 0;
  for (let i = 0; i < BOND_LEVELS.length; i++) if (points >= BOND_LEVELS[i].min) lv = i;
  return { index: lv, name: BOND_LEVELS[lv].name, next: BOND_LEVELS[lv + 1]?.min ?? null };
}

export const bondPoints = (state: GameState, a: string, b: string) => state.bonds[bondKey(a, b)] ?? 0;
export const arePartners = (state: GameState, a: string, b: string) => bondPoints(state, a, b) >= PARTNER_MIN;

/** Todos os vínculos do herói, do mais forte para o mais fraco. */
export function bondsOf(state: GameState, heroId: string): { otherId: string; points: number }[] {
  const out: { otherId: string; points: number }[] = [];
  for (const [k, points] of Object.entries(state.bonds)) {
    const [a, b] = k.split('|');
    if (a === heroId) out.push({ otherId: b, points });
    else if (b === heroId) out.push({ otherId: a, points });
  }
  return out.sort((x, y) => y.points - x.points);
}

/** Heróis do grupo que lutam ao lado de pelo menos um Parceiro (+10% ATQ e DEF). */
export function partneredInParty(state: GameState, ids: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      if (arePartners(state, ids[i], ids[j])) {
        set.add(ids[i]);
        set.add(ids[j]);
      }
  return set;
}

/** Soma afinidade para quem trabalhou no mesmo prédio (Treino ou Biblioteca) no mesmo intervalo. */
export function accrueBonds(state: GameState, work: Map<string, { building: string; min: number }>, now = Date.now()): GameState {
  const groups = new Map<string, { id: string; min: number }[]>();
  for (const [id, w] of work) {
    if (w.min <= 0 || (w.building !== 'training' && w.building !== 'library')) continue;
    groups.set(w.building, [...(groups.get(w.building) ?? []), { id, min: w.min }]);
  }
  let bonds: Record<string, number> | null = null;
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        bonds ??= { ...state.bonds };
        const k = bondKey(list[i].id, list[j].id);
        const before = bonds[k] ?? 0;
        bonds[k] = before + Math.min(list[i].min, list[j].min);
        if (before < PARTNER_MIN && bonds[k] >= PARTNER_MIN) {
          const n = (id: string) => state.heroes.find((h) => h.id === id)?.name ?? '?';
          if (state.rivalries[k]) {
            const { [k]: _, ...rivalries } = state.rivalries;
            state = { ...state, rivalries };
          }
          state = addLog(state, `${n(list[i].id)} e ${n(list[j].id)} agora são Parceiros! (+10% ATQ/DEF lutando juntos)`, 'success');
          state = addFeatTo(state, [list[i].id], { at: now, kind: 'parceiro', text: `Virou Parceiro de ${n(list[j].id)}.` });
          state = addFeatTo(state, [list[j].id], { at: now, kind: 'parceiro', text: `Virou Parceiro de ${n(list[i].id)}.` });
        }
      }
  }
  return bonds ? { ...state, bonds } : state;
}

const BRAVE: TraitId[] = ['corajoso', 'berserker', 'teimoso', 'esforcado'];
const FRAIL: TraitId[] = ['medroso', 'fragil', 'preguicoso'];

/** Decide a reação ao luto pela personalidade; sem traço decisivo, quem viu a queda ganha Vontade. */
export function griefKind(hero: Hero, witnessed: boolean): 'vontade' | 'luto' {
  if (hero.traits.some((t) => BRAVE.includes(t))) return 'vontade';
  if (hero.traits.some((t) => FRAIL.includes(t))) return 'luto';
  return witnessed ? 'vontade' : 'luto';
}

/** Parceiros vivos de quem caiu recebem Vontade Herdada ou Luto. */
export function applyGrief(state: GameState, deadIds: string[], witnessIds: string[], floor: number, now: number): GameState {
  let s = state;
  for (const deadId of deadIds) {
    const dead = s.heroes.find((h) => h.id === deadId);
    if (!dead) continue;
    for (const { otherId, points } of bondsOf(s, deadId)) {
      if (points < PARTNER_MIN || deadIds.includes(otherId)) continue;
      const friend = s.heroes.find((h) => h.id === otherId && h.alive);
      if (!friend) continue;
      const kind = griefKind(friend, witnessIds.includes(otherId));
      const mark: HeroMark =
        kind === 'vontade'
          ? { kind, from: dead.name, chapter: chapterIndexOf(floor), at: now }
          : { kind, from: dead.name, until: now + LUTO_MS, at: now };
      s = { ...s, heroes: s.heroes.map((h) => (h.id === otherId ? addFeat({ ...h, marks: [...h.marks, mark] }, { at: now, kind: 'luto', text: kind === 'vontade' ? `Perdeu ${dead.name} e jurou vingança.` : `Perdeu ${dead.name} e ficou de luto.` }) : h)) };
      s = addLog(
        s,
        kind === 'vontade'
          ? `${friend.name} jurou vingar ${dead.name}: Vontade Herdada (+15% crítico neste capítulo da Torre).`
          : `${friend.name} está de luto por ${dead.name}. Treinará mais devagar por 12h.`,
        kind === 'vontade' ? 'warn' : 'danger',
        now,
      );
    }
  }
  return s;
}

export const inMourning = (hero: Hero, t: number) => hero.marks.some((m) => m.kind === 'luto' && m.until > t);
export const vontadeChapters = (hero: Hero) => new Set(hero.marks.filter((m) => m.kind === 'vontade').map((m) => (m as { chapter: number }).chapter));
