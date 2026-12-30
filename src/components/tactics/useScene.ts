import { useEffect, useRef } from 'react';

/** Laço de quadros para um canvas pequeno; `draw` sempre vê os valores mais recentes. */
export function useScene(draw: (ctx: CanvasRenderingContext2D, dt: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    let last = performance.now();
    let raf = requestAnimationFrame(function loop(t) {
      fn.current(ctx, Math.min(0.05, (t - last) / 1000));
      last = t;
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  return ref;
}
