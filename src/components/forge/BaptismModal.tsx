import { useState } from 'react';
import { QUALITY_MULT } from '../../game/forgeQuality';
import { validateWeaponName } from '../../game/mythic';
import { ItemIcon } from '../inventory/ItemChips';
import { Modal } from '../ui/Modal';

/** Três golpes perfeitos e um Minério Mítico na bolsa: a peça pode nascer Mítica, com nome próprio. */
export function BaptismModal({ item, ore, onName, onSkip }: { item: string; ore: number; onName: (name: string) => void; onSkip: () => void }) {
  const [name, setName] = useState('');
  const error = validateWeaponName(name);
  return (
    <Modal locked className="max-w-md">
      <form
        className="p-5 text-center"
        onSubmit={(e) => {
          e.preventDefault();
          if (!error) onName(name.trim());
        }}
      >
        <div className="label">Têmpera perfeita</div>
        <h2 className="prism-text text-2xl font-bold">Forja Mítica</h2>
        <p className="mt-2 text-sm text-slate-300">Gaste 1 <ItemIcon id="minerio_mitico" /> Minério Mítico (você tem {ore}) e {item} nasce Mítica: atributos ×{String(QUALITY_MULT.mitica).replace('.', ',')}, nome próprio e passivas que despertam com as vitórias na Torre.</p>
        <label className="mt-4 block text-left text-xs text-slate-400">
          Nome da peça
          <input autoFocus value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Aurora Partida" className="mt-1 min-h-11 w-full rounded-lg border border-ink-600 bg-ink-950 px-3 text-base text-slate-100" />
        </label>
        <p className="mt-1 min-h-4 text-left text-xs text-amber-300">{name && error}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn btn-gold min-h-12 flex-1" disabled={!!error}>Batizar</button>
          <button type="button" className="btn min-h-12 flex-1" onClick={onSkip}>Ficar com a Lendária</button>
        </div>
      </form>
    </Modal>
  );
}
