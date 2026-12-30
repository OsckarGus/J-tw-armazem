import type { EquipItem, GameState, Hero, Relic } from '../types';
import { FORGE_UNLOCK_FLOOR, RECIPES, recipeById, type Recipe } from '../data/forge';
import { addLog } from './jarvis';
import { uid } from './rng';

export const forgeUnlocked = (state: GameState) => state.tower.bestCleared >= FORGE_UNLOCK_FLOOR;

export function canAfford(state: GameState, r: Recipe): boolean {
  const c = state.currency;
  return c.ferro >= r.cost.ferro && c.cristal >= r.cost.cristal && c.gold >= r.cost.gold;
}

export const canUse = (hero: Hero, item: { classes?: string[] }) => !item.classes?.length || item.classes.includes(hero.heroClass);

/** Encomenda um item: paga os materiais agora; o ferreiro trabalha na Forja até concluir. */
export function startForgeJob(state: GameState, recipeId: string, forHeroId: string | null = null, now = Date.now()): GameState {
  const r = recipeById(recipeId);
  if (!r || state.forge.job || !forgeUnlocked(state) || !canAfford(state, r)) return state;
  const c = state.currency;
  const s: GameState = {
    ...state,
    currency: { ...c, ferro: c.ferro - r.cost.ferro, cristal: c.cristal - r.cost.cristal, gold: c.gold - r.cost.gold },
    forge: { ...state.forge, job: { recipeId, progress: 0, forHeroId } },
  };
  const hasSmith = state.heroes.some((h) => h.alive && h.task?.building === 'forge');
  return addLog(s, `Encomenda na Forja: ${r.name}.${hasSmith ? '' : ' Designe um herói para a Forja para começar.'}`, 'info', now);
}

/** Cancela devolvendo metade dos materiais (o resto se perdeu na fornalha). */
export function cancelForgeJob(state: GameState): GameState {
  const job = state.forge.job;
  const r = job && recipeById(job.recipeId);
  if (!r) return state;
  const c = state.currency;
  return {
    ...state,
    currency: { ...c, ferro: c.ferro + Math.floor(r.cost.ferro / 2), cristal: c.cristal + Math.floor(r.cost.cristal / 2), gold: c.gold + Math.floor(r.cost.gold / 2) },
    forge: { ...state.forge, job: null },
  };
}

function makeItem(r: Recipe): EquipItem {
  return { id: uid('it'), name: r.name, bonus: r.bonus, style: r.style, slot: r.slot, classes: r.classes };
}

/** Chamado pela simulação com os minutos de trabalho do(s) ferreiro(s). */
export function advanceForge(state: GameState, work: number, now: number): GameState {
  const job = state.forge.job;
  if (!job || work <= 0) return state;
  const r = recipeById(job.recipeId);
  if (!r) return { ...state, forge: { ...state.forge, job: null } };
  const progress = job.progress + work;
  if (progress < r.work) return { ...state, forge: { ...state.forge, job: { ...job, progress } } };

  const item = makeItem(r);
  let s: GameState = { ...state, forge: { job: null, crafted: state.forge.crafted + 1 }, items: [...state.items, item] };
  s = addLog(s, `A Forja terminou: ${r.name}!`, 'success', now);
  const target = s.heroes.find((h) => h.id === job.forHeroId && h.alive);
  if (target && canUse(target, item)) s = equipItem(s, target.id, item.id!, now);
  return s;
}

/** Equipa um item do inventário; o item antigo, se forjado, volta para o inventário. */
export function equipItem(state: GameState, heroId: string, itemId: string, now = Date.now()): GameState {
  const item = state.items.find((i) => i.id === itemId);
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!item || !hero || !hero.alive || !item.slot || !canUse(hero, item)) return state;
  const old = hero.equipment[item.slot];
  const items = state.items.filter((i) => i.id !== itemId);
  if (old.id) items.push(old);
  const s = {
    ...state,
    items,
    heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, equipment: { ...h.equipment, [item.slot!]: item } } : h)),
  };
  return addLog(s, `${hero.name} equipou ${item.name}.`, 'info', now);
}

/** Relíquia do Caído: um slot extra, uma relíquia por herói. */
export function equipRelic(state: GameState, heroId: string, relicId: string, now = Date.now()): GameState {
  const relic = state.relics.find((r) => r.id === relicId);
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!relic || !hero || !hero.alive) return state;
  const relics = state.relics.filter((r) => r.id !== relicId);
  if (hero.equipment.relic) relics.push(hero.equipment.relic);
  const s = { ...state, relics, heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, equipment: { ...h.equipment, relic } } : h)) };
  return addLog(s, `${hero.name} carrega agora a Relíquia de ${relic.heroName}.`, 'info', now);
}

export function unequipRelic(state: GameState, heroId: string): GameState {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero?.equipment.relic) return state;
  return {
    ...state,
    relics: [...state.relics, hero.equipment.relic],
    heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, equipment: { ...h.equipment, relic: null } } : h)),
  };
}

/** Gera a Relíquia deixada por um herói que caiu na Torre. Bônus no atributo principal da classe. */
export function makeRelic(hero: Hero, floor: number, now: number): Relic {
  const k = hero.rarity * (1 + hero.level / 20);
  const main: Record<Hero['heroClass'], Partial<Relic['bonus']>> = {
    guerreiro: { atk: Math.round(3 * k), hp: Math.round(12 * k) },
    arqueiro: { atk: Math.round(3 * k), agi: Math.round(1.5 * k) },
    mago: { int: Math.round(3.5 * k), hp: Math.round(8 * k) },
    escudeiro: { def: Math.round(3 * k), hp: Math.round(18 * k) },
    assassino: { atk: Math.round(3 * k), agi: Math.round(2 * k) },
  };
  return { id: uid('rl'), heroName: hero.name, heroId: hero.id, heroClass: hero.heroClass, rarity: hero.rarity, floor, bonus: main[hero.heroClass], at: now };
}

/** Itens no inventário que o herói pode usar. */
export const usableItems = (state: GameState, hero: Hero) => state.items.filter((i) => canUse(hero, i));
export { RECIPES };
