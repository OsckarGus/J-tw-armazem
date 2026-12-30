import { useEffect, useRef } from 'react';
import type { Hero } from '../../types';
import { RITUAL_H, RITUAL_W, RitualScene } from '../../render/ritualScene';

/** Toca a animação do ritual e avisa quando termina. */
export function RitualCanvas({ main, fodder, color, onDone }: { main: Hero; fodder: Hero[]; color: string; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const scene = new RitualScene(main, fodder, color);
    const ctx = ref.current!.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      scene.update(Math.min(0.05, (now - last) / 1000));
      last = now;
      scene.draw(ctx);
      if (scene.done) return done.current();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // A cena é criada uma vez por ritual.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} width={RITUAL_W} height={RITUAL_H} className="pixel block aspect-[16/9] w-full rounded-lg" />;
}
