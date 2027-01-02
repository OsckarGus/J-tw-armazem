import { classFor, sexOf } from '../../game/sex';
import { IconText } from '../ui/IconText';
import { Icon } from '../ui/Icon';
import { useGame } from '../../store/GameProvider';
import { onIsland } from '../../game/availability';
import { bonusText } from '../forge/ForgePanel';

/** Cofre das Relíquias do Caído ainda não equipadas, com atalho para equipar. */
export function RelicVault() {
  const { state, dispatch } = useGame();
  const alive = onIsland(state);
  const carried = state.heroes.filter((h) => h.alive && h.equipment.relic);
  if (!state.relics.length && !carried.length) return null;

  return (
    <section className="panel mx-auto mb-5 max-w-3xl border-zinc-700 p-3">
      <div className="label mb-1">Relíquias do Caído</div>
      <p className="mb-2 text-xs text-slate-500">Cada herói que cai deixa uma relíquia com seu nome. Um sobrevivente pode carregar uma por vez.</p>
      <ul className="space-y-1.5">
        {state.relics.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-md bg-zinc-900 px-2 py-1.5 text-xs">
            <span className="font-semibold text-zinc-200"><Icon name="cross" size={10} /> {r.heroName}</span>
            <span className="text-zinc-500">{classFor(sexOf(r.heroId), r.heroClass)} · <IconText>{r.place ?? `A${r.floor}`}</IconText></span>
            <span className="font-mono text-emerald-300">{bonusText(r.bonus)}</span>
            <select
              className="ml-auto rounded border border-ink-600 bg-ink-950 px-1 py-0.5 text-[11px]"
              value=""
              onChange={(e) => e.target.value && dispatch({ type: 'EQUIP_RELIC', heroId: e.target.value, relicId: r.id })}
            >
              <option value="">Entregar a…</option>
              {alive.map((h) => <option key={h.id} value={h.id}>{h.name}{h.equipment.relic ? ' (troca)' : ''}</option>)}
            </select>
          </li>
        ))}
        {carried.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center gap-2 px-2 text-xs text-zinc-400">
            <span>{h.name} carrega a Relíquia de <span className="text-zinc-200">{h.equipment.relic!.heroName}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
