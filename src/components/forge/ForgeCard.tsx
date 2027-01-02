import { RECIPES } from '../../data/forge';
import { FORGE_UNLOCK_FLOOR } from '../../data/forge';
import { forgeUnlocked } from '../../game/forge';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';
import { itemCount } from '../../game/inventory';
import { ItemIcon } from '../inventory/ItemChips';

/** Resumo da Oficina na barra lateral do Lobby. */
export function ForgeCard({ onOpen }: { onOpen: () => void }) {
  const { state } = useGame();
  if (!forgeUnlocked(state)) {
    return (
      <div className="panel p-3 opacity-70">
        <div className="font-semibold text-slate-300"><Icon name="hammer" /> Oficina de Equipamentos <span className="text-xs font-normal text-slate-500">(fundação)</span></div>
        <p className="text-xs text-slate-500">Derrote o chefe do Andar {FORGE_UNLOCK_FLOOR} para reconstruir a Oficina.</p>
      </div>
    );
  }
  const job = state.forge.job;
  const r = job && RECIPES.find((x) => x.id === job.recipeId);
  const smiths = state.heroes.filter((h) => h.alive && h.task?.building === 'forge');
  return (
    <button onClick={onOpen} className="panel block w-full border-orange-900/50 p-3 text-left transition hover:border-orange-600/60">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-orange-200"><Icon name="hammer" /> Oficina de Equipamentos</span>
        <span className="font-mono text-[11px] text-slate-400"><ItemIcon id="minerio_ferro" size={11} /> {itemCount(state, 'minerio_ferro')} <ItemIcon id="minerio_cristal" size={11} /> {itemCount(state, 'minerio_cristal')}</span>
      </div>
      <div className="text-xs text-slate-400">{r ? `Forjando ${r.name}` : 'Sem encomenda. Toque para encomendar.'}</div>
      <div className="mt-1 text-xs text-slate-300">{smiths.length ? smiths.map((s) => s.name).join(', ') : <span className="text-slate-500">Nenhum ferreiro.</span>}</div>
      {job && r && (
        <div className="mt-1.5 h-1 overflow-hidden rounded bg-ink-950">
          <div className="h-full bg-orange-400" style={{ width: `${(job.progress / r.work) * 100}%` }} />
        </div>
      )}
    </button>
  );
}
