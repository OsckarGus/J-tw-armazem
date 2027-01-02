import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { RARITY_INFO } from '../../data/heroData';
import { heroStatus } from '../../game/heroes';
import { awayReason } from '../../game/availability';

/** Lista compacta dos moradores do Lobby. */
export function LobbyRoster() {
  const { state } = useGame();
  const { openHero } = useUI();
  const alive = state.heroes.filter((h) => h.alive);

  return (
    <div className="panel p-3">
      <div className="label mb-2">Moradores ({alive.length})</div>
      {alive.length === 0 && <p className="text-xs text-slate-500">O Lobby está vazio. Invoque heróis no Altar.</p>}
      <ul className="max-h-96 space-y-1 overflow-y-auto">
        {alive.map((h) => (
          <li key={h.id}>
            <button onClick={() => openHero(h.id)} className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-ink-800">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: RARITY_INFO[h.rarity].color }} />
              <span className="min-w-0 flex-1 truncate">{h.name}</span>
              <span className="text-slate-400">{heroStatus(h, awayReason(state, h.id))}</span>
              <span className="w-14 shrink-0 whitespace-nowrap text-right font-mono text-yellow-300" title="Energia">EN {Math.floor(h.energy)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
