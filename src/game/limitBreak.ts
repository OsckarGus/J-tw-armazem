import type { GameState, Hero, LimitBreak } from '../types';
import { CLASS_INFO } from '../data/heroData';
import { LIBRARY_SPELLS, SKILLS } from '../data/skills';
import { addFeat } from './feats';
import { addLog } from './jarvis';

/** O que um herói pode despertar numa Quebra de Limite: a técnica da classe ou a próxima magia que não conhece. */
export function limitSkill(hero: Hero): string | null {
  const own = CLASS_INFO[hero.heroClass].lv5Skill;
  if (!hero.skills.includes(own)) return own;
  return LIBRARY_SPELLS.find((s) => !hero.skills.includes(s.id))?.id ?? null;
}

/** Leva as Quebras de Limite da batalha para a ficha: habilidade nova e um feito. */
export function applyLimitBreaks(state: GameState, list: LimitBreak[], place: string, now: number): GameState {
  let s = state;
  for (const { heroId, skillId } of list) {
    const h = s.heroes.find((x) => x.id === heroId);
    if (!h) continue;
    const learned = skillId && !h.skills.includes(skillId) ? SKILLS[skillId] : undefined;
    const text = `Quebrou o próprio limite: ${place}.${learned ? ` Aprendeu ${learned.name}.` : ''}`;
    s = { ...s, heroes: s.heroes.map((x) => (x.id === heroId ? addFeat({ ...x, skills: learned ? [...x.skills, learned.id] : x.skills }, { at: now, kind: 'quebra_limite', text }) : x)) };
    s = addLog(s, `QUEBRA DE LIMITE! ${h.name} se recusou a cair${learned ? ` e aprendeu ${learned.name}` : ''}.`, 'success', now);
  }
  return s;
}
