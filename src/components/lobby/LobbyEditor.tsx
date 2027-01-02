import { useState } from 'react';
import { BANNER_COLORS, BANNER_TODAY, DECOR, DECOR_ORDER, ISLAND_THEMES } from '../../data/decor';
import { FLOOR_WORKS, ROOMS } from '../../data/lobbyHall';
import { applyHallStep, confirmHall, decorSpots, floorName, floorWorkError, hallOf, hallStepError, roomFloor, roomsOn, swapRoomsCost, type HallStep } from '../../game/lobbyHall';
import { decorKind, sellPrice, statueModels, statueOf } from '../../game/islandLayout';
import { useGame } from '../../store/GameProvider';
import type { DecorId, IslandTheme, RoomId } from '../../types';
import { ItemChips } from '../inventory/ItemChips';
import { Icon } from '../ui/Icon';
import type { LobbyEdit } from './LobbyCanvas';

const TABS: [LobbyEdit['tab'], string][] = [['tema', 'Tema'], ['salas', 'Salas'], ['enfeites', 'Enfeites']];
const START: LobbyEdit = { tab: 'tema', room: null, spot: null };

/** Edição em rascunho: nada é pago nem gravado até confirmar. */
export function useLobbyEditor() {
  const { state, dispatch } = useGame();
  const [steps, setSteps] = useState<HallStep[] | null>(null);
  const [edit, setEdit] = useState<LobbyEdit>(START);
  const [warn, setWarn] = useState<string | null>(null);
  const draft = (steps ?? []).reduce(applyHallStep, state);

  const add = (step: HallStep) => {
    const no = hallStepError(draft, step);
    setWarn(no);
    if (no) return false;
    setSteps([...(steps ?? []), step]);
    return true;
  };
  const onRoom = (room: RoomId) => {
    setWarn(null);
    // o segundo toque troca; tocar na mesma sala solta a seleção
    if (!edit.room || edit.room === room) return setEdit({ ...edit, room: edit.room ? null : room });
    if (add({ kind: 'swap', a: edit.room, b: room })) setEdit({ ...edit, room: null });
  };
  const onDecor = (spot: string) => {
    setWarn(null);
    setEdit({ ...edit, spot });
  };
  return {
    open: !!steps, steps: steps ?? [], draft, edit, setEdit, warn, setWarn, add, onRoom, onDecor,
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
      if (steps?.length && confirmHall(state, steps) === state) return setWarn('Algo mudou no Lobby. Desfaça a última troca e tente de novo.');
      if (steps?.length) dispatch({ type: 'LOBBY_STYLE', steps });
      setSteps(null);
    },
    editing: steps ? { steps, edit, onRoom, onDecor } : null,
  };
}
type Editor = ReturnType<typeof useLobbyEditor>;

const on = 'border-amber-400 bg-amber-400/10 text-amber-200';

/** Painel do modo Personalizar Lobby, logo abaixo do prédio. */
export function LobbyEditor({ editor: e }: { editor: Editor }) {
  const { state } = useGame();
  const spent = state.currency.gold - e.draft.currency.gold;
  const { tab } = e.edit;
  return (
    <section className="panel mt-2 space-y-3 p-3" aria-label="Personalizar Lobby">
      <div className="grid grid-cols-3 gap-1.5" role="tablist">
        {TABS.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`btn min-h-10 px-1 ${tab === id ? on : ''}`} onClick={() => {
            e.setWarn(null);
            e.setEdit({ tab: id, room: null, spot: null });
          }}>{name}</button>
        ))}
      </div>
      {tab === 'tema' && <ThemeTab e={e} />}
      {tab === 'salas' && <RoomTab e={e} />}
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
              <button key={c} aria-label={c === BANNER_TODAY ? 'Cada sala com a sua cor' : `Cor ${c}`} aria-pressed={banner === c} className={`h-10 min-w-10 rounded-lg border-2 px-2 text-xs ${banner === c ? 'border-white' : 'border-ink-600'}`}
                style={c === BANNER_TODAY ? undefined : { background: c }} onClick={() => banner !== c && e.add({ kind: 'banner', color: c })}>{c === BANNER_TODAY ? 'A de cada sala' : ''}</button>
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

