import { useState } from 'react';
import type { BuildingId, Hero } from '../../types';
import { BUILDING_INFO, TASK_DURATIONS } from '../../game/simulation';
import { Icon, type IconName } from '../ui/Icon';
import { useGame } from '../../store/GameProvider';
import { isAway } from '../../game/availability';
import { forgeUnlocked } from '../../game/forge';

const ICON: Record<BuildingId, IconName> = { training: 'sword', library: 'book', kitchen: 'ration', forge: 'hammer', alchemy: 'flask' };

/** Botões para designar o herói a um prédio com duração. */
export function TaskButtons({ hero, compact = false }: { hero: Hero; compact?: boolean }) {
  const { state, dispatch } = useGame();
  const [dur, setDur] = useState(1);
  const open = forgeUnlocked(state);
  if (!hero.alive || isAway(state, hero.id)) return null;

  if (hero.task) {
    const left = Math.max(0, hero.task.endsAt - Date.now());
    const min = Math.ceil(left / 60_000);
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-slate-300">
          <Icon name={ICON[hero.task.building]} /> {BUILDING_INFO[hero.task.building].name} · {min >= 60 ? `${Math.floor(min / 60)}h${min % 60}m` : `${min} min`} restantes
        </span>
        <button className="btn ml-auto px-2 py-1 text-xs" onClick={() => dispatch({ type: 'CANCEL_TASK', heroId: hero.id })}>
          Chamar de volta
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {!compact && (
        <div className="flex gap-1">
          {TASK_DURATIONS.map((d, i) => (
            <button key={d.label} onClick={() => setDur(i)} className={`chip flex-1 justify-center py-1 ${dur === i ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
              {d.label}
            </button>
          ))}
        </div>
      )}
      <div className={`grid gap-1 ${open ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {(Object.keys(BUILDING_INFO) as BuildingId[]).filter((b) => b !== 'forge' || open).map((b) => (
          <button
            key={b}
            className="btn px-1 py-1 text-xs"
            disabled={hero.energy < 5}
            title={BUILDING_INFO[b].desc}
            onClick={() => dispatch({ type: 'ASSIGN', heroId: hero.id, building: b, ms: TASK_DURATIONS[dur].ms })}
          >
            <Icon name={ICON[b]} /> {BUILDING_INFO[b].verb}
          </button>
        ))}
      </div>
    </div>
  );
}
