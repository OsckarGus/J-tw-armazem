import { BLESSING_COST } from '../gemShop';
import type { IconName } from '../../render/icons';
import { awardMarks } from '../personalSkill';
import { withTitleGold } from '../titles';
import type { GameState, Gift, GiftItem, Hero, Operation, OperationReport, OperationSnapshot } from '../../types';
import { DIFFICULTIES } from '../../data/difficulty';
import { operationById, operationPlace, type OperationBlock, type OperationTemplate } from '../../data/operations';
import { ITEMS } from '../../data/items';
import { finishHomecoming, homeError, homeOutcome } from '../homecoming';
import { awayText, heldReason } from '../availability';
import { killHeroes } from '../death';
import { addFeat, addScar } from '../feats';
import { effectiveStats, gainHeroXp } from '../heroes';
import { addLog } from '../jarvis';
import { clamp, hashString, mulberry32, pick, randRange, type Rng } from '../rng';
import { chapterIndexOf } from '../towerLore';
import { COMBAT_TEXT, ELITE_TEXT, FIND_TEXT, REST_TEXT, TRAVEL_TEXT } from './texts';
import { SANITY, affectSanity, wounded } from '../sanity';
import { addRewards, bagText, itemCount, scaleRewards, spend } from '../inventory';

export const MAX_ACTIVE_OPERATIONS = 2;
export const OPERATION_MIN_ENERGY = 50;
export const OPERATION_ENERGY_COST = 40;
export const MAX_GIFTS = 5;
/** Ração cura todos de pé; Poção, só o alvo. */
export const RATION_HEAL = 0.35;
export const POTION_HEAL = 0.6;
/** Pergaminho: dano recebido × 0,6 nos 4 blocos seguintes (1 h). Dois ao mesmo tempo não somam. */
export const SCROLL_GUARD = 0.6;
export const SCROLL_BLOCKS = 4;
/** Duelo contra a dupla de elite: fere mais e demora mais. */
export const ELITE_DAMAGE = 1.6;
export const MAX_REPORTS = 20;
/** Abaixo disso o herói está ferido (e volta marcado). */
export const WOUNDED_AT = 0.3;
export const BLOCK_MS = 15 * 60_000;
/** Quanto dura a luta (ou o achado) dentro do bloco; depois vem o desfecho e a marcha segue. */
export const ACTION_MS = 6 * 60_000;
export const ELITE_MS = 12 * 60_000;
export const actionMs = (kind: string) => (kind === 'elite' ? ELITE_MS : ACTION_MS);

export type OpEventKind = 'viagem' | 'acampamento' | 'combate' | 'elite' | 'ferido' | 'descoberta' | 'suprimento' | 'queda' | 'retorno';
export interface OpEvent {
  at: number;
  kind: OpEventKind;
  heroId?: string;
  /** Presente entregue (a Ração fica sem marca, como os suprimentos da V5). */
  item?: GiftItem;
  text: string;
  /** Vida de cada herói depois do evento, em fração (0 a 1). */
  hp: Record<string, number>;
}

// ---------------------------------------------------------------- montagem e início

export function snapshotOf(h: Hero): OperationSnapshot {
  return { heroId: h.id, name: h.name, ...effectiveStats(h) };
}

