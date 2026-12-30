import { useState } from 'react';
import type { Hero } from '../../types';
import { tacticError, tacticFor, tacticText } from '../../game/tactics/tactics';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';
import { SiegeMission } from './SiegeMission';
import { StealthMission } from './StealthMission';

/** Preparação Tática dos andares de chefe: opcional, uma por expedição. */
export function TacticPanel({ floor, heroes, onRestore }: { floor: number; heroes: Hero[]; onRestore: (floor: number, ids: string[]) => void }) {
  const { state, dispatch } = useGame();
  // o grupo fica congelado enquanto a missão está aberta
  const [mission, setMission] = useState<{ kind: 'furtivo' | 'cerco'; heroes: Hero[] } | null>(null);
  const ids = heroes.map((h) => h.id);
  const error = tacticError(state, floor, ids);
  const applied = tacticFor(state, floor, ids);
  const pending = state.tactic;
  const names = pending?.heroIds.map((id) => state.heroes.find((h) => h.id === id)?.name).filter(Boolean).join(', ');

  const stealth = () => {
    dispatch({ type: 'TACTIC_BEGIN', floor, heroIds: ids, result: null });
    setMission({ kind: 'furtivo', heroes });
  };

  return (
    <div className="panel p-3">
      <h2 className="font-bold text-indigo-200">Preparação Tática <span className="text-xs font-normal text-slate-500">opcional, uma por expedição</span></h2>
      {pending && !mission ? (
        <div className={`mt-2 rounded-lg border p-2 text-sm ${applied ? 'border-emerald-600/60 bg-emerald-950/20' : 'border-ink-700 bg-ink-900'}`}>
          <div className="font-semibold">{pending.result.kind === 'furtivo' ? 'Reconhecimento Furtivo' : 'Cerco de Ondas'} · Andar {pending.floor}</div>
          <ul className={`mt-1 text-xs ${applied ? 'text-emerald-200' : 'text-slate-400'}`}>
            {tacticText(pending.result).map((x) => <li key={x} className="first-letter:uppercase">{x}</li>)}
          </ul>
          {!applied && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-amber-300">
              Vale só para o grupo {names}.
              <button className="btn min-h-10 text-xs" onClick={() => onRestore(pending.floor, pending.heroIds)}>Escolher este grupo</button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button className="btn min-h-12 flex-col items-start !gap-0 text-left" disabled={!!error} onClick={stealth}>
              <span className="flex items-center gap-1.5"><Icon name="moon" /> Reconhecimento Furtivo</span>
              <span className="text-[11px] font-normal text-slate-400">Chefe com 85% do HP e o grupo ataca primeiro. Se detectado, chefe com +10% de ATQ.</span>
            </button>
            <button className="btn min-h-12 flex-col items-start !gap-0 text-left" disabled={!!error} onClick={() => setMission({ kind: 'cerco', heroes })}>
              <span className="flex items-center gap-1.5"><Icon name="shield" /> Cerco de Ondas</span>
              <span className="text-[11px] font-normal text-slate-400">Pula as ondas repelidas, mas o grupo entra com a vida que sobrou.</span>
            </button>
          </div>
          {error && <p className="mt-1.5 text-xs text-slate-500">{error}</p>}
        </>
      )}
      {mission?.kind === 'furtivo' && <StealthMission heroes={mission.heroes} floor={floor} onClose={() => setMission(null)} />}
      {mission?.kind === 'cerco' && <SiegeMission heroes={mission.heroes} floor={floor} onClose={() => setMission(null)} />}
    </div>
  );
}
