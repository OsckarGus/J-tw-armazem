import { useGame } from '../../store/GameProvider';
import { MANUAL_DAMAGE, MANUAL_WORK, MAX_MANUAL, bossTitleOf, manualError, manualLevel } from '../../game/bestiary';
import { Progress } from './CarpentrySection';

/** Biblioteca: Manuais Táticos sobre os chefes já enfrentados. */
export function ManualsSection({ manned }: { manned: boolean }) {
  const { state, dispatch } = useGame();
  const { project } = state.library;
  const seen = [...state.bestiary.seen].reverse();
  return (
    <section>
      <h3 className="label mb-1">Manuais Táticos</h3>
      <p className="text-xs text-slate-400">Cada nível dá +{MANUAL_DAMAGE * 100}% de dano contra o chefe e tira 1/3 do medo dele. Enquanto escreve, quem estuda ganha metade.</p>
      {project && (
        <div className="mt-2 rounded-lg border border-violet-700/60 bg-violet-950/30 p-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span>{bossTitleOf(project.boss)}, nível {manualLevel(state, project.boss) + 1}</span>
            <button className="btn min-h-10 px-2 py-1 text-xs" onClick={() => dispatch({ type: 'MANUAL_CANCEL' })}>Abandonar</button>
          </div>
          <Progress k={project.progress / MANUAL_WORK[manualLevel(state, project.boss)]} color="bg-violet-400" />
          {!manned && <p className="mt-1.5 text-xs text-amber-300">Parado: designe um herói para a Biblioteca.</p>}
        </div>
      )}
      {!seen.length && <p className="mt-2 text-xs text-slate-500">Enfrente um chefe da Torre para poder estudá-lo.</p>}
      <ul className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
        {seen.map((b) => {
          const level = manualLevel(state, b);
          const err = manualError(state, b);
          return (
            <li key={b} className="flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-sm">
              <span className="min-w-0 flex-1">{bossTitleOf(b)} <span className="text-xs text-slate-500">nível {level}/{MAX_MANUAL}</span></span>
              <button className="btn min-h-10 shrink-0 px-2 text-xs" disabled={!!err} title={err ?? undefined} onClick={() => dispatch({ type: 'MANUAL_START', boss: b })}>
                {level >= MAX_MANUAL ? 'Completo' : `Escrever (${MANUAL_WORK[level]} min)`}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
