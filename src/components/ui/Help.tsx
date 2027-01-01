import { useState, type ReactNode } from 'react';

/** Título do painel com um "?" que abre a explicação longa. */
export function Help({ title, children, className = '' }: { title: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5">
        {title}
        <button type="button" aria-expanded={open} aria-label="Explicação" onClick={() => setOpen(!open)} className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border font-mono text-xs ${open ? 'border-cyan-500 text-cyan-300' : 'border-ink-600 text-slate-400 hover:text-slate-200'}`}>?</button>
      </div>
      {open && <div className="mt-1 text-xs text-slate-400">{children}</div>}
    </div>
  );
}
