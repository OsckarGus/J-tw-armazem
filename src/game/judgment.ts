import { nounFor, nounOf, sexOf } from './sex';
import type { Crime, GameState, Hero, Trial, Verdict } from '../types';
import { onIsland } from './availability';
import { addChronicle } from './chronicle';
import { leaveIsland, returnGear, vacatePosts } from './departure';
import { addItems, bagText, itemCount, spend, type ItemBag } from './inventory';
import { addLog } from './jarvis';
import { addFaith } from './lobby';
import { LOYALTY, addLoyalty, loyaltyOf, withLoyalty } from './loyalty';
import { dayKey } from './missions';
import { hashString, mulberry32, type Rng } from './rng';
import { affectSanity } from './sanity';

const DAY = 24 * 3600_000;
export const TRIAL = {
  spyChance: 0.03, spyDays: 3, spyRoll: 0.35,
  lowLoyalty: 25, lowRoll: 0.1,
  /** Um julgamento a cada sete dias; sem veredito em 48 h, o culpado foge. */
  everyMs: 7 * DAY, fleeMs: 2 * DAY, laborMs: 3 * DAY,
  pardonReturn: 0.5,
};
export const VERDICT_FAITH = { demote: 3, banishSpy: 5, banish: -5, executeSpy: 8, execute: -10 };
export const EXECUTION_SANITY = -15;
export const EXECUTION_PLACE = 'Julgamento do Mestre';

const LOBBIES = ['Vale Rubro', 'Farol Cinza', 'Coroa de Sal', 'Ninho do Corvo', 'Porto Silente', 'Sino Partido', 'Casa do Lobo', 'Maré Negra', 'Torre Inversa', 'Jardim de Ferro'];

/** Nome do Lobby a que um recém-invocado serve em segredo, ou undefined. Só vale para invocações novas. */
export function spyOf(heroId: string): string | undefined {
  const rng = mulberry32(hashString(`${heroId}|espiao`));
  return rng() < TRIAL.spyChance ? LOBBIES[Math.floor(rng() * LOBBIES.length)] : undefined;
}

// ---------------------------------------------------------------- abertura

/** Quem pode ser pego hoje, com a chance de cada um. */
export function suspects(state: GameState, now: number): { hero: Hero; chance: number }[] {
  const home = onIsland(state);
  if (state.heroes.filter((h) => h.alive).length < 2) return [];
  return home
    .map((hero) => ({ hero, chance: hero.spy && now - hero.createdAt >= TRIAL.spyDays * DAY ? TRIAL.spyRoll : loyaltyOf(hero) < TRIAL.lowLoyalty ? TRIAL.lowRoll : 0 }))
    .filter((x) => x.chance > 0)
    .sort((a, b) => a.hero.id.localeCompare(b.hero.id));
}

/** O que some da despensa e quanto disso dá para recuperar. */
function takeFor(state: GameState, crime: Crime, rng: Rng): { taken: ItemBag; stolen: ItemBag } | null {
  if (crime === 'loot') {
    const taken: ItemBag = {};
    for (const [id, n] of Object.entries(state.lobby.lastLoot ?? {}) as [keyof ItemBag, number][]) {
      const q = Math.min(Math.ceil(n / 2), itemCount(state, id));
      if (q > 0) taken[id] = q;
    }
    return Object.keys(taken).length ? { taken, stolen: taken } : null;
  }
  const stock = (['racao', 'minerio_ferro'] as const).filter((id) => itemCount(state, id) > 0);
  if (!stock.length) return null;
  const id = stock[Math.floor(rng() * stock.length)];
  const n = Math.ceil(itemCount(state, id) * 0.3);
  return { taken: { [id]: n }, stolen: { [id]: Math.ceil(n / 2) } };
}

/** Queda de Fé e de Sanidade por um assassinato, antes de qualquer veredito. */
export const MURDER = { faith: -10, sanity: -15 };
const isAssault = (c: Crime) => c === 'agressao' || c === 'assassinato';

/** Agressão numa luta: o agressor que voltou vivo responde ao Mestre. Se já há um caso aberto, este espera. */
export function openAggression(state: GameState, from: string, victim: string, died: boolean, witnessIds: string[], now: number): GameState {
  const name = (id: string) => state.heroes.find((h) => h.id === id)?.name ?? '?';
  let s = state;
  if (died) {
    s = addLog(addFaith(s, MURDER.faith), `${name(victim)} morreu depois de ser ${nounFor(sexOf(victim), 'atacado')} por ${name(from)}. O Lobby inteiro soube.`, 'danger', now);
    for (const id of witnessIds) if (id !== from) s = affectSanity(s, id, MURDER.sanity, now);
  }
  if (!s.heroes.find((h) => h.id === from)?.alive) return s;
  const trial: Trial = { heroId: from, crime: died ? 'assassinato' : 'agressao', at: now, taken: {}, stolen: {}, victim };
  if (s.lobby.trial) return { ...s, lobby: { ...s.lobby, docket: [...(s.lobby.docket ?? []), trial] } };
  return callTrial(s, trial, now);
}

