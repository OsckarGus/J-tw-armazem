import { classOf } from '../../game/sex';
import { DurabilityBar } from '../heroes/DurabilityBar';
import { RepairButtons } from '../heroes/RepairButtons';
import { useState } from 'react';
import { FORGE_RECIPES, RECIPES } from '../../data/forge';
import { MAX_UPGRADES, canAfford, canUse, forgedItems, upgradeCost, upgradeError, upgradedQuality } from '../../game/forge';
import { craftLock, craftMargin } from '../../game/craft';
import { QUALITY_COLOR, QUALITY_NAME, STRIKES, type StrikeResult, qualityFromStrikes } from '../../game/forgeQuality';
import { itemCount } from '../../game/inventory';
import { itemName } from '../../game/mythic';
import { BaptismModal } from './BaptismModal';
import { MythicInfo } from './MythicInfo';
import { TemperMinigame } from './TemperMinigame';
import { EvolveSection } from '../lobby/EvolveSection';
import { QualitySeal, itemColor } from './QualitySeal';
import { CLASS_INFO } from '../../data/heroData';
import { useGame } from '../../store/GameProvider';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';
import type { EquipItem, Stats } from '../../types';
import type { Recipe } from '../../data/forge';
import { ItemIcon } from '../inventory/ItemChips';

const LABEL: Record<keyof Stats, string> = { hp: 'HP', atk: 'ATQ', def: 'DEF', agi: 'AGI', int: 'INT' };
export const bonusText = (b: Partial<Stats>) => Object.entries(b).map(([k, v]) => `+${v.toLocaleString('pt-BR')} ${LABEL[k as keyof Stats]}`).join(' ');

