import { useMemo, useState } from 'react';
import { JARVIS_META, MONTH_GOAL, MONTH_REWARD, disciplineStats } from '../../game/discipline';
import { useGame } from '../../store/GameProvider';
import { bagText } from '../../game/inventory';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function Cell({ status, day, size }: { status: 'c' | 'f' | null; day: string; size: number }) {
  const bg = status === 'c' ? '#22c55e' : status === 'f' ? '#ef4444' : '#1d2536';
  return <span title={`${day.split('-').reverse().join('/')} · ${status === 'c' ? 'concluído' : status === 'f' ? 'falhado' : 'sem registro'}`} className="block rounded-[1px]" style={{ width: size, height: size, background: bg }} />;
}

/** Aba Disciplina: histórico diário por meta, mês ou ano, com consistência e grade. */
export function DisciplineView() {
  const { state } = useGame();
  const [meta, setMeta] = useState<string>('all');
  const [range, setRange] = useState<'month' | 'year'>('month');
  const now = Date.now();
  const stats = useMemo(() => disciplineStats(state, meta, range, now), [state.discipline, meta, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthAll = useMemo(() => disciplineStats(state, 'all', 'month', now), [state.discipline]); // eslint-disable-line react-hooks/exhaustive-deps

  const metas = useMemo(() => {
    const ids = new Set([JARVIS_META, ...state.personalMissions.map((m) => m.id), ...Object.keys(state.discipline.log)]);
    return [...ids].map((id) => ({ id, name: state.discipline.names[id] ?? state.personalMissions.find((m) => m.id === id)?.title ?? id, active: id === JARVIS_META || state.personalMissions.some((m) => m.id === id) }));
  }, [state.discipline, state.personalMissions]);

  const pct = Math.round(stats.pct * 100);
  const first = new Date(stats.days[0]?.day + 'T12:00:00').getDay();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select value={meta} onChange={(e) => setMeta(e.target.value)} className="rounded-md border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm">
          <option value="all">Todas as metas</option>
          {metas.map((m) => <option key={m.id} value={m.id}>{m.name}{m.active ? '' : ' (removida)'}</option>)}
        </select>
        <div className="flex gap-1">
          {(['month', 'year'] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)} className={`chip py-1.5 ${range === r ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
              {r === 'month' ? 'Mês Atual' : 'Ano Atual'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono">
        <div className="rounded-lg border border-emerald-800/60 bg-emerald-950/30 p-3 text-center">
          <div className="text-2xl text-emerald-300">{stats.done}</div>
          <div className="text-[11px] text-slate-400">concluídos</div>
        </div>
        <div className="rounded-lg border border-red-800/60 bg-red-950/30 p-3 text-center">
          <div className="text-2xl text-red-300">{stats.failed}</div>
          <div className="text-[11px] text-slate-400">falhas</div>
        </div>
        <div className="rounded-lg border border-cyan-800/60 bg-cyan-950/30 p-3 text-center">
          <div className={`text-2xl ${pct >= 85 ? 'text-emerald-300' : pct >= 60 ? 'text-amber-300' : 'text-red-300'}`}>{stats.done + stats.failed ? `${pct}%` : '—'}</div>
          <div className="text-[11px] text-slate-400">consistência</div>
        </div>
      </div>
      <p className="font-mono text-xs text-slate-400">
        JARVIS:// {stats.done} concluídos / {stats.failed} falhas {range === 'month' ? 'neste mês' : 'neste ano'}.
      </p>

      <div className="panel overflow-x-auto bg-ink-950 p-3">
        {range === 'month' ? (
          <div className="inline-grid grid-cols-7 gap-1">
            {WEEK.map((d, i) => <span key={i} className="text-center font-mono text-[10px] text-slate-600">{d}</span>)}
            {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
            {stats.days.map((d) => (
              <div key={d.day} className="flex flex-col items-center">
                <Cell status={d.status} day={d.day} size={22} />
                <span className="font-mono text-[9px] text-slate-600">{Number(d.day.slice(8))}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-[3px]">
            {MONTHS.map((m, mi) => (
              <div key={m} className="flex items-center gap-[3px]">
                <span className="w-7 font-mono text-[10px] text-slate-600">{m}</span>
                {stats.days.filter((d) => Number(d.day.slice(5, 7)) === mi + 1).map((d) => <Cell key={d.day} status={d.status} day={d.day} size={9} />)}
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex gap-3 font-mono text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><Cell status="c" day="" size={8} /> concluído</span>
          <span className="flex items-center gap-1"><Cell status="f" day="" size={8} /> falhado</span>
          <span className="flex items-center gap-1"><Cell status={null} day="" size={8} /> sem registro</span>
        </div>
      </div>

      <div className="rounded-lg border border-amber-700/40 bg-amber-950/20 p-3 text-xs text-amber-100/90">
        <div className="mb-1 font-semibold text-amber-300">Meta do mês: {Math.round(MONTH_GOAL * 100)}% de consistência em todas as metas</div>
        <div className="mb-1 h-1.5 overflow-hidden rounded bg-ink-950">
          <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (monthAll.pct / MONTH_GOAL) * 100)}%` }} />
        </div>
        Agora: {monthAll.done + monthAll.failed ? `${Math.round(monthAll.pct * 100)}%` : 'sem registros'}. Ao fechar o mês com ≥ {Math.round(MONTH_GOAL * 100)}%: +{MONTH_REWARD.gems} Gemas, {bagText(MONTH_REWARD.items)}.
        <p className="mt-1 text-[11px] text-slate-400">
          O Quadro do Jarvis conta como concluído com 3 das 4 missões. Cada hábito pessoal conta no dia em que é cumprido; o que não for feito até a meia-noite vira falha.
        </p>
      </div>
    </div>
  );
}
