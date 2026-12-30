import type { BuildingId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { AUTO_RESOLVE_MS, defenders, repairCost } from '../../game/invasion/invasion';
import { BUILDING_INFO } from '../../game/simulation';

/** Alerta da Fenda Instável, início da defesa, resultado e reparos. */
export function InvasionPanel({ onStart, running }: { onStart: () => void; running: boolean }) {
  const { state, dispatch } = useGame();
  const inv = state.invasion;
  const p = inv.pending;
  const damaged = Object.entries(inv.damaged) as [BuildingId, NonNullable<(typeof inv.damaged)[BuildingId]>][];
  const cost = repairCost(Math.max(1, state.tower.bestCleared));
  const now = Date.now();

  return (
    <>
      {p && !running && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-red-500/60 bg-red-950/50 px-3 py-2 text-sm">
          <span className="animate-pulse font-mono text-red-300">⚠ FENDA INSTÁVEL · nível {p.level}</span>
          <span className="text-xs text-red-200/80">
            {defenders(state).length} defensor(es) na ilha · resolve sozinha em {Math.max(0, Math.ceil((p.since + AUTO_RESOLVE_MS - now) / 3600_000))}h
          </span>
          <button className="btn btn-danger ml-auto" disabled={!!state.expedition || !defenders(state).length} onClick={onStart}>
            Iniciar Defesa ▸
          </button>
        </div>
      )}
      {inv.lastResult && !p && now - inv.lastResult.at < 10 * 60_000 && (
        <div className={`mb-2 rounded-lg border px-3 py-2 text-xs ${inv.lastResult.victory ? 'border-emerald-600/50 bg-emerald-950/30 text-emerald-200' : 'border-red-700/50 bg-red-950/30 text-red-200'}`}>
          {inv.lastResult.victory ? 'Fenda selada!' : 'A horda passou pelos defensores.'} +{inv.lastResult.rewards.gold} Ouro · +{inv.lastResult.rewards.ferro} Ferro
          {inv.lastResult.rewards.essence > 0 && ` · +${inv.lastResult.rewards.essence} Essência`}
          {inv.lastResult.ko.length > 0 && ` · ${inv.lastResult.ko.length} herói(s) nocauteado(s)`}
        </div>
      )}
      {damaged.length > 0 && (
        <div className="mb-2 rounded-lg border border-amber-700/50 bg-amber-950/20 p-2 text-xs">
          <div className="mb-1 font-semibold text-amber-200">Prédios danificados (não podem ser usados)</div>
          {damaged.map(([b, d]) => (
            <div key={b} className="flex items-center gap-2 py-0.5">
              <span className="flex-1">{BUILDING_INFO[b].name}</span>
              {d.repairEndsAt ? (
                <span className="font-mono text-amber-300">reparando · {Math.max(0, Math.ceil((d.repairEndsAt - now) / 60_000))} min</span>
              ) : (
                <button className="btn btn-gold px-2 py-0.5 text-xs" disabled={state.currency.gold < cost.gold} onClick={() => dispatch({ type: 'REPAIR', building: b })}>
                  Reparar ({cost.gold} Ouro · {Math.round(cost.ms / 60_000)} min)
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
