import { FLANK_INFO, FLANK, flankError, flankKind, flankOptions } from '../../game/flank';
import { MAX_PARTY, canJoin } from '../../game/tower';
import { useGame } from '../../store/GameProvider';
import type { Hero } from '../../types';
import { SquadButtons } from '../heroes/SquadButtons';
import { Icon } from '../ui/Icon';
import { PartyPicker } from './PartyPicker';
import { forecastColor, useForecast } from './useForecast';

/** Operação Dividida: escolha opcional do segundo grupo, com a previsão da frente dele. */
export function FlankPanel({ floor, main, ids, open, onOpen, onChange }: { floor: number; main: string[]; ids: string[]; open: boolean; onOpen: (on: boolean) => void; onChange: (ids: string[]) => void }) {
  const { state } = useGame();
  const info = FLANK_INFO[flankKind(floor)!];
  const party = ids.map((id) => state.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const forecast = useForecast(party, floor, flankOptions(state, floor, ids));
  const heroes = state.heroes.filter((h) => h.alive && !main.includes(h.id)).sort((a, b) => b.level - a.level);
  const error = flankError(state, floor, main, ids);
  return (
    <div className="panel p-3">
      <label className="flex min-h-10 cursor-pointer items-center gap-2">
        <input type="checkbox" className="h-5 w-5 accent-sky-400" checked={open} onChange={(e) => onOpen(e.target.checked)} />
        <span className="font-bold text-sky-200">Operação Dividida: {info.name}</span>
      </label>
      <p className="mt-1 text-xs text-slate-400">Um segundo grupo luta ao mesmo tempo, longe da sua tela. Se vencer: {info.win}. Se perder: {info.lose}.</p>
      {open && (
        <div className="mt-2">
          <p className="mb-2 text-xs text-red-300"><Icon name="cross" size={10} /> A morte é permanente nas duas frentes.</p>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300">2º grupo ({ids.length}/{MAX_PARTY}, mínimo {FLANK.min}){forecast && <> · <span className={forecastColor(forecast.wins)}>{forecast.wins}/10 vitórias</span> · {forecast.deaths.toFixed(1)} mortes/batalha</>}</div>
            <SquadButtons can={(id) => heroes.some((h) => h.id === id && !canJoin(h, state))} onPick={onChange} />
          </div>
          <PartyPicker heroes={heroes} party={ids} onToggle={(id) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < MAX_PARTY ? [...ids, id] : ids)} />
          {error && <p className="mt-2 text-xs text-amber-300">{error}</p>}
        </div>
      )}
    </div>
  );
}