function RoomTab({ e }: { e: Editor }) {
  const s = e.draft;
  const sel = e.edit.room;
  return (
    <div className="space-y-3">
      <FloorWork blocked={e.steps.length > 0} />
      <p className="text-xs text-slate-300">{sel ? `${ROOMS[sel].name}: toque noutra sala do mesmo andar para trocar as duas de lugar.` : 'Toque numa sala, aqui ou no prédio, para trocá-la com outra do mesmo andar.'}</p>
      {Array.from({ length: hallOf(s).floors + 2 }, (_, i) => hallOf(s).floors - i).map((f) => (
        <div key={f}>
          <div className="label mb-1">{floorName(f)}</div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {roomsOn(s, f).map((r) => {
              const fits = !sel || (roomFloor(s, sel) === f && r !== sel);
              return (
                <button key={r} className={`btn min-h-12 flex-col items-start gap-0 px-2 text-left text-xs ${r === sel ? on : ''}`} disabled={!fits && r !== sel} onClick={() => e.onRoom(r)}>
                  <span className="font-semibold">{ROOMS[r].name}</span>
                  {sel && r !== sel && fits && <span className="font-normal text-slate-400">Trocar: {swapRoomsCost(s, sel, r)} Ouro</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Obra de um andar novo: paga na hora, fora do rascunho. */
function FloorWork({ blocked }: { blocked: boolean }) {
  const { state, dispatch } = useGame();
  const next = hallOf(state).floors + 1;
  const work = FLOOR_WORKS[next];
  if (!work) return <p className="text-xs text-slate-400">O prédio está na altura máxima: {hallOf(state).floors} andares.</p>;
  const no = blocked ? 'Confirme ou desfaça as mudanças antes da obra.' : floorWorkError(state);
  const { gold, ...items } = work.cost;
  return (
    <div className="rounded-lg border border-ink-700 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-semibold">Construir o {next}º andar</span>
        <button className="btn btn-gold min-h-10" disabled={!!no} onClick={() => dispatch({ type: 'LOBBY_FLOOR' })}>Construir</button>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs"><span className="font-mono text-amber-300"><Icon name="gold" /> {gold}</span><ItemChips bag={items} /></div>
      {no && <p className="mt-1 text-xs text-amber-300/90">{no}</p>}
    </div>
  );
}

const spotName = (id: string) => { const [room, n] = id.split(':'); return `${room === 'patio' ? 'Pátio' : ROOMS[room as RoomId].name} ${n}`; };

function DecorTab({ e }: { e: Editor }) {
  const s = e.draft;
  const spot = e.edit.spot;
  const decor = hallOf(s).decor;
  const here = spot ? decor[spot] : undefined;
  const models = statueModels(s);
  const [who, setWho] = useState(models[0]?.id ?? '');
  const nameOf = (id: DecorId) => {
    const m = models.find((o) => o.id === statueOf(id));
    return m ? `Estátua: ${m.name}` : DECOR[decorKind(id)].name;
  };
  return (
    <div className="space-y-2">
      <label className="block text-xs text-slate-300">Toque num dos pontos marcados no prédio, ou escolha:
        <select value={spot ?? ''} onChange={(ev) => ev.target.value && e.onDecor(ev.target.value)} className="mt-1 block min-h-10 w-full rounded-lg border border-ink-600 bg-ink-950 px-2 text-sm text-slate-100">
          <option value="">Escolha um ponto</option>
          {decorSpots(s).map((id) => <option key={id} value={id}>{spotName(id)}{decor[id] ? ` · ${nameOf(decor[id])}` : ''}</option>)}
        </select>
      </label>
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
              const no = hallStepError(s, { kind: 'decor', spot, id });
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