/** Encomendas da Oficina, materiais e inventário de itens forjados. */
export function ForgePanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [forHero, setForHero] = useState<string>('');
  const [temper, setTemper] = useState<{ recipe: Recipe } | { item: EquipItem } | { baptize: Recipe; strikes: StrikeResult[] } | null>(null);
  const job = state.forge.job;
  const jobRecipe = job && RECIPES.find((r) => r.id === job.recipeId);
  const smiths = state.heroes.filter((h) => h.alive && h.task?.building === 'forge');
  const alive = state.heroes.filter((h) => h.alive);
  const inv = state.inventory;
  const { gold } = state.currency;
  const forged = forgedItems(state);

  if (temper) {
    const close = () => setTemper(null);
    if ('baptize' in temper) {
      const order = (mythicName?: string) => {
        dispatch({ type: 'FORGE_START', recipeId: temper.baptize.id, forHeroId: forHero || null, quality: 'lendaria', mythicName, strikes: temper.strikes });
        close();
      };
      return <BaptismModal item={temper.baptize.name} ore={itemCount(state, 'minerio_mitico')} onName={order} onSkip={() => order()} />;
    }
    return 'recipe' in temper ? (
      <TemperMinigame
        title={temper.recipe.name}
        work={temper.recipe.work}
        rare={!!temper.recipe.minCraft}
        onCancel={close}
        onDone={(strikes) => {
          const quality = qualityFromStrikes(strikes, STRIKES, craftMargin(state));
          if (quality === 'lendaria' && itemCount(state, 'minerio_mitico')) return setTemper({ baptize: temper.recipe, strikes });
          dispatch({ type: 'FORGE_START', recipeId: temper.recipe.id, forHeroId: forHero || null, quality, strikes });
          close();
        }}
      />
    ) : (
      <TemperMinigame
        title={temper.item.name}
        work={RECIPES.find((r) => r.name === temper.item.name)?.work ?? 40}
        resultOf={(q) => upgradedQuality(temper.item.quality, q)}
        onCancel={close}
        onDone={(strikes) => {
          dispatch({ type: 'FORGE_UPGRADE', itemId: temper.item.id!, strikes });
          close();
        }}
      />
    );
  }

  return (
    <Modal onClose={onClose} className="max-w-3xl">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-orange-300"><Icon name="hammer" size={16} /> Oficina de Equipamentos</h2>
            <p className="text-xs text-slate-400">Tempere a peça em três marteladas: quanto melhor o ritmo, maior a qualidade. Depois, deixe um herói trabalhando na Oficina até terminar.</p>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5 font-mono text-xs">
          <span className="chip py-1 text-slate-200"><ItemIcon id="minerio_ferro" /> Minério de Ferro {inv.minerio_ferro}</span>
          <span className="chip py-1 text-cyan-200"><ItemIcon id="minerio_cristal" /> Minério de Cristal {inv.minerio_cristal}</span>
          <span className="chip py-1 text-amber-300"><Icon name="gold" /> {gold}</span>
          {itemCount(state, 'minerio_mitico') > 0 && <span className="chip py-1 text-fuchsia-200" title="Com três golpes perfeitos, a peça pode nascer Mítica"><ItemIcon id="minerio_mitico" /> Minério Mítico {itemCount(state, 'minerio_mitico')}</span>}
          <span className="chip py-1 text-slate-400">Ferreiros: {smiths.length ? smiths.map((s) => s.name).join(', ') : 'nenhum'}</span>
        </div>

        {job && jobRecipe ? (
          <div className="mb-4 rounded-lg border border-orange-600/50 bg-orange-950/30 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-orange-200">Forjando: {job.customName ? `${job.customName}, ` : ''}{jobRecipe.name} <span style={{ color: QUALITY_COLOR[job.quality] }}>({QUALITY_NAME[job.quality]})</span></span>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => dispatch({ type: 'FORGE_CANCEL' })}>Cancelar (devolve metade)</button>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded bg-ink-950">
              <div className="h-full bg-orange-400 transition-[width]" style={{ width: `${(job.progress / jobRecipe.work) * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {Math.floor(job.progress)}/{jobRecipe.work} min de trabalho
              {!smiths.length && <span className="text-amber-300"> · arraste um herói até a Oficina no Lobby para continuar</span>}
            </p>
          </div>
        ) : (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <label className="text-slate-400">Entregar para:</label>
            <select value={forHero} onChange={(e) => setForHero(e.target.value)} className="rounded-md border border-ink-600 bg-ink-950 px-2 py-1 text-slate-200">
              <option value="">Guardar no inventário</option>
              {alive.map((h) => <option key={h.id} value={h.id}>{h.name} ({classOf(h)})</option>)}
            </select>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {FORGE_RECIPES.map((r) => {
            const target = alive.find((h) => h.id === forHero);
            const wrongClass = target && !canUse(target, r);
            const locked = craftLock(state, r.minCraft);
            const ok = !job && !locked && canAfford(state, r) && !wrongClass;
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
                    <span className={inv.minerio_ferro >= r.cost.minerio_ferro ? 'text-slate-300' : 'text-red-400'}><ItemIcon id="minerio_ferro" size={10} />{r.cost.minerio_ferro}</span>{' '}
                    <span className={inv.minerio_cristal >= r.cost.minerio_cristal ? 'text-cyan-300' : 'text-red-400'}><ItemIcon id="minerio_cristal" size={10} />{r.cost.minerio_cristal}</span>{' '}
                    <span className={gold >= r.cost.gold ? 'text-amber-300' : 'text-red-400'}><Icon name="gold" size={10} />{r.cost.gold}</span>
                  </span>
                  <button className="btn btn-gold px-2 py-1 text-xs" disabled={!ok} onClick={() => setTemper({ recipe: r })}>
                    {locked ? `Ofício Nv.${r.minCraft}` : wrongClass ? 'Classe errada' : 'Temperar'}
                  </button>
                </div>
                {r.minCraft ? <p className="mt-1 py-1 text-right text-[11px] text-orange-300">Receita rara: só pelas mãos do Mestre</p> : <button
                  className="mt-1 w-full py-1 text-right text-[11px] text-slate-400 underline-offset-2 hover:underline disabled:opacity-40"
                  disabled={!ok}
                  onClick={() => dispatch({ type: 'FORGE_START', recipeId: r.id, forHeroId: forHero || null, quality: 'comum' })}
                >
                  Forjar sem minigame (Comum)
                </button>}
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="label mb-1">Itens forjados ({forged.length})</div>
          {forged.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhum item forjado ainda. Itens prontos são equipados pela ficha do herói e aprimorados aqui.</p>
          ) : (
            <ul className="space-y-1.5">
              {forged.map(({ item, hero }) => {
                const err = upgradeError(state, item.id!);
                const cost = upgradeCost(item);
                const maxed = item.quality === 'lendaria' || item.quality === 'mitica' || (item.upgrades ?? 0) >= MAX_UPGRADES;
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div style={{ color: itemColor(item) }}>{itemName(item)}<QualitySeal item={item} /></div>
                      <div className="text-[11px] text-slate-400">
                        <span className="font-mono text-emerald-300">{bonusText(item.bonus)}</span> · {hero ? `com ${hero.name}` : 'no inventário'}
                      </div>
                      <MythicInfo item={item} />
                      <DurabilityBar item={item} className="mt-1 max-w-48" />
                      <RepairButtons item={item} piece={{ itemId: item.id! }} />
                    </div>
                    {maxed ? (
                      <span className="text-[11px] text-slate-500">{err}</span>
                    ) : (
                      <button className="btn px-2 py-1 text-xs" disabled={!!err} title={err ?? `Sobe no máximo 1 nível. ${MAX_UPGRADES - (item.upgrades ?? 0)} tentativa(s) restante(s).`} onClick={() => setTemper({ item })}>
                        Aprimorar <ItemIcon id="minerio_ferro" size={10} />{cost.minerio_ferro}{cost.minerio_cristal > 0 && <> <ItemIcon id="minerio_cristal" size={10} />{cost.minerio_cristal}</>} <Icon name="gold" size={10} />{cost.gold}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Minério de Ferro cai em toda a Torre; Minério de Cristal a partir do Andar 6. Chefes dão 50% a mais. Aprimorar sobe no máximo 1 nível de qualidade por vez, até {MAX_UPGRADES} vezes por item; a tentativa conta mesmo se a têmpera falhar.</p>
        <div className="mt-4"><EvolveSection building="forge" /></div>
      </div>
    </Modal>
  );
}
