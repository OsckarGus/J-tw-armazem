import type { EquipItem, GameState, Hero, ItemQuality, Relic } from '../types';
import { addFeat } from './feats';
import { FORGE_UNLOCK_FLOOR, RECIPES, recipeById, type Recipe } from '../data/forge';
import { addLog } from './jarvis';
import { awayText } from './availability';
import { uid } from './rng';
import { QUALITIES, QUALITY_NAME, applyQuality, qualityFromStrikes, qualityRank, stripQuality, type StrikeResult } from './forgeQuality';

export const forgeUnlocked = (state: GameState) => state.tower.bestCleared >= FORGE_UNLOCK_FLOOR;

export function canAfford(state: GameState, r: Recipe): boolean {
  const c = state.currency;
  return c.ferro >= r.cost.ferro && c.cristal >= r.cost.cristal && c.gold >= r.cost.gold;
}

export const canUse = (hero: Hero, item: { classes?: string[] }) => !item.classes?.length || item.classes.includes(hero.heroClass);

/**
 * Encomenda um item: paga os materiais agora; o ferreiro trabalha na Forja até concluir.
 * A qualidade vem pronta do minigame (UI), como o `roll` da Síntese: aqui nada é sorteado.
 */
export function startForgeJob(state: GameState, recipeId: string, forHeroId: string | null = null, quality: ItemQuality = 'comum', now = Date.now()): GameState {
  const r = recipeById(recipeId);
  if (!r || state.forge.job || !forgeUnlocked(state) || !canAfford(state, r)) return state;
  const c = state.currency;
  const s: GameState = {
    ...state,
    currency: { ...c, ferro: c.ferro - r.cost.ferro, cristal: c.cristal - r.cost.cristal, gold: c.gold - r.cost.gold },
    forge: { ...state.forge, job: { recipeId, progress: 0, forHeroId, quality } },
  };
  const hasSmith = state.heroes.some((h) => h.alive && h.task?.building === 'forge');
  return addLog(s, `Encomenda na Forja: ${r.name} (${QUALITY_NAME[quality]}).${hasSmith ? '' : ' Designe um herói para a Forja para começar.'}`, 'info', now);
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

export function makeItem(r: Recipe, quality: ItemQuality = 'comum'): EquipItem {
  return { id: uid('it'), name: r.name, bonus: applyQuality(r.bonus, quality), style: r.style, slot: r.slot, classes: r.classes, quality, upgrades: 0 };
}

/** Chamado pela simulação com os minutos de trabalho do(s) ferreiro(s). */
export function advanceForge(state: GameState, work: number, now: number): GameState {
  const job = state.forge.job;
  if (!job || work <= 0) return state;
  const r = recipeById(job.recipeId);
  if (!r) return { ...state, forge: { ...state.forge, job: null } };
  const progress = job.progress + work;
  if (progress < r.work) return { ...state, forge: { ...state.forge, job: { ...job, progress } } };

  const item = makeItem(r, job.quality);
  let s: GameState = { ...state, forge: { job: null, crafted: state.forge.crafted + 1 }, items: [...state.items, item] };
  s = addLog(s, `A Forja terminou: ${r.name} (${QUALITY_NAME[item.quality!]})!`, 'success', now);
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
  const next = { ...hero, equipment: { ...hero.equipment, [item.slot]: item } };
  // trocar e recolocar o mesmo item não repete o feito
  const feat = { at: now, kind: 'lendaria' as const, text: `Recebeu ${item.name}, obra Lendária da Forja.` };
  const isNew = item.quality === 'lendaria' && !hero.feats.some((f) => f.kind === feat.kind && f.text === feat.text);
  const s = {
    ...state,
    items,
    heroes: state.heroes.map((h) => (h.id === heroId ? (isNew ? addFeat(next, feat) : next) : h)),
  };
  return addLog(s, `${hero.name} equipou ${item.name}.`, 'info', now);
}

export const MAX_UPGRADES = 3;

export const upgradeCost = (item: EquipItem) => {
  const n = item.upgrades ?? 0;
  return { ferro: 4 + 2 * n, cristal: 2 * n, gold: 300 * (n + 1) };
};

/** Itens forjados que existem: no inventário e nos heróis vivos. */
export function forgedItems(state: GameState): { item: EquipItem; hero: Hero | null }[] {
  return [
    ...state.heroes.filter((h) => h.alive).flatMap((hero) => [hero.equipment.weapon, hero.equipment.armor].filter((i) => i.id).map((item) => ({ item, hero }))),
    ...state.items.map((item) => ({ item, hero: null })),
  ];
}

/** Motivo pelo qual o item não pode ser aprimorado, ou null. */
export function upgradeError(state: GameState, itemId: string): string | null {
  const found = forgedItems(state).find((f) => f.item.id === itemId);
  if (!found) return 'Item não encontrado.';
  const { item, hero } = found;
  if (item.quality === 'lendaria') return 'Já é Lendária.';
  if ((item.upgrades ?? 0) >= MAX_UPGRADES) return `Limite de ${MAX_UPGRADES} aprimoramentos.`;
  const away = hero && awayText(state, hero);
  if (away) return away;
  const cost = upgradeCost(item);
  const c = state.currency;
  if (c.ferro < cost.ferro || c.cristal < cost.cristal || c.gold < cost.gold) return 'Faltam materiais.';
  return null;
}

/** Qualidade depois do aprimoramento: nunca piora e sobe no máximo um nível. */
export const upgradedQuality = (from: ItemQuality | undefined, rolled: ItemQuality): ItemQuality =>
  QUALITIES[Math.min(qualityRank(from) + 1, Math.max(qualityRank(from), qualityRank(rolled)))];

/** Reaquece um item forjado: paga, bate de novo e talvez suba a qualidade. */
export function upgradeItem(state: GameState, itemId: string, strikes: StrikeResult[], now = Date.now()): GameState {
  if (upgradeError(state, itemId)) return state;
  const old = forgedItems(state).find((f) => f.item.id === itemId)!.item;
  const from = old.quality ?? 'comum';
  const quality = upgradedQuality(from, qualityFromStrikes(strikes));
  const base = RECIPES.find((r) => r.name === old.name && r.slot === old.slot)?.bonus ?? stripQuality(old.bonus, from);
  const item: EquipItem = { ...old, quality, upgrades: (old.upgrades ?? 0) + 1, bonus: quality === from ? old.bonus : applyQuality(base, quality) };
  const cost = upgradeCost(old);
  const c = state.currency;
  const swap = (i: EquipItem) => (i.id === itemId ? item : i);
  const s: GameState = {
    ...state,
    currency: { ...c, ferro: c.ferro - cost.ferro, cristal: c.cristal - cost.cristal, gold: c.gold - cost.gold },
    items: state.items.map(swap),
    heroes: state.heroes.map((h) =>
      h.equipment.weapon.id === itemId || h.equipment.armor.id === itemId
        ? { ...h, equipment: { ...h.equipment, weapon: swap(h.equipment.weapon), armor: swap(h.equipment.armor) } }
        : h,
    ),
  };
  return quality === from
    ? addLog(s, `${item.name} voltou da fornalha sem melhorar: segue ${QUALITY_NAME[quality]}.`, 'warn', now)
    : addLog(s, `${item.name} aprimorada para ${QUALITY_NAME[quality]}!`, 'success', now);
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
