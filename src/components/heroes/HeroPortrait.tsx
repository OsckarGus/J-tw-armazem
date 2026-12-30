import { useEffect, useRef } from 'react';
import type { Hero } from '../../types';
import { chapterOf, type BiomeId } from '../../game/towerLore';
import { auraColor } from '../../render/aura';
import { makeWall } from '../../render/biomes';
import { gearOf, heroPortrait } from '../../render/heroSprite';
import { prefersReducedMotion } from '../../render/lighting';
import { mix } from '../../render/palette';
import { portraitFrame } from '../../render/sprites/portraitGrid';

const W = 56;
const H = 54;
const SCALE = 4;

const backs = new Map<string, HTMLCanvasElement>();
/** Fundo do retrato: a parede do último bioma da Torre, ou o céu da ilha. */
export function backdrop(biome: BiomeId | null): HTMLCanvasElement {
  const key = biome ?? 'ilha';
  let c = backs.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  if (biome) {
    ctx.drawImage(makeWall(biome), 4, 34, W, H, 0, 0, W, H);
    ctx.fillStyle = 'rgba(8,10,20,0.28)';
    ctx.fillRect(0, 0, W, H);
  } else {
    for (let y = 0; y < H; y++) {
      ctx.fillStyle = mix('#4f9fd8', '#d7f0ec', y / H);
      ctx.fillRect(0, y, W, 1);
    }
    ctx.fillStyle = '#f8fdff';
    for (const [x, y, w] of [[3, 12, 13], [6, 10, 7], [40, 20, 14], [44, 18, 7]]) ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#4fa3c7';
    ctx.fillRect(0, 44, W, 10);
    ctx.fillStyle = '#5a9e5b';
    for (let x = 0; x < W; x++) ctx.fillRect(x, 46 - Math.round(Math.sin((x / W) * Math.PI) * 5), 1, 10);
  }
  backs.set(key, c);
  return c;
}

export const lastBiome = (hero: Hero): BiomeId | null => {
  const last = hero.floorsSurvived[hero.floorsSurvived.length - 1];
  return last ? chapterOf(last.floor).biome : null;
};

/** Medalhão do cartão: busto 48×48 que respira, pisca e balança a mecha. */
export function HeroPortrait({ hero }: { hero: Hero }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const biome = lastBiome(hero);
  const gear = gearOf(hero);
  const { appearance, heroClass, alive, rarity } = hero;

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const still = !alive || prefersReducedMotion();
    let raf = 0;
    const draw = (ms: number) => {
      const t = still ? 0 : ms / 1000;
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.drawImage(backdrop(biome), 0, 0);
      const aura = alive ? auraColor(rarity, t) : null;
      if (aura) {
        // halo em faixas atrás do busto e faíscas subindo
        for (let i = 0; i < 4; i++) {
          ctx.globalAlpha = 0.1 + 0.05 * Math.sin(t * 3 + i);
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(28, 30, 17 + i * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < 9; i++) {
          const k = (t * 0.4 + i / 9) % 1;
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = auraColor(rarity, t + i) ?? aura;
          ctx.fillRect(3 + ((i * 23) % 50), Math.round(H - k * 50), 1, 2);
        }
        ctx.globalAlpha = 1;
      }
      const frame = still ? 0 : portraitFrame(t % 3 > 1.5, t % 2.2 > 1.1, t % 3.8 < 0.14);
      ctx.drawImage(heroPortrait(appearance, heroClass, gear, frame, !alive), 4, H - 48);
      if (!alive) {
        ctx.fillStyle = 'rgba(20,20,28,0.35)';
        ctx.fillRect(0, 0, W, H);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [appearance, heroClass, alive, rarity, biome, gear.weapon, gear.armor, gear.quality, gear.scars]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} width={W * SCALE} height={H * SCALE} role="img" aria-label={`Retrato de ${hero.name}`} className="pixel block w-full" style={{ aspectRatio: `${W}/${H}` }} />;
}
