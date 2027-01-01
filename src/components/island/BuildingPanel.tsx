import { useState } from 'react';
import type { BuildingId } from '../../types';
import { ALCHEMY_RECIPES, ALCHEMY_YIELD } from '../../data/alchemy';
import { ITEMS, type ItemId } from '../../data/items';
import { alchemyRecipe, brewError } from '../../game/alchemy';
import { BANQUET_RATIONS, BANQUET_SATIETY, banquetSanity, bestBanquet } from '../../game/buildings';
import { QUALITY_COLOR, QUALITY_NAME } from '../../game/forgeQuality';
import { itemCount } from '../../game/inventory';
import { BUILDING_INFO, buildingLevel } from '../../game/simulation';
import { useGame } from '../../store/GameProvider';
import { ItemChips, ItemIcon } from '../inventory/ItemChips';
import { CraftMinigame } from '../minigames/CraftMinigame';
import { Modal } from '../ui/Modal';
import { CarpentrySection } from './CarpentrySection';
import { EvolveSection } from './EvolveSection';
import { ManualsSection } from './ManualsSection';
import { MansionSection } from './MansionSection';
import { MazeSection } from './MazeSection';

/** Janela de um prédio da ilha: quem trabalha, evolução e o que se faz nele. */
export function BuildingPanel({ building, onClose }: { building: BuildingId; onClose: () => void }) {
  const { state } = useGame();
  const info = BUILDING_INFO[building];
  const built = buildingLevel(state, building) > 0;
  const workers = state.heroes.filter((h) => h.alive && h.task?.building === building);
  return (
    <Modal onClose={onClose} className="max-w-lg p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{info.name}</h2>
          <p className="text-xs text-slate-400">{info.desc} {!built ? 'Ainda é só um lote.' : workers.length ? `${building === 'mansion' ? 'Descansando' : 'Trabalhando'}: ${workers.map((w) => w.name).join(', ')}.` : 'Ninguém aqui agora.'}</p>
        </div>
        <button onClick={onClose} className="px-2 text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
      </div>
      <div className="space-y-4">
        {building === 'kitchen' && <Banquet />}
        {building === 'alchemy' && <Alchemy manned={workers.length > 0} />}
        {building === 'library' && <ManualsSection manned={workers.length > 0} />}
        {built && building === 'carpentry' && <CarpentrySection manned={workers.length > 0} />}
        {built && building === 'mansion' && <MansionSection />}
        {built && building === 'maze' && <MazeSection />}
        <EvolveSection building={building} />
      </div>
    </Modal>
  );
}

function Banquet() {
  const { state, dispatch } = useGame();
  const [cooking, setCooking] = useState(false);
  const rations = itemCount(state, 'racao');
  const stored = itemCount(state, 'banquete');
  const best = bestBanquet(state);
  if (cooking) {
    return (
      <CraftMinigame
        title="Preparar Banquete"
        game="cozinha"
        onCancel={() => setCooking(false)}
        onDone={(strikes) => {
          dispatch({ type: 'PREPARE_BANQUET', strikes });
          setCooking(false);
        }}
      />
    );
  }
  return (
    <section>
      <h3 className="label mb-1">Banquete</h3>
      <p className="text-xs text-slate-400">Todos na ilha ganham {BANQUET_SATIETY} de saciedade e de {banquetSanity('comum')} a {banquetSanity('lendaria')} de sanidade, conforme a qualidade.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <button className="btn min-h-11 text-sm" disabled={rations < BANQUET_RATIONS} onClick={() => setCooking(true)}><ItemIcon id="racao" /> Preparar ({rations}/{BANQUET_RATIONS} Rações)</button>
        <button className="btn btn-gold min-h-11 text-sm" disabled={!best} onClick={() => dispatch({ type: 'SERVE_BANQUET' })}>
          <ItemIcon id="banquete" /> {best ? <>Servir <span style={{ color: QUALITY_COLOR[best] }}>{QUALITY_NAME[best]}</span> ({stored})</> : 'Nenhum pronto'}
        </button>
      </div>
    </section>
  );
}

function Alchemy({ manned }: { manned: boolean }) {
  const { state, dispatch } = useGame();
  const [brewing, setBrewing] = useState<ItemId | null>(null);
  const job = state.alchemy?.job;
  const recipe = job && alchemyRecipe(job.recipeId);
  if (brewing) {
    return (
      <CraftMinigame
        title={`Preparo: ${ITEMS[brewing].name}`}
        game="alquimia"
        onCancel={() => setBrewing(null)}
        onDone={(strikes) => {
          dispatch({ type: 'BREW', id: brewing, strikes });
          setBrewing(null);
        }}
      />
    );
  }
  return (
    <section>
      <h3 className="label mb-1">Preparos</h3>
      {job && recipe && (
        <div className="mb-2 rounded-lg border border-violet-700/60 bg-violet-950/30 p-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span><ItemIcon id={recipe.id} /> {ALCHEMY_YIELD[job.quality]} {ITEMS[recipe.id].name} <span className="text-xs" style={{ color: QUALITY_COLOR[job.quality] }}>{QUALITY_NAME[job.quality]}</span></span>
            <button className="btn px-2 py-1 text-xs" onClick={() => dispatch({ type: 'CANCEL_BREW' })}>Cancelar (volta metade)</button>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-ink-950"><div className="h-full bg-violet-400" style={{ width: `${(job.progress / recipe.work) * 100}%` }} /></div>
          {!manned && <p className="mt-1.5 text-xs text-amber-300">Parado: designe um herói para o Laboratório.</p>}
        </div>
      )}
      <ul className="space-y-2">
        {ALCHEMY_RECIPES.map((r) => {
          const err = brewError(state, r.id);
          return (
            <li key={r.id} className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 p-2.5">
              <ItemIcon id={r.id} size={22} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{ITEMS[r.id].name} <span className="text-xs font-normal text-slate-500">você tem {itemCount(state, r.id)}</span></div>
                <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs"><ItemChips bag={r.cost} /><span className="text-slate-500">{r.work} min de trabalho</span></div>
              </div>
              <button className="btn min-h-11 shrink-0 text-xs" disabled={!!err} title={err ?? undefined} onClick={() => setBrewing(r.id)}>Preparar</button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Rende 1 por preparo, 2 em Obra-Prima e 3 em Lendária.</p>
    </section>
  );
}
