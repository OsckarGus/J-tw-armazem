import { RIVALRY, addRivalry } from './rivalry';
import type { EquipItem, GameState, Hero, ItemQuality, Relic } from '../types';
import { addFeat } from './feats';
import { FORGE_UNLOCK_FLOOR, RECIPES, recipeById, type Recipe } from '../data/forge';
import { addRewards, canSpend, spend } from './inventory';
import { addLog } from './jarvis';
import { awayText } from './availability';
import { itemName, validateWeaponName } from './mythic';
import { uid } from './rng';
import { craftMargin, craftMark, rareRefused } from './craft';
import { QUALITIES, QUALITY_NAME, STRIKES, applyCraft, applyQuality, qualityFromStrikes, qualityRank, stripQuality, type StrikeResult } from './forgeQuality';

export const forgeUnlocked = (state: GameState) => state.tower.bestCleared >= FORGE_UNLOCK_FLOOR;

/** Receita de onde a peça saiu (o nome da receita não muda nem no batismo). */
export const recipeOf = (item: EquipItem) => RECIPES.find((r) => r.name === item.name && r.slot === item.slot);

export const canAfford = (state: GameState, r: Recipe): boolean => canSpend(state, r.cost);

export const canUse = (hero: Hero, item: { classes?: string[] }) => !item.classes?.length || item.classes.includes(hero.heroClass);

/**
 * Encomenda um item: paga os materiais agora; o ferreiro trabalha na Oficina até concluir.
 * A qualidade vem pronta do minigame (UI), como o `roll` da Síntese: aqui nada é sorteado.
 */
export function startForgeJob(state: GameState, recipeId: string, forHeroId: string | null = null, quality: ItemQuality = 'comum', now = Date.now(), mythicName?: string, strikes?: StrikeResult[]): GameState {
  const r = recipeById(recipeId);
  if (rareRefused(state, r?.minCraft, strikes)) return state;
  // Mítica só nasce de uma Lendária (3 perfeitos) com 1 Minério Mítico e um nome válido
  const mythic = mythicName !== undefined;
  if (mythic ? quality !== 'lendaria' || !!validateWeaponName(mythicName) : quality === 'mitica') return state;
  const paid = r && !r.workshop && spend(state, mythic ? { ...r.cost, minerio_mitico: 1 } : r.cost);
  if (!paid || state.forge.job || !forgeUnlocked(state)) return state;
  const s: GameState = {
    ...paid,
    forge: { ...state.forge, job: { recipeId, progress: 0, forHeroId, quality: mythic ? 'mitica' : quality, ...craftMark(state, strikes), ...(mythic ? { customName: mythicName.trim() } : {}) } },
  };
  const hasSmith = state.heroes.some((h) => h.alive && h.task?.building === 'forge');
  return addLog(s, `Encomenda na Oficina: ${mythic ? `${mythicName.trim()}, ` : ''}${r.name} (${QUALITY_NAME[mythic ? 'mitica' : quality]}).${hasSmith ? '' : ' Ponha um herói na Oficina para começar.'}`, 'info', now);
}

/** Cancela devolvendo metade dos materiais (o resto se perdeu na fornalha). O Minério Mítico volta inteiro. */
export function cancelForgeJob(state: GameState): GameState {
  const job = state.forge.job;
  const r = job && recipeById(job.recipeId);
  if (!r) return state;
  const { gold, minerio_ferro, minerio_cristal } = r.cost;
  const half = { gold: Math.floor(gold / 2), items: { minerio_ferro: Math.floor(minerio_ferro / 2), minerio_cristal: Math.floor(minerio_cristal / 2), ...(job.quality === 'mitica' ? { minerio_mitico: 1 } : {}) } };
  return {
    ...addRewards(state, half),
    forge: { ...state.forge, job: null },
  };
}

export function makeItem(r: Recipe, quality: ItemQuality = 'comum', customName?: string, craft?: number): EquipItem {
  return { id: uid('it'), name: r.name, bonus: applyCraft(applyQuality(r.bonus, quality), craft), style: r.style, slot: r.slot, classes: r.classes, quality, upgrades: 0, ...(craft ? { craft } : {}), ...(customName ? { customName, victories: 0, passives: [] } : {}) };
}

/** Chamado pela simulação com os minutos de trabalho do(s) ferreiro(s). */
export function advanceForge(state: GameState, work: number, now: number): GameState {
  const job = state.forge.job;
  if (!job || work <= 0) return state;
  const r = recipeById(job.recipeId);
  if (!r) return { ...state, forge: { ...state.forge, job: null } };
  const progress = job.progress + work;
  if (progress < r.work) return { ...state, forge: { ...state.forge, job: { ...job, progress } } };

  const item = makeItem(r, job.quality, job.customName, job.craft);
  return deliverItem({ ...state, forge: { job: null, crafted: state.forge.crafted + 1 } }, item, job.forHeroId, 'Forja', now);
}

