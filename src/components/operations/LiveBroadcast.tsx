import { BLESSING_COST } from '../../game/gemShop';
import { Icon } from '../ui/Icon';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GiftItem, Hero } from '../../types';
import { operationById } from '../../data/operations';
import { GIFT_LOOK, MAX_GIFTS, giftError, operationTimeline } from '../../game/operations/operations';
import { prefersReducedMotion } from '../../render/lighting';
import { OperationScene, SCENE_H, SCENE_SCALE, SCENE_W } from '../../render/operationScene';
import { useGame } from '../../store/GameProvider';
import { ItemIcon } from '../inventory/ItemChips';
import { itemCount } from '../../game/inventory';
import { Modal } from '../ui/Modal';
import { OperationLog } from './OperationLog';
import { clockText } from './time';

const GIFTS: { item: GiftItem; hint: string }[] = [
  { item: 'racao', hint: '+35% de vida para todos' },
  { item: 'pocao', hint: '+60% de vida para 1 herói' },
  { item: 'pergaminho', hint: '−40% de dano por 1 h' },
  { item: 'elixir_sanidade', hint: '+35 de sanidade para 1 herói' },
  { item: 'bencao_mestre', hint: 'Cura toda a vida de 1 herói' },
];

const SHORT: Record<GiftItem, string> = { racao: 'Ração', pocao: 'Poção', pergaminho: 'Pergaminho', elixir_sanidade: 'Elixir', bencao_mestre: 'Bênção do Mestre' };

/** Transmissão ao Vivo: encena o último evento da linha do tempo no horário real. */
export function LiveBroadcast({ operationId, onClose }: { operationId: string; onClose: () => void }) {
  const { state, dispatch, stateRef } = useGame();
  const op = state.operations.active.find((o) => o.id === operationId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<OperationScene | null>(null);
  /** Presente de um herói só, aberto: esperando o toque na barra de quem vai receber. */
  const [aiming, setAiming] = useState<GiftItem | null>(null);
  const now = Date.now();
  // o TICK do jogo (2 s) re-renderiza; a linha do tempo só é refeita quando muda o minuto ou chega presente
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
  const wounded = op.heroIds.filter((id) => (hp[id] ?? 1) > 0 && (hp[id] ?? 1) < 1);
  const sanityOf = (id: string) => state.heroes.find((h) => h.id === id)?.sanity ?? 100;
  const shaken = op.heroIds.filter((id) => (hp[id] ?? 1) > 0 && sanityOf(id) < 100);
  const errorOf = (item: GiftItem) => giftError(state, op.id, item, item === 'elixir_sanidade' ? shaken[0] ?? null : GIFT_LOOK[item].single ? wounded[0] ?? null : null, now);
  const aim = aiming && !errorOf(aiming) ? aiming : null;
  const targets = !aim ? [] : aim === 'elixir_sanidade' ? shaken : wounded;
  const send = (item: GiftItem, targetId: string | null) => {
    dispatch({ type: 'OPERATION_GIFT', id: op.id, item, targetId });
    sceneRef.current?.drop(item, targetId);
    setAiming(null);
  };
  const notes = GIFTS.map((g) => ({ item: g.item, error: errorOf(g.item) })).filter((x) => x.error);
  const shared = notes.length === GIFTS.length && notes.every((n) => n.error === notes[0].error) ? notes[0].error : null;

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
                <li key={h.heroId}>
                  <button
                    disabled={!targets.includes(h.heroId)}
                    onClick={() => aim && send(aim, h.heroId)}
                    className={`block min-h-10 w-full rounded-md border bg-ink-900 px-2 py-1 text-left text-xs ${targets.includes(h.heroId) ? 'border-red-400 bg-red-500/10' : 'border-ink-700'}`}
                  >
                    <span className="flex justify-between">
                      <span className={`truncate ${v > 0 ? '' : 'text-red-300 line-through'}`}>{h.name}</span>
                      <span className="font-mono text-slate-400">{v > 0 ? `${Math.max(1, Math.round(v * 100))}% · SAN ${Math.floor(sanityOf(h.heroId))}` : 'caiu'}</span>
                    </span>
                    <span className="mt-0.5 block h-1.5 overflow-hidden rounded bg-ink-950">
                      <span className="block h-full transition-[width]" style={{ width: `${v * 100}%`, background: v > 0.5 ? '#22c55e' : v > 0.3 ? '#facc15' : '#ef4444' }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="label">Presentes do Mestre</span>
            <span className="font-mono text-slate-400">{op.gifts.length}/{MAX_GIFTS} enviados</span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {GIFTS.map(({ item, hint }) => {
              const error = errorOf(item);
              const single = GIFT_LOOK[item].single ? item : null;
              const pressed = !!single && aim === single;
              return (
                <button
                  key={item}
                  disabled={!!error}
                  aria-pressed={single ? pressed : undefined}
                  title={error ?? GIFT_LOOK[item].name}
                  onClick={() => (single ? (op.heroIds.length === 1 ? send(item, op.heroIds[0]) : setAiming(pressed ? null : single)) : send(item, null))}
                  className={`flex min-h-16 flex-col items-start gap-0.5 rounded-md border p-2 text-left text-xs transition disabled:opacity-45 ${pressed ? 'border-red-400 bg-red-500/15' : 'border-ink-600 bg-ink-900 enabled:hover:border-cyan-400'}`}
                >
                  <span className="flex w-full items-center justify-between">
                    {item === 'bencao_mestre' ? <Icon name="spark" color="#fde68a" /> : <ItemIcon id={item} />}
                    <span className="font-mono text-slate-300">{item === 'bencao_mestre' ? <><Icon name="gem" size={11} color="#f0abfc" /> {BLESSING_COST}</> : `×${itemCount(state, item)}`}</span>
                  </span>
                  <span className="font-semibold">{SHORT[item]}</span>
                  <span className="text-[11px] leading-tight text-slate-400">{hint}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-400" aria-live="polite">
            {aim ? `Toque em quem vai receber: ${GIFT_LOOK[aim].name}.` : shared ?? 'Ração, Poção e Bênção enviadas durante um combate também salvam quem acabou de cair.'}
          </p>
        </div>
        <OperationLog events={events} startedAt={op.startedAt} className="max-h-48 md:max-h-[420px]" />
      </div>
    </Modal>
  );
}
