import { Icon } from '../ui/Icon';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';
import { useGame } from '../../store/GameProvider';
import { RadarChart } from './RadarChart';

/** Comparativo entre a avaliação anterior e a atual dos 6 pilares. */
export function AssessmentCompare() {
  const { state } = useGame();
  const list = state.master.assessments;
  if (list.length < 2) return null;
  const prev = list[list.length - 2];
  const cur = list[list.length - 1];
  const date = (t: number) => new Date(t).toLocaleDateString('pt-BR');

  return (
    <section className="panel p-4">
      <div className="label mb-1">Reavaliação: {date(prev.at)} <Icon name="arrow" size={10} /> {date(cur.at)}</div>
      <div className="grid items-center gap-3 md:grid-cols-2">
        <div className="flex justify-center">
          <RadarChart values={cur.attributes} compare={prev.attributes} weaknesses={state.master.weaknesses} />
        </div>
        <div className="space-y-1.5">
          {PILLARS.map((p) => {
            const d = cur.attributes[p] - prev.attributes[p];
            return (
              <div key={p} className="flex items-center gap-2 text-xs">
                <span className="w-24" style={{ color: PILLAR_INFO[p].color }}>{PILLAR_INFO[p].name}</span>
                <span className="w-16 font-mono text-slate-400">{prev.attributes[p]} <Icon name="arrow" size={9} /> {cur.attributes[p]}</span>
                <span className={`font-mono ${d > 0 ? 'text-emerald-300' : d < 0 ? 'text-red-300' : 'text-slate-500'}`}>{d > 0 ? `+${d}` : d}</span>
              </div>
            );
          })}
          <p className="pt-1 text-[11px] text-slate-500">Linha tracejada: avaliação anterior. Área preenchida: atual. {list.length} avaliações no histórico.</p>
        </div>
      </div>
    </section>
  );
}
