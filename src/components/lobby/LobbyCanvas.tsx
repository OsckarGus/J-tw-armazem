import { useCallback, useEffect, useRef, useState } from 'react';
import { ROOMS } from '../../data/lobbyHall';
import { applyHallStep, bathError, floorName, hallOf, isBathing, type HallStep } from '../../game/lobbyHall';
import { powerError } from '../../game/powers';
import { orderError } from '../../game/simulation';
import type { LobbyScene, YardSpot } from '../../render/art/lobby/LobbyScene';
import { useGame } from '../../store/GameProvider';
import type { BuildingId, RoomId } from '../../types';
import { PixiStage } from '../art/PixiStage';
import { Icon } from '../ui/Icon';
import type { MasterTool } from './MasterToolbar';

export interface LobbyEdit { tab: 'tema' | 'salas' | 'enfeites'; room: RoomId | null; spot: string | null }
interface Props {
  tool: MasterTool;
  /** Poder usado: volta para a Mão. */
  onToolDone: () => void;
  onHeroClick: (id: string) => void;
  onAssign: (heroId: string, building: BuildingId) => void;
  onRoom: (r: RoomId) => void;
  onYard: (s: YardSpot) => void;
  onMarchDone: () => void;
  /** Modo Personalizar Lobby: passos em teste, seleção e toques. */
  editing?: { steps: HallStep[]; edit: LobbyEdit; onRoom: (r: RoomId) => void; onDecor: (spot: string) => void } | null;
}

const DRAG = 7;
/** Abaixo disto o herói não aguenta serviço nenhum (a Mansão é descanso). */
const TIRED = 5;
const loadScene = () => import('../../render/art/lobby/LobbyScene');

