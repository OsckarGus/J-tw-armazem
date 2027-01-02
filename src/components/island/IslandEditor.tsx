import { useState } from 'react';
import { BANNER_COLORS, BANNER_TODAY, DECOR, DECOR_ORDER, ISLAND_THEMES } from '../../data/decor';
import { DECOR_SPOTS, PLOTS, applyStyle, confirmStyle, decorKind, occupantOf, plotSize, sellPrice, statueModels, statueOf, styleError, swapCost, type StyleStep } from '../../game/islandLayout';
import { BUILDING_INFO } from '../../game/simulation';
import type { IslandEdit } from '../../render/island/IslandScene';
import { useGame } from '../../store/GameProvider';
import type { BuildingId, DecorId, IslandTheme, PlotId } from '../../types';
import { Icon } from '../ui/Icon';

const TABS: [IslandEdit['tab'], string][] = [['tema', 'Tema'], ['predios', 'Prédios'], ['enfeites', 'Enfeites']];
const START: IslandEdit = { tab: 'tema', building: null, spot: null };
const SPOTS = Object.keys(DECOR_SPOTS);

/** Edição em rascunho: nada é pago nem gravado até confirmar. */
export function useIslandEditor() {
  const { state, dispatch } = useGame();
  const [steps, setSteps] = useState<StyleStep[] | null>(null);
  const [edit, setEdit] = useState<IslandEdit>(START);
  const [warn, setWarn] = useState<string | null>(null);
  const draft = (steps ?? []).reduce(applyStyle, state);

  const add = (step: StyleStep) => {
    const no = styleError(draft, step);
    setWarn(no);
    if (no) return false;
    setSteps([...(steps ?? []), step]);
    return true;
  };
  const onPlot = (plot: PlotId) => {
    const here = occupantOf(draft, plot);
    setWarn(null);
    // o segundo toque troca; tocar no mesmo prédio solta a seleção
    if (!edit.building || here === edit.building) return setEdit({ ...edit, building: edit.building ? null : here });
    if (add({ kind: 'swap', building: edit.building, plot })) setEdit({ ...edit, building: null });
  };
  const onDecor = (spot: string) => {
    setWarn(null);
    setEdit({ ...edit, spot });
  };
  return {
    open: !!steps, steps: steps ?? [], draft, edit, setEdit, warn, setWarn, add, onPlot, onDecor,
    start: () => {
      setEdit(START);
      setWarn(null);
      setSteps([]);
    },
    undo: () => {
      setWarn(null);
      setSteps((steps ?? []).slice(0, -1));
    },
    cancel: () => setSteps(null),
    confirm: () => {
      if (steps?.length && confirmStyle(state, steps) === state) return setWarn('Algo mudou na Ilha. Desfaça a última troca e tente de novo.');
      if (steps?.length) dispatch({ type: 'ISLAND_STYLE', steps });
      setSteps(null);
    },
    editing: steps ? { style: draft.islandStyle, edit, onPlot, onDecor } : null,
  };
}
type Editor = ReturnType<typeof useIslandEditor>;

const on = 'border-amber-400 bg-amber-400/10 text-amber-200';

/** Painel do modo Personalizar Ilha, logo abaixo da própria ilha. */
export function IslandEditor({ editor: e }: { editor: Editor }) {
  const { state } = useGame();
  const spent = state.currency.gold - e.draft.currency.gold;
  const { tab } = e.edit;
  return (
    <section className="panel mt-2 space-y-3 p-3" aria-label="Personalizar Ilha">
      <div className="grid grid-cols-3 gap-1.5" role="tablist">
        {TABS.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`btn min-h-10 px-1 ${tab === id ? on : ''}`} onClick={() => {
            e.setWarn(null);
            e.setEdit({ tab: id, building: null, spot: null });
          }}>{name}</button>
        ))}
      </div>
      {tab === 'tema' && <ThemeTab e={e} />}
      {tab === 'predios' && <PlotTab e={e} />}
      {tab === 'enfeites' && <DecorTab e={e} />}
      <p className="min-h-4 text-xs text-red-300" role="status">{e.warn}</p>
      <div className="flex flex-wrap items-center gap-2 border-t border-ink-700 pt-3">
        <span className="mr-auto text-xs text-slate-300">
          {e.steps.length ? `${e.steps.length} ${e.steps.length === 1 ? 'mudança' : 'mudanças'} · ` : 'Nada mudou ainda · '}
          <Icon name="gold" color="#fbbf24" /> {spent < 0 ? `recebe ${-spent}` : `custa ${spent}`} de {state.currency.gold}
        </span>
        <button className="btn min-h-10" disabled={!e.steps.length} onClick={e.undo}>Desfazer</button>
        <button className="btn min-h-10" onClick={e.cancel}>Cancelar</button>
        <button className="btn btn-primary min-h-10" disabled={!e.steps.length} onClick={e.confirm}>Confirmar</button>
      </div>
    </section>
  );
}

