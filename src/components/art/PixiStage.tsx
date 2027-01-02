import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ArtLevel } from '../../render/art/quality';
import type { Scene, Stage } from '../../render/art/pixiApp';

interface Props<S extends Scene> {
  level: ArtLevel;
  /** Carrega a cena por `import()`: o Pixi só desce quando uma tela precisa dele. Não pode mudar entre quadros. */
  load: () => Promise<(stage: Stage) => S>;
  /** Cena pronta, ou null ao fechar. */
  onScene?: (scene: S | null) => void;
  className?: string;
  label: string;
  children?: ReactNode;
}

/** Tela de uma cena Pixi: abre ao montar e destrói tudo ao sair. */
export function PixiStage<S extends Scene>({ level, load, onScene, className = '', label, children }: Props<S>) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'abrindo' | 'pronta' | 'falhou'>('abrindo');
  const latest = useRef({ load, onScene });
  latest.current = { load, onScene };
  useEffect(() => {
    let gone = false;
    let close = () => {};
    setState('abrindo');
    Promise.all([import('../../render/art/pixiApp'), latest.current.load()])
      .then(async ([{ openStage }, build]) => {
        if (gone) return;
        const opened = await openStage(host.current!, level, (stage) => build(stage));
        if (gone) return opened.close();
        close = opened.close;
        latest.current.onScene?.(opened.scene as S);
        setState('pronta');
      })
      .catch((e) => {
        console.error(e);
        if (!gone) setState('falhou');
      });
    return () => {
      gone = true;
      latest.current.onScene?.(null);
      close();
    };
  }, [level]);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={host} className="absolute inset-0" role="img" aria-label={label} />
      {state !== 'pronta' && (
        <p className="absolute inset-0 grid place-items-center p-4 text-center font-mono text-xs text-slate-400">
          {state === 'abrindo' ? 'Abrindo a cena…' : 'Este aparelho não conseguiu abrir a cena. Feche outras abas e recarregue a página.'}
        </p>
      )}
      {children}
    </div>
  );
}
