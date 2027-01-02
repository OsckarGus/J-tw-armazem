import { MASTERY, RESPEC_GOLD, masteryError, masteryPoints, masteryRank } from '../../game/mastery';
import { useGame } from '../../store/GameProvider';

const BRANCHES = ['Lobby', 'Ofícios', 'Comando'] as const;
const COLOR = { Lobby: '#22c55e', 'Ofícios': '#f97316', Comando: '#a78bfa' };

/** Árvore de Maestria: 1 ponto por nível do Mestre, investido em bônus permanentes. */
export function MasteryTree() {
  const { state, dispatch } = useGame();
  const points = masteryPoints(state);

  return (
    <section className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="label">Árvore de Maestria</div>
          <p className="text-xs text-slate-400">{points ? 'Os bônus valem para o Lobby inteiro.' : 'Sem pontos. Cada nível do Mestre vale 1: suba cumprindo missões.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`chip py-1 font-mono ${points ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>{points} ponto(s)</span>
          <button className="btn px-2 py-1 text-xs" disabled={state.currency.gold < RESPEC_GOLD || !Object.keys(state.master.mastery).length} onClick={() => dispatch({ type: 'MASTERY_RESPEC' })}>
            Redistribuir ({RESPEC_GOLD} Ouro)
          </button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {BRANCHES.map((b) => (
          <div key={b} className="space-y-2">
            <div className="font-mono text-xs tracking-widest" style={{ color: COLOR[b] }}>{b.toUpperCase()}</div>
            {MASTERY.filter((n) => n.branch === b).map((n, i) => {
              const rank = masteryRank(state, n.id);
              const err = masteryError(state, n.id);
              const locked = !!n.requires && masteryRank(state, n.requires.id) < n.requires.rank;
              return (
                <div key={n.id} className="relative">
                  {i > 0 && <span className="absolute -top-2 left-4 h-2 w-0.5" style={{ background: locked ? '#2a3550' : COLOR[b] }} />}
                  <div className={`rounded-lg border p-2 text-xs ${locked ? 'border-ink-700 bg-ink-900 opacity-60' : 'bg-ink-850'}`} style={!locked ? { borderColor: COLOR[b] + '88' } : undefined}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{n.name}</span>
                      <span className="flex gap-0.5">
                        {Array.from({ length: n.maxRank }, (_, k) => <span key={k} className="h-2 w-2 rounded-[1px]" style={{ background: k < rank ? COLOR[b] : '#2a3550' }} />)}
                      </span>
                    </div>
                    <div className="text-slate-400">{rank ? n.desc(rank) : n.desc(1)}{!rank && ' (por nível)'}</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-500">{err && points > 0 && rank < n.maxRank ? err : rank >= n.maxRank ? 'Completo' : ''}</span>
                      <button className="btn px-2 py-0.5 text-[11px]" disabled={!!err} onClick={() => dispatch({ type: 'MASTERY_INVEST', id: n.id })}>+1</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
