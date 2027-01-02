import { loyaltyOf } from './loyalty';
import { coldBlooded } from './personalSkill';
import { partyRivals } from './rivalry';
import { expeditionBet } from './bets';
import { INTEL } from './tactics/investigation';
import type { BattlePlan, GameState, Hero, TacticResult } from '../types';
import type { BattleOptions } from './battle/engine';
import { partneredInParty } from './bonds';
import { ORDER_COOLDOWN } from './battle/engine';
import { dungeonConfig } from './dungeons';
import { floorMode } from '../data/floorModes';
import { trialConfig } from './promotionTrial';
import { disobedient } from './lobby';
import { expeditionPanic, panicCheck, type PanicReport } from './panic';
import { masteryBonus } from './mastery';

/** Pânico em opções do motor. Sem ninguém em Pânico, só valem as marcas de crise, como antes da V9.0. */
function panicOptions(state: GameState, heroIds: string[], r: PanicReport): Pick<BattleOptions, 'panic' | 'panicked'> {
  const marked = state.heroes.filter((h) => heroIds.includes(h.id) && h.marks.some((m) => m.kind === 'panico') && !r.calmed.includes(h.id) && !coldBlooded(h)).map((h) => h.id);
  return { panicked: [...new Set([...marked, ...r.flee])], ...(r.panic.length ? { panic: r.panic } : {}) };
}

/** Previsão de um andar antes de partir: quem entraria em Pânico com este grupo. */
export const forecastPanic = (state: GameState, heroIds: string[], floor: number) => panicOptions(state, heroIds, panicCheck(state, heroIds, floor, 0));

/** Inimizades do grupo. Sem nenhum par de rivais, nada muda; na subida protegida, a Isel não deixa. */
function rivalOptions(state: GameState, party: Hero[]): Pick<BattleOptions, 'rivals'> {
  const pairs = state.expedition?.guided ? [] : partyRivals(state, party.map((h) => h.id));
  if (!pairs.length) return {};
  const ids = (ok: (h: Hero) => boolean) => party.filter(ok).map((h) => h.id);
  const { heroId } = state.lobby.captain;
  return { rivals: { pairs, restless: ids((h) => !!h.spy || loyaltyOf(h) < RESTLESS_LOYALTY), cold: ids(coldBlooded), ...(heroId ? { captainId: heroId } : {}) } };
}
/** Lealdade abaixo disto: pode atacar um rival mesmo sem Pânico. */
export const RESTLESS_LOYALTY = 30;

/** Mesmas regras na batalha ao vivo, na previsão e na resolução offline. */
export function battleOptionsFor(state: GameState, heroIds: string[], tactic: TacticResult | undefined = state.expedition?.tactic, plan: BattlePlan | undefined = state.expedition?.plan): BattleOptions {
  const party = state.heroes.filter((h) => heroIds.includes(h.id));
  const { dungeon, trial, floor, redPortal, ambush, intel, flank } = state.expedition ?? {};
  const mode = floor && !dungeon && !trial ? floorMode(floor) : undefined;
  const bet = state.expedition && expeditionBet(state.expedition);
  const contender = trial && party[0];
  return {
    partnered: partneredInParty(state, heroIds),
    difficulty: state.settings.difficulty,
    echoes: state.memorial.map((m) => ({ name: m.name, heroClass: m.heroClass, appearance: m.appearance })),
    orderCooldown: Math.max(1, ORDER_COOLDOWN - masteryBonus(state, 'tatica')),
    tactic,
    wear: true,
    ...rivalOptions(state, party),
    ...(state.lobby.captain.heroId && heroIds.includes(state.lobby.captain.heroId) ? { captain: true } : {}),
    ...(state.expedition ? { disobey: disobedient(state, heroIds, state.expedition.seed) } : {}),
    ...(plan?.formation ? { formation: plan.formation } : {}),
    ...(plan?.doctrine ? { doctrine: plan.doctrine } : {}),
    ...(plan?.rules ? { rules: plan.rules } : {}),
    limitBreak: { faith: state.lobby.faith },
    sanity: Object.fromEntries(party.map((h) => [h.id, h.sanity])),
    ...panicOptions(state, heroIds, expeditionPanic(state)),
    ...(mode ? { mode } : {}),
    ...(contender ? { config: trialConfig(contender) } : {}),
    ...(ambush ? { ambush: true } : {}),
    ...(flank ? { flank: { kind: flank.kind, outcome: flank.result.phase === 'victory' ? 'victory' as const : 'defeat' as const, at: flank.result.time } } : {}),
    ...(bet ? { bet } : {}),
    ...(Object.keys(state.bestiary.manuals).length ? { bestiary: state.bestiary.manuals } : {}),
    ...(intel ? { intel: INTEL[intel] } : {}),
    ...(redPortal ? { sealed: true } : {}),
    ...(dungeon ? { config: dungeonConfig(dungeon.id, dungeon.tier, redPortal) } : {}),
  };
}
