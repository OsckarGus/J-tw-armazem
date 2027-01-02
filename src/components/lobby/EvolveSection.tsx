import { useState } from 'react';
import type { BuildingId } from '../../types';
import { evolveCost, evolveError } from '../../game/buildings';
import { QUALITY_COLOR, QUALITY_NAME } from '../../game/forgeQuality';
import type { ItemBag } from '../../game/inventory';
import { BUILDING_INFO, WORK_QUALITY, buildingLevel, powerLabel } from '../../game/simulation';
import { MAX_BUILDING_LEVEL } from '../../game/tower';
import { useGame } from '../../store/GameProvider';
import { ItemChips } from '../inventory/ItemChips';
import { CraftMinigame } from '../minigames/CraftMinigame';
import { Icon } from '../ui/Icon';

const FREE: BuildingId[] = ['training', 'library', 'kitchen'];

/** Nível, qualidade da obra e evolução paga de um prédio. */
export function EvolveSection({ building }: { building: BuildingId }) {
  const { state, dispatch } = useGame();
  const [working, setWorking] = useState(false);
  const level = buildingLevel(state, building);
  const quality = state.island.quality?.[building];
  const error = evolveError(state, building);
  const { gold, gems: _, ...bag } = evolveCost(level);
  if (working) {
    return (
      <CraftMinigame
        title={`Obra: ${BUILDING_INFO[building].name}`}
        game="obra"
        onCancel={() => setWorking(false)}
        onDone={(strikes) => {
          dispatch({ type: 'EVOLVE_BUILDING', building, strikes });
          setWorking(false);
        }}
      />
    );
  }
  return (
    <section className="rounded-lg border border-ink-700 bg-ink-900 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{level ? <>Nível {level}/{MAX_BUILDING_LEVEL} <span className="text-slate-400">· bônus {powerLabel(state, building)}</span></> : 'Não construído'}</span>
        {quality && <span className="text-xs" style={{ color: QUALITY_COLOR[quality] }}>Obra {QUALITY_NAME[quality]} (+{Math.round(WORK_QUALITY[quality] * 100)}%)</span>}
      </div>
      {level < MAX_BUILDING_LEVEL ? (
        <>
          <div className="mt-2 flex flex-wrap gap-1 font-mono text-xs"><span className="chip text-amber-300"><Icon name="gold" /> {gold}</span><ItemChips bag={bag as ItemBag} /></div>
          <button className="btn btn-gold mt-2 min-h-11 w-full text-sm" disabled={!!error} onClick={() => setWorking(true)}>{error ?? (level ? `Evoluir para o nível ${level + 1}` : 'Construir')}</button>
          {FREE.includes(building) && <p className="mt-1.5 text-xs text-slate-500">A 1ª vitória em andares novos também sobe Centro de Treino, Biblioteca e Restaurante de graça.</p>}
        </>
      ) : <p className="mt-1.5 text-xs text-amber-300">No nível máximo.</p>}
    </section>
  );
}
