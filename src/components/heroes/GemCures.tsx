import { lobbyText } from '../../data/place';
import type { Hero } from '../../types';
import { GEM_CURE, gemCureError, type GemCure } from '../../game/gemShop';
import { wounded } from '../../game/sanity';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

const TEXT: Record<GemCure, string> = { ferida: 'Curar Ferida Grave', energia: 'Encher energia' };

/** Cura na hora, paga com as Gemas da vida real. */
export function GemCures({ hero }: { hero: Hero }) {
  const { state, dispatch } = useGame();
  const kinds: GemCure[] = [...(wounded(hero) ? ['ferida' as const] : []), ...(hero.energy < 100 ? ['energia' as const] : [])];
  if (!kinds.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map((cure) => {
        const error = gemCureError(state, hero.id, cure);
        return (
          <button key={cure} className="btn min-h-10 flex-1 border-fuchsia-500/50 text-xs text-fuchsia-200" disabled={!!error} title={error ? lobbyText(error) : 'Cura na hora'} onClick={() => dispatch({ type: 'GEM_CURE', heroId: hero.id, cure })}>
            {TEXT[cure]} <Icon name="gem" size={11} /> {GEM_CURE[cure]}
          </button>
        );
      })}
    </div>
  );
}
