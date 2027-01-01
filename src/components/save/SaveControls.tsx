import { Icon } from '../ui/Icon';
import { useRef, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { downloadJson } from '../../store/db';
import { describeSave, readSaveFile } from '../../store/saveFile';
import type { GameState } from '../../types';

type Msg = { tone: 'ok' | 'err'; text: string } | null;

export function SaveControls() {
  const { state, dispatch, importState, resetGame } = useGame();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, setPending] = useState<{ data: Partial<GameState>; name: string } | null>(null);
  const [resetStep, setResetStep] = useState(0);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = await readSaveFile(f);
    if (!r.ok) return setMsg({ tone: 'err', text: r.error });
    setPending({ data: r.data, name: r.name });
    setMsg(null);
  };

  const alive = state.heroes.filter((h) => h.alive).length;
  const size = new Blob([JSON.stringify(state)]).size;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <section className="panel p-4">
        <h1 className="mb-1 text-lg font-bold">Save local</h1>
        <p className="mb-3 text-sm text-slate-400">
          O progresso é salvo automaticamente no IndexedDB deste navegador. Exporte um arquivo para fazer backup ou levar para outro aparelho.
        </p>
        <dl className="mb-4 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
          <div className="rounded-md bg-ink-900 p-2"><dt className="text-slate-500">Mestre</dt><dd>Nv. {state.master.level}</dd></div>
          <div className="rounded-md bg-ink-900 p-2"><dt className="text-slate-500">Heróis</dt><dd>{alive} vivos</dd></div>
          <div className="rounded-md bg-ink-900 p-2"><dt className="text-slate-500">Torre</dt><dd>Andar {state.tower.bestCleared}</dd></div>
          <div className="rounded-md bg-ink-900 p-2"><dt className="text-slate-500">Tamanho</dt><dd>{(size / 1024).toFixed(1)} KB</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => downloadJson(state)}><Icon name="down" /> Exportar Save (JSON)</button>
          <button className="btn" onClick={() => file.current?.click()}><Icon name="up" /> Importar Save</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        </div>

        {pending && (
          <div className="mt-3 rounded-lg border border-amber-600/50 bg-amber-950/30 p-3 text-sm">
            <p className="mb-2 text-amber-200">
              Substituir o save atual por <span className="font-mono">{pending.name}</span>? O progresso atual será perdido se não foi exportado.
            </p>
            <p className="mb-2 font-mono text-xs text-slate-300">{describeSave(pending.data)}</p>
            <div className="flex gap-2">
              <button className="btn btn-gold" onClick={() => { importState(pending.data); setPending(null); setMsg({ tone: 'ok', text: 'Save importado com sucesso.' }); }}>
                Confirmar importação
              </button>
              <button className="btn" onClick={() => setPending(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {msg && <p className={`mt-3 text-sm ${msg.tone === 'ok' ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
      </section>

      <section className="panel p-4">
        <h2 className="mb-1 font-semibold">Qualidade gráfica</h2>
        <p className="mb-3 text-sm text-slate-400">No Baixo, a Torre e a ilha perdem a iluminação dinâmica e metade das partículas. Use se o celular travar ou esquentar.</p>
        <div className="flex gap-2" role="group" aria-label="Qualidade gráfica">
          {(['alto', 'baixo'] as const).map((g) => (
            <button key={g} className={`btn ${state.settings.graphics === g ? 'btn-primary' : ''}`} aria-pressed={state.settings.graphics === g} onClick={() => dispatch({ type: 'SET_GRAPHICS', graphics: g })}>
              {g === 'alto' ? 'Alto' : 'Baixo'}
            </button>
          ))}
        </div>
      </section>

      <section className="panel border-red-900/50 p-4">
        <h2 className="mb-1 font-semibold text-red-300">Zona de perigo</h2>
        <p className="mb-3 text-sm text-slate-400">Apaga todo o progresso deste navegador. Não tem volta.</p>
        {resetStep === 0 && <button className="btn btn-danger" onClick={() => setResetStep(1)}>Apagar save</button>}
        {resetStep === 1 && (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-danger" onClick={() => setResetStep(2)}>Tenho certeza</button>
            <button className="btn" onClick={() => setResetStep(0)}>Cancelar</button>
          </div>
        )}
        {resetStep === 2 && (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-danger" onClick={() => { resetGame(); setResetStep(0); }}>Apagar definitivamente</button>
            <button className="btn" onClick={() => setResetStep(0)}>Cancelar</button>
          </div>
        )}
      </section>
    </div>
  );
}
