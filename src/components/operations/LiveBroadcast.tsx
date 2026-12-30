import { useEffect, useMemo, useRef } from 'react';
import type { Hero } from '../../types';
import { operationById } from '../../data/operations';
import { MAX_SUPPLIES, operationTimeline, supplyError } from '../../game/operations/operations';
import { prefersReducedMotion } from '../../render/lighting';
import { OperationScene, SCENE_H, SCENE_SCALE, SCENE_W } from '../../render/operationScene';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { OperationLog } from './OperationLog';
import { clockText } from './time';

/** Transmissão ao Vivo: encena o último evento da linha do tempo no horário real. */
export function LiveBroadcast({ operationId, onClose }: { operationId: string; onClose: () => void }) {
  const { state, dispatch, stateRef } = useGame();
  const op = state.operations.active.find((o) => o.id === operationId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<OperationScene | null>(null);
  const now = Date.now();
  // o TICK do jogo (2 s) re-renderiza; a linha do tempo só é refeita quando muda o minuto ou chega suprimento
  const minute = Math.floor(now / 10_000);
  const events = useMemo(() => (op ? operationTimeline(op, Date.now()) : []), [op, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const eventsRef = useRef(events);
  eventsRef.current = events;

  // acabou: o relatório abre sozinho no lugar da transmissão
  const gone = !op;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

  useEffect(() => {
    const s = stateRef.current;
    const o = s.operations.active.find((x) => x.id === operationId);
    if (!o) return;
    const heroes = o.heroIds.map((id) => s.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
    const scene = new OperationScene(o, heroes, s.settings.graphics);
    sceneRef.current = scene;
    const ctx = canvasRef.current!.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      scene.draw(ctx, dt, eventsRef.current, Date.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [operationId, stateRef]);

  if (!op) return null;
  const t = operationById(op.templateId)!;
  const hp = events[events.length - 1]?.hp ?? {};
  const error = supplyError(state, op.id, now);
  const supply = () => {
    dispatch({ type: 'OPERATION_SUPPLY', id: op.id });
    sceneRef.current?.drop();
  };

  return (
    <Modal onClose={onClose} className="max-w-4xl">
      <div className="flex items-center gap-2 border-b border-ink-700 px-3 py-2">
        <span className="flex items-center gap-1.5 rounded bg-red-600/90 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
          <span className={`h-2 w-2 rounded-full bg-white ${prefersReducedMotion() ? '' : 'animate-pulse'}`} /> AO VIVO
        </span>
        <h2 className="min-w-0 flex-1 truncate font-semibold">{t.name}</h2>
        <span className="font-mono text-xs text-cyan-300">{clockText(now - op.startedAt)} / {clockText(op.endsAt - op.startedAt)}</span>
        <button onClick={onClose} className="flex h-10 w-10 items-center justify-center text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar transmissão">×</button>
      </div>
      <div className="grid gap-3 p-3 md:grid-cols-[1fr_280px]">
        <div>
          <canvas ref={canvasRef} width={SCENE_W * SCENE_SCALE} height={SCENE_H * SCENE_SCALE} className="pixel w-full rounded-lg border border-ink-700" style={{ aspectRatio: `${SCENE_W}/${SCENE_H}` }} />
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {op.snapshot.map((h) => {
              const v = hp[h.heroId] ?? 1;
              return (
                <li key={h.heroId} className="rounded-md border border-ink-700 bg-ink-900 px-2 py-1 text-xs">
                  <div className="flex justify-between">
                    <span className={`truncate ${v > 0 ? '' : 'text-red-300 line-through'}`}>{h.name}</span>
                    <span className="font-mono text-slate-400">{v > 0 ? `${Math.max(1, Math.round(v * 100))}%` : 'caiu'}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-ink-950">
                    <div className="h-full transition-[width]" style={{ width: `${v * 100}%`, background: v > 0.5 ? '#22c55e' : v > 0.3 ? '#facc15' : '#ef4444' }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="btn btn-primary min-h-10" disabled={!!error} onClick={supply}>
              <Icon name="crate" /> Enviar suprimento (<Icon name="bolt" />1)
            </button>
            <span className="font-mono text-xs text-slate-400">{op.supplies.length}/{MAX_SUPPLIES} · <Icon name="bolt" /> {state.master.energy}</span>
            {error && <span className="text-xs text-amber-300">{error}</span>}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Cura 35% da vida de quem está de pé. Enviado durante um combate, também salva quem acabou de cair.</p>
        </div>
        <OperationLog events={events} startedAt={op.startedAt} className="max-h-48 md:max-h-[420px]" />
      </div>
    </Modal>
  );
}
