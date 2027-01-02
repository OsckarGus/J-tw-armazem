// Sexo dos heróis (V10.0) e a concordância dos textos que falam deles.
import type { GameState, Hero, HeroClass, Sex } from '../types';
import { CLASS_INFO } from '../data/heroData';
import { hashString } from './rng';

/** Metade e metade, só pelo id: o mesmo herói tem o mesmo sexo em qualquer save. */
export const sexOf = (heroId: string): Sex => (hashString(`${heroId}|sexo`) % 2 ? 'feminino' : 'masculino');
export const heroSex = (h: Pick<Hero, 'id' | 'sex'>): Sex => h.sex ?? sexOf(h.id);

/** Palavras que não trocam só a última letra. */
const IRREGULAR: Record<string, string> = {
  um: 'uma', ele: 'ela', dele: 'dela', capitão: 'capitã', herói: 'heroína', campeão: 'campeã', espião: 'espiã', réu: 'ré', irmão: 'irmã', mau: 'má', bom: 'boa', veterano: 'veterana',
};
const keepCase = (from: string, to: string) => (from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);

/**
 * Forma da palavra para o sexo do herói. Recebe a forma masculina, sozinha ou abrindo uma expressão:
 * "Arqueiro" → "Arqueira", "Caçador de Chefes" → "Caçadora de Chefes", "o novo Capitão" → "a nova Capitã".
 */
export function nounFor(sex: Sex, word: string): string {
  if (sex === 'masculino') return word;
  // depois de uma preposição a expressão já não fala do herói
  const words = word.split(' ');
  const end = words.findIndex((w) => /^(de|do|da|dos|das|em|no|na|para|pelo|com|demais)$/.test(w));
  const stop = end < 0 ? words.length : end;
  return words.map((w, i) => {
    if (i >= stop) return w;
    const low = w.toLowerCase();
    if (IRREGULAR[low]) return keepCase(w, IRREGULAR[low]);
    if (low.endsWith('dor')) return w + 'a';
    return low.endsWith('os') ? w.slice(0, -2) + 'as' : low.endsWith('o') ? w.slice(0, -1) + 'a' : w;
  }).join(' ');
}

/** O mesmo, direto do herói. */
export const nounOf = (h: Pick<Hero, 'id' | 'sex'>, word: string) => nounFor(heroSex(h), word);
export const classFor = (sex: Sex, cls: HeroClass) => nounFor(sex, CLASS_INFO[cls].name);
export const classOf = (h: Pick<Hero, 'id' | 'sex' | 'heroClass'>) => classFor(heroSex(h), h.heroClass);

/** Palavras com que o herói fala de si nas frases prontas. */
const SELF = /(^|[^\p{L}])(desmontado|montado|sozinho|cansado|preso|vivo|morto|ferido|exausto|obrigado|acostumado)(?![\p{L}])/gu;
/** Fala pronta na boca deste herói. */
export const voiceFor = (sex: Sex, line: string) => (sex === 'masculino' ? line : line.replace(SELF, (_, gap: string, w: string) => gap + nounFor(sex, w)));

/** Grava o sexo de quem é de antes da V10, vivos e Memorial. Nada mais muda. */
export function stampSex(state: GameState): GameState {
  if (state.heroes.every((h) => h.sex) && state.memorial.every((m) => m.sex)) return state;
  return {
    ...state,
    heroes: state.heroes.map((h) => (h.sex ? h : { ...h, sex: sexOf(h.id) })),
    memorial: state.memorial.map((m) => (m.sex ? m : { ...m, sex: sexOf(m.heroId) })),
  };
}
