import type { EquipItem } from '../../types';
import { durabilityOf, maxDurability, repairCost, repairError, type GearRef } from '../../game/durability';
import { itemCount } from '../../game/inventory';
import { useGame } from '../../store/GameProvider';
import { ItemIcon } from '../inventory/ItemChips';
import { Icon } from '../ui/Icon';

/** Conserto na Oficina e, se houver, o Tônico. Some quando a peça está nova. */
export function RepairButtons({ item, piece }: { item: EquipItem; piece: GearRef }) {
  const { state, dispatch } = useGame();
  if (durabilityOf(item) >= maxDurability(item)) return null;
  const cost = repairCost(state, item);
  const error = repairError(state, piece);
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      <button className="btn min-h-10 flex-1 px-2 text-xs" disabled={!!error} title={error ?? 'Conserto na hora, na Oficina'} onClick={() => dispatch({ type: 'REPAIR_ITEM', piece })}>
        <Icon name="hammer" size={11} /> Reparar <Icon name="gold" size={10} />{cost.gold} <ItemIcon id="minerio_ferro" size={10} />{cost.minerio_ferro}{!!cost.minerio_cristal && <> <ItemIcon id="minerio_cristal" size={10} />{cost.minerio_cristal}</>}
      </button>
      {itemCount(state, 'tonico_reparo') > 0 && (
        <button className="btn min-h-10 px-2 text-xs" disabled={!!repairError(state, piece, true)} title="Devolve 50% da durabilidade" onClick={() => dispatch({ type: 'REPAIR_ITEM', piece, tonic: true })}>
          <ItemIcon id="tonico_reparo" /> Tônico ({itemCount(state, 'tonico_reparo')})
        </button>
      )}
    </div>
  );
}
