import { useGame } from '../../store/GameProvider';
import { xpToNext } from '../../game/master';
import { Icon } from '../ui/Icon';

const fmt = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(Math.floor(n)));

export function Header() {
  const { state } = useGame();
  const { master, currency } = state;
  const need = xpToNext(master.level);
  return (
    <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-cyan-500/50 bg-cyan-500/10 font-mono text-sm font-bold text-cyan-300">
            {master.level}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{master.name}</div>
            <div className="h-1.5 w-28 overflow-hidden rounded bg-ink-700" title={`XP ${master.xp}/${need}`}>
              <div className="h-full bg-cyan-400 transition-[width]" style={{ width: `${(master.xp / need) * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 font-mono text-xs">
          <span className="chip text-amber-300" title="Ouro"><Icon name="gold" /> {fmt(currency.gold)}</span>
          <span className="chip text-fuchsia-300" title="Gemas"><Icon name="gem" /> {fmt(currency.gems)}</span>
          <span className="chip text-sky-300" title="Tomos de Estudo"><Icon name="tome" /> {currency.tomes}</span>
          <span className="chip text-lime-300" title="Ingredientes"><Icon name="herb" /> {currency.ingredients}</span>
          <span className="chip text-amber-200" title="Essência de Estrela (promove heróis na Síntese)">✧ {currency.essence}</span>
        </div>
      </div>
    </header>
  );
}
