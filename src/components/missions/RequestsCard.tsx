import { requestText } from '../../game/requests';
import { itemCount } from '../../game/inventory';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { Icon } from '../ui/Icon';

/** Pedidos espontâneos dos heróis para hoje. */
export function RequestsCard() {
  const { state, dispatch } = useGame();
  const { openHero } = useUI();
  const list = state.lobby.requests.filter((r) => r.done || state.heroes.some((h) => h.id === r.heroId && h.alive));
  if (!list.length) return null;
  return (
    <section className="panel mb-3 p-3">
      <div className="label mb-1.5">Pedidos dos heróis</div>
      <ul className="space-y-1.5">
        {list.map((r) => {
          const h = state.heroes.find((x) => x.id === r.heroId);
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
              <button className="font-semibold text-amber-200 hover:underline" onClick={() => h && openHero(h.id)}>{h?.name}</button>
              <span className={`min-w-0 flex-1 ${r.done ? 'text-slate-500 line-through' : 'text-slate-200'}`}>“{requestText(state, r)}”</span>
              {r.done ? <span className="text-xs text-emerald-300"><Icon name="check" /> Atendido</span>
                : r.kind === 'item' ? <button className="btn min-h-10 text-xs" disabled={itemCount(state, r.item) < 1} onClick={() => dispatch({ type: 'DELIVER_REQUEST', id: r.id })}>Entregar ({itemCount(state, r.item)})</button>
                  : <span className="text-xs text-slate-400">{r.kind === 'folga' ? 'Deixe sem tarefa' : 'Mande os dois ao Treino'}</span>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Atender dá +3 de Fé e +10 de sanidade. Esquecer até a meia-noite custa 3 de sanidade.</p>
    </section>
  );
}
