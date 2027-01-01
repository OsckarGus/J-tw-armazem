import { Icon } from '../ui/Icon';
import { DIFFICULTIES, type Difficulty } from '../../data/difficulty';
import { useGame } from '../../store/GameProvider';

/** Seletor global de dificuldade (bloqueado durante expedições). */
export function DifficultyPicker() {
  const { state, dispatch } = useGame();
  const cur = state.settings.difficulty;
  return (
    <div className="panel p-3">
      <div className="label mb-1.5">Dificuldade da Torre</div>
      <div className="grid grid-cols-3 gap-1">
        {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => {
          const def = DIFFICULTIES[d];
          const on = cur === d;
          return (
            <button
              key={d}
              disabled={!!state.expedition}
              onClick={() => dispatch({ type: 'SET_DIFFICULTY', difficulty: d })}
              className={`rounded-md border px-2 py-1.5 text-left text-xs transition ${on ? 'bg-ink-800' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}
              style={on ? { borderColor: def.color } : undefined}
            >
              <div className="font-semibold" style={{ color: def.color }}>{def.label}{d === 'inferno' && <> <Icon name="star" size={10} /></>}</div>
              <div className="font-mono text-[10px] text-slate-400">HP ×{def.hp} · ATQ ×{def.atk} · Prêmios ×{def.reward}</div>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">{DIFFICULTIES[cur].desc}</p>
    </div>
  );
}
