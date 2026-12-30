import { useEffect, useRef } from 'react';
import type { Hero } from '../../types';
import { auraColor } from '../../render/aura';
import { attackFrame, drawWeaponQuality, gearOf, heroSprite, type Anim } from '../../render/heroSprite';
import { prefersReducedMotion } from '../../render/lighting';
import { backdrop, lastBiome } from './HeroPortrait';

const W = 44;
const H = 52;
const SCALE = 5;
/** Duração do golpe ao tocar: mais lento que na arena, para dar para ver os 4 quadros. */
const SWING = 0.7;

/** Corpo inteiro 32×48 no cartão: respira, alterna para a guarda e golpeia ao ser tocado. */
export function HeroBody({ hero }: { hero: Hero }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const swing = useRef(0);
  const redraw = useRef<(ms: number) => void>(() => {});
  const { appearance, heroClass, alive, rarity } = hero;
  const gear = gearOf(hero);
  const biome = lastBiome(hero);

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const still = !alive || prefersReducedMotion();
    let raf = 0;
    let last = performance.now();
    const draw = (ms: number) => {
      cancelAnimationFrame(raf);
      const dt = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      swing.current = Math.max(0, swing.current - dt);
      const t = still ? 0 : ms / 1000;
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(backdrop(biome), 6, 2, W, H, 0, 0, W, H);
      const aura = alive ? auraColor(rarity, t) : null;
      if (aura) {
        for (let i = 0; i < 9; i++) {
          const k = (t * 0.4 + i / 9) % 1;
          ctx.globalAlpha = 0.9 * (1 - k);
          ctx.fillStyle = auraColor(rarity, t + i) ?? aura;
          ctx.fillRect(3 + ((i * 17) % 39), Math.round(H - k * 46), 1, 2);
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(9, H - 4, 26, 3);
      const guard = t % 9 > 5.5;
      const [anim, frame]: [Anim, number] = swing.current > 0 ? ['attack', attackFrame((swing.current / SWING) * 0.25)] : guard ? ['guard', Math.floor(t / 0.45)] : ['idle', Math.floor(t / 0.32)];
      const spr = heroSprite(appearance, heroClass, { size: 'heroic', anim, frame, blink: t % 3.6 > 3.46, gray: !alive, gear });
      ctx.drawImage(spr, 6, H - 50);
      if (alive) drawWeaponQuality(ctx, spr, gear.quality, 6, H - 50, t);
      if (!still || swing.current > 0) raf = requestAnimationFrame(draw);
    };
    redraw.current = draw;
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [appearance, heroClass, alive, rarity, biome, gear.weapon, gear.armor, gear.quality, gear.scars]); // eslint-disable-line react-hooks/exhaustive-deps

  const strike = () => {
    if (!alive || swing.current > 0) return;
    swing.current = SWING;
    redraw.current(performance.now());
  };
  return (
    <button type="button" onClick={strike} disabled={!alive} aria-label={`${hero.name}: tocar para golpear`} className="block w-full">
      <canvas ref={ref} width={W * SCALE} height={H * SCALE} className="pixel w-full rounded-lg" style={{ aspectRatio: `${W}/${H}` }} />
    </button>
  );
}