/** O prédio na tela: arrastar o fundo move, pinça e roda ampliam, arrastar um herói até uma sala dá a tarefa. */
export function LobbyCanvas(props: Props) {
  const { state, stateRef, dispatch } = useGame();
  const cb = useRef(props);
  cb.current = props;
  const scene = useRef<LobbyScene | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<{ text: string; x: number; y: number; id: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 2400);
    return () => clearTimeout(id);
  }, [note]);

  /** O que a cena mostra: o jogo de verdade ou o rascunho da edição. */
  const shown = useRef({ base: stateRef.current, steps: null as HallStep[] | null, out: stateRef.current });
  const view = () => {
    const steps = cb.current.editing?.steps ?? null;
    if (shown.current.base !== stateRef.current || shown.current.steps !== steps) shown.current = { base: stateRef.current, steps, out: (steps ?? []).reduce(applyHallStep, stateRef.current) };
    return shown.current.out;
  };
  const load = useCallback(async () => {
    const { LobbyScene: Scene } = await loadScene();
    return (stage: ConstructorParameters<typeof Scene>[0]) => new Scene(stage, { state: view, onMarchDone: () => cb.current.onMarchDone() });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = props.editing?.edit ?? null;
  useEffect(() => {
    if (scene.current) scene.current.edit = edit;
  }, [edit]);

  // ----- ponteiros: um dedo move ou arrasta herói, dois dedos ampliam
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const press = useRef<{ hero: string | null; x: number; y: number; moved: boolean; dragging: boolean } | null>(null);
  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const say = (text: string, p: { x: number; y: number }) => {
    const w = box.current!.clientWidth;
    setNote({ text, x: Math.max(110, Math.min(w - 110, p.x)), y: Math.max(44, p.y - 18), id: Date.now() });
  };

  const usePower = (s: LobbyScene, p: { x: number; y: number }) => {
    const id = cb.current.tool;
    if (id === 'mao') return;
    const target = id === 'bencao' ? s.heroAt(p.x, p.y) : null;
    const err = powerError(stateRef.current, id, target, Date.now());
    if (err) return say(err, p);
    dispatch({ type: 'USE_POWER', id, targetId: target });
    if (target) s.bless(target);
    else s.rain();
    cb.current.onToolDone();
  };

  const onDown = (e: React.PointerEvent) => {
    const s = scene.current;
    if (!s || (e.target as HTMLElement).closest('button')) return;
    const p = at(e);
    box.current!.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, p);
    if (fingers.current.size > 1) {
      // o segundo dedo vira pinça: quem estava na mão volta para o lugar
      press.current = null;
      s.held = s.target = null;
      return;
    }
    press.current = { hero: cb.current.editing || cb.current.tool !== 'mao' ? null : s.heroAt(p.x, p.y), x: p.x, y: p.y, moved: false, dragging: false };
  };

  const onMove = (e: React.PointerEvent) => {
    const s = scene.current;
    if (!s) return;
    const p = at(e);
    const had = fingers.current.get(e.pointerId);
    if (!had) {
      s.hover = e.pointerType === 'mouse' ? s.heroAt(p.x, p.y) : null;
      return;
    }
    if (fingers.current.size === 2) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1];
      const far = (q: { x: number; y: number }) => Math.max(20, Math.hypot(q.x - other.x, q.y - other.y));
      s.zoom(far(p) / far(had), (p.x + other.x) / 2, (p.y + other.y) / 2);
      s.pan((p.x - had.x) / 2, (p.y - had.y) / 2);
      fingers.current.set(e.pointerId, p);
      return;
    }
    fingers.current.set(e.pointerId, p);
    const pr = press.current;
    if (!pr) return;
    if (!pr.moved && Math.hypot(p.x - pr.x, p.y - pr.y) > DRAG) {
      pr.moved = true;
      pr.dragging = !!pr.hero;
    }
    if (!pr.moved) return;
    if (pr.dragging) {
      const w = s.toWorld(p.x, p.y);
      s.held = { id: pr.hero!, x: w.x, y: w.y + 30 };
      s.target = s.roomAt(p.x, p.y);
      // perto da borda a câmera acompanha
      const { clientWidth: W, clientHeight: H } = box.current!;
      s.pan(p.x < 40 ? 7 : p.x > W - 40 ? -7 : 0, p.y < 40 ? 7 : p.y > H - 40 ? -7 : 0);
    } else s.pan(p.x - had.x, p.y - had.y);
  };

  const drop = (s: LobbyScene, id: string, p: { x: number; y: number }) => {
    const room = s.roomAt(p.x, p.y);
    const now = stateRef.current;
    const hero = now.heroes.find((h) => h.id === id);
    s.released(id);
    if (!room || !hero) return;
    const building = ROOMS[room].building;
    if (!building) {
      if (room === 'banhos') {
        if (isBathing(hero)) return;
        const no = bathError(now, hero);
        return no ? say(no, p) : dispatch({ type: 'BATH', heroId: id });
      }
      if (room === 'praca') return cb.current.onRoom(room);
      return say(`${ROOMS[room].name}: aqui não há serviço`, p);
    }
    const no = orderError(now, hero, building);
    if (no) return say(no, p);
    if (building !== 'mansion' && hero.energy < TIRED) say('Exausto demais', p);
    cb.current.onAssign(id, building);
  };

  const onUp = (e: React.PointerEvent) => {
    const s = scene.current;
    fingers.current.delete(e.pointerId);
    const pr = press.current;
    press.current = null;
    if (!s || !pr) return;
    const p = at(e);
    s.held = s.target = null;
    if (pr.dragging) return drop(s, pr.hero!, p);
    if (pr.moved) return;
    const ed = cb.current.editing;
    if (ed) {
      if (ed.edit.tab === 'salas') {
        const r = s.roomAt(p.x, p.y);
        if (r) ed.onRoom(r);
      } else if (ed.edit.tab === 'enfeites') {
        const d = s.decorAt(p.x, p.y);
        if (d) ed.onDecor(d);
      }
      return;
    }
    if (cb.current.tool !== 'mao') return usePower(s, p);
    const hit = s.hit(p.x, p.y);
    if (hit?.kind === 'hero') cb.current.onHeroClick(hit.id);
    else if (hit?.kind === 'room') cb.current.onRoom(hit.room);
    else if (hit?.kind === 'yard') cb.current.onYard(hit.spot);
  };
  const onCancel = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    if (press.current?.dragging) scene.current?.released(press.current.hero!);
    press.current = null;
    if (scene.current) scene.current.held = scene.current.target = null;
  };

  // a roda precisa de um ouvinte ativo para não rolar a página junto
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      if (!scene.current) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      scene.current.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0014)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const floors = Array.from({ length: hallOf(state).floors + 2 }, (_, i) => hallOf(state).floors - i);
  const key = 'btn min-h-10 min-w-10 bg-ink-950/85 px-2 font-mono text-xs';
  return (
    <div ref={box} data-tutorial="lobby-canvas" className="relative h-[clamp(330px,50svh,660px)] sm:h-[clamp(380px,66vh,660px)] touch-none select-none overflow-hidden rounded-xl border border-ink-700" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onPointerLeave={() => scene.current && (scene.current.hover = null)}>
      <PixiStage<LobbyScene>
        level={state.settings.graphics}
        load={load}
        onScene={(s) => {
          scene.current = s;
          if (import.meta.env.DEV) (window as unknown as { __lobby: unknown }).__lobby = s;
          if (s) s.edit = cb.current.editing?.edit ?? null;
        }}
        className="h-full w-full"
        label="O Lobby em corte: salas, andares e quem está em cada um. As mesmas ações estão nos painéis ao lado."
      />
      <div className="absolute right-2 top-2 flex flex-col gap-1" role="group" aria-label="Andares">
        {floors.map((f) => <button key={f} className={key} title={floorName(f)} aria-label={`Ir para ${floorName(f)}`} onClick={() => scene.current?.lookAtFloor(f)}>{f < 0 ? 'S' : f === 0 ? 'T' : `${f}º`}</button>)}
      </div>
      <div className="absolute bottom-2 left-2 flex gap-1" role="group" aria-label="Câmera">
        <button className={key} onClick={() => scene.current?.lookAtFloor('patio')}>Pátio</button>
        <button className={key} onClick={() => scene.current?.lookAtAll()}>Ver tudo</button>
        <button className={key} aria-label="Afastar" onClick={() => scene.current?.zoom(0.75, box.current!.clientWidth / 2, box.current!.clientHeight / 2)}>−</button>
        <button className={key} aria-label="Aproximar" onClick={() => scene.current?.zoom(1.33, box.current!.clientWidth / 2, box.current!.clientHeight / 2)}>+</button>
      </div>
      <div role="status" className="pointer-events-none absolute inset-0">
        {note && <p key={note.id} className="absolute max-w-[220px] -translate-x-1/2 -translate-y-full rounded-lg border border-red-400/60 bg-ink-950/95 px-2.5 py-1.5 text-center text-xs text-red-200" style={{ left: note.x, top: note.y }}><Icon name="hand" size={11} /> {note.text}</p>}
      </div>
    </div>
  );
}
