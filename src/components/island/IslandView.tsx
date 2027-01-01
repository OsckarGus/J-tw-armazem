import { useCallback, useState } from 'react';
import type { BuildingId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { BUILDING_INFO, MEAL_COST, TASK_DURATIONS, buildingLevel, powerLabel } from '../../game/simulation';
import { ALCHEMY_RECIPES } from '../../data/alchemy';
import { battleTitle } from '../../game/promotionTrial';
import { BuildingPanel } from './BuildingPanel';
import { IslandCanvas } from './IslandCanvas';
import { MasterToolbar, type MasterTool } from './MasterToolbar';
import { WeatherChip } from './WeatherChip';
import { IslandRoster } from './IslandRoster';
import { LobbyCard } from './LobbyCard';
import { PlazaPanel } from './PlazaPanel';
import { FairyDialog } from './FairyDialog';
import { MerchantDialog } from './MerchantDialog';
import type { IslandSpot } from '../../render/island/IslandScene';
import { ForgeCard } from '../forge/ForgeCard';
import { ForgePanel } from '../forge/ForgePanel';

export function IslandView() {
  const { state, dispatch } = useGame();
  const { openHero } = useUI();
  const [dur, setDur] = useState(1);
  const [selected, setSelected] = useState<BuildingId | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [spot, setSpot] = useState<IslandSpot | null>(null);
  const closeSpot = () => setSpot(null);
  const [tool, setTool] = useState<MasterTool>('mao');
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
          <div className={`mb-2 rounded-lg border px-3 py-2 text-center font-mono text-sm motion-safe:animate-pulse ${exp.redPortal ? 'border-red-500/60 bg-red-950/50 text-red-200' : 'border-fuchsia-500/50 bg-fuchsia-950/40 text-fuchsia-200'}`}>
            ♜ {exp.redPortal ? 'PORTAL VERMELHO: não há saída' : 'O grupo marcha até o Portal da Torre'} · {battleTitle(exp) ?? `Andar ${exp.floor}`}
          </div>
        )}
        <WeatherChip />
        <MasterToolbar tool={tool} onChange={setTool} />
        <IslandCanvas tool={tool} onToolDone={() => setTool('mao')} onHeroClick={openHero} onAssign={onAssign} onBuildingClick={(b) => (b === 'forge' ? setForgeOpen(true) : setSelected(b))} onSpot={setSpot} onMarchDone={onMarchDone} />
        <p className="mt-2 text-xs text-slate-500">
          Clique num boneco para abrir a ficha. Arraste-o até um prédio para designar uma tarefa de{' '}
          <span className="text-slate-300">{TASK_DURATIONS[dur].label}</span>. O progresso continua com o app fechado.
        </p>
      </section>

      <aside className="space-y-3">
        <LobbyCard onOpen={setSpot} />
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
            const lvl = buildingLevel(state, b);
            const brew = b === 'alchemy' ? state.alchemy?.job : null;
            const workers = state.heroes.filter((h) => h.alive && h.task?.building === b);
            return (
              <button key={b} onClick={() => setSelected(b)} className={`block w-full p-3 text-left transition ${selected === b ? 'bg-cyan-500/5' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{BUILDING_INFO[b].name}</span>
                  <span className="flex gap-0.5" title={`Nível ${lvl}/5`}>
                    {Array.from({ length: 5 }, (_, i) => <span key={i} className={`h-2 w-2 rounded-[1px] ${i < lvl ? 'bg-amber-400' : 'bg-ink-700'}`} />)}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {BUILDING_INFO[b].desc} Bônus {powerLabel(state, b)}.
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {workers.length ? workers.map((w) => w.name).join(', ') : <span className="text-slate-500">Ninguém aqui.</span>}
                </div>
                {brew && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded bg-ink-950" title="Progresso do preparo">
                    <div className="h-full bg-violet-400" style={{ width: `${(brew.progress / (ALCHEMY_RECIPES.find((r) => r.id === brew.recipeId)?.work ?? 1)) * 100}%` }} />
                  </div>
                )}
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
      {spot === 'praca' && <PlazaPanel onClose={closeSpot} />}
      {spot === 'fada' && <FairyDialog onClose={closeSpot} />}
      {spot === 'barco' && <MerchantDialog onClose={closeSpot} />}
      {selected && <BuildingPanel building={selected} onClose={() => setSelected(null)} />}
      {forgeOpen && <ForgePanel onClose={() => setForgeOpen(false)} />}
    </div>
  );
}
