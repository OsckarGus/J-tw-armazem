import { useState } from 'react';
import type { BuildingId, Hero } from '../../types';
import { BUILDING_INFO, TASK_DURATIONS, lobbyToReal, LOBBY_TIME_SCALE, orderError } from '../../game/simulation';
import { Icon, type IconName } from '../ui/Icon';
import { useGame } from '../../store/GameProvider';
import { isAway } from '../../game/availability';
import { DurationPicker } from '../lobby/DurationPicker';

const ICON: Record<BuildingId, IconName> = { training: 'sword', library: 'book', kitchen: 'ration', forge: 'hammer', alchemy: 'flask', carpentry: 'wood', mansion: 'house', maze: 'maze' };

/** Botões para designar o herói a um prédio com duração. */
export function TaskButtons({ hero, compact = false }: { hero: Hero; compact?: boolean }) {
  const { state, dispatch } = useGame();
  const [dur, setDur] = useState(1);
  if (!hero.alive || isAway(state, hero.id)) return null;

  if (hero.task) {
    const left = Math.ceil((Math.max(0, hero.task.endsAt - Date.now()) * LOBBY_TIME_SCALE) / 60_000);
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-slate-300">
          <Icon name={ICON[hero.task.building]} /> {BUILDING_INFO[hero.task.building].name} · faltam {left >= 60 ? `${Math.floor(left / 60)} h ${left % 60} min` : `${left} min`} no Lobby ({lobbyToReal(Math.ceil(left / LOBBY_TIME_SCALE) * LOBBY_TIME_SCALE * 60_000)} reais)
        </span>
        <button className="btn ml-auto px-2 py-1 text-xs" onClick={() => dispatch({ type: 'CANCEL_TASK', heroId: hero.id })}>
          Chamar de volta
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {!compact && <DurationPicker value={dur} onChange={setDur} />}
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
        {(Object.keys(BUILDING_INFO) as BuildingId[]).filter((b) => !orderError(state, hero, b)).map((b) => (
          <button
            key={b}
            className="btn px-1 py-1 text-xs"
            disabled={hero.energy < 5 && b !== 'mansion'}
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
