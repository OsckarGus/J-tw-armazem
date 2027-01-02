import { lobbyText } from '../../data/place';
import { useEffect, useRef, useState } from 'react';
import { TUTORIAL, TUTORIAL_STEPS, stepText } from '../../data/tutorial';
import { canAdvance } from '../../game/tutorial';
import { drawFairyBody } from '../../render/iso/fairy';
import { OrnateFrame } from '../ui/OrnateFrame';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';

const TAB_TARGET = { lobby: 'lobby-tab', altar: 'altar-tab', torre: 'tower-tab' } as const;
const SCALE = 5;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Retrato da Isel, com o mesmo desenho que voa no Lobby. */
function IselPortrait() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    let up = true;
    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, 80, 64);
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawFairyBody(ctx, 8, 7, up);
      up = !up;
    };
    draw();
    if (calm()) return;
    const id = setInterval(draw, 260);
    return () => clearInterval(id);
  }, []);
  return <canvas ref={ref} width={80} height={64} className="pixel h-16 w-20 shrink-0 rounded-lg border border-emerald-500/40 bg-ink-950" aria-hidden />;
}

/** Posição na tela do elemento destacado, acompanhando rolagem e mudanças da página. */
function useTarget(name: string | undefined) {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useEffect(() => {
    let raf = 0;
    let shown: Element | null = null;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = name ? document.querySelector(`[data-tutorial="${name}"]`) : null;
      if (el !== shown) {
        shown = el;
        if (el && !el.closest('nav')) el.scrollIntoView({ block: el.clientHeight > innerHeight / 3 ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' });
        else el?.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
      const r = el?.getBoundingClientRect();
      setBox((b) => (!r || !r.width ? null : b && b.x === r.x && b.y === r.y && b.w === r.width && b.h === r.height ? b : { x: r.x, y: r.y, w: r.width, h: r.height }));
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [name]);
  return box;
}

/** Tutorial da Isel: fala no canto da tela e um anel em volta do próximo passo, sem travar o resto. */
export function FairyGuide() {
  const { state, dispatch } = useGame();
  const { tab } = useUI();
  const t = state.tutorial;
  const info = TUTORIAL[t.step];
  const here = tab === info.tab;
  const box = useTarget(here ? info.target : TAB_TARGET[info.tab]);
  const at = TUTORIAL_STEPS.indexOf(t.step);
  const last = t.step === 'fim';
  const newest = state.heroes.filter((h) => h.alive).at(-1);
  return (
    <>
      {box && <div aria-hidden className={`pointer-events-none fixed rounded-xl border-2 border-emerald-300 shadow-[0_0_14px_#34d399] motion-safe:animate-pulse ${here ? 'z-20' : 'z-30'}`} style={{ left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8 }} />}
      <OrnateFrame tone="jade" role="status" aria-label="Tutorial da Isel" className="fixed inset-x-2 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 p-3.5 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96">
        <div className="flex gap-3">
          <IselPortrait />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2"><span className="font-semibold text-emerald-200">Isel</span><span className="font-mono text-[11px] text-slate-400">{at + 1}/{TUTORIAL_STEPS.length}</span></div>
            <p className="text-sm text-slate-200">{lobbyText(stepText(t.step, newest?.equipment.weapon.name))}</p>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-end gap-2">
          {!last && <button className="min-h-10 px-2 text-xs text-slate-400 hover:text-slate-200" onClick={() => dispatch({ type: 'TUTORIAL', step: 'skip' })}>Pular tutorial</button>}
          {canAdvance(t) && <button className="btn btn-primary" onClick={() => dispatch({ type: 'TUTORIAL', step: 'next' })}>{last ? 'Encerrar' : t.step === 'lobby' && !t.replay ? 'Entendi' : 'Próximo'}</button>}
        </div>
      </OrnateFrame>
    </>
  );
}
