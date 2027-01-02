import { ROOMS } from '../../data/lobbyHall';
import { bathError, isBathing } from '../../game/lobbyHall';
import { onIsland } from '../../game/availability';
import { bagEntries } from '../../game/inventory';
import { finalName, floorConfig } from '../../game/tower';
import { sanityMax } from '../../game/sanity';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import type { RoomId } from '../../types';
import { ItemChips } from '../inventory/ItemChips';
import { Modal } from '../ui/Modal';

/** Janela das salas que não são prédios: Armazém, Banhos, Capela, Troféus e Mirante. */
export function RoomPanel({ room, onClose }: { room: RoomId; onClose: () => void }) {
  return (
    <Modal onClose={onClose} className="max-w-lg p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{ROOMS[room].name}</h2>
          <p className="text-xs text-slate-400">{ROOMS[room].desc}</p>
        </div>
        <button onClick={onClose} className="min-h-10 min-w-10 text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
      </div>
      {room === 'armazem' && <Store onClose={onClose} />}
      {room === 'banhos' && <Baths />}
      {room === 'capela' && <Chapel onClose={onClose} />}
      {room === 'salao3' && <Trophies />}
      {room === 'salao4' && <p className="text-sm text-slate-300">Daqui se vê a Torre inteira, menos o topo. Ninguém do Lobby viu o topo.</p>}
    </Modal>
  );
}

function Store({ onClose }: { onClose: () => void }) {
  const { state } = useGame();
  const { setTab } = useUI();
  return (
    <div className="space-y-3">
      {bagEntries(state.inventory).length ? <div className="flex flex-wrap gap-1.5"><ItemChips bag={state.inventory} names /></div> : <p className="text-sm text-slate-400">Prateleiras vazias. A Torre e as Masmorras enchem isto aqui.</p>}
      <button className="btn min-h-10 w-full" onClick={() => { onClose(); setTab('inventario'); }}>Abrir o Inventário</button>
    </div>
  );
}

function Baths() {
  const { state, dispatch } = useGame();
  const people = onIsland(state);
  return (
    <ul className="max-h-[55vh] space-y-1.5 overflow-y-auto">
      {people.map((h) => {
        const here = isBathing(h);
        const no = here ? null : bathError(state, h);
        return (
          <li key={h.id} className="flex items-center gap-2 rounded-lg border border-ink-700 p-2">
            <span className="min-w-0 flex-1 text-sm"><span className="block truncate">{h.name}</span><span className="text-xs text-slate-400">{no ?? `Sanidade ${Math.floor(h.sanity)}/${sanityMax(h)}${h.task ? ' · larga a tarefa' : ''}`}</span></span>
            <button className="btn min-h-10 px-3 text-xs" disabled={!!no} onClick={() => dispatch({ type: 'BATH', heroId: h.id })}>{here ? 'Sair' : 'Descansar'}</button>
          </li>
        );
      })}
      {!people.length && <li className="text-sm text-slate-400">Ninguém no Lobby agora.</li>}
    </ul>
  );
}

function Chapel({ onClose }: { onClose: () => void }) {
  const { state } = useGame();
  const { setTab } = useUI();
  const n = state.memorial.length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-300">{n ? `${n} ${n === 1 ? 'vela acesa' : 'velas acesas'}. Ninguém as apaga.` : 'Nenhuma vela acesa. Que continue assim.'}</p>
      {n > 0 && <p className="text-xs text-slate-400">{state.memorial.slice(-6).reverse().map((m) => m.name).join(', ')}{n > 6 ? '…' : ''}</p>}
      <button className="btn min-h-10 w-full" onClick={() => { onClose(); setTab('memorial'); }}>Abrir o Memorial</button>
    </div>
  );
}

function Trophies() {
  const { state } = useGame();
  const list = Array.from({ length: Math.floor(state.tower.bestCleared / 5) }, (_, i) => ({ floor: (i + 1) * 5, name: finalName(floorConfig((i + 1) * 5)) })).reverse();
  return (
    <ul className="max-h-[55vh] space-y-1 overflow-y-auto text-sm">
      {list.map((b) => <li key={b.floor} className="flex justify-between gap-2"><span>{b.name}</span><span className="font-mono text-xs text-slate-400">Andar {b.floor}</span></li>)}
    </ul>
  );
}
