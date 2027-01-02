import { craftMargin } from '../../game/craft';
import { useGame } from '../../store/GameProvider';
import { CraftLevelBar } from '../minigames/CraftLevelBar';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemQuality } from '../../types';
import { QUALITY_COLOR, QUALITY_NAME, STRIKES, qualityFromStrikes, type StrikeResult } from '../../game/forgeQuality';
import { TEMPER_H, TEMPER_W, TemperRun, TemperScene } from '../../render/forgeMinigame';
import { prefersReducedMotion } from '../../render/lighting';
import { Modal } from '../ui/Modal';

interface Props {
  title: string;
  /** Trabalho da receita: quanto maior, menor a zona de têmpera. */
  work: number;
  /** Receita rara: não sai sem o minigame. */
  rare?: boolean;
  /** O que a qualidade sorteada vira de fato (o aprimoramento sobe no máximo 1 nível). */
  resultOf?: (q: ItemQuality) => ItemQuality;
  onDone: (strikes: StrikeResult[]) => void;
  onCancel: () => void;
}

/** Três marteladas no tempo certo. Toque, clique ou barra de espaço. */
export function TemperMinigame({ title, work, rare, resultOf, onDone, onCancel }: Props) {
  const { state } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [run] = useState(() => new TemperRun(work, Math.floor(Math.random() * 1e9)));
  const sceneRef = useRef<TemperScene | null>(null);
  const [strikes, setStrikes] = useState<StrikeResult[]>([]);
  const finished = strikes.length >= STRIKES;
  const rolled = qualityFromStrikes(strikes, STRIKES, craftMargin(state));
  const quality = resultOf?.(rolled) ?? rolled;

  const strike = useCallback(() => {
    if (!run.ready) return;
    sceneRef.current?.onStrike(run.strike());
    setStrikes([...run.strikes]);
  }, [run]);

  useEffect(() => {
    const ctx = canvasRef.current!.getContext('2d')!;
    const scene = new TemperScene(run, prefersReducedMotion());
    sceneRef.current = scene;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      run.update(dt);
      scene.draw(ctx, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || finished) return;
      e.preventDefault();
      if (!e.repeat) strike();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [strike, finished]);

  // depois do primeiro golpe não dá para desistir e tentar de novo de graça
  const leave = () => {
    if (!strikes.length) return onCancel();
    setStrikes([...run.giveUp()]);
  };

  return (
    <Modal onClose={finished ? undefined : leave} locked={finished} className="max-w-lg">
      <div className="p-4 text-center">
        <h2 className="text-lg font-bold text-orange-300">Têmpera: {title}</h2>
        <p className="mb-2 text-xs text-slate-400">Bata quando o cursor cruzar a zona verde. O centro dourado é o golpe perfeito.</p>
        <CraftLevelBar className="mb-2" />
        <canvas
          ref={canvasRef}
          width={TEMPER_W}
          height={TEMPER_H}
          className="pixel block w-full cursor-pointer touch-none rounded-lg border border-orange-900/60"
          onPointerDown={(e) => {
            e.preventDefault();
            strike();
          }}
        />
        {finished ? (
          <div className="mt-3" role="status">
            <div className="label">Qualidade</div>
            <div className="font-mono text-2xl font-bold" style={{ color: QUALITY_COLOR[quality] }}>{QUALITY_NAME[quality]}</div>
            <button className="btn btn-gold mt-2 w-full" autoFocus onClick={() => onDone(strikes)}>Concluir</button>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <button className="btn btn-gold min-h-12 flex-1" onPointerDown={strike} onClick={(e) => e.detail === 0 && strike()}>Martelar ({strikes.length + 1}/{STRIKES})</button>
            <button className="btn min-h-12" onClick={leave}>{strikes.length ? 'Encerrar' : 'Cancelar'}</button>
          </div>
        )}
        {!strikes.length && !resultOf && !rare && <button className="btn mt-2 min-h-11 w-full text-xs" onClick={() => onDone([])}>Fazer sem minigame (qualidade Comum)</button>}
        {!finished && <p className="mt-2 text-[11px] text-slate-500">Toque, clique ou use a barra de espaço. Depois do primeiro golpe, os que faltarem contam como erro.</p>}
      </div>
    </Modal>
  );
}
