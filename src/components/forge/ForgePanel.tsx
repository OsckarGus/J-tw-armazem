import { useState } from 'react';
import { RECIPES } from '../../data/forge';
import { canAfford, canUse } from '../../game/forge';
import { CLASS_INFO } from '../../data/heroData';
import { useGame } from '../../store/GameProvider';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';
import type { Stats } from '../../types';

const LABEL: Record<keyof Stats, string> = { hp: 'HP', atk: 'ATQ', def: 'DEF', agi: 'AGI', int: 'INT' };
export const bonusText = (b: Partial<Stats>) => Object.entries(b).map(([k, v]) => `+${v} ${LABEL[k as keyof Stats]}`).join(' ');

/** Encomendas da Forja, materiais e inventário de itens forjados. */
export function ForgePanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [forHero, setForHero] = useState<string>('');
  const job = state.forge.job;
  const jobRecipe = job && RECIPES.find((r) => r.id === job.recipeId);
  const smiths = state.heroes.filter((h) => h.alive && h.task?.building === 'forge');
  const alive = state.heroes.filter((h) => h.alive);
  const c = state.currency;

  return (
    <Modal onClose={onClose} className="max-w-3xl">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-orange-300"><Icon name="hammer" size={16} /> Forja</h2>
            <p className="text-xs text-slate-400">Encomende um item, pague os materiais e deixe um herói trabalhando na Forja até terminar.</p>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5 font-mono text-xs">
          <span className="chip py-1 text-slate-200"><Icon name="pick" /> Ferro {c.ferro}</span>
          <span className="chip py-1 text-cyan-200"><Icon name="crystal" /> Cristal {c.cristal}</span>
          <span className="chip py-1 text-amber-300"><Icon name="gold" /> {c.gold}</span>
          <span className="chip py-1 text-slate-400">Ferreiros: {smiths.length ? smiths.map((s) => s.name).join(', ') : 'nenhum'}</span>
        </div>

        {job && jobRecipe ? (
          <div className="mb-4 rounded-lg border border-orange-600/50 bg-orange-950/30 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-orange-200">Forjando: {jobRecipe.name}</span>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => dispatch({ type: 'FORGE_CANCEL' })}>Cancelar (devolve metade)</button>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded bg-ink-950">
              <div className="h-full bg-orange-400 transition-[width]" style={{ width: `${(job.progress / jobRecipe.work) * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {Math.floor(job.progress)}/{jobRecipe.work} min de trabalho
              {!smiths.length && <span className="text-amber-300"> · arraste um herói até a Forja na ilha para continuar</span>}
            </p>
          </div>
        ) : (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <label className="text-slate-400">Entregar para:</label>
            <select value={forHero} onChange={(e) => setForHero(e.target.value)} className="rounded-md border border-ink-600 bg-ink-950 px-2 py-1 text-slate-200">
              <option value="">Guardar no inventário</option>
              {alive.map((h) => <option key={h.id} value={h.id}>{h.name} ({CLASS_INFO[h.heroClass].name})</option>)}
            </select>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {RECIPES.map((r) => {
            const target = alive.find((h) => h.id === forHero);
            const wrongClass = target && !canUse(target, r);
            const ok = !job && canAfford(state, r) && !wrongClass;
            return (
              <div key={r.id} className="rounded-lg border border-ink-700 bg-ink-900 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-[11px] text-slate-500">{r.slot === 'weapon' ? 'Arma' : 'Armadura'}</span>
                </div>
                <p className="text-[11px] text-slate-400">{r.desc}</p>
                <p className="mt-1 font-mono text-xs text-emerald-300">{bonusText(r.bonus)}</p>
                <p className="text-[11px] text-slate-500">{r.classes.length ? r.classes.map((k) => CLASS_INFO[k].name).join(', ') : 'Todas as classes'} · {r.work} min</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px]">
                    <span className={c.ferro >= r.cost.ferro ? 'text-slate-300' : 'text-red-400'}><Icon name="pick" size={10} />{r.cost.ferro}</span>{' '}
                    <span className={c.cristal >= r.cost.cristal ? 'text-cyan-300' : 'text-red-400'}><Icon name="crystal" size={10} />{r.cost.cristal}</span>{' '}
                    <span className={c.gold >= r.cost.gold ? 'text-amber-300' : 'text-red-400'}><Icon name="gold" size={10} />{r.cost.gold}</span>
                  </span>
                  <button className="btn btn-gold px-2 py-1 text-xs" disabled={!ok} onClick={() => dispatch({ type: 'FORGE_START', recipeId: r.id, forHeroId: forHero || null })}>
                    {wrongClass ? 'Classe errada' : 'Encomendar'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="label mb-1">Inventário ({state.items.length})</div>
          {state.items.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhum item guardado. Equipe itens pela ficha do herói.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {state.items.map((i) => (
                <span key={i.id} className="chip py-1" title={i.classes?.length ? i.classes.map((k) => CLASS_INFO[k].name).join(', ') : 'Todas'}>
                  {i.name} <span className="text-emerald-300">{bonusText(i.bonus)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Ferro cai em toda a Torre; Cristal Pálido a partir do Andar 6. Chefes dão 50% a mais.</p>
      </div>
    </Modal>
  );
}
