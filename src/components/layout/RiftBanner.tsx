import { useState } from 'react';
import { createPortal } from 'react-dom';
import { activeRift } from '../../game/forced';
import { useGame } from '../../store/GameProvider';
import { LiveBroadcast } from '../operations/LiveBroadcast';
import { clockText } from '../operations/time';
import { Icon } from '../ui/Icon';

/** Missão Forçada em andamento: faixa vermelha em todas as abas, que abre a transmissão. */
export function RiftBanner() {
  const { state } = useGame();
  const [live, setLive] = useState<string | null>(null);
  const op = activeRift(state);
  return (
    <>
      {op && (
        <button onClick={() => setLive(op.id)} className="flex min-h-10 w-full items-center justify-center gap-2 border-t border-red-500 bg-red-900/90 px-3 py-1.5 text-left text-xs font-semibold text-red-50 sm:text-sm">
          <Icon name="warn" size={12} />
          <span>O Sistema puxou {op.snapshot[0].name} para uma Fenda. <u>Transmissão ao vivo</u></span>
          <span className="font-mono text-red-200">{clockText(op.endsAt - Date.now())}</span>
        </button>
      )}
      {/* o desfoque do cabeçalho prenderia a janela dentro dele */}
      {live && createPortal(<LiveBroadcast operationId={live} onClose={() => setLive(null)} />, document.body)}
    </>
  );
}
