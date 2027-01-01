import { useEffect, useState } from 'react';
import { timerElapsed } from '../../game/missions';
import { PENALTY_DEBUFF, activePenalty, type PenaltyStep } from '../../game/penalty';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

const mmss = (ms: number) => `${String(Math.floor(ms / 60_000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** Zona de Penalidade: aparece no topo do quadro até a missão ser cumprida. */
export function PenaltyCard() {
  const { state, dispatch } = useGame();
  const [now, setNow] = useState(Date.now());
  const m = activePenalty(state)?.mission;
  const running = !!m?.timerStartedAt;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  if (!m) return null;
  const total = m.minutes * 60_000;
  const elapsed = Math.max(0, timerElapsed(m, running ? now : Date.now()));
  const full = elapsed >= total;
  const go = (step: PenaltyStep) => dispatch({ type: 'PENALTY', step });
  return (
    <article className="mb-4 rounded-xl border-2 border-red-600 bg-red-950/50 p-4 shadow-[0_0_24px_rgba(220,38,38,0.25)]">
      <div className="font-mono text-sm font-bold tracking-widest text-red-400">ZONA DE PENALIDADE</div>
      <h3 className="mt-1 text-lg font-bold text-red-50">{m.title}</h3>
      <p className="text-sm text-red-100/80">{m.description}</p>
      <p className="mt-1.5 text-xs text-red-300">Um dia fechou sem nenhuma missão real. Até você cumprir esta, Treino e Biblioteca rendem {PENALTY_DEBUFF * 100}% menos. Ao cumprir: +1 Energia do Mestre.</p>
      <div className="mt-2.5 flex justify-between font-mono text-xs text-red-200"><span>{full ? 'TEMPO CUMPRIDO' : running ? 'EM ANDAMENTO' : elapsed ? 'PAUSADO' : <><Icon name="clock" size={10} /> {m.minutes} min</>}</span><span>{mmss(elapsed)} / {mmss(total)}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded bg-ink-950"><div className="h-full" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%`, background: full ? '#34d399' : '#ef4444' }} /></div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!full && <button className="btn min-h-10" onClick={() => go(running ? 'pause' : 'start')}><Icon name={running ? 'pause' : 'play'} size={10} /> {running ? 'Pausar' : elapsed ? 'Retomar' : 'Cronômetro'}</button>}
        {elapsed > 0 && !full && <button className="btn min-h-10" onClick={() => go('reset')}>Zerar</button>}
        <button className="btn btn-danger ml-auto min-h-10" onClick={() => go('clear')}><Icon name="check" size={12} /> Cumpri a penalidade</button>
      </div>
    </article>
  );
}
