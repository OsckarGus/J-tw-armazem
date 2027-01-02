import { classOf } from '../../game/sex';
import { craftLock } from '../../game/craft';
import { useState } from 'react';
import { CLASS_INFO } from '../../data/heroData';
import { WOOD_RECIPES, recipeById, type Recipe } from '../../data/forge';
import { WOOD_WORK, carpentryError } from '../../game/carpentry';
import { canUse } from '../../game/forge';
import { QUALITY_COLOR, QUALITY_NAME } from '../../game/forgeQuality';
import { itemCount, type ItemBag } from '../../game/inventory';
import { useGame } from '../../store/GameProvider';
import { bonusText } from '../forge/ForgePanel';
import { ItemChips, ItemIcon } from '../inventory/ItemChips';
import { CraftMinigame } from '../minigames/CraftMinigame';
import { Icon } from '../ui/Icon';

/** Marcenaria: Madeira sem encomenda, armas leves com encomenda. */
export function CarpentrySection({ manned }: { manned: boolean }) {
  const { state, dispatch } = useGame();
  const [forHero, setForHero] = useState('');
  const [making, setMaking] = useState<Recipe | null>(null);
  const { job, wood = 0 } = state.carpentry;
  const r = job && recipeById(job.recipeId);
  const alive = state.heroes.filter((h) => h.alive);
  const target = alive.find((h) => h.id === forHero);
  if (making) {
    return (
      <CraftMinigame
        title={making.name}
        game="obra"
        rare={!!making.minCraft}
        onCancel={() => setMaking(null)}
        onDone={(strikes) => {
          dispatch({ type: 'CARPENTRY_START', recipeId: making.id, forHeroId: forHero || null, strikes });
          setMaking(null);
        }}
      />
    );
  }
  return (
    <section>
      <div className="mb-2 rounded-lg border border-amber-800/60 bg-amber-950/20 p-2.5 text-sm">
        {job && r ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span>{r.name} <span className="text-xs" style={{ color: QUALITY_COLOR[job.quality] }}>{QUALITY_NAME[job.quality]}</span></span>
              <button className="btn min-h-10 px-2 py-1 text-xs" onClick={() => dispatch({ type: 'CARPENTRY_CANCEL' })}>Cancelar (volta metade)</button>
            </div>
            <Progress k={job.progress / r.work} />
          </>
        ) : (
          <>
            <span><ItemIcon id="madeira" /> Cortando Madeira: 1 a cada {WOOD_WORK} min de trabalho <span className="text-xs text-slate-400">(você tem {itemCount(state, 'madeira')})</span></span>
            <Progress k={wood / WOOD_WORK} />
          </>
        )}
        {!manned && <p className="mt-1.5 text-xs text-amber-300">Parado: designe um herói para a Marcenaria.</p>}
      </div>
      <label className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        Entregar para:
        <select value={forHero} onChange={(e) => setForHero(e.target.value)} className="min-h-10 rounded-md border border-ink-600 bg-ink-950 px-2 text-slate-200">
          <option value="">Guardar no inventário</option>
          {alive.map((h) => <option key={h.id} value={h.id}>{h.name} ({classOf(h)})</option>)}
        </select>
      </label>
      <ul className="space-y-2">
        {WOOD_RECIPES.map((x) => {
          const wrong = target && !canUse(target, x);
          const err = wrong ? 'Classe errada' : carpentryError(state, x.id);
          const { gold, ...bag } = x.cost;
          return (
            <li key={x.id} className="rounded-lg border border-ink-700 bg-ink-900 p-2.5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{x.name} <span className="text-xs font-normal text-slate-500">{x.classes.map((c) => CLASS_INFO[c].name).join(', ')}</span></div>
                  <p className="text-xs text-slate-400">{x.desc}</p>
                  <p className="font-mono text-xs text-emerald-300">{bonusText(x.bonus)}</p>
                </div>
                <button className="btn min-h-11 shrink-0 text-xs" disabled={!!err} title={err ?? undefined} onClick={() => setMaking(x)}>{craftLock(state, x.minCraft) ? `Ofício Nv.${x.minCraft}` : wrong ? 'Classe errada' : 'Fabricar'}</button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs"><span className="chip text-amber-300"><Icon name="gold" /> {gold}</span><ItemChips bag={bag as ItemBag} /><span className="text-slate-500">{x.work} min de trabalho</span></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const Progress = ({ k, color = 'bg-amber-400' }: { k: number; color?: string }) => (
  <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-ink-950"><div className={`h-full ${color}`} style={{ width: `${Math.min(100, k * 100)}%` }} /></div>
);
