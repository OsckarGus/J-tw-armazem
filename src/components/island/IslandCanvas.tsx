import { useEffect, useRef } from 'react';
import type { BuildingId } from '../../types';
import { useGame } from '../../store/GameProvider';
import { IslandScene } from '../../render/island/IslandScene';
import { ISLAND_H, ISLAND_W } from '../../render/island/layout';

import type { DefenseEngine } from '../../game/invasion/defense';

interface Props {
  defense?: DefenseEngine | null;
  onDefenseEnd?: (e: DefenseEngine) => void;
  onHeroClick: (id: string) => void;
  onAssign: (heroId: string, building: BuildingId) => void;
  onBuildingClick: (b: BuildingId) => void;
  onMarchDone: () => void;
}

const DRAG_THRESHOLD = 4;

export function IslandCanvas({ onHeroClick, onAssign, onBuildingClick, onMarchDone, defense = null, onDefenseEnd }: Props) {
  const { stateRef } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<IslandScene | null>(null);
  const cb = useRef({ onHeroClick, onAssign, onBuildingClick, onMarchDone, onDefenseEnd });
  cb.current = { onHeroClick, onAssign, onBuildingClick, onMarchDone, onDefenseEnd };
  const defenseRef = useRef(defense);
  defenseRef.current = defense;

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
      const d = defenseRef.current;
      scene.defense = d;
      if (d && !d.done) {
        d.update(dt);
        if (d.done) setTimeout(() => cb.current.onDefenseEnd?.(d), 2200);
      }
      scene.update(dt, stateRef.current);
      scene.draw(ctx, stateRef.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stateRef]);

  // ----- ponteiro: clique abre ficha, arraste designa tarefa
  const press = useRef<{ id: string | null; x: number; y: number; dragging: boolean } | null>(null);

  const toWorld = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * ISLAND_W, y: ((e.clientY - r.top) / r.height) * ISLAND_H };
  };

  const onDown = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s || defenseRef.current) return;
    const p = toWorld(e);
    const a = s.agents.hitTest(p.x, p.y);
    press.current = { id: a?.id ?? null, x: p.x, y: p.y, dragging: false };
    canvasRef.current!.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s) return;
    const p = toWorld(e);
    const pr = press.current;
    if (!pr) {
      const a = s.agents.hitTest(p.x, p.y);
      s.hoverId = a?.id ?? null;
      canvasRef.current!.style.cursor = a ? 'grab' : s.buildingAt(p.x, p.y) ? 'pointer' : 'default';
      return;
    }
    if (pr.id && !pr.dragging && Math.hypot(p.x - pr.x, p.y - pr.y) > DRAG_THRESHOLD) {
      pr.dragging = s.agents.hold(pr.id);
      if (pr.dragging) s.heldId = pr.id;
    }
    if (pr.dragging) {
      s.heldPos = { x: p.x, y: p.y + 4 };
      s.dropTarget = s.buildingAt(p.x, p.y);
      s.hoverId = pr.id;
      canvasRef.current!.style.cursor = 'grabbing';
    }
  };

  const onUp = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    const pr = press.current;
    press.current = null;
    if (!s || !pr) return;
    const p = toWorld(e);
    if (pr.dragging && pr.id) {
      const target = s.buildingAt(p.x, p.y);
      s.agents.drop(pr.id, p.x, p.y + 4);
      s.heldId = null;
      s.heldPos = null;
      s.dropTarget = null;
      if (target) cb.current.onAssign(pr.id, target);
      return;
    }
    if (pr.id) cb.current.onHeroClick(pr.id);
    else {
      const b = s.buildingAt(p.x, p.y);
      if (b) cb.current.onBuildingClick(b);
    }
  };

  const onCancel = () => {
    const s = sceneRef.current;
    const pr = press.current;
    press.current = null;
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
      width={ISLAND_W}
      height={ISLAND_H}
      className="pixel block aspect-[4/3] w-full touch-none rounded-xl border border-ink-700 bg-[#1e5296]"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onPointerLeave={() => sceneRef.current && !press.current && (sceneRef.current.hoverId = null)}
    />
  );
}
