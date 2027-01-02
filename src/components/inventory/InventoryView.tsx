import { CATEGORY_NAME, ITEMS, ITEM_ORDER, type ItemCategory } from '../../data/items';
import { itemCount } from '../../game/inventory';
import { useGame } from '../../store/GameProvider';
import { ItemIcon } from './ItemChips';

const CATEGORIES = Object.keys(CATEGORY_NAME) as ItemCategory[];

export function InventoryView() {
  const { state } = useGame();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-amber-200">Inventário</h1>
        <p className="text-sm text-slate-400">Tudo o que os heróis trouxeram. Peças forjadas e relíquias ficam na Oficina e na ficha de cada herói.</p>
      </div>
      {CATEGORIES.map((c) => (
        <section key={c}>
          <h2 className="label mb-2">{CATEGORY_NAME[c]}</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ITEM_ORDER.filter((id) => ITEMS[id].category === c).map((id) => {
              const item = ITEMS[id];
              const n = itemCount(state, id);
              return (
                <article key={id} className={`panel flex gap-3 p-3 ${n ? '' : 'opacity-50'}`}>
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-ink-700 bg-ink-950">
                    <ItemIcon id={id} size={32} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold">{item.name}</h3>
                      <span className="font-mono text-lg font-bold" style={{ color: item.color }}>{n}</span>
                    </div>
                    <p className="text-xs text-slate-400">{item.desc}</p>
                    <dl className="mt-1.5 space-y-0.5 text-xs text-slate-300">
                      <div><dt className="inline text-slate-500">Usado em: </dt><dd className="inline">{item.uses}</dd></div>
                      <div><dt className="inline text-slate-500">Onde conseguir: </dt><dd className="inline">{item.sources}</dd></div>
                    </dl>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
