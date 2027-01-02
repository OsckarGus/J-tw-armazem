import { heroSex, nounOf, voiceFor } from './sex';
import { personalMods } from './personalSkill';
import { isBroken } from './durability';
import { MYTHIC_PASSIVES } from '../data/mythic';
import { heroTitle } from '../data/titles';
import type { Appearance, Hero, HeroClass, Rarity, StatMods, Stats, TraitId } from '../types';
import { ARMORS, LEVEL_CAP_BY_RARITY, CLASS_INFO, HERO_CLASSES, NAME_PARTS, RARITY_INFO, TRAITS, TRAIT_IDS, WEAPONS, type TraitInfo } from '../data/heroData';
import { HIDDEN_PASSIVES } from '../data/memories';
import { POTENTIAL } from '../data/potential';
import { LIBRARY_SPELLS, SKILLS } from '../data/skills';
import type { AwayReason } from './availability';
import { homeWorldOf } from './potential';
import { hashString, pick, randRange, type Rng } from './rng';
import { techniqueBonus } from './technique';
import { SUMMON_QUOTES } from '../data/quotes';

/** Teto de nível da estrela (1★ 10 … 7★ 80). Para subir, promova a estrela na Síntese. */
export const baseLevelCap = (rarity: number) => LEVEL_CAP_BY_RARITY[Math.max(1, Math.min(7, rarity)) as Rarity];
/** Todo 7★ para aqui até completar a História Pessoal, qualquer que seja o Potencial (V9.0). */
export const SEALED_LEVEL = 80;
const sealable = (h: Pick<Hero, 'rarity' | 'awakened'>) => h.rarity === 7 && !h.awakened;
/** Teto do herói: o da estrela mais o bônus do Potencial; 80 para 7★ e 100 para Despertos. */
export const heroLevelCap = (h: Pick<Hero, 'rarity' | 'potential' | 'awakened'>) => (h.awakened ? maxLevelCap(h) : sealable(h) ? SEALED_LEVEL : promoteLevel(h));
/** O teto que fica gravado: nunca abaixo do nível já alcançado, e 7★ sem Despertar não guarda teto maior que 80. */
export const keptLevelCap = (h: Pick<Hero, 'rarity' | 'potential' | 'awakened' | 'level'>, old = 0) => Math.max(heroLevelCap(h), h.level, sealable(h) ? 0 : old);
/** Parado no selo do Nv.80, à espera da História Pessoal. */
export const isSealed = (h: Pick<Hero, 'rarity' | 'awakened' | 'level'>) => sealable(h) && h.level >= SEALED_LEVEL;
/** Nível que libera a promoção: o teto da estrela, mesmo para quem despertou. */
export const promoteLevel = (h: Pick<Hero, 'rarity' | 'potential'>) => baseLevelCap(h.rarity) + POTENTIAL[h.potential].capBonus;
/** Teto absoluto: 100 para Despertos, 80 para os outros (o Potencial ainda soma ao teto da estrela). */
export const maxLevelCap = (h: Pick<Hero, 'awakened'>) => (h.awakened ? 100 : 80);
/** Parte que o Despertar Definitivo soma a todos os atributos. */
export const AWAKENED_BONUS = 0.1;

export const HAIR_STYLES = 6;
export const SKIN_TONES = 5;
export const HAIR_COLORS = 8;
export const OUTFIT_COLORS = 8;

function makeName(rng: Rng, taken: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const base = pick(rng, NAME_PARTS.start) + pick(rng, NAME_PARTS.mid) + pick(rng, NAME_PARTS.end);
    const name = rng() < 0.3 ? `${base} ${pick(rng, NAME_PARTS.epithet)}` : base;
    if (!taken.has(name)) return name;
  }
  for (let n = 2; ; n++) {
    const name = `${pick(rng, NAME_PARTS.start)}${pick(rng, NAME_PARTS.end)} ${['II', 'III', 'IV', 'V', 'VI'][n % 5]}${n > 6 ? n : ''}`;
    if (!taken.has(name)) return name;
  }
}

function pickTraits(rng: Rng): [TraitId, TraitId] {
  const a = pick(rng, TRAIT_IDS);
  let b = pick(rng, TRAIT_IDS);
  while (b === a) b = pick(rng, TRAIT_IDS);
  return [a, b];
}

function equipmentFor(cls: HeroClass, rarity: Rarity): Hero['equipment'] {
  const tier = rarity - 1;
  const wBonus: Partial<Stats> = cls === 'mago' ? { int: 2 * rarity } : cls === 'escudeiro' ? { def: 2 * rarity } : { atk: 2 * rarity };
  return {
    weapon: { name: WEAPONS[cls][tier], bonus: wBonus },
    armor: { name: ARMORS[tier], bonus: { def: rarity, hp: 10 * rarity } },
    relic: null,
  };
}

/** Chave visual única: aparência completa + classe. */
export const lookKey = (a: Appearance, cls: HeroClass) => `${cls}|${a.skin}|${a.hairStyle}|${a.hairColor}|${a.outfit}|${a.accent}`;

