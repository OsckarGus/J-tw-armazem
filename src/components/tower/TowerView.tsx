import { FlankPanel } from './FlankPanel';
import { SquadButtons } from '../heroes/SquadButtons';
import { flankError, flankKind } from '../../game/flank';
import { InfinitePanel } from './InfinitePanel';
import { infiniteOpen } from '../../game/infinite';
import { BET_FLOOR } from '../../data/bets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { isWeakParty } from '../../game/fairy';
import { guidedClimb } from '../../game/tutorial';
import { KIND_INFO, floorKind, floorMode, type FloorKind } from '../../data/floorModes';
import { INTEL, intelText } from '../../game/tactics/investigation';
import { DungeonsPanel } from '../dungeons/DungeonsPanel';
import { PartyPicker } from './PartyPicker';
import { heroPower as power } from '../../game/heroes';
import { forecastColor, useForecast } from './useForecast';
import { withTitleGold } from '../../game/titles';
import { dreadOf, MAX_PARTY, MIN_ENERGY, canJoin, floorRewards, floorScale, floorThreat, upgradeTarget } from '../../game/tower';
import { BUILDING_INFO } from '../../game/simulation';
import { PANIC_TRAINING, panicReason } from '../../game/panic';
import { battleOptionsFor, forecastPanic } from '../../game/battleOptions';
import { LORE_MAX_FLOOR, chapterOf, isBossFloor, loreFor } from '../../game/towerLore';
import { BIOMES } from '../../render/biomes';
import type { BattlePlan, Hero } from '../../types';
import { arrange } from '../../game/formation';
import { FormationGrid } from './FormationGrid';
import { OperationsPanel } from '../operations/OperationsPanel';
import { tacticFor } from '../../game/tactics/tactics';
import { TacticPanel } from '../tactics/TacticPanel';
import { DifficultyPicker } from './DifficultyPicker';
import { Icon, type IconName } from '../ui/Icon';
import { ItemChips } from '../inventory/ItemChips';

/** Ícone e cor de cada tipo de andar. */
const KIND_LOOK: Record<FloorKind, { icon: IconName; color: string }> = {
  aniquilacao: { icon: 'swords', color: 'text-slate-400' },
  cerco: { icon: 'shield', color: 'text-sky-300' },
  escolta: { icon: 'person', color: 'text-lime-300' },
  extracao: { icon: 'door', color: 'text-amber-300' },
  investigacao: { icon: 'eye', color: 'text-indigo-300' },
  chefe: { icon: 'skull', color: 'text-red-300' },
};

