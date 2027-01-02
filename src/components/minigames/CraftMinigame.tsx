import { craftMargin } from '../../game/craft';
import { useGame } from '../../store/GameProvider';
import { CraftLevelBar } from './CraftLevelBar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { QUALITY_COLOR, QUALITY_NAME, STRIKES, qualityFromStrikes, type StrikeResult } from '../../game/forgeQuality';
import { AlignRun } from '../../game/minigames/align';
import { NOTES, RhythmRun, type Track } from '../../game/minigames/rhythm';
import { ReflexRun, TRAPS } from '../../game/minigames/reflex';
import { ReflexScene } from '../../render/reflexScene';
import { AlignScene, CRAFT_H, CRAFT_W, RhythmScene, type CraftMood } from '../../render/craftMinigames';
import { prefersReducedMotion } from '../../render/lighting';
import { Modal } from '../ui/Modal';

interface Props {
  title: string;
  /** Construção (viga) ou preparo no ritmo. */
  game: 'obra' | 'labirinto' | CraftMood;
  /** Receita rara: não sai sem o minigame. */
  rare?: boolean;
  onDone: (strikes: StrikeResult[]) => void;
  onCancel: () => void;
}

const HINT = {
  obra: 'Trave a viga quando ela cruzar o prumo. O centro dourado é o encaixe perfeito.',
  alquimia: 'Toque no caldeirão certo quando o ingrediente chegar à borda.',
  cozinha: 'Toque na panela certa quando o ingrediente chegar à borda.',
  labirinto: 'Lâmina no chão: pule. Dardo no alto: abaixe. Reaja antes que acerte.',
};
const TRACK_LABEL = { alquimia: ['Verde', 'Roxo'], cozinha: ['Amarela', 'Vermelha'], labirinto: ['Pular', 'Abaixar'] } as const;

const seed = () => Math.floor(Math.random() * 1e9);

/** Alinhamento de Estrutura ou Ritmo, com a opção de fazer sem minigame (Comum). */
export function CraftMinigame({ title, game, rare, onDone, onCancel }: Props) {
  const { state } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const total = game === 'obra' ? STRIKES : game === 'labirinto' ? TRAPS : NOTES;
  const [play] = useState(() => {
    const calm = prefersReducedMotion();
    if (game === 'obra') {
      const run = new AlignRun(seed());
      return { kind: 'obra' as const, run, scene: new AlignScene(run, calm) };
    }
    if (game === 'labirinto') {
      const run = new ReflexRun(seed());
      return { kind: 'ritmo' as const, run, scene: new ReflexScene(run, calm) };
    }
    const run = new RhythmRun(seed());
    return { kind: 'ritmo' as const, run, scene: new RhythmScene(run, game, calm) };
  });
  const [strikes, setStrikes] = useState<StrikeResult[]>([]);
  const [started, setStarted] = useState(game === 'obra');
  const startedRef = useRef(started);
  startedRef.current = started;
  const finished = strikes.length >= total;
  const maze = game === 'labirinto';
  const quality = qualityFromStrikes(strikes, total, craftMargin(state));

  const tap = useCallback((track: Track) => {
    if (!startedRef.current) return;
    if (play.kind === 'obra') {
      if (!play.run.ready) return;
      play.scene.onStrike(play.run.strike());
    } else play.scene.onHit(track, play.run.hit(track));
    setStrikes([...play.run.strikes]);
  }, [play]);

  useEffect(() => {
    const ctx = canvasRef.current!.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (startedRef.current) {
        if (play.kind === 'obra') play.run.update(dt);
        else if (play.run.update(dt)) {
          play.scene.onMiss();
          setStrikes([...play.run.strikes]);
        }
      }
      play.scene.draw(ctx, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || !startedRef.current || e.repeat) return;
      const any = e.code === 'Space' || e.code === 'Enter';
      // no ritmo, Espaço e Enter valem para a próxima nota, seja qual for a trilha
      const track = any ? (play.kind === 'obra' ? 0 : (play.run.notes.find((n) => !n.result)?.track ?? null)) : play.kind === 'obra' ? null : e.code === 'ArrowLeft' || e.code === 'KeyA' ? 0 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : null;
      if (track === null) return;
      e.preventDefault();
      tap(track);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tap, finished, play]);

  // depois do primeiro toque não dá para desistir e tentar de novo de graça
  const begun = strikes.length > 0 || (play.kind === 'ritmo' && started);
  const leave = () => (begun ? setStrikes([...play.run.giveUp()]) : onCancel());

  return (
    <Modal onClose={finished ? undefined : leave} locked={finished} className="max-w-lg">
      <div className="p-4 text-center">
        <h2 className="text-lg font-bold text-amber-200">{title}</h2>
        <p className="mb-2 text-xs text-slate-400">{HINT[game]}</p>
        <CraftLevelBar className="mb-2" />
        <canvas
          ref={canvasRef}
          width={CRAFT_W}
          height={CRAFT_H}
          className="pixel block w-full cursor-pointer touch-none rounded-lg border border-ink-600"
          onPointerDown={(e) => {
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            tap(e.clientX < r.left + r.width / 2 ? 0 : 1);
          }}
        />
        {finished ? (
          <div className="mt-3" role="status">
            <div className="label">{maze ? 'Resultado' : 'Qualidade'}</div>
            <div className="font-mono text-2xl font-bold" style={{ color: QUALITY_COLOR[quality] }}>{maze ? `${strikes.filter((s) => s.hit).length} de ${total} desvios` : QUALITY_NAME[quality]}</div>
            <button className="btn btn-gold mt-2 min-h-12 w-full" autoFocus onClick={() => onDone(strikes)}>Concluir</button>
          </div>
        ) : (
          <>
            <div className="mt-3 flex gap-2">
              {play.kind === 'obra' ? (
                <button className="btn btn-gold min-h-12 flex-1" onPointerDown={() => tap(0)}>Travar ({strikes.length + 1}/{total})</button>
              ) : !started ? (
                <button className="btn btn-gold min-h-12 flex-1" autoFocus onClick={() => setStarted(true)}>Começar</button>
              ) : TRACK_LABEL[game as keyof typeof TRACK_LABEL].map((label, i) => (
                <button key={label} className="btn btn-gold min-h-12 flex-1" onPointerDown={() => tap(i as Track)}>{label}</button>
              ))}
              <button className="btn min-h-12" onClick={leave}>{begun ? 'Encerrar' : 'Cancelar'}</button>
            </div>
            {!begun && !rare && <button className="btn mt-2 min-h-11 w-full text-xs" onClick={() => onDone([])}>Fazer sem minigame ({maze ? 'bônus menor' : 'qualidade Comum'})</button>}
            <p className="mt-2 text-[11px] text-slate-500">{play.kind === 'obra' ? 'Toque, clique, Espaço ou Enter.' : 'Toque em cada lado, ou use as setas, A e D, ou só Espaço.'} Depois de começar, o que faltar conta como erro.</p>
          </>
        )}
      </div>
    </Modal>
  );
}