function makeAppearance(rng: Rng): Appearance {
  return {
    skin: Math.floor(rng() * SKIN_TONES),
    hairStyle: Math.floor(rng() * HAIR_STYLES),
    hairColor: Math.floor(rng() * HAIR_COLORS),
    outfit: Math.floor(rng() * OUTFIT_COLORS),
    accent: Math.floor(rng() * OUTFIT_COLORS),
  };
}

export function generateHero(
  rng: Rng,
  rarity: Rarity,
  takenNames: Set<string>,
  now = Date.now(),
  forcedClass?: HeroClass,
  takenLooks: Set<string> = new Set(),
): Hero {
  let heroClass = forcedClass ?? pick(rng, HERO_CLASSES);
  let appearance = makeAppearance(rng);
  // Sem repetidos: tenta outra aparência (e, se preciso, outra classe) até achar uma combinação inédita.
  for (let i = 0; i < 200 && takenLooks.has(lookKey(appearance, heroClass)); i++) {
    appearance = makeAppearance(rng);
    if (!forcedClass && i % 20 === 19) heroClass = pick(rng, HERO_CLASSES);
  }
  const info = CLASS_INFO[heroClass];
  const mult = RARITY_INFO[rarity].mult;
  const v = () => randRange(rng, 0.9, 1.1);
  const stats: Stats = {
    hp: Math.round(info.base.hp * mult * v()),
    atk: Math.round(info.base.atk * mult * v() * 10) / 10,
    def: Math.round(info.base.def * mult * v() * 10) / 10,
    agi: Math.round(info.base.agi * mult * v() * 10) / 10,
    int: Math.round(info.base.int * mult * v() * 10) / 10,
  };
  const id = `h${now.toString(36)}${Math.floor(rng() * 1e9).toString(36)}`;
  return {
    id,
    name: makeName(rng, takenNames),
    rarity,
    heroClass,
    level: 1,
    xp: 0,
    stats,
    appearance,
    traits: pickTraits(rng),
    alive: true,
    energy: 100,
    satiety: 80,
    skills: [info.startSkill],
    studyPoints: 0,
    equipment: equipmentFor(heroClass, rarity),
    floorsSurvived: [],
    task: null,
    levelCap: baseLevelCap(rarity),
    marks: [],
    scars: [],
    feats: [],
    infusions: 0,
    sanity: 80,
    titles: { unlocked: [], equipped: null },
    // neutro: quem sorteia o Potencial é a invocação (`rollPotential`)
    potential: 'D',
    potentialRevealed: false,
    homeWorld: homeWorldOf(id),
    memories: 0,
    hiddenPassives: [],
    createdAt: now,
  };
}

/** Produto dos modificadores de traço para uma chave numérica (padrão 1). */
export function traitMult(hero: Hero, key: keyof TraitInfo['mods']): number {
  let m = 1;
  for (const t of hero.traits) {
    const v = TRAITS[t].mods[key];
    if (typeof v === 'number' && key !== 'crit' && key !== 'chat') m *= v;
  }
  return m;
}

export function traitAdd(hero: Hero, key: 'crit' | 'chat'): number {
  return hero.traits.reduce((sum, t) => sum + (TRAITS[t].mods[key] ?? 0), 0);
}

export const hasTrait = (hero: Hero, id: TraitId) => hero.traits.includes(id);

/** Bônus somados de tudo que o herói carrega além do equipamento (trauma, passivas do mundo natal, peças Míticas e título). */
export function heroMods(hero: Hero): StatMods {
  const out: StatMods = {};
  const add = (m: StatMods | undefined) => {
    for (const [k, v] of Object.entries(m ?? {})) out[k as keyof StatMods] = (out[k as keyof StatMods] ?? 0) + v;
  };
  if (hero.marks?.some((m) => m.kind === 'trauma')) add({ atk: -0.1 });
  for (const id of hero.hiddenPassives ?? []) add(HIDDEN_PASSIVES[id]?.mods);
  for (const item of [hero.equipment.weapon, hero.equipment.armor]) for (const id of isBroken(item) ? [] : item.passives ?? []) add(MYTHIC_PASSIVES[id]?.mods);
  add(heroTitle(hero)?.mods);
  add(personalMods(hero));
  return out;
}

/** Crítico somado à chance base: traços e passivas. */
export const critBonus = (hero: Hero) => traitAdd(hero, 'crit') + (heroMods(hero).crit ?? 0);

