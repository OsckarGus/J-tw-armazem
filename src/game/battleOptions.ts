import { expeditionBet } from './bets';
import { INTEL } from './tactics/investigation';
import type { BattlePlan, GameState, TacticResult } from '../types';
import type { BattleOptions } from './battle/engine';
import { partneredInParty } from './bonds';
import { ORDER_COOLDOWN } from './battle/engine';
import { dungeonConfig } from './dungeons';
import { floorMode } from '../data/floorModes';
import { trialConfig } from './promotionTrial';
import { disobedient } from './lobby';
import { masteryBonus } from './mastery';

/** Mesmas regras na batalha ao vivo, na previsão e na resolução offline. */
export function battleOptionsFor(state: GameState, heroIds: string[], tactic: TacticResult | undefined = state.expedition?.tactic, plan: BattlePlan | undefined = state.expedition?.plan): BattleOptions {
  const party = state.heroes.filter((h) => heroIds.includes(h.id));
  const { dungeon, trial, floor, redPortal, ambush, intel } = state.expedition ?? {};
  const mode = floor && !dungeon && !trial ? floorMode(floor) : undefined;
  const bet = state.expedition && expeditionBet(state.expedition);
  const contender = trial && party[0];
  return {
    partnered: partneredInParty(state, heroIds),
    difficulty: state.settings.difficulty,
    echoes: state.memorial.map((m) => ({ name: m.name, heroClass: m.heroClass, appearance: m.appearance })),
    orderCooldown: Math.max(1, ORDER_COOLDOWN - masteryBonus(state, 'tatica')),
    tactic,
    ...(state.lobby.captain.heroId && heroIds.includes(state.lobby.captain.heroId) ? { captain: true } : {}),
    ...(state.expedition ? { disobey: disobedient(state, heroIds, state.expedition.seed) } : {}),
    ...(plan?.formation ? { formation: plan.formation } : {}),
    ...(plan?.doctrine ? { doctrine: plan.doctrine } : {}),
    ...(plan?.rules ? { rules: plan.rules } : {}),
    limitBreak: { faith: state.lobby.faith },
    sanity: Object.fromEntries(party.map((h) => [h.id, h.sanity])),
    panicked: party.filter((h) => h.marks.some((m) => m.kind === 'panico')).map((h) => h.id),
    ...(mode ? { mode } : {}),
    ...(contender ? { config: trialConfig(contender) } : {}),
    ...(ambush ? { ambush: true } : {}),
    ...(bet ? { bet } : {}),
    ...(Object.keys(state.bestiary.manuals).length ? { bestiary: state.bestiary.manuals } : {}),
    ...(intel ? { intel: INTEL[intel] } : {}),
    ...(redPortal ? { sealed: true } : {}),
    ...(dungeon ? { config: dungeonConfig(dungeon.id, dungeon.tier, redPortal) } : {}),
  };
}
