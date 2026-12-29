import { useEffect, useState } from 'react';
import type { Mission } from '../../types';
import { PILLAR_INFO } from '../../data/pillars';
import { timerElapsed } from '../../game/missions';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function MissionCard({ mission: m }: { mission: Mission }) {
  const { dispatch } = useGame();
  const [now, setNow] = useState(Date.now());
  const running = !!m.timerStartedAt;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const total = m.minutes * 60_000;
  const elapsed = timerElapsed(m, running ? now : Date.now());
  const pct = Math.min(100, (elapsed / total) * 100);
  const full = elapsed >= total;
  const info = PILLAR_INFO[m.pillar];
  const done = m.status === 'done';

  return (
    <article
      className={`panel relative overflow-hidden p-3 transition ${done ? 'opacity-55' : ''} ${m.critical && !done ? 'border-red-500/40' : ''}`}
    >
      <div className="absolute inset-y-0 left-0 w-1" style={{ background: info.color }} />
      <div className="mb-1 flex flex-wrap items-center gap-1.5 pl-1.5">
        <span className="chip" style={{ color: info.color }}><span className="inline-block h-2 w-2 rounded-sm bg-current" /> {info.name}</span>
        {m.critical && <span className="chip border-red-500/50 text-red-300">Fraqueza</span>}
        <span className="chip text-slate-400"><Icon name="clock" size={10} /> {m.minutes} min</span>
        {done && <span className="chip border-emerald-500/50 text-emerald-300"><Icon name="check" size={10} /> Concluída</span>}
      </div>
      <h3 className="pl-1.5 font-semibold text-slate-100">{m.title}</h3>
      <p className="mb-2 pl-1.5 text-sm text-slate-400">{m.description}</p>

      <div className="mb-2 flex flex-wrap gap-3 pl-1.5 font-mono text-xs">
        <span className="text-amber-300"><Icon name="gold" /> {m.reward.gold}</span>
        <span className="text-fuchsia-300"><Icon name="gem" /> {m.reward.gems}</span>
        <span className="text-cyan-300">XP {m.reward.xp}</span>
        {!done && <span className="text-slate-500">cronômetro completo: +20%</span>}
      </div>

      {!done && (
        <>
          {(running || elapsed > 0) && (
            <div className="mb-2 pl-1.5">
              <div className="mb-1 flex justify-between font-mono text-xs">
                <span className={full ? 'text-emerald-300' : 'text-slate-300'}>{full ? 'TEMPO CUMPRIDO' : running ? 'EM ANDAMENTO' : 'PAUSADO'}</span>
                <span className="text-slate-300">{mmss(elapsed)} / {mmss(total)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded bg-ink-950">
                <div className="h-full transition-[width]" style={{ width: `${pct}%`, background: full ? '#34d399' : info.color }} />
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pl-1.5">
            {!full &&
              (running ? (
                <button className="btn" onClick={() => dispatch({ type: 'TIMER_PAUSE', id: m.id })}><Icon name="pause" size={10} /> Pausar</button>
              ) : (
                <button className="btn" onClick={() => dispatch({ type: 'TIMER_START', id: m.id })}><Icon name="play" size={10} /> {elapsed > 0 ? 'Retomar' : 'Cronômetro'}</button>
              ))}
            {elapsed > 0 && !full && (
              <button className="btn" onClick={() => dispatch({ type: 'TIMER_RESET', id: m.id })} title="Zerar">↺</button>
            )}
            <button className="btn btn-primary ml-auto" onClick={() => dispatch({ type: 'MISSION_COMPLETE', id: m.id })}>
              <Icon name="check" size={12} /> Concluir
            </button>
          </div>
        </>
      )}
    </article>
  );
}
