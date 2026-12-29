import { useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';
import { xpToNext } from '../../game/master';
import { RadarChart } from './RadarChart';
import { Bar } from '../ui/Bar';
import { Diagnosis } from './Diagnosis';

export function MasterPanel() {
  const { state } = useGame();
  const { master } = state;
  const [retake, setRetake] = useState(false);

  if (retake) return <Diagnosis onCancel={() => setRetake(false)} onDone={() => setRetake(false)} />;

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
        <button className="btn mt-3" onClick={() => setRetake(true)}>↻ Refazer diagnóstico</button>
      </section>
    </div>
  );
}
