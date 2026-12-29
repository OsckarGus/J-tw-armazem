import type { Connection } from '../../game/towerLore';
import { useGame } from '../../store/GameProvider';

/** Uma ligação entre pistas. Bloqueada mostra a pergunta e quantas pistas já foram achadas. */
export function ConnectionCard({ c }: { c: Connection }) {
  const { state } = useGame();
  const found = c.floors.filter((f) => state.codex.entries[f]);
  const solved = !!state.codex.entries[c.unlockAt];

  return (
    <div className={`rounded-lg border p-3 ${solved ? 'border-amber-500/50 bg-amber-950/20' : 'border-ink-700 bg-ink-900'}`}>
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className={`text-sm font-semibold ${solved ? 'text-amber-300' : 'text-slate-400'}`}>{solved ? c.title : '??? Conexão oculta'}</h3>
        {solved && <span className="chip shrink-0 border-amber-500/60 text-amber-300">Mistério Desvendado</span>}
      </div>
      <p className={`text-xs leading-relaxed ${solved ? 'text-amber-100/80' : 'text-slate-500 italic'}`}>{solved ? c.text : c.hint}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[11px]">
        {c.floors.map((f, i) => (
          <span key={f} className="flex items-center gap-1">
            {i > 0 && <span className={solved ? 'text-amber-500' : 'text-ink-600'}>—</span>}
            <span className={`chip ${state.codex.entries[f] ? (solved ? 'border-amber-600/60 text-amber-200' : 'text-cyan-300') : 'text-slate-600'}`}>A{f}</span>
          </span>
        ))}
        {!solved && <span className="ml-1 text-slate-500">{found.length}/{c.floors.length} pistas · desvenda no Andar {c.unlockAt}</span>}
      </div>
    </div>
  );
}
