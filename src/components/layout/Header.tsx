import { useLayoutEffect, useRef } from 'react';
import { useGame } from '../../store/GameProvider';
import { xpToNext } from '../../game/master';
import { useUI } from '../../store/UIContext';
import { itemCount } from '../../game/inventory';
import { rationDays } from '../../game/lobby';
import { ITEM_ORDER } from '../../data/items';
import { MASTER_TITLES } from '../../data/titles';
import { Icon } from '../ui/Icon';
import { RiftBanner } from './RiftBanner';

const fmt = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(Math.floor(n)));

export function Header() {
  const { state } = useGame();
  const { master, currency } = state;
  const { setTab } = useUI();
  const items = ITEM_ORDER.reduce((n, id) => n + itemCount(state, id), 0);
  const food = rationDays(state);
  const title = master.titles?.equipped && MASTER_TITLES[master.titles.equipped].name;
  const ref = useRef<HTMLElement>(null);
  // a altura muda quando os chips quebram de linha: menu, rolagem e painéis fixos leem daqui
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const need = xpToNext(master.level);
  return (
    <header ref={ref} className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-cyan-500/50 bg-cyan-500/10 font-mono text-sm font-bold text-cyan-300">
            {master.level}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{master.name}{title && <span className="ml-1.5 text-xs font-normal text-amber-300">{title}</span>}</div>
            <div className="h-1.5 w-28 overflow-hidden rounded bg-ink-700" title={`XP ${master.xp}/${need}`}>
              <div className="h-full bg-cyan-400 transition-[width]" style={{ width: `${(master.xp / need) * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {food < 2 && (
            <span className={`chip ${food ? 'text-orange-300' : 'border-red-500/60 text-red-300'}`} title="Toda virada de dia, o Lobby come 1 Ração a cada 2 heróis.">
              <Icon name="ration" /> Rações para {food} {food === 1 ? 'dia' : 'dias'}
            </span>
          )}
          <span className="chip text-amber-300" title="Ouro"><Icon name="gold" /> {fmt(currency.gold)}</span>
          <span className="chip text-fuchsia-300" title="Gemas"><Icon name="gem" /> {fmt(currency.gems)}</span>
          <button
            className="chip text-slate-200 hover:text-white disabled:opacity-60"
            disabled={!!state.expedition}
            aria-label="Abrir o Inventário"
            onClick={() => setTab('inventario')}
          >
            <Icon name="bag" /> <span className="sm:hidden">{items}</span><span className="hidden sm:inline">Inventário ({items} {items === 1 ? 'item' : 'itens'})</span>
          </button>
        </div>
      </div>
      <RiftBanner />
    </header>
  );
}
