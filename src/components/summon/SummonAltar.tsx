import { StarCount } from '../ui/IconText';
import { useState } from 'react';
import type { Hero, SummonSource } from '../../types';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { PITY_LIMIT, RATES, SUMMON_COST, canSummon } from '../../game/gacha';
import { RARITY_INFO } from '../../data/heroData';
import { SummonReel } from './SummonReel';
import { Icon } from '../ui/Icon';

export function SummonAltar() {
  const { state, dispatch, rollSummon } = useGame();
  const { openHero, setTab } = useUI();
  const [active, setActive] = useState<{ hero: Hero; source: SummonSource } | null>(null);

  const start = (source: SummonSource) => {
    const hero = rollSummon(source);
    if (!hero) return;
    dispatch({ type: 'SUMMON', source, hero });
    setActive({ hero, source });
  };

  const alive = state.heroes.filter((h) => h.alive).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="panel relative overflow-hidden p-5 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(168,85,247,0.18),transparent_60%)]" />
        <h1 className="relative text-2xl font-bold tracking-wide">Altar de Invocação</h1>
        <p className="relative mx-auto mt-1 max-w-md text-sm text-slate-400">
          Cada invocação gera um herói único. O que você paga aqui, ganhou lá fora.
        </p>

        <div className="relative mt-5 grid gap-3 sm:grid-cols-2">
          {(['gold', 'gems'] as SummonSource[]).map((src) => {
            const ok = canSummon(state, src);
            const gold = src === 'gold';
            return (
              <div key={src} className={`rounded-xl border p-4 ${gold ? 'border-amber-600/40 bg-amber-950/20' : 'border-fuchsia-600/40 bg-fuchsia-950/20'}`}>
                <div className={`mb-1 font-mono text-xs ${gold ? 'text-amber-300' : 'text-fuchsia-300'}`}>{gold ? 'INVOCAÇÃO COMUM' : 'INVOCAÇÃO ASTRAL'}</div>
                <div className="mb-3 flex justify-center gap-0.5">
                  {RATES[src].map((r, i) => (
                    <div key={i} className="flex-1 text-center font-mono text-[10px]">
                      <div style={{ color: RARITY_INFO[(i + 1) as 1].color }}>{i + 1}<Icon name="star" size={8} className="ml-px" /></div>
                      <div className="text-slate-400">{r}%</div>
                    </div>
                  ))}
                </div>
                <button data-tutorial={gold ? 'summon' : undefined} className={`btn w-full py-2 ${gold ? 'btn-gold' : 'border-fuchsia-500/70 bg-fuchsia-600/20 text-fuchsia-200'}`} disabled={!ok} onClick={() => start(src)}>
                  <Icon name={gold ? 'gold' : 'gem'} /> {gold ? `${SUMMON_COST.gold} Ouro` : `${SUMMON_COST.gems} Gemas`}
                </button>
                {!gold && (
                  <div className="mt-2 font-mono text-[11px] text-slate-400">
                    <StarCount n={4} /> ou mais garantido em {PITY_LIMIT - state.gacha.pityGem} invocação(ões)
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="relative mt-4 text-xs text-slate-500">
          {alive} herói(s) vivo(s) · {state.gacha.pulls} invocações no total
        </p>
        {!canSummon(state, 'gold') && !canSummon(state, 'gems') && <button className="btn relative mt-2 text-xs" onClick={() => setTab('jarvis')}>Sem recursos: ver missões reais</button>}
      </div>

      {active && (
        <SummonReel
          key={active.hero.id}
          hero={active.hero}
          onClose={() => setActive(null)}
          onOpenCard={() => {
            const id = active.hero.id;
            setActive(null);
            openHero(id);
          }}
          onAgain={canSummon(state, active.source) ? () => start(active.source) : undefined}
        />
      )}
    </div>
  );
}
