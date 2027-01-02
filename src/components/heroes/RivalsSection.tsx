import type { Hero } from '../../types';
import { RIVALRY, reconcileError, rivalsOf } from '../../game/rivalry';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { Icon } from '../ui/Icon';

/** Inimizades do herói e a conversa que as alivia. */
export function RivalsSection({ hero }: { hero: Hero }) {
  const { state, dispatch } = useGame();
  const { openHero } = useUI();
  const rivals = rivalsOf(state, hero.id).slice(0, 5);
  if (!rivals.length) return null;
  return (
    <section>
      <div className="label mb-1" title="Na luta, um herói desarmado pode se voltar contra um rival armado.">Inimizades</div>
      <ul className="space-y-1.5">
        {rivals.map(({ otherId, points, band }) => {
          const error = reconcileError(state, hero.id, otherId);
          return (
            <li key={otherId} className="flex items-center gap-2 text-xs">
              <Icon name="swords" color={band ? '#f87171' : '#64748b'} />
              <button className="min-h-10 min-w-0 flex-1 truncate text-left hover:underline" onClick={() => openHero(otherId)}>{state.heroes.find((h) => h.id === otherId)?.name}</button>
              <span className={`chip ${band === 'inimigo' ? 'border-red-500/60 text-red-300' : band ? 'border-orange-500/60 text-orange-300' : 'text-slate-400'}`}>{band === 'inimigo' ? 'Inimigo' : band ? 'Rival' : 'Atrito'} {points}</span>
              <button className="btn min-h-10 px-2 text-xs" disabled={!!error} title={error ?? `${RIVALRY.reconcile} de rivalidade. Uma vez por semana.`} onClick={() => dispatch({ type: 'RECONCILE', a: hero.id, b: otherId })}>Reconciliar <Icon name="gold" size={10} />{RIVALRY.reconcileGold}</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