/** Stats finais: base + equipamento, com modificadores de traço e passivas. */
export function effectiveStats(hero: Hero): Stats {
  const s = { ...hero.stats };
  // Despertar de Sobrevivência: só os atributos base
  if (hero.marks?.some((m) => m.kind === 'despertar')) for (const k of Object.keys(s) as (keyof Stats)[]) s[k] *= 1.1;
  for (const item of [hero.equipment.weapon, hero.equipment.armor, hero.equipment.relic]) {
    if (!item || ('durability' in item && isBroken(item))) continue;
    for (const [k, v] of Object.entries(item.bonus)) s[k as keyof Stats] += v ?? 0;
  }
  const { crit: _crit, ...mods } = heroMods(hero);
  for (const [k, v] of Object.entries(mods)) s[k as keyof Stats] *= 1 + v;
  s.hp = Math.round(s.hp * traitMult(hero, 'hp'));
  s.atk *= traitMult(hero, 'atk');
  s.def *= traitMult(hero, 'def');
  s[hero.heroClass === 'mago' ? 'int' : 'atk'] *= 1 + techniqueBonus(hero);
  if (hero.awakened) for (const k of Object.keys(s) as (keyof Stats)[]) s[k] *= 1 + AWAKENED_BONUS;
  return s;
}

/** Atributos de classe ganhos por nível: estrelas altas crescem mais (7★ = 2,2× de um 1★), e o Potencial pesa. */
function growthOf(hero: Hero): Stats {
  const mult = (1 + (hero.rarity - 1) * 0.2) * POTENTIAL[hero.potential ?? 'D'].growth;
  const g = { ...CLASS_INFO[hero.heroClass].growth };
  for (const k of Object.keys(g) as (keyof Stats)[]) g[k] *= mult;
  return g;
}

/** Atributos finais que o herói teria no teto de nível de hoje (80 para 7★ sem Despertar, 100 para Despertos). */
export function statCeiling(hero: Hero): Stats {
  const left = Math.max(0, keptLevelCap(hero, hero.levelCap) - hero.level);
  const g = growthOf(hero);
  const stats = { ...hero.stats };
  for (const k of Object.keys(stats) as (keyof Stats)[]) stats[k] += g[k] * left;
  return effectiveStats({ ...hero, stats });
}

/** Frase que o herói diz ao ser invocado: sempre a mesma, pelo id. */
export const summonQuote = (h: Pick<Hero, 'id' | 'heroClass' | 'sex'>) => voiceFor(heroSex(h), SUMMON_QUOTES[h.heroClass][hashString(`frase:${h.id}`) % SUMMON_QUOTES[h.heroClass].length]);

/** PWR mostrado nas listas. */
export const heroPower = (h: Hero) => {
  const s = effectiveStats(h);
  return Math.round(s.hp / 6 + s.atk * 2 + s.def * 1.5 + s.agi + s.int * 1.5);
};

export const heroXpToNext = (level: number) => Math.round(40 * Math.pow(level, 1.5));

/** Aplica XP, sobe níveis (com crescimento de classe) e aprende a habilidade do nível 5. */
export function gainHeroXp(hero: Hero, xp: number): { hero: Hero; levels: number } {
  let { level, xp: cur } = hero;
  const stats = { ...hero.stats };
  const growth = growthOf(hero);
  let levels = 0;
  cur += xp;
  const cap = hero.levelCap ?? maxLevelCap(hero);
  while (cur >= heroXpToNext(level) && level < cap) {
    cur -= heroXpToNext(level);
    level++;
    levels++;
    for (const k of Object.keys(stats) as (keyof Stats)[]) stats[k] += growth[k];
  }
  // No teto, o XP excedente é descartado (barra cheia) até a Síntese elevar o limite.
  if (level >= cap) cur = Math.min(cur, heroXpToNext(level) - 1);
  const skills = [...hero.skills];
  const lv5 = CLASS_INFO[hero.heroClass].lv5Skill;
  if (level >= 5 && !skills.includes(lv5)) skills.push(lv5);
  return { hero: { ...hero, level, xp: cur, stats, skills }, levels };
}

/** Desbloqueia magias da Biblioteca conforme os pontos de estudo. Retorna os nomes novos. */
export function unlockSpells(hero: Hero): { hero: Hero; learned: string[] } {
  const learned: string[] = [];
  const skills = [...hero.skills];
  for (const sp of LIBRARY_SPELLS) {
    if (hero.studyPoints >= (sp.study ?? Infinity) && !skills.includes(sp.id)) {
      skills.push(sp.id);
      learned.push(SKILLS[sp.id].name);
    }
  }
  return learned.length ? { hero: { ...hero, skills }, learned } : { hero, learned };
}

export const nextSpell = (hero: Hero) => LIBRARY_SPELLS.find((s) => !hero.skills.includes(s.id));

export function heroStatus(hero: Hero, away: AwayReason | null): string {
  if (!hero.alive) return nounOf(hero, 'Morto');
  if (away) return away === 'torre' ? 'Em expedição' : 'Em operação';
  if (hero.task) return { training: 'Treinando', library: 'Estudando', kitchen: 'Cozinhando', forge: 'Forjando', alchemy: 'Destilando', carpentry: 'Na Marcenaria', mansion: 'Na Mansão', maze: 'No Labirinto' }[hero.task.building];
  return 'Livre';
}
