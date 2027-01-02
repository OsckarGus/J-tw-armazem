import { Icon } from '../ui/Icon';
import { useCallback, useState } from 'react';
import type { BuildingId, RoomId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { BUILDING_INFO, MEAL_COST, TASK_DURATIONS, buildingLevel, powerLabel } from '../../game/simulation';
import { ALCHEMY_RECIPES } from '../../data/alchemy';
import { battleTitle } from '../../game/promotionTrial';
import { evolveError } from '../../game/buildings';
import { DurationPicker } from './DurationPicker';
import { BuildingPanel } from './BuildingPanel';
import { LobbyCanvas } from './LobbyCanvas';
import { MasterToolbar, type MasterTool } from './MasterToolbar';
import { WeatherChip } from './WeatherChip';
import { LobbyRoster } from './LobbyRoster';
import { LobbyCard } from './LobbyCard';
import { LobbyEditor, useLobbyEditor } from './LobbyEditor';
import { RoomPanel } from './RoomPanel';
import { PlazaPanel } from './PlazaPanel';
import { FairyDialog } from './FairyDialog';
import { MerchantDialog } from './MerchantDialog';
import { ROOMS } from '../../data/lobbyHall';
import type { YardSpot } from '../../render/art/lobby/LobbyScene';
import { ForgeCard } from '../forge/ForgeCard';
import { ForgePanel } from '../forge/ForgePanel';

/** O que abre pelos atalhos do painel e pelo pátio. */
export type LobbySpot = 'fada' | 'barco' | 'praca';

export function LobbyView() {
  const { state, dispatch } = useGame();
  const { openHero, setTab } = useUI();
  const [dur, setDur] = useState(1);
  const [selected, setSelected] = useState<BuildingId | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [spot, setSpot] = useState<LobbySpot | null>(null);
  const [room, setRoom] = useState<RoomId | null>(null);
  const closeSpot = () => setSpot(null);
  const [tool, setTool] = useState<MasterTool>('mao');
  const exp = state.expedition;
  const editor = useLobbyEditor();
  const onRoom = (r: RoomId) => {
    const b = ROOMS[r].building;
    if (b === 'forge') setForgeOpen(true);
    else if (b) setSelected(b);
    else if (r === 'praca') setSpot('praca');
    else setRoom(r);
  };
  const onYard = (s: YardSpot) => (s === 'portao' ? exp || setTab('torre') : setSpot(s));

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
            <Icon name="rook" /> {exp.redPortal ? 'PORTAL VERMELHO: não há saída' : 'O grupo marcha até o Portão da Torre'} · {battleTitle(exp) ?? `Andar ${exp.floor}`}
          </div>
        )}
        <WeatherChip />
        {!editor.open && <MasterToolbar tool={tool} onChange={setTool} />}
        <LobbyCanvas tool={tool} onToolDone={() => setTool('mao')} onHeroClick={openHero} onAssign={onAssign} onRoom={onRoom} onYard={onYard} onMarchDone={onMarchDone} editing={editor.editing} />
        {editor.open && <LobbyEditor editor={editor} />}
        <p className="mt-2 text-xs text-slate-500">
          Arraste para andar pelo prédio, pinça ou roda para ampliar. Toque num herói para abrir a ficha, ou arraste-o até uma sala. No Lobby o tempo passa 3× mais rápido, mesmo com o app fechado.
        </p>
      </section>

      <aside className="space-y-3">
        <LobbyCard onOpen={setSpot} onCustomize={() => {
          setTool('mao');
          editor.start();
        }} />
        <div className="panel p-3">
          <div className="label mb-1.5">Duração ao arrastar</div>
          <DurationPicker value={dur} onChange={setDur} />
        </div>

        <div className="panel divide-y divide-ink-700">
          {(Object.keys(BUILDING_INFO) as BuildingId[]).filter((b) => b !== 'forge').map((b) => {
            const lvl = buildingLevel(state, b);
            const brew = b === 'alchemy' ? state.alchemy?.job : null;
            const workers = state.heroes.filter((h) => h.alive && h.task?.building === b);
            return (
              <button key={b} data-tutorial={b} onClick={() => setSelected(b)} className={`block w-full p-3 text-left transition ${selected === b ? 'bg-cyan-500/5' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{BUILDING_INFO[b].name}</span>
                  <span className="flex gap-0.5" title={`Nível ${lvl}/5`}>
                    {Array.from({ length: 5 }, (_, i) => <span key={i} className={`h-2 w-2 rounded-[1px] ${i < lvl ? 'bg-amber-400' : 'bg-ink-700'}`} />)}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {BUILDING_INFO[b].desc} {lvl && powerLabel(state, b) !== '+0%' ? `Bônus ${powerLabel(state, b)}.` : ''}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {!lvl ? <span className="text-amber-300/90">{evolveError(state, b) ?? 'Pronto para construir.'}</span> : workers.map((w) => w.name).join(', ')}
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
        <LobbyRoster />
      </aside>
      {spot === 'praca' && <PlazaPanel onClose={closeSpot} />}
      {spot === 'fada' && <FairyDialog onClose={closeSpot} />}
      {spot === 'barco' && <MerchantDialog onClose={closeSpot} />}
      {room && <RoomPanel room={room} onClose={() => setRoom(null)} />}
      {selected && <BuildingPanel building={selected} onClose={() => setSelected(null)} />}
      {forgeOpen && <ForgePanel onClose={() => setForgeOpen(false)} />}
    </div>
  );
}
