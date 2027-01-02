import { taskError } from '../../game/simulation';
import { useEffect, useRef } from 'react';
import type { BuildingId, IslandStyle, PlotId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { IslandScene, type IslandEdit, type IslandSpot } from '../../render/island/IslandScene';
import { powerError } from '../../game/powers';
import type { MasterTool } from './MasterToolbar';
import { ISO_CANVAS, isoToWorld } from '../../render/iso/projection';
import { heightAt } from '../../render/iso/isoGrid';
import { RES } from '../../render/iso/pix';

interface Props {
  tool: MasterTool;
  /** Poder usado: a ilha volta para a Mão. */
  onToolDone: () => void;
  onHeroClick: (id: string) => void;
  onAssign: (heroId: string, building: BuildingId) => void;
  onBuildingClick: (b: BuildingId) => void;
  /** Fada, barco ou praça tocados. */
  onSpot: (s: IslandSpot) => void;
  onMarchDone: () => void;
  /** Modo Personalizar Ilha: aparência em teste, seleção e toques. */
  editing?: { style: IslandStyle; edit: IslandEdit; onPlot: (p: PlotId) => void; onDecor: (spot: string) => void } | null;
}

const DRAG_THRESHOLD = 6;

export function IslandCanvas({ onHeroClick, onAssign, onBuildingClick, onMarchDone, onSpot, tool, onToolDone, editing = null }: Props) {
  const { stateRef, dispatch } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<IslandScene | null>(null);
  const cb = useRef({ onHeroClick, onAssign, onBuildingClick, onMarchDone, onSpot });
  cb.current = { onHeroClick, onAssign, onBuildingClick, onMarchDone, onSpot };
  const editRef = useRef(editing);
  editRef.current = editing;
  const toolRef = useRef(tool);
  toolRef.current = tool;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const scene = new IslandScene({ onMarchDone: () => cb.current.onMarchDone() });
    sceneRef.current = scene;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      scene.tool = toolRef.current;
      const ed = editRef.current;
      scene.edit = ed?.edit ?? null;
      const shown = ed ? { ...stateRef.current, islandStyle: ed.style } : stateRef.current;
      scene.update(dt, shown);
      scene.draw(ctx, shown);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stateRef]);

  // ----- ponteiro: clique abre ficha, arraste designa tarefa
  const press = useRef<{ id: string | null; x: number; y: number; dragging: boolean } | null>(null);

  /** Ponteiro na tela isométrica (sprites, volumes, balões). */
  const toIso = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * ISO_CANVAS.w, y: ((e.clientY - r.top) / r.height) * ISO_CANVAS.h };
  };
  /** Chão do mundo sob os pés do herói erguido, um pouco abaixo do ponteiro. */
  const toWorld = (p: { x: number; y: number }) => isoToWorld(p.x, p.y + 4, heightAt);

  /** Bênção no herói tocado; Chuva em qualquer ponto da ilha. */
  const usePowerAt = (s: IslandScene, p: { x: number; y: number }) => {
    const id = toolRef.current;
    if (id === 'mao') return;
    const target = id === 'bencao' ? (s.agents.hitTest(p.x, p.y)?.id ?? null) : null;
    const err = powerError(stateRef.current, id, target, Date.now());
    if (err) return s.say(p.x, p.y, err);
    dispatch({ type: 'USE_POWER', id, targetId: target });
    if (target) s.bless(target);
    else s.rain();
    onToolDone();
  };

  const onDown = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s) return;
    const p = toIso(e);
    s.pointer = { ...p, down: true };
    const ed = editRef.current;
    if (ed) {
      const plot = ed.edit.tab === 'predios' ? s.plotAt(p.x, p.y) : null;
      const spot = ed.edit.tab === 'enfeites' ? s.decorAt(p.x, p.y) : null;
      if (plot) ed.onPlot(plot);
      if (spot) ed.onDecor(spot);
      return;
    }
    if (toolRef.current !== 'mao') return usePowerAt(s, p);
    const a = s.agents.hitTest(p.x, p.y);
    press.current = { id: a?.id ?? null, x: p.x, y: p.y, dragging: false };
    canvasRef.current!.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s) return;
    const p = toIso(e);
    const pr = press.current;
    s.pointer = { ...p, down: !!pr };
    if (editRef.current) return;
    if (!pr) {
      const a = s.agents.hitTest(p.x, p.y);
      s.hoverId = a?.id ?? null;
      return;
    }
    if (pr.id && !pr.dragging && Math.hypot(p.x - pr.x, p.y - pr.y) > DRAG_THRESHOLD) {
      pr.dragging = s.agents.hold(pr.id);
      if (pr.dragging) s.heldId = pr.id;
    }
    if (pr.dragging) {
      s.heldPos = toWorld(p);
      s.dropTarget = s.buildingAt(p.x, p.y);
      s.hoverId = pr.id;
    }
  };

  const onUp = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    const pr = press.current;
    press.current = null;
    if (s) s.pointer = e.pointerType === 'mouse' ? { ...toIso(e), down: false } : null;
    if (!s || !pr) return;
    const p = toIso(e);
    if (pr.dragging && pr.id) {
      const target = s.buildingAt(p.x, p.y);
      const ground = toWorld(p);
      s.agents.drop(pr.id, ground.x, ground.y);
      s.heldId = null;
      s.heldPos = null;
      s.dropTarget = null;
      const hero = stateRef.current.heroes.find((h) => h.id === pr.id);
      const no = target && hero && taskError(stateRef.current, hero, target);
      if (no) s.say(p.x, p.y, no);
      else if (target && target !== 'mansion' && (stateRef.current.heroes.find((h) => h.id === pr.id)?.energy ?? 0) < 5) {
        s.say(p.x, p.y, 'Exausto demais');
        cb.current.onAssign(pr.id, target);
      } else if (target) {
        cb.current.onAssign(pr.id, target);
        s.accept(pr.id, target);
      }
      return;
    }
    // a Fada voa por cima de todos: o toque nela vem antes
    const spot = s.spotAt(p.x, p.y);
    if (spot === 'fada') cb.current.onSpot(spot);
    else if (pr.id) cb.current.onHeroClick(pr.id);
    else if (spot) cb.current.onSpot(spot);
    else {
      const b = s.buildingAt(p.x, p.y);
      if (b) cb.current.onBuildingClick(b);
    }
  };

  const onCancel = () => {
    const s = sceneRef.current;
    const pr = press.current;
    press.current = null;
    if (s) s.pointer = null;
    if (s && pr?.dragging && pr.id) {
      const a = s.agents.agents.get(pr.id);
      s.agents.drop(pr.id, a?.x ?? 0, a?.y ?? 0);
      s.heldId = null;
      s.heldPos = null;
      s.dropTarget = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={ISO_CANVAS.w * RES}
      height={ISO_CANVAS.h * RES}
      className="pixel block aspect-[3/2] w-full cursor-none touch-none rounded-xl border border-ink-700 bg-[#1e5296]"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onPointerLeave={() => {
        const s = sceneRef.current;
        if (!s || press.current) return;
        s.hoverId = null;
        s.pointer = null;
      }}
    />
  );
}
