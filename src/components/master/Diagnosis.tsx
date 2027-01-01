import { Icon } from '../ui/Icon';
import { useMemo, useState } from 'react';
import { QUESTIONS, LIKERT } from '../../data/questions';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';
import { useGame } from '../../store/GameProvider';
import type { Answers } from '../../game/master';
import { StartImport } from '../save/StartImport';

interface Props {
  /** Presente quando é refazer o diagnóstico (permite cancelar). */
  onCancel?: () => void;
  onDone?: () => void;
}

export function Diagnosis({ onCancel, onDone }: Props) {
  const { state, dispatch } = useGame();
  const [page, setPage] = useState(-1);
  const [answers, setAnswers] = useState<Answers>({});
  const [name, setName] = useState(state.master.name === 'Mestre' ? '' : state.master.name);

  const pillar = PILLARS[page];
  const questions = useMemo(() => QUESTIONS.filter((q) => q.pillar === pillar), [pillar]);
  const answered = Object.keys(answers).length;
  const pageDone = questions.every((q) => answers[q.id]);

  const next = () => {
    if (page < PILLARS.length - 1) {
      setPage(page + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (name.trim()) dispatch({ type: 'RENAME', name });
    dispatch({ type: 'DIAGNOSE', answers });
    onDone?.();
  };

  if (page === -1) {
    return (
      <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-4 py-10">
        <div className="panel p-6 font-mono">
          <div className="mb-4 text-xs text-cyan-500">JARVIS :: PROTOCOLO DE DIAGNÓSTICO</div>
          <h1 className="mb-3 font-sans text-2xl font-bold text-slate-100">Antes de invocar heróis, preciso conhecer você.</h1>
          <p className="mb-4 text-sm leading-relaxed text-slate-400">
            São 60 afirmações em 6 pilares. Responda com honestidade de 1 a 5. Os 2 pilares com menor nota viram suas{' '}
            <span className="text-red-400">Fraquezas Críticas</span>, e as missões diárias vão mirar nelas.
          </p>
          <label className="label mb-1 block">Como devo chamar você?</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder="Mestre"
            className="mb-5 w-full rounded-lg border border-ink-600 bg-ink-950 px-3 py-2 font-sans text-slate-100 outline-none focus:border-cyan-500"
          />
          <div className="flex gap-2">
            {onCancel && <button className="btn" onClick={onCancel}>Cancelar</button>}
            <button className="btn btn-primary flex-1 py-2" onClick={() => setPage(0)}>Iniciar diagnóstico <Icon name="play" size={10} /></button>
          </div>
          {!onCancel && <StartImport />}
        </div>
      </div>
    );
  }

  const info = PILLAR_INFO[pillar];
  return (
    <div className="mx-auto max-w-2xl px-3 py-6">
      <div className="mb-4">
        <div className="mb-1 flex justify-between font-mono text-xs text-slate-400">
          <span>Pilar {page + 1}/6</span>
          <span>{answered}/60</span>
        </div>
        <div className="flex gap-1">
          {PILLARS.map((p, i) => (
            <div key={p} className="h-1.5 flex-1 rounded" style={{ background: i <= page ? PILLAR_INFO[p].color : '#1d2536', opacity: i < page ? 0.5 : 1 }} />
          ))}
        </div>
      </div>

      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold" style={{ color: info.color }}>
        <span className="inline-block h-2 w-2 rounded-sm bg-current" /> {info.name}
      </h2>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.id} className="panel p-3">
            <p className="mb-2 text-sm text-slate-200">
              <span className="mr-2 font-mono text-slate-500">{page * 10 + i + 1}.</span>
              {q.text}
            </p>
            <div className="grid grid-cols-5 gap-1">
              {LIKERT.map((l) => {
                const sel = answers[q.id] === l.v;
                return (
                  <button
                    key={l.v}
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: l.v }))}
                    className={`rounded-md border px-1 py-1.5 text-center transition ${sel ? 'text-ink-950' : 'border-ink-600 bg-ink-800 text-slate-300 hover:border-slate-500'}`}
                    style={sel ? { background: info.color, borderColor: info.color } : undefined}
                    aria-pressed={sel}
                  >
                    <div className="font-mono text-sm font-bold">{l.v}</div>
                    <div className="hidden text-[10px] leading-tight sm:block">{l.label}</div>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      <div className="sticky bottom-0 mt-4 flex gap-2 bg-gradient-to-t from-ink-900 via-ink-900 to-transparent pt-4 pb-3">
        <button className="btn" onClick={() => (page === 0 ? setPage(-1) : setPage(page - 1))}><Icon name="back" size={12} /> Voltar</button>
        <button className="btn btn-primary flex-1 py-2" disabled={!pageDone} onClick={next}>
          {page < 5 ? 'Próximo pilar' : 'Concluir diagnóstico'} <Icon name={page < 5 ? 'play' : 'check'} size={10} />
        </button>
      </div>
    </div>
  );
}