function ThemeTab({ e }: { e: Editor }) {
  const { theme, banner } = e.draft.islandStyle;
  return (
    <div className="space-y-3">
      <div className="grid gap-1.5 sm:grid-cols-3">
        {(Object.keys(ISLAND_THEMES) as IslandTheme[]).map((id) => (
          <button key={id} aria-pressed={theme === id} className={`btn min-h-14 flex-col items-start px-3 py-2 text-left ${theme === id ? on : ''}`} onClick={() => theme !== id && e.add({ kind: 'theme', theme: id })}>
            <span className="font-semibold">{ISLAND_THEMES[id].name}</span>
            <span className="text-xs font-normal text-slate-400">{ISLAND_THEMES[id].desc}</span>
          </button>
        ))}
      </div>
      {theme === 'livre' ? (
        <div>
          <div className="label mb-1.5">Cor dos estandartes</div>
          <div className="flex flex-wrap gap-1.5">
            {BANNER_COLORS.map((c) => (
              <button key={c} aria-label={c === BANNER_TODAY ? 'Cada prédio com a sua cor' : `Cor ${c}`} aria-pressed={banner === c} className={`h-10 min-w-10 rounded-lg border-2 px-2 text-xs ${banner === c ? 'border-white' : 'border-ink-600'}`}
                style={c === BANNER_TODAY ? undefined : { background: c }} onClick={() => banner !== c && e.add({ kind: 'banner', color: c })}>{c === BANNER_TODAY ? 'A de cada prédio' : ''}</button>
            ))}
            <label className="btn min-h-10 cursor-pointer gap-2 text-xs">Outra
              <input type="color" className="h-6 w-8 cursor-pointer bg-transparent" defaultValue={banner} onBlur={(ev) => ev.target.value !== banner && e.add({ kind: 'banner', color: ev.target.value })} />
            </label>
          </div>
        </div>
      ) : <p className="text-xs text-slate-400">Este tema tem estandartes próprios. A sua cor volta no tema Livre.</p>}
    </div>
  );
}

function PlotTab({ e }: { e: Editor }) {
  const s = e.draft;
  const sel = e.edit.building;
  const size = sel && plotSize(sel);
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-300">
        {sel ? `${BUILDING_INFO[sel].name}: toque num lote aceso para trocar de lugar com quem está lá.` : 'Toque num prédio, aqui ou na ilha. Lotes grandes só trocam com grandes, e médios com médios.'}
      </p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {(Object.keys(PLOTS) as PlotId[]).map((p) => {
          const b: BuildingId = occupantOf(s, p);
          const fits = !sel || b === sel || PLOTS[p].size === size;
          return (
            <button key={p} className={`btn min-h-12 flex-col items-start gap-0 px-2 text-left text-xs ${b === sel ? on : ''}`} disabled={!fits} onClick={() => e.onPlot(p)}>
              <span className="font-semibold">{BUILDING_INFO[b].name}</span>
              <span className="font-normal text-slate-400">{sel && b !== sel && fits ? `Trocar: ${swapCost(s, sel, b)} Ouro` : `Lote ${PLOTS[p].size === 'grande' ? 'grande' : 'médio'}${PLOTS[p].home === b ? '' : ' (mudou)'}`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DecorTab({ e }: { e: Editor }) {
  const s = e.draft;
  const spot = e.edit.spot;
  const here = spot ? s.islandStyle.decor[spot] : undefined;
  const models = statueModels(s);
  const [who, setWho] = useState(models[0]?.id ?? '');
  const nameOf = (id: DecorId) => {
    const m = models.find((o) => o.id === statueOf(id));
    return m ? `Estátua: ${m.name}` : DECOR[decorKind(id)].name;
  };
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-300">{spot ? 'Escolha o que vai neste ponto.' : 'Toque num dos pontos marcados na ilha, ou num número.'}</p>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
        {SPOTS.map((id, i) => (
          <button key={id} aria-pressed={spot === id} aria-label={`Ponto ${i + 1}${s.islandStyle.decor[id] ? `: ${nameOf(s.islandStyle.decor[id])}` : ''}`}
            className={`min-h-10 rounded-md border font-mono text-xs ${spot === id ? on : s.islandStyle.decor[id] ? 'border-emerald-500/50 text-emerald-300' : 'border-ink-600 text-slate-300'}`} onClick={() => e.onDecor(id)}>{i + 1}</button>
        ))}
      </div>
      {spot && here && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>{nameOf(here)}</span>
          <button className="btn min-h-10" onClick={() => e.add({ kind: 'sell', spot })}>Vender por {sellPrice(here)} Ouro</button>
        </div>
      )}
      {spot && !here && (
        <>
          <label className="block text-xs text-slate-400">Estátua de
            <select value={who} onChange={(ev) => setWho(ev.target.value)} className="ml-2 min-h-10 rounded-lg border border-ink-600 bg-ink-950 px-2 text-sm text-slate-100">
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}{m.dead ? ' (Memorial)' : ''}</option>)}
            </select>
          </label>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {DECOR_ORDER.map((k) => {
              const id: DecorId = k === 'estatua' ? `estatua:${who}` : k;
              const no = styleError(s, { kind: 'decor', spot, id });
              return (
                <button key={k} className="btn min-h-14 flex-col items-start gap-0 px-3 py-1.5 text-left" disabled={!!no} onClick={() => e.add({ kind: 'decor', spot, id })}>
                  <span className="flex w-full justify-between gap-2"><span className="font-semibold">{DECOR[k].name}</span><span className="font-mono text-xs text-amber-300">{DECOR[k].gold}</span></span>
                  <span className="text-xs font-normal text-slate-400">{no ?? DECOR[k].desc}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
