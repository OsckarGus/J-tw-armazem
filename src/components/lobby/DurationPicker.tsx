import { TASK_DURATIONS, lobbyToReal } from '../../game/simulation';

/** Duração de uma tarefa, em tempo de Lobby, com o equivalente real. */
export function DurationPicker({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const d = TASK_DURATIONS[value];
  return (
    <div>
      <div className="flex gap-1" role="group" aria-label="Duração da tarefa">
        {TASK_DURATIONS.map((x, i) => (
          <button key={x.label} aria-pressed={value === i} onClick={() => onChange(i)} className={`chip flex-1 justify-center py-1.5 ${value === i ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-400">{d.label} no Lobby ({lobbyToReal(d.ms)} reais)</p>
    </div>
  );
}
