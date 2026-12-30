import type { Appearance, Hero, HeroClass, Rarity, Stats, TraitId } from '../types';
import { ARMORS, LEVEL_CAP_BY_RARITY, CLASS_INFO, HERO_CLASSES, NAME_PARTS, RARITY_INFO, TRAITS, TRAIT_IDS, WEAPONS, type TraitInfo } from '../data/heroData';
import { LIBRARY_SPELLS, SKILLS } from '../data/skills';
import type { AwayReason } from './availability';
import { pick, randRange, type Rng } from './rng';

/** Teto de nível da estrela (1★ 10 … 7★ 80). Para subir, promova a estrela na Síntese. */
export const baseLevelCap = (rarity: number) => LEVEL_CAP_BY_RARITY[Math.max(1, Math.min(7, rarity)) as Rarity];
export const MAX_LEVEL_CAP = 80;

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
  return {
    id: `h${now.toString(36)}${Math.floor(rng() * 1e9).toString(36)}`,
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

/** Stats finais: base + equipamento, com modificadores de traço. */
export function effectiveStats(hero: Hero): Stats {
  const s = { ...hero.stats };
  for (const item of [hero.equipment.weapon, hero.equipment.armor, hero.equipment.relic]) {
    if (!item) continue;
    for (const [k, v] of Object.entries(item.bonus)) s[k as keyof Stats] += v ?? 0;
  }
  s.hp = Math.round(s.hp * traitMult(hero, 'hp'));
  s.atk *= traitMult(hero, 'atk');
  s.def *= traitMult(hero, 'def');
  return s;
}

export const heroXpToNext = (level: number) => Math.round(40 * Math.pow(level, 1.5));

/** Aplica XP, sobe níveis (com crescimento de classe) e aprende a habilidade do nível 5. */
export function gainHeroXp(hero: Hero, xp: number): { hero: Hero; levels: number } {
  let { level, xp: cur } = hero;
  const stats = { ...hero.stats };
  const growth = CLASS_INFO[hero.heroClass].growth;
  // Estrelas altas crescem mais por nível (7★ = 2,2x de um 1★).
  const rMult = 1 + (hero.rarity - 1) * 0.2;
  let levels = 0;
  cur += xp;
  const cap = hero.levelCap ?? MAX_LEVEL_CAP;
  while (cur >= heroXpToNext(level) && level < cap) {
    cur -= heroXpToNext(level);
    level++;
    levels++;
    for (const k of Object.keys(stats) as (keyof Stats)[]) stats[k] += growth[k] * rMult;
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
  if (!hero.alive) return 'Morto';
  if (away) return away === 'torre' ? 'Em expedição' : 'Em operação';
  if (hero.task) return { training: 'Treinando', library: 'Estudando', kitchen: 'Cozinhando', forge: 'Forjando' }[hero.task.building];
  return 'Livre';
}
