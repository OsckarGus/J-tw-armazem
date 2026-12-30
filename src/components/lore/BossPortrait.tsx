import { useEffect, useRef } from 'react';
import type { BossKind } from '../../data/monsters';
import { monsterSprite } from '../../render/monsterSprite';

/** Retrato do chefe ampliado. `defeated` desbota e escurece. */
export function BossPortrait({ kind, chapter, scale = 3, defeated = false }: { kind: BossKind; chapter: number; scale?: number; defeated?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const spr = monsterSprite(kind, chapter);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ref.current!.width, ref.current!.height);
    ctx.save();
    ctx.translate(spr.width * scale, 0);
    ctx.scale(-1, 1);
    ctx.globalAlpha = defeated ? 0.55 : 1;
    ctx.drawImage(spr, 0, 0, spr.width * scale, spr.height * scale);
    ctx.restore();
  }, [spr, scale, defeated]);
  return <canvas ref={ref} width={spr.width * scale} height={spr.height * scale} className={`pixel ${defeated ? 'grayscale' : ''}`} />;
}
