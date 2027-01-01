import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

/** Recorde e placar da Torre Infinita. */
export function InfinitePanel() {
  const { best, records } = useGame().state.infinite;
  return (
    <section className="panel border-amber-700/50 p-3">
      <div className="label mb-1 text-amber-300"><Icon name="crown" size={11} /> Torre Infinita</div>
      {records.length === 0 ? (
        <p className="text-xs text-slate-400">A escada continua depois do 100, 4% mais forte a cada andar. Nenhum registro ainda.</p>
      ) : (
        <>
          <p className="text-sm">Recorde: <b className="text-amber-200">Andar {best}</b></p>
          <ol className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
            {records.map((r, i) => (
              <li key={`${r.floor}-${r.at}`} className="flex gap-2">
                <span className="w-5 shrink-0 text-right font-mono text-slate-500">{i + 1}</span>
                <span className="shrink-0 font-mono text-amber-200">A{r.floor}</span>
                <span className="min-w-0 text-slate-400">{r.heroNames.join(', ')}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
