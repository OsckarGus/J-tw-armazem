import { useState } from 'react';
import { FAIRY_BRIBE, bribeError, fairyHint, hintBought, hintFloor } from '../../game/fairy';
import { potentialKnown } from '../../game/potential';
import { useGame } from '../../store/GameProvider';
import { MODE_INFO } from '../../data/floorModes';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';

/** Conversa com a Fada Guia: dica do próximo andar e Potencial revelado, por um preço. */
export function FairyDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const hidden = state.heroes.filter((h) => h.alive && !potentialKnown(h));
  const [pick, setPick] = useState('');
  const reveal = hidden.some((h) => h.id === pick) ? pick : (hidden[0]?.id ?? null);
  const floor = hintFloor(state);
  const bought = hintBought(state, floor);
  const error = bribeError(state);
  const hint = bought ? fairyHint(state, floor) : null;
  return (
    <Modal onClose={onClose} className="max-w-md p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold text-emerald-200">Isel, a Fada Guia</h2>
        <button onClick={onClose} className="px-2 text-xl text-slate-400 hover:text-white" aria-label="Fechar">×</button>
      </div>
      {hint ? (
        <div className="space-y-2 text-sm">
          <p className="italic text-emerald-100/80">“Você pagou, então escute. Andar {hint.floor}.”</p>
          <dl className="space-y-1.5 rounded-lg border border-ink-700 bg-ink-900 p-3">
            <div><dt className="label">Inimigos</dt><dd>{hint.monsters.join(', ')} · {hint.waves} {hint.waves > 1 ? 'ondas' : 'onda'}</dd></div>
            <div><dt className="label">No fim</dt><dd className="text-rose-300">{hint.final}</dd></div>
            {hint.mode && <div><dt className="label">{MODE_INFO[hint.mode].name}</dt><dd>{MODE_INFO[hint.mode].desc}</dd></div>}
            {hint.bossSkills && <div><dt className="label">O que ele faz</dt><dd>{hint.bossSkills}</dd></div>}
            <div><dt className="label">Poder recomendado</dt><dd className="font-mono text-amber-300">PWR {hint.power} somando o grupo</dd></div>
          </dl>
          <p className="text-xs text-slate-400">Uma dica por andar por dia.</p>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="italic text-emerald-100/80">“Eu já vi o Andar {floor}. Você, ainda não. Interessado? Nada é de graça na Torre.”</p>
          {hidden.length > 0 && (
            <label className="block text-xs text-slate-300">
              Ela também lê o Potencial de um herói:
              <select className="mt-1 min-h-10 w-full rounded-lg border border-ink-600 bg-ink-900 px-2 text-sm" value={reveal ?? ''} onChange={(e) => setPick(e.target.value)}>
                {hidden.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.rarity} {h.rarity > 1 ? 'estrelas' : 'estrela'}, Nv.{h.level})</option>)}
              </select>
            </label>
          )}
          <button className="btn btn-gold min-h-11 w-full" disabled={!!error} onClick={() => dispatch({ type: 'BRIBE_FAIRY', revealId: reveal })}>
            <Icon name="gem" /> Subornar por {FAIRY_BRIBE} Gemas
          </button>
          {error && <p className="text-xs text-amber-300">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