function callTrial(state: GameState, trial: Trial, now: number): GameState {
  const h = state.heroes.find((x) => x.id === trial.heroId)!;
  const s = { ...state, heroes: state.heroes.map((x) => (x.id === h.id ? { ...x, task: null } : x)), lobby: { ...state.lobby, trial: { ...trial, at: now } } };
  return addLog(s, `${h.name} atacou um companheiro na luta e espera o seu veredito. Sem decisão em 48 h, a fuga é certa.`, 'danger', now);
}

/** Sorteio do dia: o mesmo dia e o mesmo Lobby dão sempre o mesmo resultado. */
function openTrial(state: GameState, now: number): GameState {
  const last = state.lobby.judgments.at(-1);
  if (last && now - last.openedAt < TRIAL.everyMs) return state;
  const rng = mulberry32(hashString(`${dayKey(now)}|julgamento|${state.createdAt}`));
  const guilty = suspects(state, now).find((x) => rng() < x.chance)?.hero;
  if (!guilty) return state;
  const order: Crime[] = rng() < 0.5 ? ['loot', 'sabotagem'] : ['sabotagem', 'loot'];
  for (const crime of order) {
    const take = takeFor(state, crime, rng);
    if (!take) continue;
    const trial: Trial = { heroId: guilty.id, crime, at: now, ...take };
    const s: GameState = {
      ...spend(state, take.taken)!,
      heroes: state.heroes.map((h) => (h.id === guilty.id ? { ...h, task: null } : h)),
    };
    return addLog({ ...s, lobby: { ...s.lobby, trial } }, `Traição no Lobby! ${guilty.name} foi ${nounOf(guilty, 'pego')} e espera o seu veredito. Sem decisão em 48 h, a fuga é certa.`, 'danger', now);
  }
  return state;
}

/** "9 Ração, 2 Minério de Ferro", sem o sinal das recompensas. */
export const listItems = (bag: ItemBag) => bagText(bag).replace(/\+/g, '') || 'nada';

/** Provas apresentadas no diálogo. */
export function evidence(state: GameState, t: Trial): string[] {
  const h = state.heroes.find((x) => x.id === t.heroId);
  if (isAssault(t.crime)) {
    const victim = state.heroes.find((x) => x.id === t.victim)?.name ?? 'um companheiro';
    return [
      `Desarmado no meio da luta, ${h?.name ?? '?'} deixou os monstros de lado e avançou sobre ${victim} para tomar a arma.`,
      t.crime === 'assassinato' ? `${victim} não voltou. O nome já está no Memorial.` : `${victim} sobreviveu e confirma tudo.`,
      ...(h?.spy ? [`Uma carta cifrada entrega o resto: é espião do Lobby ${h.spy}.`] : []),
    ];
  }
  return [
    t.crime === 'loot'
      ? `A conta do último prêmio da Torre não fecha. Sob a cama de ${h?.name ?? '?'} havia ${listItems(t.taken)}.`
      : `Alguém entrou na despensa à noite. ${listItems(t.taken)}: metade se perdeu, e o rastro leva a ${h?.name ?? '?'}.`,
    ...(h?.spy ? [`Uma carta cifrada entrega o resto: é espião do Lobby ${h.spy}.`] : []),
    ...(h && loyaltyOf(h) < TRIAL.lowLoyalty ? ['Não nega nada. Diz que foi o Lobby quem virou as costas primeiro.'] : []),
  ];
}

// ---------------------------------------------------------------- desfecho

/** Arquiva o caso no histórico e nas Crônicas. */
function close(state: GameState, t: Trial, hero: Hero, verdict: Verdict | 'fuga', text: string, now: number): GameState {
  const { trial: _, ...lobby } = state.lobby;
  const entry = { openedAt: t.at, at: now, heroId: hero.id, heroName: hero.name, crime: t.crime, verdict, ...(hero.spy ? { spy: hero.spy } : {}) };
  const s = { ...state, lobby: { ...lobby, judgments: [...state.lobby.judgments, entry] } };
  return addChronicle(s, verdict === 'fuga' ? 'fuga' : 'julgamento', text, now);
}