/** Peça pronta: vai para o inventário e, se o dono da encomenda puder usar, direto para as mãos dele. */
export function deliverItem(state: GameState, item: EquipItem, forHeroId: string | null, from: 'Forja' | 'Marcenaria', now: number): GameState {
  let s: GameState = { ...state, items: [...state.items, item] };
  s = addLog(s, `A ${from} terminou: ${itemName(item)} (${QUALITY_NAME[item.quality!]})!`, 'success', now);
  const target = s.heroes.find((h) => h.id === forHeroId && h.alive);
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
  if (old.id) items.push({ ...old, from: hero.id });
  const { from, ...worn } = item;
  const next = { ...hero, equipment: { ...hero.equipment, [item.slot]: worn } };
  // trocar e recolocar o mesmo item não repete o feito
  const feat = { at: now, kind: 'lendaria' as const, text: `Recebeu ${itemName(item)}, obra ${item.quality === 'mitica' ? 'Mítica' : 'Lendária'} da ${recipeOf(item)?.workshop ? 'Marcenaria' : 'Forja'}.` };
  const isNew = (item.quality === 'lendaria' || item.quality === 'mitica') && !hero.feats.some((f) => f.kind === feat.kind && f.text === feat.text);
  const s = {
    ...state,
    items,
    heroes: state.heroes.map((h) => (h.id === heroId ? (isNew ? addFeat(next, feat) : next) : h)),
  };
  return addLog(handDown(s, from, hero.id, now), `${hero.name} equipou ${itemName(item)}.`, 'info', now);
}

/** A peça que o Mestre tirou de um e deu a outro não é esquecida. */
const handDown = (s: GameState, from: string | undefined, to: string, now: number) => (from ? addRivalry(s, from, to, RIVALRY.gear, now) : s);

/** Guarda uma arma do baú como reserva, ou devolve a atual com null. */
export function setSpare(state: GameState, heroId: string, itemId: string | null, now = Date.now()): GameState {
  const hero = state.heroes.find((h) => h.id === heroId && h.alive);
  const item = itemId ? state.items.find((i) => i.id === itemId) : undefined;
  if (!hero || awayText(state, hero) || (itemId ? item?.slot !== 'weapon' || !canUse(hero, item) : !hero.spare)) return state;
  const { spare: old, ...bare } = hero;
  const items = state.items.filter((i) => i !== item);
  if (old) items.push({ ...old, from: hero.id });
  const { from, ...kept } = item ?? { name: '', bonus: {} } as EquipItem;
  const s = { ...state, items, heroes: state.heroes.map((h) => (h.id === heroId ? (item ? { ...bare, spare: kept } : bare) : h)) };
  return addLog(handDown(s, from, heroId, now), item ? `${hero.name} leva ${itemName(item)} como arma reserva.` : `${hero.name} deixou a arma reserva no baú.`, 'info', now);
}

export const MAX_UPGRADES = 3;

export const upgradeCost = (item: EquipItem) => {
  const n = item.upgrades ?? 0;
  return { minerio_ferro: 4 + 2 * n, minerio_cristal: 2 * n, gold: 300 * (n + 1) };
};

/** Itens forjados que existem: no inventário e nos heróis vivos. */
export function forgedItems(state: GameState): { item: EquipItem; hero: Hero | null }[] {
  return [
    ...state.heroes.filter((h) => h.alive).flatMap((hero) => [hero.equipment.weapon, hero.equipment.armor, ...(hero.spare ? [hero.spare] : [])].filter((i) => i.id).map((item) => ({ item, hero }))),
    ...state.items.map((item) => ({ item, hero: null })),
  ];
}

/** Motivo pelo qual o item não pode ser aprimorado, ou null. */
export function upgradeError(state: GameState, itemId: string): string | null {
  const found = forgedItems(state).find((f) => f.item.id === itemId);
  if (!found) return 'Item não encontrado.';
  const { item, hero } = found;
  if (item.quality === 'lendaria' || item.quality === 'mitica') return `Já é ${QUALITY_NAME[item.quality]}.`;
  if ((item.upgrades ?? 0) >= MAX_UPGRADES) return `Limite de ${MAX_UPGRADES} aprimoramentos.`;
  const away = hero && awayText(state, hero);
  if (away) return away;
  return canSpend(state, upgradeCost(item)) ? null : 'Faltam materiais.';
}

/** Qualidade depois do aprimoramento: nunca piora e sobe no máximo um nível. */
export const upgradedQuality = (from: ItemQuality | undefined, rolled: ItemQuality): ItemQuality =>
  QUALITIES[Math.min(qualityRank(from) + 1, Math.max(qualityRank(from), qualityRank(rolled)))];

/** Reaquece um item forjado: paga, bate de novo e talvez suba a qualidade. */
export function upgradeItem(state: GameState, itemId: string, strikes: StrikeResult[], now = Date.now()): GameState {
  if (upgradeError(state, itemId)) return state;
  const old = forgedItems(state).find((f) => f.item.id === itemId)!.item;
  const from = old.quality ?? 'comum';
  const quality = upgradedQuality(from, qualityFromStrikes(strikes, STRIKES, craftMargin(state)));
  const base = RECIPES.find((r) => r.name === old.name && r.slot === old.slot)?.bonus ?? stripQuality(old.bonus, from);
  // a peça guarda a melhor mão que já a trabalhou
  const craft = Math.max(old.craft ?? 0, craftMark(state, strikes).craft ?? 0);
  const item: EquipItem = { ...old, quality, upgrades: (old.upgrades ?? 0) + 1, ...(quality !== from && craft ? { craft } : {}), bonus: quality === from ? old.bonus : applyCraft(applyQuality(base, quality), craft) };
  const swap = (i: EquipItem) => (i.id === itemId ? item : i);
  const s: GameState = {
    ...spend(state, upgradeCost(old))!,
    items: state.items.map(swap),
    heroes: state.heroes.map((h) =>
      h.spare?.id === itemId ? { ...h, spare: item } : h.equipment.weapon.id === itemId || h.equipment.armor.id === itemId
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
