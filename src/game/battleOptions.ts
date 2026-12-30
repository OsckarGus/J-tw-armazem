import type { GameState, TacticResult } from '../types';
import type { BattleOptions } from './battle/engine';
import { partneredInParty } from './bonds';
import { ORDER_COOLDOWN } from './battle/engine';
import { dungeonConfig } from './dungeons';
import { masteryBonus } from './mastery';

/** Mesmas regras na batalha ao vivo, na previsão e na resolução offline. */
export function battleOptionsFor(state: GameState, heroIds: string[], tactic: TacticResult | undefined = state.expedition?.tactic): BattleOptions {
  const dungeon = state.expedition?.dungeon;
  return {
    partnered: partneredInParty(state, heroIds),
    difficulty: state.settings.difficulty,
    echoes: state.memorial.map((m) => ({ name: m.name, heroClass: m.heroClass, appearance: m.appearance })),
    orderCooldown: Math.max(1, ORDER_COOLDOWN - masteryBonus(state, 'tatica')),
    tactic,
    ...(dungeon ? { config: dungeonConfig(dungeon.id, dungeon.tier) } : {}),
  };
}
