import { useGame } from '../../store/GameProvider';
import { PILLAR_INFO } from '../../data/pillars';
import { MissionCard } from './MissionCard';
import { JarvisTerminal } from './JarvisTerminal';
import { PersonalMissions } from './PersonalMissions';
import { DisciplineView } from './DisciplineView';
import { PenaltyCard } from './PenaltyCard';
import { RequestsCard } from './RequestsCard';
import { useState } from 'react';

export function MissionBoard() {
  const { state } = useGame();
  const [view, setView] = useState<'missoes' | 'disciplina'>('missoes');
  const { list, day } = state.missions;
  const done = list.filter((m) => m.status === 'done').length;
  const [d, m] = day.split('-').slice(1).reverse();

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <section>
        <div className="mb-3 flex gap-1">
          {(['missoes', 'disciplina'] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={`chip px-3 py-1.5 text-sm ${view === v ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
              {v === 'missoes' ? 'Missões' : 'Disciplina'}
            </button>
          ))}
        </div>
        <PenaltyCard />
        {view === 'missoes' && <RequestsCard />}
        {view === 'disciplina' ? <DisciplineView /> : <>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold">Quadro de Missões Reais</h1>
            <p className="text-xs text-slate-400">
              {d}/{m} · foco em{' '}
              {state.master.weaknesses.map((p, i) => (
                <span key={p} style={{ color: PILLAR_INFO[p].color }}>
                  {i > 0 && ' e '}
                  {PILLAR_INFO[p].name}
                </span>
              ))}
            </p>
          </div>
          <div className="font-mono text-sm text-slate-300">
            {done}/{list.length} <span className="text-slate-500">concluídas</span>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((mission) => (
            <MissionCard key={mission.id} mission={mission} />
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Cronômetro completo: +20% no prêmio, e ele segue contando com o app fechado. Novas missões à meia-noite.</p>
        <PersonalMissions />
        </>}
      </section>
      <JarvisTerminal className="h-[340px] lg:sticky lg:top-[var(--content-top)] lg:h-[calc(100dvh-var(--content-top)-28px)]" />
    </div>
  );
}
