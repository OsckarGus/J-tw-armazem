import { useEffect, useRef } from 'react';
import type { Appearance, HeroClass } from '../../types';
import { FRAME_COUNT, drawWeaponQuality, heroSprite, type Gear } from '../../render/heroSprite';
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

/** Retrato 32x32 ampliado. Animado: respira (4 frames) e pisca. */
export function HeroAvatar({ appearance, heroClass, scale = 2, animated = false, gray = false, glow, className = '', gear, rarity }: Props) {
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
      const frame = animated ? Math.floor(t / 320) % FRAME_COUNT.idle : 0;
      const blink = animated && t % 3400 < 140;
      const spr = heroSprite(appearance, heroClass, { size: 32, anim: 'idle', frame, blink, gray, gear });
      // sombra
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(8 * scale, 31 * scale, 16 * scale, 2 * scale);
      ctx.drawImage(spr, 0, 0, 32 * scale, 32 * scale);
      if (animated && !gray) drawWeaponQuality(ctx, spr, gear?.quality, 0, 0, t / 1000, scale);
      if (animated || aura) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [appearance, heroClass, scale, animated, gray, glow, gear?.weapon, gear?.armor, gear?.quality, gear?.scars, rarity]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} width={32 * scale} height={33 * scale} className={`pixel ${className}`} />;
}
