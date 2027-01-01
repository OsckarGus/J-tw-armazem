import { ITEMS } from '../../data/items';
import { dayKey } from '../../game/missions';
import { boatIsIn, merchantOffers, offerSold } from '../../game/merchant';
import { useGame } from '../../store/GameProvider';
import { ItemIcon } from '../inventory/ItemChips';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';

/** Barco Mercador: quatro ofertas do dia, uma compra de cada. */
export function MerchantDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const day = dayKey();
  const offers = merchantOffers(day, state.lobby.rank);
  return (
    <Modal onClose={onClose} className="max-w-md p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold text-amber-200">Barco Mercador</h2>
        <button onClick={onClose} className="px-2 text-xl text-slate-400 hover:text-white" aria-label="Fechar">×</button>
      </div>
      {!boatIsIn(day) ? <p className="text-sm text-slate-300">O cais está vazio hoje. O barco vem e vai: volte amanhã para conferir.</p> : (
        <>
          <p className="mb-3 text-xs text-slate-400">Parte à meia-noite. Patentes mais altas trazem mais itens pelo mesmo preço.</p>
          <ul className="space-y-2">
            {offers.map((o) => {
              const sold = offerSold(state, o);
              return (
                <li key={o.id} className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 p-2.5">
                  <ItemIcon id={o.item} size={28} />
                  <div className="min-w-0 flex-1"><div className="text-sm">{o.qty} {ITEMS[o.item].name}</div></div>
                  <button className="btn btn-gold min-h-10 text-xs" disabled={sold || state.currency.gold < o.gold} onClick={() => dispatch({ type: 'BUY_OFFER', id: o.id })}>
                    {sold ? 'Vendido' : <><Icon name="gold" /> {o.gold}</>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Modal>
  );
}
