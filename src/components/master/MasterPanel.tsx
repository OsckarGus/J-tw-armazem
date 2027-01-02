import { CraftLevelBar } from '../minigames/CraftLevelBar';
import { Icon } from '../ui/Icon';
import { useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';
import { xpToNext } from '../../game/master';
import { RadarChart } from './RadarChart';
import { MASTER_TITLES } from '../../data/titles';
import { TitlePicker } from '../ui/TitlePicker';
import { Bar } from '../ui/Bar';
import { Diagnosis } from './Diagnosis';
import { MasteryTree } from './MasteryTree';
import { AssessmentCompare } from './AssessmentCompare';

const REASSESS_DAYS = 30;

export function MasterPanel() {
  const { state, dispatch } = useGame();
  const { master } = state;
  const [retake, setRetake] = useState(false);

  if (retake) return <Diagnosis onCancel={() => setRetake(false)} onDone={() => setRetake(false)} />;
  const last = master.assessments[master.assessments.length - 1]?.at ?? 0;
  const daysLeft = Math.max(0, Math.ceil((last + REASSESS_DAYS * 86400_000 - Date.now()) / 86400_000));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="panel flex flex-col items-center p-4">
        <div className="label mb-2 self-start">Atributos do Mestre</div>
        <RadarChart values={master.attributes} weaknesses={master.weaknesses} />
        <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center font-mono text-xs">
          <div className="rounded-lg bg-ink-800 p-2"><div className="text-lg text-cyan-300">{master.level}</div>Nível</div>
          <div className="rounded-lg bg-ink-800 p-2"><div className="text-lg text-amber-300">{master.streak}</div>Sequência</div>
          <div className="rounded-lg bg-ink-800 p-2"><div className="text-lg text-emerald-300">{master.missionsCompleted}</div>Missões</div>
        </div>
        <Bar className="mt-3 w-full" label="XP do Mestre" value={master.xp} max={xpToNext(master.level)} color="#22d3ee" />
        <CraftLevelBar details className="mt-3 w-full" />
      </section>

      <section className="panel p-4">
        <div className="label mb-3">Pilares</div>
        <div className="space-y-3">
          {PILLARS.map((p) => {
            const weak = master.weaknesses.includes(p);
            return (
              <div key={p}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span style={{ color: PILLAR_INFO[p].color }}>
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-current" />
                    {PILLAR_INFO[p].name}
                  </span>
                  {weak && <span className="chip border-red-500/60 text-red-300">FRAQUEZA CRÍTICA</span>}
                </div>
                <Bar value={master.attributes[p]} max={100} color={weak ? '#ef4444' : PILLAR_INFO[p].color} showText={false} />
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Cada missão concluída soma +1 no pilar dela. Diagnóstico feito em{' '}
          {master.diagnosedAt ? new Date(master.diagnosedAt).toLocaleDateString('pt-BR') : '—'}.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-primary" disabled={daysLeft > 0} onClick={() => setRetake(true)}><Icon name="reset" /> Reavaliação Mensal</button>
          <span className="text-xs text-slate-500">
            {daysLeft > 0 ? `Disponível em ${daysLeft} dia(s).` : 'Disponível agora: responda de novo e compare com a anterior.'}
          </span>
        </div>
      </section>
      <section className="panel p-4 md:col-span-2">
        <div className="label mb-2">Títulos do Mestre</div>
        <TitlePicker titles={Object.values(MASTER_TITLES)} book={master.titles} onEquip={(id) => dispatch({ type: 'MASTER_TITLE', id })} />
      </section>
      <div className="md:col-span-2"><AssessmentCompare /></div>
      <div className="md:col-span-2"><MasteryTree /></div>
    </div>
  );
}
