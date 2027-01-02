import { useGame } from '../../store/GameProvider';
import { partyRivals } from '../../game/rivalry';
import { Icon } from '../ui/Icon';

/** Aviso de rivais no mesmo grupo. */
export function RivalWarning({ ids }: { ids: string[] }) {
  const { state } = useGame();
  const name = (id: string) => state.heroes.find((h) => h.id === id)?.name ?? '?';
  return partyRivals(state, ids).map(({ a, b, band }) => (
    <p key={a + b} className="mt-1.5 flex items-start gap-1.5 rounded border border-red-900/70 bg-red-950/40 px-2 py-1.5 text-xs text-red-200">
      <Icon name="warn" className="mt-0.5 shrink-0" /> <span>{name(a)} e {name(b)} são {band === 'inimigo' ? 'inimigos' : 'rivais'}. Se um ficar sem arma na luta, pode atacar o outro.</span>
    </p>
  ));
}
