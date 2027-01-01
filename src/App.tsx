import { InvestigationView } from './components/tower/InvestigationView';
import { FairyGuide } from './components/tutorial/FairyGuide';
import { useEffect, useLayoutEffect } from 'react';
import { useGame } from './store/GameProvider';
import { useUI } from './store/UIContext';
import { Header } from './components/layout/Header';
import { NavTabs } from './components/layout/NavTabs';
import { Diagnosis } from './components/master/Diagnosis';
import { MasterPanel } from './components/master/MasterPanel';
import { MissionBoard } from './components/missions/MissionBoard';
import { SummonAltar } from './components/summon/SummonAltar';
import { HeroList } from './components/heroes/HeroList';
import { HeroCard } from './components/heroes/HeroCard';
import { IslandView } from './components/island/IslandView';
import { TowerView } from './components/tower/TowerView';
import { BattleView } from './components/tower/BattleView';
import { ResultModal } from './components/tower/ResultModal';
import { OperationReportModal } from './components/operations/OperationReportModal';
import { Memorial } from './components/tower/Memorial';
import { InventoryView } from './components/inventory/InventoryView';
import { CodexView } from './components/codex/CodexView';
import { SaveControls } from './components/save/SaveControls';

export default function App() {
  const { state } = useGame();
  const { tab, setTab, heroId, openHero } = useUI();
  const marching = state.expedition?.phase === 'marching';

  // Durante a marcha a câmera vai para a ilha.
  useEffect(() => {
    if (!marching) return;
    setTab('ilha');
    window.scrollTo(0, 0);
  }, [marching, setTab]);

  // Cada aba abre no topo: a rolagem da anterior deixaria o começo escondido atrás do cabeçalho.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  const guide = state.tutorial.active && !state.expedition && !state.lastResult && !heroId;
  const report = state.operations.reports.find((r) => !r.seen);

  if (!state.master.diagnosedAt) return <Diagnosis />;

  return (
    <div className={`min-h-full ${guide ? 'pb-72 sm:pb-48' : 'pb-20 sm:pb-6'}`}>
      <Header />
      <NavTabs />
      <main className="mx-auto max-w-6xl px-3 py-4">
        {tab === 'jarvis' && <MissionBoard />}
        {tab === 'mestre' && <MasterPanel />}
        {tab === 'altar' && <SummonAltar />}
        {tab === 'herois' && <HeroList />}
        {tab === 'ilha' && <IslandView />}
        {tab === 'torre' && <TowerView />}
        {tab === 'inventario' && <InventoryView />}
        {tab === 'codice' && <CodexView />}
        {tab === 'memorial' && <Memorial />}
        {tab === 'save' && <SaveControls />}
      </main>
      {guide && <FairyGuide />}
      {heroId && <HeroCard heroId={heroId} onClose={() => openHero(null)} />}
      {state.expedition?.phase === 'investigacao' && <InvestigationView />}
      {state.expedition?.phase === 'battle' && <BattleView />}
      {state.lastResult && !state.expedition && <ResultModal />}
      {report && !state.lastResult && !state.expedition && !heroId && <OperationReportModal key={report.id} report={report} />}
    </div>
  );
}
