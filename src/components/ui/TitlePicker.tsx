import type { TitleBook } from '../../types';

interface Info<Id> { id: Id; name: string; how: string; bonus: string }

/** Lista de títulos: os conquistados se equipam com um toque; os outros mostram como conseguir. */
export function TitlePicker<Id extends string>({ titles, book, disabled, onEquip }: { titles: Info<Id>[]; book?: TitleBook<Id>; disabled?: boolean; onEquip: (id: Id | null) => void }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {titles.map((t) => {
        const mine = !!book?.unlocked.includes(t.id);
        const on = book?.equipped === t.id;
        return (
          <li key={t.id}>
            <button
              disabled={!mine || disabled}
              aria-pressed={on}
              onClick={() => onEquip(on ? null : t.id)}
              className={`min-h-11 w-full rounded-lg border px-2.5 py-1.5 text-left text-xs ${on ? 'border-amber-400 bg-amber-950/30' : mine ? 'border-ink-600 bg-ink-900 hover:border-amber-600' : 'border-ink-700 bg-ink-950 opacity-60'}`}
            >
              <span className={`font-semibold ${mine ? 'text-amber-200' : 'text-slate-400'}`}>{t.name}</span>{on && <span className="text-amber-400"> · equipado</span>}
              <span className="block text-slate-300">{t.bonus}</span>
              {!mine && <span className="block text-slate-500">{t.how}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
