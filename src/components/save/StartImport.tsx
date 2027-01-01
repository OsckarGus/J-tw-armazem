import { Icon } from '../ui/Icon';
import { useRef, useState } from 'react';
import type { GameState } from '../../types';
import { useGame } from '../../store/GameProvider';
import { describeSave, readSaveFile } from '../../store/saveFile';

/** Na tela inicial: carrega um save exportado em vez de fazer o diagnóstico do zero. */
export function StartImport() {
  const { importState } = useGame();
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ data: Partial<GameState>; name: string } | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = await readSaveFile(f);
    if (r.ok) {
      setPending({ data: r.data, name: r.name });
      setError(null);
    } else {
      setPending(null);
      setError(r.error);
    }
  };

  return (
    <div className="mt-5 border-t border-ink-700 pt-4">
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      {!pending ? (
        <button className="btn w-full py-2" onClick={() => file.current?.click()}>
          <Icon name="up" /> Já tenho um save: importar arquivo .json
        </button>
      ) : (
        <div className="rounded-lg border border-emerald-600/50 bg-emerald-950/30 p-3 font-sans text-sm">
          <p className="text-emerald-200">Save encontrado:</p>
          <p className="mb-3 font-mono text-xs text-slate-300">{describeSave(pending.data)}</p>
          <div className="flex gap-2">
            <button className="btn btn-primary flex-1" onClick={() => importState(pending.data)}>Carregar este save <Icon name="play" size={10} /></button>
            <button className="btn" onClick={() => setPending(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 font-sans text-sm text-red-300">{error}</p>}
      <p className="mt-2 font-sans text-[11px] text-slate-500">
        Para trazer o progresso de outro aparelho ou do arquivo .html: lá, abra a aba Save e toque em Exportar Save.
      </p>
    </div>
  );
}
