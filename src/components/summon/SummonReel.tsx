import { classOf } from '../../game/sex';
import { summonQuote } from '../../game/heroes';
import { useEffect, useRef, useState } from 'react';
import type { Hero } from '../../types';
import { RARITY_INFO, TRAITS } from '../../data/heroData';
import { SUMMON_H, SUMMON_SCALE, SUMMON_W, SummonScene } from '../../render/hd2d/summon';
import { useGame } from '../../store/GameProvider';
import { Modal } from '../ui/Modal';
import { Stars } from '../ui/Stars';
import { Icon, CLASS_ICON } from '../ui/Icon';

interface Props {
  hero: Hero;
  onClose: () => void;
  onOpenCard: () => void;
  onAgain?: () => void;
}

export function SummonReel({ hero, onClose, onOpenCard, onAgain }: Props) {
  const { stateRef } = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SummonScene | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const sc = new SummonScene(hero, stateRef.current.settings.graphics);
    scene.current = sc;
    const ctx = canvas.current!.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let shown = false;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      sc.update(dt);
      sc.draw(ctx);
      if (sc.revealed && !shown) {
        shown = true;
        setTimeout(() => setRevealed(true), 450);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hero, stateRef]);

  const r = RARITY_INFO[hero.rarity];

  return (
    <Modal locked={!revealed} onClose={onClose} className="max-w-xl overflow-hidden">
      <div className="relative bg-ink-950">
        <canvas ref={canvas} width={SUMMON_W * SUMMON_SCALE} height={SUMMON_H * SUMMON_SCALE} className="pixel block aspect-[320/200] w-full" />
        {!revealed && (
          <button className="btn absolute right-2 bottom-2 px-2 py-1 text-xs opacity-70" onClick={() => scene.current?.skip()}>
            Pular <Icon name="next" size={10} />
          </button>
        )}
      </div>
      <div className={`p-4 text-center transition-all duration-500 ${revealed ? 'opacity-100' : 'pointer-events-none h-0 overflow-hidden p-0 opacity-0'}`}>
        <div className="font-mono text-xs tracking-widest" style={{ color: r.color }}>{r.label.toUpperCase()}</div>
        <h2 className="text-2xl font-bold">{hero.name}</h2>
        <Stars rarity={hero.rarity} size={16} className="justify-center" />
        <div className="mt-1 text-sm text-slate-300"><Icon name={CLASS_ICON[hero.heroClass]} /> {classOf(hero)}</div>
        <p className="mx-auto mt-3 max-w-sm border-y border-slate-600/50 px-3 py-2 text-slate-200 italic">“{summonQuote(hero)}”</p>
        <div className="mt-2 flex justify-center gap-1.5">
          {hero.traits.map((t) => (
            <span key={t} className={`chip py-1 ${TRAITS[t].good ? 'text-emerald-300' : 'text-rose-300'}`} title={TRAITS[t].desc}>{TRAITS[t].name}</span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button className="btn" onClick={onClose}>Fechar</button>
          <button className="btn btn-primary" onClick={onOpenCard}>Ver ficha</button>
          {onAgain && <button className="btn btn-gold" onClick={onAgain}>Invocar de novo</button>}
        </div>
      </div>
    </Modal>
  );
}
