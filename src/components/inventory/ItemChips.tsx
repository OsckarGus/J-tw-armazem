import { ITEMS, type ItemId } from '../../data/items';
import { bagEntries, type ItemBag } from '../../game/inventory';
import { Icon } from '../ui/Icon';

export function ItemIcon({ id, size = 14 }: { id: ItemId; size?: number }) {
  return <Icon name={ITEMS[id].icon} size={size} color={ITEMS[id].color} />;
}

/** Itens de uma recompensa ou de um custo, um chip por item. `names` escreve o nome ao lado. */
export function ItemChips({ bag, names = false, prefix = '' }: { bag: ItemBag; names?: boolean; prefix?: string }) {
  return bagEntries(bag).map(([id, n]) => (
    <span key={id} className="chip py-1 text-slate-200" title={ITEMS[id].name}>
      <ItemIcon id={id} /> {prefix}{n}{names && ` ${ITEMS[id].name}`}
    </span>
  ));
}
