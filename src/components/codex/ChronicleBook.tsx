import { useMemo, useState } from 'react';
import { chronicle } from '../../game/chronicle';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

/** Crônicas dos Sobreviventes: a história deste save, contada em livro. */
export function ChronicleBook() {
  const { state } = useGame();
  const [open, setOpen] = useState(false);
  const book = useMemo(() => (open ? chronicle(state) : []), [open, state]);
  return (
    <section className="panel border-amber-700/50">
      <button className="flex min-h-12 w-full items-center gap-2 p-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="book" size={16} color="#fcd34d" />
        <span className="flex-1 font-bold text-amber-200">Crônicas dos Sobreviventes</span>
        <span className="text-xs text-slate-400">{open ? 'Fechar o livro' : 'Abrir o livro'}</span>
      </button>
      {open && (
        <div className="max-h-[60vh] space-y-4 overflow-y-auto border-t border-ink-700 p-4">
          {book.map((c, i) => (
            <article key={c.id}>
              <h3 className="mb-1 font-semibold text-amber-300">{i + 1}. {c.title}</h3>
              {c.lines.map((l, k) => <p key={k} className="text-sm leading-relaxed text-slate-300">{l}</p>)}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
