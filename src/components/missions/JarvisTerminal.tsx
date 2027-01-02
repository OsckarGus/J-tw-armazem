import { lobbyText } from '../../data/place';
import { IconText } from '../ui/IconText';
import { useEffect, useRef, useState } from 'react';
import { activePenalty } from '../../game/penalty';
import type { LogTone } from '../../types';
import { useGame } from '../../store/GameProvider';
import { APP_VERSION, BUILD_LABEL } from '../../version';

const TONE: Record<LogTone, string> = {
  info: 'text-slate-300',
  success: 'text-emerald-300',
  warn: 'text-amber-300',
  danger: 'text-red-400',
  system: 'text-cyan-300',
};

const time = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function JarvisTerminal({ lines = 60, className = '' }: { lines?: number; className?: string }) {
  const { state } = useGame();
  const penalty = !!activePenalty(state);
  const entries = state.log.slice(-lines).map((e) => ({ ...e, text: lobbyText(e.text) }));
  const last = entries[entries.length - 1];
  const [typed, setTyped] = useState(last?.text.length ?? 0);
  // Entrada já existente ao montar não é "digitada" de novo.
  const initialId = useRef(last?.id);
  const scroller = useRef<HTMLDivElement>(null);

  // Efeito de digitação apenas para a entrada mais recente.
  useEffect(() => {
    if (!last || last.id === initialId.current) return;
    setTyped(0);
    const id = setInterval(() => {
      setTyped((n) => {
        if (n >= last.text.length) {
          clearInterval(id);
          return n;
        }
        return n + 2;
      });
    }, 16);
    return () => clearInterval(id);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [entries.length, typed]);

  return (
    <div className={`panel flex flex-col overflow-hidden border-cyan-900/60 bg-ink-950 ${penalty ? '!border-red-600/70 shadow-[0_0_18px_rgba(220,38,38,0.25)]' : ''} ${className}`}>
      <div className={`flex items-center gap-2 border-b px-3 py-1.5 font-mono text-[11px] ${penalty ? 'border-red-900 bg-red-950/40 text-red-300' : 'border-cyan-900/50 text-cyan-500'}`}>
        <span className={`h-2 w-2 rounded-full motion-safe:animate-pulse ${penalty ? 'bg-red-500' : 'bg-cyan-400'}`} /> JARVIS://{penalty ? 'penalidade' : 'log'}
        <span className="ml-auto text-cyan-700" title={`Versão publicada em ${BUILD_LABEL}`}>
          v{APP_VERSION} · {BUILD_LABEL}
        </span>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-[12px] leading-relaxed">
        {entries.length === 0 && <div className="text-slate-600">Aguardando eventos...</div>}
        {entries.map((e) => {
          const isLast = e.id === last?.id;
          const text = isLast ? e.text.slice(0, typed) : e.text;
          return (
            <div key={e.id} className={TONE[e.tone]}>
              <span className="text-slate-600">[{time(e.t)}]</span> <span className="text-cyan-700">&gt;</span>{' '}
              <span className={isLast && typed < e.text.length ? 'caret' : ''}><IconText>{text}</IconText></span>
            </div>
          );
        })}
        {last && typed >= last.text.length && <span className="caret text-cyan-500" />}
      </div>
    </div>
  );
}
