import type { GameState } from '../types';
import type { StrikeResult } from './forgeQuality';
import { addLog } from './jarvis';

/** Proficiência de Ofício do Mestre (V9.0): só sobe jogando os minigames. */
export const MAX_CRAFT = 10;
/** XP para sair do nível n. */
export const craftXpToNext = (n: number) => Math.round(120 * Math.pow(n, 1.4));
export const strikeXp = (s: StrikeResult[]) => (s.some((x) => x.hit) ? 10 + 5 * s.filter((x) => x.hit).length + 10 * s.filter((x) => x.perfect).length : 0);

/** Nível, XP dentro dele e quanto falta ao todo para o próximo (null no máximo). */
export function craftProgress(xp: number): { level: number; xp: number; need: number | null } {
  let level = 1;
  let left = xp;
  while (level < MAX_CRAFT && left >= craftXpToNext(level)) left -= craftXpToNext(level++);
  return { level, xp: left, need: level < MAX_CRAFT ? craftXpToNext(level) : null };
}
export const craftLevel = (xp: number) => craftProgress(xp).level;
type HasCraft = Pick<GameState, 'craft'>;
export const levelOf = (state: HasCraft) => craftLevel(state.craft?.xp ?? 0);

/** Golpes perdoados na hora de medir a qualidade: 1 a partir do Nv.4, 2 a partir do Nv.8. */
export const marginAt = (level: number) => (level >= 8 ? 2 : level >= 4 ? 1 : 0);
export const craftMargin = (state: HasCraft) => marginAt(levelOf(state));
/** Quanto as peças do Mestre saem melhores, em %: o nível, a partir do primeiro trabalho bem feito. */
export const craftBonus = (state: HasCraft) => (state.craft?.xp ? levelOf(state) : 0);
/** Bônus gravado na peça feita pelo Mestre. Sem minigame, nada. */
export const craftMark = (state: HasCraft, strikes: StrikeResult[] | undefined): { craft?: number } => (strikes?.length && craftBonus(state) ? { craft: craftBonus(state) } : {});

/** Receita rara: pede o nível e a mão do Mestre no minigame. */
export const craftLock = (state: HasCraft, minCraft: number | undefined): string | null =>
  minCraft && levelOf(state) < minCraft ? `Pede Proficiência de Ofício Nv.${minCraft}.` : null;
export const rareRefused = (state: HasCraft, minCraft: number | undefined, strikes: StrikeResult[] | undefined) => !!minCraft && (!strikes?.length || !!craftLock(state, minCraft));

/** XP do minigame, só quando o trabalho valeu (`next` mudou em relação a `before`). */
export function gainCraft(before: GameState, next: GameState, strikes: StrikeResult[] | undefined, now = Date.now()): GameState {
  const gain = next === before || !strikes ? 0 : strikeXp(strikes);
  if (!gain) return next;
  const old = levelOf(next);
  const s = { ...next, craft: { xp: (next.craft?.xp ?? 0) + gain } };
  const level = levelOf(s);
  if (level === old) return s;
  const perk = marginAt(level) > marginAt(old) ? (level >= 8 ? ' Agora um acerto comum conta como perfeito.' : ' Agora um erro por peça é perdoado.') : '';
  return addLog(s, `Proficiência de Ofício do Mestre: Nv.${level}. Suas peças saem com +${level}% nos atributos.${perk}`, 'success', now);
}
