import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { GameState, Hero, SummonSource } from '../types';
import { reducer, type Action } from './reducer';
import { clearSave, loadSave, writeSave } from './db';
import { bootState } from '../game/boot';
import { prepareSummon } from '../game/gacha';
import { mulberry32 } from '../game/rng';

const TICK_MS = 2000;
const SAVE_THROTTLE_MS = 1500;

interface GameCtx {
  state: GameState;
  dispatch: (a: Action) => void;
  /** Ref sempre atualizada (para canvas e loops fora do React). */
  stateRef: React.RefObject<GameState>;
  /** Sorteia o herói e retorna-o; a cobrança acontece em dispatch SUMMON quando a roleta começa. */
  rollSummon: (source: SummonSource) => Hero | null;
  importState: (raw: Partial<GameState>) => void;
  resetGame: () => Promise<void>;
}

const Ctx = createContext<GameCtx | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, null);
  const stateRef = useRef<GameState>(null as unknown as GameState);
  if (state) stateRef.current = state;

  // Carregamento inicial + progresso offline.
  useEffect(() => {
    let cancelled = false;
    loadSave()
      .catch((e) => {
        console.error('Falha ao ler IndexedDB', e);
        return null;
      })
      .then((raw) => {
        if (!cancelled) dispatch({ type: 'LOAD', state: bootState(raw) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Relógio do mundo.
  useEffect(() => {
    if (!state) return;
    const id = setInterval(() => dispatch({ type: 'TICK', now: Date.now() }), TICK_MS);
    return () => clearInterval(id);
  }, [state === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Autosave com throttle + flush ao sair.
  const lastSave = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!state) return;
    const flush = () => {
      lastSave.current = Date.now();
      pending.current = null;
      writeSave(stateRef.current).catch((e) => console.error('Falha ao salvar', e));
    };
    if (pending.current) return;
    const wait = Math.max(0, SAVE_THROTTLE_MS - (Date.now() - lastSave.current));
    pending.current = setTimeout(flush, wait);
  }, [state]);

  useEffect(() => {
    const onHide = () => {
      if (stateRef.current) writeSave(stateRef.current).catch(() => {});
    };
    const onVis = () => document.visibilityState === 'hidden' && onHide();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const rollSummon = useCallback((source: SummonSource) => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0;
    return prepareSummon(stateRef.current, source, mulberry32(seed));
  }, []);

  const importState = useCallback((raw: Partial<GameState>) => {
    dispatch({ type: 'LOAD', state: bootState(raw) });
  }, []);

  const resetGame = useCallback(async () => {
    await clearSave();
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo(
    () => (state ? { state, dispatch, stateRef, rollSummon, importState, resetGame } : null),
    [state, rollSummon, importState, resetGame],
  );

  if (!value) {
    return (
      <div className="flex h-dvh items-center justify-center font-mono text-cyan-400">
        <span className="animate-pulse">JARVIS :: carregando save...</span>
      </div>
    );
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGame fora do GameProvider');
  return c;
}
