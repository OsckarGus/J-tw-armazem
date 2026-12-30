import { useEffect, useRef } from 'react';
import type { Appearance, HeroClass } from '../../types';
import { heroSprite, type Gear } from '../../render/heroSprite';
import { auraColor } from '../../render/aura';
import type { Rarity } from '../../types';

interface Props {
  appearance: Appearance;
  heroClass: HeroClass;
  scale?: number;
  animated?: boolean;
  gray?: boolean;
  /** Cor de brilho atrás do sprite (raridade). */
  glow?: string;
  className?: string;
  /** Equipamento forjado (muda a arma e a roupa no sprite). */
  gear?: Gear;
  /** 6★ e 7★ ganham aura animada. */
  rarity?: Rarity;
}

/** Retrato 16x16 ampliado. Animado: respira (bob de 1 px) e pisca. */
export function HeroAvatar({ appearance, heroClass, scale = 4, animated = false, gray = false, glow, className = '', gear, rarity }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      const aura = !gray && rarity ? auraColor(rarity, t / 1000) : null;
      const glowColor = aura ?? glow;
      if (glowColor) {
        const g = ctx.createRadialGradient(canvas.width / 2, canvas.height * 0.6, 2, canvas.width / 2, canvas.height * 0.6, canvas.width / 2);
        g.addColorStop(0, glowColor + (aura ? '99' : '66'));
        g.addColorStop(1, glowColor + '00');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const bob = animated && Math.floor(t / 550) % 2 === 1 ? 1 : 0;
      const blink = animated && t % 3400 < 140;
      const spr = heroSprite(appearance, heroClass, { size: 16, blink, gray, gear });
      // sombra
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(4 * scale, 16 * scale, 8 * scale, scale);
      ctx.drawImage(spr, 0, bob * scale, 16 * scale, 16 * scale);
      if (animated || aura) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [appearance, heroClass, scale, animated, gray, glow, gear?.weapon, gear?.armor, rarity]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} width={16 * scale} height={17 * scale} className={`pixel ${className}`} />;
}
