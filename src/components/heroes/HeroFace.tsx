import { useEffect, useRef } from 'react';
import type { Hero } from '../../types';
import type { Expression } from '../../render/face/expression';
import { gearKey, gearOf, heroPortrait } from '../../render/heroSprite';

/** Rosto parado, com a expressão do momento. Leve: só redesenha quando a expressão muda. */
export function HeroFace({ hero, expr, gray = false, className = '' }: { hero: Hero; expr?: Expression; gray?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const gear = gearOf(hero, expr);
  const key = gearKey(gear);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 40, 40);
    ctx.drawImage(heroPortrait(hero.appearance, hero.heroClass, gear, 0, gray), -4, -2);
  }, [hero.appearance, hero.heroClass, key, gray]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={40} height={40} aria-hidden className={`pixel ${className}`} />;
}
