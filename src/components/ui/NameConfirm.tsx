import { useState } from 'react';
import { nameMatches } from '../../game/soulStones';

/** Confirmação sem volta: o botão só acende com o nome do herói digitado (ou direto, quando `simple`). */
export function NameConfirm({ name, text, action, simple, onConfirm, onCancel }: { name: string; text: string; action: string; simple?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = simple || nameMatches({ name }, typed);
  return (
    <form
      className="mt-3 rounded-lg border border-red-900/70 bg-red-950/20 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onConfirm();
      }}
    >
      <p className="text-sm text-slate-200">{text}</p>
      {!simple && (
        <label className="mt-2 block text-xs text-slate-400">
          Digite <b className="text-slate-200">{name}</b> para confirmar
          <input autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-ink-600 bg-ink-950 px-3 text-base text-slate-100" />
        </label>
      )}
      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn btn-danger min-h-11 flex-1" disabled={!ok}>{action}</button>
        <button type="button" className="btn min-h-11 flex-1" onClick={onCancel}>Voltar</button>
      </div>
    </form>
  );
}
