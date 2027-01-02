import { betFor } from '../../game/bets';
import { useMemo } from 'react';
import type { Hero } from '../../types';
import { simulateBattle, type BattleOptions } from '../../game/battle/engine';

/** Previsão honesta: roda o motor real sem tela com 10 sementes. */
export function useForecast(heroes: Hero[], floor: number, opts: BattleOptions) {
  const key = heroes.map((h) => `${h.id}:${h.level}:${Math.round(h.energy / 10)}`).join('|');
  const plan = JSON.stringify([opts.formation, opts.doctrine, opts.rules, opts.captain, opts.limitBreak, opts.mode, opts.ambush, opts.intel, opts.config?.scale, opts.panic, opts.panicked]);
  return useMemo(() => {
    if (!heroes.length) return null;
    let wins = 0;
    let deaths = 0;
    for (let s = 1; s <= 10; s++) {
      const r = simulateBattle(heroes, floor, s * 9973, opts.config ? opts : { ...opts, bet: betFor(floor, s * 9973) });
      if (r.phase === 'victory') wins++;
      deaths += r.deadIds.length;
    }
    return { wins, deaths: deaths / 10 };
  }, [key, floor, [...(opts.partnered ?? [])].join(), opts.difficulty, opts.echoes?.length, opts.tactic, opts.config && `${opts.config.chapter}:${opts.config.floor}`, plan]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const forecastColor = (wins: number) => (wins >= 8 ? 'text-emerald-300' : wins >= 4 ? 'text-amber-300' : 'text-red-300');