export function TowerView() {
  const { state, dispatch } = useGame();
  const { unlocked, bestCleared } = state.tower;
  const [floor, setFloor] = useState(Math.min(unlocked, bestCleared + 1));
  const [party, setParty] = useState<string[]>([]);
  const [split, setSplit] = useState(false);
  const [flank, setFlank] = useState<string[]>([]);
  const [draft, setDraft] = useState<BattlePlan>({ ...state.lastOrders, formation: state.lastFormation });

  const alive = useMemo(() => state.heroes.filter((h) => h.alive).sort((a, b) => power(b) - power(a)), [state.heroes]);
  const first = floor > bestCleared;
  const rewards = withTitleGold(state, floorRewards(floor, first, state.settings.difficulty));
  const partyHeroes = party.map((id) => state.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  // a grade guarda a casa de quem já passou por ela; para a batalha vai só o grupo atual
  const plan: BattlePlan = { ...draft, formation: draft.formation && arrange(partyHeroes, draft.formation) };
  const mode = floorMode(floor);
  const dread = dreadOf(state, floor, state.intel?.floor === floor ? state.intel.kind : undefined);
  const kind = floorKind(floor);
  const intel = state.intel?.floor === floor ? state.intel.kind : undefined;
  const guided = guidedClimb(state, floor);
  const weak = !guided && isWeakParty(partyHeroes, floor, state.settings.difficulty);
  const scared = guided ? [] : partyHeroes.filter((h) => panicReason(h, weak));
  const forecast = useForecast(partyHeroes, floor, { ...battleOptionsFor(state, party, tacticFor(state, floor, party), plan), ...(guided ? {} : forecastPanic(state, party, floor)), ...(mode ? { mode } : {}), ...(mode === 'investigacao' ? { ambush: true } : {}), ...(intel ? { intel: INTEL[intel] } : {}) });

  const canSplit = !guided && !!flankKind(floor);
  // quem entrou no grupo principal sai do segundo
  const second = flank.filter((id) => !party.includes(id));
  const flankIds = canSplit && split ? second : undefined;
  const blocked = flankIds ? flankError(state, floor, party, flankIds) : null;

  const toggle = (id: string) =>
    setParty((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_PARTY ? [...p, id] : p));

  // a lista passa de 100 andares: abre já no andar escolhido
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = listRef.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && row) box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + row.clientHeight / 2;
  }, []);

  const onGrid = state.tutorial.active && state.tutorial.step === 'grade' && partyHeroes.length > 0;
  useEffect(() => {
    if (onGrid) dispatch({ type: 'TUTORIAL', step: 'grid' });
  }, [onGrid, dispatch]);

  const start = () => {
    dispatch({ type: 'START_EXPEDITION', floor, heroIds: party, plan, ...(flankIds ? { flankIds } : {}) });
    setParty([]);
    setFlank([]);
    setSplit(false);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <section className="space-y-3">
       {infiniteOpen(state) && <InfinitePanel />}
       <div className="panel p-3">
        <div className="label mb-2">Andares</div>
        <div ref={listRef} className="relative flex max-h-[420px] flex-col-reverse gap-1 overflow-y-auto">
          {Array.from({ length: unlocked + 1 }, (_, i) => i + 1).map((f) => {
            const locked = f > unlocked;
            const cleared = f <= bestCleared;
            return (
              <button
                key={f}
                aria-current={floor === f}
                disabled={locked}
                onClick={() => setFloor(f)}
                className={`flex shrink-0 items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition ${
                  floor === f ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'
                } disabled:opacity-40`}
              >
                <span className="min-w-0">
                  <span className="font-mono">Andar {f}</span>
                  <span className={`block text-[11px] ${KIND_LOOK[floorKind(f)].color}`}><Icon name={KIND_LOOK[floorKind(f)].icon} size={10} /> {KIND_INFO[floorKind(f)].name}</span>
                  {f % 5 === 1 && f <= LORE_MAX_FLOOR && <span className="block truncate text-[10px] text-slate-500">{chapterOf(f).title}</span>}
                </span>
                <span className="text-xs">{locked ? <Icon name="lock" size={11} /> : cleared ? <Icon name="check" size={12} color="#34d399" /> : <span className="text-amber-300">novo</span>}</span>
              </button>
            );
          })}
        </div>
       </div>
      </section>

      <section className="space-y-3">
        <DifficultyPicker />
        <div className="panel p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              {(
                <div className="font-mono text-[11px] tracking-widest" style={{ color: BIOMES[chapterOf(floor).biome].accent }}>
                  {floor > LORE_MAX_FLOOR ? 'TORRE INFINITA' : `CAPÍTULO ${chapterOf(floor).index + 1}`} · {chapterOf(floor).title.toUpperCase()}
                </div>
              )}
              <h1 className="text-xl font-bold text-fuchsia-200">
                Andar {floor}
                {state.codex.entries[floor] && loreFor(floor) && <span className="text-slate-400">: {loreFor(floor)!.title}</span>}
              </h1>
              <p className="text-sm text-slate-400">{floorThreat(floor)}</p>
              <p className={`mt-1 max-w-xl text-xs ${KIND_LOOK[kind].color}`}><Icon name={KIND_LOOK[kind].icon} size={11} /> <b>{KIND_INFO[kind].name}.</b> {KIND_INFO[kind].desc}</p>
              {intel && <p className="mt-1 text-xs text-emerald-300"><Icon name="scroll" size={11} /> Dossiê {intel} pronto: {intelText(intel)}. Vale para a próxima tentativa.</p>}
              {floor >= BET_FLOOR && <p className="mt-1 max-w-xl text-xs text-emerald-300"><Icon name="crown" size={11} /> <b>Aposta dos Administradores</b> {isBossFloor(floor) ? 'certa' : mode === 'investigacao' ? 'possível, só se houver emboscada' : 'possível (40%)'}: uma regra revelada no início da luta. Vencer paga Ouro ×1,5, Gemas e Pedras de Alma.{dread < 0 && ` Encarar o chefe custa ${-dread} de Sanidade a cada herói.`}</p>}
              {isBossFloor(floor) && <p className="mt-1 text-xs text-red-300"><Icon name="skull" size={11} /> {chapterOf(floor).bossDesc}</p>}
            </div>
            <div className="font-mono text-xs sm:text-right">
              <div className="text-slate-400">Força do andar <span className="text-red-300">×{floorScale(floor).toFixed(2)}</span></div>
              {forecast ? (
                <div className="text-slate-400" title="O Jarvis simula 10 batalhas com o grupo atual">
                  {mode === 'investigacao' ? 'Se houver emboscada' : 'Simulação'}: <span className={forecastColor(forecast.wins)}>{forecast.wins}/10 vitórias</span>
                  {' '}· {forecast.deaths.toFixed(1)} mortes/batalha
                </div>
              ) : (
                <div className="text-slate-500">Selecione heróis para simular</div>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-xs">
            <span className="chip py-1 text-amber-300"><Icon name="gold" /> {rewards.gold}</span>
            {rewards.gems > 0 && <span className="chip py-1 text-fuchsia-300"><Icon name="gem" /> {rewards.gems}</span>}
            <ItemChips bag={mode === 'extracao' ? { ...rewards.items, pedra_promocao: 1 } : rewards.items} />
            <span className="chip py-1 text-cyan-300">XP {rewards.xp}</span>
            {first && <span className="chip py-1 text-emerald-300">1ª vitória: {BUILDING_INFO[upgradeTarget(floor)].name} +1 nível</span>}
          </div>
          {guided ? (
            <p className="mt-3 rounded-md border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
              Primeira subida com a Isel: quem cair volta exausto, sem morrer. Só desta vez; depois, a morte é permanente.
            </p>
          ) : (
            <p className="mt-3 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-300">
              <Icon name="cross" size={10} /> Morte permanente: quem chega a 0 de HP não volta. Pouca energia, menos HP na entrada.
            </p>
          )}
          {weak && (
            <p role="alert" className="mt-2 rounded-md border border-red-500 bg-red-950/60 px-3 py-2 text-sm font-semibold text-red-200">
              <Icon name="warn" size={12} /> Grupo muito abaixo do andar: risco alto de morte
            </p>
          )}
          {scared.length > 0 && (
            <p className="mt-2 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {scared.map((h) => h.name).join(', ')} {scared.length > 1 ? 'vão entrar' : 'vai entrar'} em Pânico (atributos −30%). Novatos perdem o medo com {PANIC_TRAINING / 60} h de treino ou a primeira vitória. Um Capitão provado e a Ordem Encorajar também acalmam.
            </p>
          )}
        </div>

        <div className="panel p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="label">Grupo ({party.length}/{MAX_PARTY})</div>
            <button data-tutorial="start-expedition" className="btn btn-primary" disabled={!party.length || !!state.expedition || !!blocked} title={blocked ?? undefined} onClick={start}>
              <Icon name="rook" size={12} /> Iniciar expedição
            </button>
          </div>
          <div className="mb-2"><SquadButtons can={(id) => alive.some((h) => h.id === id && !canJoin(h, state))} onPick={setParty} /></div>
          {alive.length === 0 && <p className="text-sm text-slate-500">Nenhum herói vivo. Invoque heróis no Altar.</p>}
          {partyHeroes.length > 0 && <div data-tutorial="formation-grid" className="mb-3"><FormationGrid heroes={partyHeroes} plan={draft} onChange={setDraft} onRemove={toggle} /></div>}
          <div data-tutorial={partyHeroes.length ? undefined : 'formation-grid'}><PartyPicker heroes={alive} party={party} onToggle={toggle} /></div>
          <p className="mt-2 text-[11px] text-slate-500">Requisitos: vivo, livre (sem tarefa) e energia ≥ {MIN_ENERGY}.</p>
        </div>
        {canSplit && <FlankPanel floor={floor} main={party} ids={second} open={split} onOpen={setSplit} onChange={setFlank} />}
        {isBossFloor(floor) && <TacticPanel floor={floor} heroes={partyHeroes} onRestore={(f, ids) => { setFloor(f); setParty(ids.filter((id) => alive.some((h) => h.id === id && !canJoin(h, state)))); }} />}
        <DungeonsPanel heroes={alive} party={party} plan={plan} onToggle={toggle} onPick={setParty} />
        <OperationsPanel />
      </section>
    </div>
  );
}