/** Operação pronta para rodar, sem alterar o estado (a tela usa para estimar a chance). */
export function draftOperation(state: GameState, templateId: string, heroIds: string[], now: number): Operation | null {
  const t = operationById(templateId);
  const heroes = heroIds.map((id) => state.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  if (!t || !heroes.length) return null;
  return {
    id: `op${now.toString(36)}_${t.id}`,
    templateId: t.id,
    heroIds: heroes.map((h) => h.id),
    startedAt: now,
    endsAt: now + t.hours * 3600_000,
    seed: (now ^ hashString(`${t.id}:${heroIds.join()}`)) >>> 0,
    difficulty: state.settings.difficulty,
    chapter: chapterIndexOf(Math.min(50, state.tower.unlocked)),
    snapshot: heroes.map(snapshotOf),
    gifts: [],
    ...(t.home ? { homeHeroId: heroes[0].id } : {}),
  };
}

/** Motivo pelo qual este herói não pode partir, ou null. */
export function heroOperationError(state: GameState, hero: Hero): string | null {
  if (!hero.alive) return `${hero.name} não está vivo.`;
  const away = awayText(state, hero);
  if (away) return away;
  const held = heldReason(state, hero);
  if (held) return `${hero.name}: ${held}.`;
  if (wounded(hero)) return `${hero.name} se recupera de uma Ferida Grave.`;
  if (hero.task) return `${hero.name} está ocupado com uma tarefa.`;
  if (hero.energy < OPERATION_MIN_ENERGY) return `${hero.name} precisa de energia ≥ ${OPERATION_MIN_ENERGY}.`;
  return null;
}

/** As Fendas do Sistema não ocupam vaga. */
export const openOperations = (state: GameState) => state.operations.active.filter((o) => !o.forced).length;

/** Motivo pelo qual a operação não pode começar, ou null. */
export function operationError(state: GameState, templateId: string, heroIds: string[], now = Date.now()): string | null {
  const t = operationById(templateId);
  if (!t) return 'Operação desconhecida.';
  if (t.forced) return 'Só o Sistema abre uma Fenda.';
  if (openOperations(state) >= MAX_ACTIVE_OPERATIONS) return `No máximo ${MAX_ACTIVE_OPERATIONS} operações ao mesmo tempo.`;
  if (new Set(heroIds).size !== heroIds.length) return 'Herói repetido.';
  if (heroIds.length < t.minHeroes || heroIds.length > t.maxHeroes) {
    return t.solo ? 'A Provação é para exatamente 1 herói.' : `Escolha de ${t.minHeroes} a ${t.maxHeroes} heróis.`;
  }
  for (const id of heroIds) {
    const h = state.heroes.find((x) => x.id === id);
    if (!h) return 'Herói não encontrado.';
    const e = heroOperationError(state, h);
    if (e) return e;
  }
  if (t.home) {
    const h = state.heroes.find((x) => x.id === heroIds[0])!;
    return h.homeWorld === t.home ? homeError(h, now) : 'Este não é o mundo natal de quem lidera a missão.';
  }
  return null;
}

/** Parte sem volta: não existe ação de cancelar nem de recuar. */
export function startOperation(state: GameState, templateId: string, heroIds: string[], now = Date.now()): GameState {
  if (operationError(state, templateId, heroIds, now)) return state;
  const op = draftOperation(state, templateId, heroIds, now)!;
  const t = operationById(templateId)!;
  const s: GameState = {
    ...state,
    heroes: state.heroes.map((h) => (heroIds.includes(h.id) ? { ...h, energy: clamp(h.energy - OPERATION_ENERGY_COST, 0, 100) } : h)),
    operations: { ...state.operations, active: [...state.operations.active, op] },
  };
  return addLog(s, `${t.name} iniciada (${t.hours} h): ${op.snapshot.map((x) => x.name).join(', ')}. Não há como chamar de volta.`, 'warn', now);
}

// ---------------------------------------------------------------- linha do tempo

function drawBlock(rng: Rng, w: OperationTemplate['weights']): OperationBlock {
  const kinds = Object.keys(w) as OperationBlock[];
  let r = rng() * kinds.reduce((s, k) => s + w[k]!, 0);
  for (const k of kinds) if ((r -= w[k]!) < 0) return k;
  return 'viagem';
}

/** Dano (em pontos) de um combate em cada herói de pé, como no motor: ameaça × 50/(50+DEF) × variação. */
function combatDamage(op: Operation, t: OperationTemplate, alive: OperationSnapshot[], rng: Rng): Record<string, number> {
  const d = DIFFICULTIES[op.difficulty];
  // grupo forte encerra a luta antes de apanhar muito
  const force = alive.reduce((s, h) => s + Math.max(h.atk, h.int), 0);
  const length = clamp((t.power * d.hp * 2.2) / force, 0.35, 2.4);
  const out: Record<string, number> = {};
  for (const h of alive) {
    const dodge = 1 - 0.45 * (h.agi / (h.agi + 60));
    out[h.heroId] = t.power * d.atk * length * (50 / (50 + h.def)) * dodge * randRange(rng, 0.55, 1.45);
  }
  return out;
}

/**
 * Tudo o que aconteceu na operação até `until`. Pura: cada bloco de 15 min tem semente própria,
 * então pedir um `until` maior só acrescenta eventos ao fim (a Transmissão ao Vivo depende disso).
 *
 * Num combate, quem levou dano fatal fica no chão com 1% de vida e só morre no desfecho, 6 min depois:
 * uma Ração ou Poção enviada nesse intervalo o salva.
 */
export function operationTimeline(op: Operation, until: number): OpEvent[] {
  const base = operationById(op.templateId);
  if (!base) return [];
  const t = op.power === undefined ? base : { ...base, power: op.power };
  const hp: Record<string, number> = Object.fromEntries(op.snapshot.map((h) => [h.heroId, 1]));
  const nameOf = (id: string) => op.snapshot.find((h) => h.heroId === id)?.name ?? '?';
  const alive = () => op.snapshot.filter((h) => hp[h.heroId] > 0);
  const events: OpEvent[] = [];
  const end = Math.min(until, op.endsAt);
  const push = (at: number, kind: OpEventKind, text: string, heroId?: string, item?: GiftItem) => events.push({ at, kind, text, heroId, hp: { ...hp }, ...(item ? { item } : {}) });
  const heal = (id: string, k: number) => (hp[id] = Math.min(1, hp[id] + k));

  const gifts = [...op.gifts].sort((a, b) => a.at - b.at);
  let next = 0;
  let guardUntil = -Infinity;
  /** Entrega os presentes que chegaram antes de `at`. */
  const deliver = (at: number) => {
    for (; next < gifts.length && gifts[next].at < at; next++) {
      const g = gifts[next];
      const up = alive();
      if (!up.length || g.at > end) continue;
      if (g.item === 'elixir_sanidade') {
        const calm = up.find((h) => h.heroId === g.targetId);
        if (calm) push(g.at, 'suprimento', `Um frasco violeta desce até ${calm.name}, que respira fundo (+${SANITY.elixir} de sanidade).`, calm.heroId, g.item);
        continue;
      }
      if (g.item === 'pergaminho') {
        guardUntil = g.at + SCROLL_BLOCKS * BLOCK_MS;
        push(g.at, 'suprimento', 'Um pergaminho se abre no ar e cobre o grupo com um escudo azul (−40% de dano por 1 hora).', undefined, g.item);
      } else if (g.item === 'pocao' || g.item === 'bencao_mestre') {
        const target = up.find((h) => h.heroId === g.targetId);
        if (!target) continue;
        const bless = g.item === 'bencao_mestre';
        heal(target.heroId, bless ? 1 : POTION_HEAL);
        push(g.at, 'suprimento', bless ? `Uma luz dourada cobre ${target.name}: a Bênção do Mestre fecha todas as feridas.` : `Um frasco vermelho desce até ${target.name} (+60% de vida).`, target.heroId, g.item);
      } else {
        for (const h of up) heal(h.heroId, RATION_HEAL);
        push(g.at, 'suprimento', 'Um caixote do Mestre caiu do céu: curativos e comida quente (+35% de vida).');
      }
    }
  };

  const blocks = Math.round((op.endsAt - op.startedAt) / BLOCK_MS);
  for (let i = 0; i < blocks; i++) {
    const at = op.startedAt + i * BLOCK_MS;
    deliver(at);
    const up = alive();
    if (at > end || !up.length) break;
    const rng = mulberry32((op.seed + Math.imul(i + 1, 0x9e3779b1)) >>> 0);
    const kind = i === 0 ? 'viagem' : t.weights.elite && i === Math.floor(blocks * 0.75) ? 'elite' : drawBlock(rng, t.weights);
    const who = pick(rng, up).name;
    if (kind === 'viagem') {
      push(at, kind, i === 0 ? `${up.length > 1 ? 'O grupo' : who} deixou a ilha. Missão: ${t.name}.` : pick(rng, TRAVEL_TEXT[t.biome])(who));
      continue;
    }
    if (kind === 'acampamento') {
      for (const h of up) heal(h.heroId, 0.07);
      push(at, kind, pick(rng, REST_TEXT)(who));
      continue;
    }
    if (kind === 'descoberta') {
      push(at, kind, pick(rng, FIND_TEXT[t.biome])(who));
      continue;
    }
    const wasHurt = new Set(up.filter((h) => hp[h.heroId] < WOUNDED_AT).map((h) => h.heroId));
    const dmg = combatDamage(op, t, up, rng);
    const k = (kind === 'elite' ? ELITE_DAMAGE : 1) * (at <= guardUntil ? SCROLL_GUARD : 1);
    const down: string[] = [];
    for (const h of up) {
      const left = hp[h.heroId] - (dmg[h.heroId] * k) / h.hp;
      if (left <= 0) down.push(h.heroId);
      hp[h.heroId] = Math.max(0.01, left);
    }
    push(at, kind, pick(rng, kind === 'elite' ? ELITE_TEXT : COMBAT_TEXT[t.biome])(who));
    const done = at + actionMs(kind);
    deliver(done);
    if (done > end) break;
    for (const id of down) {
      if (hp[id] > 0.01) continue; // o presente chegou a tempo
      hp[id] = 0;
      push(done, 'queda', `${nameOf(id)} não se levantou mais.`, id);
    }
    for (const h of up) {
      const id = h.heroId;
      if (hp[id] > 0 && hp[id] < WOUNDED_AT && !wasHurt.has(id)) push(done, 'ferido', `${h.name} está gravemente ferido, mas segue andando.`, id);
    }
  }
  deliver(end + 1);
  if (until >= op.endsAt && alive().length) push(op.endsAt, 'retorno', alive().length > 1 ? 'O grupo avista a ilha. Missão cumprida.' : `${alive()[0].name} avista a ilha. Missão cumprida.`);
  return events;
}

/** Vida de cada herói no instante `at`. */
export function operationHp(op: Operation, at: number): Record<string, number> {
  const ev = operationTimeline(op, at);
  return ev.length ? ev[ev.length - 1].hp : Object.fromEntries(op.heroIds.map((id) => [id, 1]));
}

// ---------------------------------------------------------------- previsão

/** Poder do grupo, na mesma régua de `recommendedPower`. */
export function operationPower(snapshot: OperationSnapshot[]): number {
  const p = snapshot.map((h) => Math.sqrt(((h.hp * (50 + h.def)) / 50) * Math.max(h.atk, h.int)));
  const mean = p.reduce((a, b) => a + b, 0) / Math.max(1, p.length);
  return Math.round((mean * Math.pow(p.length, 0.35)) / 4);
}

/** Quanto cada dificuldade pede a mais de poder. */
export const OPERATION_RISK = { normal: 1, pesadelo: 1.3, inferno: 1.7 };

/** Poder que costuma trazer todos de volta: ameaça base, mais o desgaste das horas e a dificuldade. */
export function recommendedPower(t: OperationTemplate, difficulty: Operation['difficulty']): number {
  return Math.round(t.power * { 1: 1, 2: 1, 4: 1.2, 8: 1.45, 12: 1.5 }[t.hours] * OPERATION_RISK[difficulty] * (t.weights.elite ? 1.2 : 1));
}

/** Chance (0 a 1) de todos voltarem vivos: roda a linha do tempo real com 10 sementes, como a previsão da Torre. */
export function successChance(op: Operation): number {
  let ok = 0;
  for (let s = 1; s <= 10; s++) {
    const hp = operationHp({ ...op, seed: s * 9973 }, op.endsAt);
    if (op.heroIds.every((id) => hp[id] > 0)) ok++;
  }
  return ok / 10;
}

// ---------------------------------------------------------------- presentes

/** Nome, ícone e se vai para um herói só. */
export const GIFT_LOOK: Record<GiftItem, { name: string; icon: IconName; color: string; single: boolean }> = {
  racao: { ...ITEMS.racao, single: false },
  pocao: { ...ITEMS.pocao, single: true },
  pergaminho: { ...ITEMS.pergaminho, single: false },
  elixir_sanidade: { ...ITEMS.elixir_sanidade, single: true },
  bencao_mestre: { name: 'Bênção do Mestre', icon: 'spark', color: '#fde68a', single: true },
};

/** Motivo pelo qual o presente não pode ser enviado, ou null. */
export function giftError(state: GameState, opId: string, item: GiftItem, targetId: string | null, now: number): string | null {
  const op = state.operations.active.find((o) => o.id === opId);
  if (!op || now < op.startedAt || now >= op.endsAt) return 'A operação não está em andamento.';
  if (op.gifts.length >= MAX_GIFTS) return `Limite de ${MAX_GIFTS} presentes por operação.`;
  if (item === 'bencao_mestre') {
    if (state.currency.gems < BLESSING_COST) return `Faltam Gemas (${BLESSING_COST}).`;
  } else if (itemCount(state, item) < 1) return `Falta ${ITEMS[item].name} no inventário.`;
  const hp = operationHp(op, now);
  const up = op.heroIds.filter((id) => hp[id] > 0);
  if (!up.length) return 'Não há mais ninguém para receber.';
  if (item === 'pergaminho') return null;
  if (item === 'elixir_sanidade') {
    const sane = (id: string) => (state.heroes.find((h) => h.id === id)?.sanity ?? 100) >= 100;
    if (up.every(sane)) return 'Todos estão com a mente em paz.';
    return targetId && up.includes(targetId) && !sane(targetId) ? null : 'Escolha um herói abalado.';
  }
  if (up.every((id) => hp[id] >= 1)) return 'Ninguém está ferido agora.';
  if ((item === 'pocao' || item === 'bencao_mestre') && !(targetId && up.includes(targetId) && hp[targetId] < 1)) return 'Escolha um herói ferido.';
  return null;
}

/** Envia 1 item do inventário, ou a Bênção paga em Gemas, para a operação. */
export function sendGift(state: GameState, opId: string, item: GiftItem, targetId: string | null = null, now = Date.now()): GameState {
  if (giftError(state, opId, item, targetId, now)) return state;
  const gift: Gift = { at: now, item, targetId: GIFT_LOOK[item].single ? targetId : null };
  let s: GameState = {
    ...spend(state, item === 'bencao_mestre' ? { gems: BLESSING_COST } : { [item]: 1 })!,
    operations: { ...state.operations, active: state.operations.active.map((o) => (o.id === opId ? { ...o, gifts: [...o.gifts, gift] } : o)) },
  };
  if (item === 'elixir_sanidade') s = affectSanity(s, targetId!, SANITY.elixir, now);
  return addLog(s, `${GIFT_LOOK[item].name}: presente enviado para a operação.`, 'success', now);
}

// ---------------------------------------------------------------- desfecho

function resolveOne(state: GameState, op: Operation): GameState {
  const active = state.operations.active.filter((o) => o.id !== op.id);
  const t = operationById(op.templateId);
  if (!t) return { ...state, operations: { ...state.operations, active } };
  const at = op.endsAt;
  const hp = operationHp(op, at);
  const deadIds = op.heroIds.filter((id) => !(hp[id] > 0));
  const survivorIds = op.heroIds.filter((id) => hp[id] > 0);
  const woundedIds = survivorIds.filter((id) => hp[id] < WOUNDED_AT);
  const k = (survivorIds.length / op.heroIds.length) * DIFFICULTIES[op.difficulty].reward;
  const r = withTitleGold(state, scaleRewards(t.rewards, k));
  let s: GameState = state;
  const heroes = state.heroes.map((h) => {
    if (!survivorIds.includes(h.id)) return h;
    const g = gainHeroXp({ ...h, energy: 20 }, r.xp);
    if (g.levels) s = addLog(s, `${h.name} subiu para o nível ${g.hero.level} em ${t.name}!`, 'success', at);
    const done = addFeat(g.hero, { at, kind: 'operacao', text: `Voltou de ${operationPlace(t)}.` });
    return woundedIds.includes(h.id) ? addScar(done, operationPlace(t), at) : done;
  });
  const home = op.homeHeroId ? { heroId: op.homeHeroId, outcome: homeOutcome(op.homeHeroId, survivorIds, op.heroIds) } : undefined;
  const report: OperationReport = { id: op.id, templateId: op.templateId, at, survivorIds, deadIds, woundedIds, rewards: r, ...(home ? { home } : {}), seen: false };
  s = {
    ...addRewards(s, r),
    heroes,
    operations: { active, reports: [...state.operations.reports, report].slice(-MAX_REPORTS) },
  };
  s = killHeroes(s, deadIds, { floor: Math.min(50, state.tower.unlocked), name: operationPlace(t), witnessIds: survivorIds }, at);
  if (op.forced) s = awardMarks(s, survivorIds, 'voltou de uma Fenda', at);
  if (home) s = finishHomecoming(s, home, at);
  return survivorIds.length
    ? addLog(s, `${t.name} concluída: ${survivorIds.length} de ${op.heroIds.length} ${survivorIds.length > 1 ? 'voltaram' : 'voltou'}. +${r.gold} Ouro, ${bagText(r.items)}, +${r.xp} XP.`, 'success', at)
    : addLog(s, `${t.name} terminou em silêncio. Ninguém voltou.`, 'danger', at);
}

/** Encerra as operações cujo tempo acabou (relógio do mundo e abertura do jogo). Cada uma paga uma vez só. */
export function resolveOperations(state: GameState, now = Date.now()): GameState {
  const due = state.operations.active.filter((o) => o.endsAt <= now).sort((a, b) => a.endsAt - b.endsAt);
  return due.reduce(resolveOne, state);
}

export function markReportSeen(state: GameState, id: string): GameState {
  return { ...state, operations: { ...state.operations, reports: state.operations.reports.map((r) => (r.id === id ? { ...r, seen: true } : r)) } };
}