export function judge(state: GameState, verdict: Verdict, now = Date.now()): GameState {
  const t = state.lobby.trial;
  const h = t && state.heroes.find((x) => x.id === t.heroId && x.alive);
  if (!t || !h) return state;
  const back: ItemBag = verdict === 'perdoar'
    ? Object.fromEntries(Object.entries(t.stolen).map(([id, n]) => [id, Math.ceil(n * TRIAL.pardonReturn)]))
    : t.stolen;
  let s = addItems(state, back);
  const set = (next: Hero) => (s = { ...s, heroes: s.heroes.map((x) => (x.id === h.id ? next : x)) });
  const who = h.spy ? `${h.name}, espião do Lobby ${h.spy},` : h.name;
  const crime = CRIME_TEXT[t.crime];
  let text = '';
  if (verdict === 'perdoar') {
    set(withLoyalty(h, LOYALTY.pardon));
    text = `${who} ${crime} e recebeu o perdão do Mestre.`;
  } else if (verdict === 'rebaixar') {
    set({ ...withLoyalty(h, LOYALTY.demoted), laborUntil: now + TRIAL.laborMs });
    s = addFaith(vacatePosts(s, h.id), VERDICT_FAITH.demote);
    text = `${who} ${crime} e cumpriu três dias de Trabalhos Pesados.`;
  } else if (verdict === 'banir') {
    s = addFaith(leaveIsland(s, h.id), h.spy ? VERDICT_FAITH.banishSpy : VERDICT_FAITH.banish);
    text = `${who} ${crime} e foi banido do Lobby.`;
  } else {
    s = execute(s, h, now);
    text = `${who} ${crime} e foi executado por ordem do Mestre.`;
  }
  s = close(s, t, h, verdict, text, now);
  return addLog(s, `Veredito: ${text}${isAssault(t.crime) ? '' : ` Recuperado: ${listItems(back)}.`}`, verdict === 'executar' ? 'danger' : 'warn', now);
}

const CRIME_TEXT: Record<Crime, string> = { loot: 'escondeu parte do prêmio da Torre', sabotagem: 'sabotou a despensa', agressao: 'atacou um companheiro na luta', assassinato: 'levou um companheiro à morte' };

/** Vai ao Memorial sem deixar Relíquia, e o Lobby inteiro sente se não era espião. */
function execute(state: GameState, h: Hero, now: number): GameState {
  const floor = Math.max(1, state.tower.unlocked);
  let s = vacatePosts(returnGear(state, h), h.id);
  s = {
    ...s,
    heroes: s.heroes.map((x) => (x.id === h.id ? { ...x, spare: undefined, alive: false, diedAt: now, task: null, energy: 0, equipment: { weapon: bare(x.equipment.weapon), armor: bare(x.equipment.armor), relic: null } } : x)),
    memorial: [...s.memorial, { heroId: h.id, name: h.name, level: h.level, rarity: h.rarity, heroClass: h.heroClass, appearance: h.appearance, traits: h.traits, floor, diedAt: now, place: EXECUTION_PLACE }],
  };
  if (h.spy) return addFaith(s, VERDICT_FAITH.executeSpy);
  const ids = s.heroes.filter((x) => x.alive).map((x) => x.id);
  s = addLoyalty(addFaith(s, VERDICT_FAITH.execute), ids, LOYALTY.executed);
  return ids.reduce((acc, id) => affectSanity(acc, id, EXECUTION_SANITY, now), s);
}
/** O item forjado voltou para a mochila: no retrato do Memorial fica só o nome. */
const bare = (i: Hero['equipment']['weapon']) => (i.id ? { name: i.name, bonus: {}, style: i.style } : i);

function flee(state: GameState, t: Trial, now: number): GameState {
  const h = state.heroes.find((x) => x.id === t.heroId);
  if (!h) return { ...state, lobby: { ...state.lobby, trial: undefined } };
  const s = close(leaveIsland(state, h.id), t, h, 'fuga', `${h.name} ${CRIME_TEXT[t.crime]} e fugiu antes do veredito${h.spy ? `, de volta ao Lobby ${h.spy}` : ''}.`, now);
  return addLog(s, `${h.name} fugiu antes do veredito${isAssault(t.crime) ? '' : ` e levou ${listItems(t.stolen)}`}.`, 'danger', now);
}

/** Relógio do tribunal: fim da pena, fuga depois de 48 h e o sorteio do dia. */
export function judgmentTick(state: GameState, now: number): GameState {
  let s = state;
  if (s.heroes.some((h) => h.laborUntil && h.laborUntil <= now)) {
    for (const h of s.heroes) if (h.laborUntil && h.laborUntil <= now) s = addLog(s, `${h.name} cumpriu a pena de Trabalhos Pesados.`, 'info', now);
    s = { ...s, heroes: s.heroes.map(({ laborUntil, ...h }) => (laborUntil && laborUntil > now ? { ...h, laborUntil } : h)) };
  }
  const t = s.lobby.trial;
  if (t) return now - t.at >= TRIAL.fleeMs ? flee(s, t, now) : s;
  const [next, ...docket] = s.lobby.docket ?? [];
  if (next) {
    s = { ...s, lobby: { ...s.lobby, docket } };
    return s.heroes.some((h) => h.id === next.heroId && h.alive) ? callTrial(s, next, now) : s;
  }
  const today = dayKey(now);
  if (s.lobby.trialDay === today) return s;
  return openTrial({ ...s, lobby: { ...s.lobby, trialDay: today } }, now);
}
