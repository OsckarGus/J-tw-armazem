import { useCallback, useEffect, useRef, useState } from 'react';
import type { BuildingId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { BUILDING_INFO, MEAL_COST, TASK_DURATIONS, buildingMult } from '../../game/simulation';
import { IslandCanvas } from './IslandCanvas';
import { MasterToolbar, type MasterTool } from './MasterToolbar';
import { WeatherChip } from './WeatherChip';
import { IslandRoster } from './IslandRoster';
import { InvasionPanel } from './InvasionPanel';
import { DefenseEngine } from '../../game/invasion/defense';
import { defenders, defenseOptions } from '../../game/invasion/invasion';
import { ForgeCard } from '../forge/ForgeCard';
import { ForgePanel } from '../forge/ForgePanel';

export function IslandView() {
  const { state, dispatch } = useGame();
  const { openHero } = useUI();
  const [dur, setDur] = useState(1);
  const [selected, setSelected] = useState<BuildingId | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [tool, setTool] = useState<MasterTool>('mao');
  const [defense, setDefense] = useState<DefenseEngine | null>(null);

  const startDefense = () => {
    const p = state.invasion.pending;
    if (!p) return;
    dispatch({ type: 'DEFENSE_START' });
    setDefense(new DefenseEngine(defenders(state), defenseOptions(state, p.level), p.seed));
  };
  const endDefense = useCallback(
    (d: DefenseEngine) => {
      dispatch({ type: 'DEFENSE_RESOLVE', victory: d.victory, destroyed: d.destroyed(), ko: d.knockedOut() });
      setDefense(null);
    },
    [dispatch],
  );
  // Saiu da aba no meio da defesa: termina a luta sem tela e aplica o resultado.
  const live = useRef<DefenseEngine | null>(null);
  live.current = defense;
  useEffect(
    () => () => {
      const d = live.current;
      if (!d || d.done) return;
      while (!d.done) d.update(1 / 20);
      dispatch({ type: 'DEFENSE_RESOLVE', victory: d.victory, destroyed: d.destroyed(), ko: d.knockedOut() });
    },
    [dispatch],
  );
  const exp = state.expedition;

  const onAssign = useCallback(
    (heroId: string, building: BuildingId) => dispatch({ type: 'ASSIGN', heroId, building, ms: TASK_DURATIONS[dur].ms }),
    [dispatch, dur],
  );
  const onMarchDone = useCallback(() => dispatch({ type: 'EXPEDITION_BATTLE' }), [dispatch]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section>
        {exp?.phase === 'marching' && (
          <div className="mb-2 animate-pulse rounded-lg border border-fuchsia-500/50 bg-fuchsia-950/40 px-3 py-2 text-center font-mono text-sm text-fuchsia-200">
            ♜ O grupo marcha até o Portal da Torre · Andar {exp.floor}
          </div>
        )}
        <WeatherChip />
        <InvasionPanel onStart={startDefense} running={!!defense} />
        {!defense && <MasterToolbar tool={tool} onChange={setTool} />}
        <IslandCanvas tool={defense ? 'mao' : tool} onToolDone={() => setTool('mao')} defense={defense} onDefenseEnd={endDefense} onHeroClick={openHero} onAssign={onAssign} onBuildingClick={(b) => (b === 'forge' ? setForgeOpen(true) : setSelected(b))} onMarchDone={onMarchDone} />
        <p className="mt-2 text-xs text-slate-500">
          Clique num boneco para abrir a ficha. Arraste-o até um prédio para designar uma tarefa de{' '}
          <span className="text-slate-300">{TASK_DURATIONS[dur].label}</span>. O progresso continua com o app fechado.
        </p>
      </section>

      <aside className="space-y-3">
        <div className="panel p-3">
          <div className="label mb-1.5">Duração ao arrastar</div>
          <div className="flex gap-1">
            {TASK_DURATIONS.map((d, i) => (
              <button key={d.label} onClick={() => setDur(i)} className={`chip flex-1 justify-center py-1.5 ${dur === i ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="panel divide-y divide-ink-700">
          {(Object.keys(BUILDING_INFO) as BuildingId[]).filter((b) => b !== 'forge').map((b) => {
            const lvl = state.island.buildings[b];
            const workers = state.heroes.filter((h) => h.alive && h.task?.building === b);
            return (
              <button key={b} onClick={() => setSelected(selected === b ? null : b)} className={`block w-full p-3 text-left transition ${selected === b ? 'bg-cyan-500/5' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{BUILDING_INFO[b].name}</span>
                  <span className="flex gap-0.5" title={`Nível ${lvl}/5`}>
                    {Array.from({ length: 5 }, (_, i) => <span key={i} className={`h-2 w-2 rounded-[1px] ${i < lvl ? 'bg-amber-400' : 'bg-ink-700'}`} />)}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {BUILDING_INFO[b].desc} Bônus +{Math.round((buildingMult(lvl) - 1) * 100)}%.
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {workers.length ? workers.map((w) => w.name).join(', ') : <span className="text-slate-500">Ninguém aqui.</span>}
                </div>
                {b === 'kitchen' && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded bg-ink-950" title="Progresso da próxima refeição">
                    <div className="h-full bg-orange-400" style={{ width: `${(state.island.mealProgress / MEAL_COST) * 100}%` }} />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <ForgeCard onOpen={() => setForgeOpen(true)} />
        <IslandRoster />
      </aside>
      {forgeOpen && <ForgePanel onClose={() => setForgeOpen(false)} />}
    </div>
  );
}
