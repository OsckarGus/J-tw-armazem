import { useState } from 'react';
import { PILLAR_INFO } from '../../data/pillars';
import { MAX_PERSONAL, doneToday, maxMasterEnergy, personalReward } from '../../game/personal';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';
import { PersonalMissionForm } from './PersonalMissionForm';

/** Missões pessoais (hábitos diários) cadastradas pelo jogador. */
export function PersonalMissions() {
  const { state, dispatch } = useGame();
  const [adding, setAdding] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const list = state.personalMissions;

  return (
    <section className="mt-5">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-bold">Missões Pessoais</h2>
          <p className="text-xs text-slate-400">Seus próprios hábitos. Cada um pode ser cumprido 1x por dia e rende Energia do Mestre.</p>
        </div>
        <span className="chip py-1 font-mono text-yellow-300" title="Energia do Mestre: gaste em Ordens durante as batalhas">
          <Icon name="bolt" /> {state.master.energy}/{maxMasterEnergy(state)} Energia do Mestre
        </span>
      </div>

      {adding ? (
        <PersonalMissionForm onDone={() => setAdding(false)} />
      ) : (
        <button className="btn btn-primary mb-2 w-full border-dashed py-2" disabled={list.length >= MAX_PERSONAL} onClick={() => setAdding(true)}>
          + Nova Missão Pessoal {list.length >= MAX_PERSONAL && `(máx. ${MAX_PERSONAL})`}
        </button>
      )}

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {list.map((m) => {
          const info = PILLAR_INFO[m.pillar];
          const r = personalReward(m, state.master.weaknesses);
          const done = doneToday(m);
          return (
            <article key={m.id} className={`panel relative p-3 ${done ? 'opacity-60' : ''}`}>
              <div className="absolute inset-y-0 left-0 w-1 rounded-l-xl" style={{ background: info.color }} />
              <div className="mb-1 flex flex-wrap items-center gap-1.5 pl-1.5">
                <span className="chip" style={{ color: info.color }}>{info.name}</span>
                <span className="chip text-slate-400">{['', 'Leve', 'Médio', 'Difícil'][m.difficulty]}</span>
                {m.timesDone > 0 && <span className="chip text-slate-400">{m.timesDone}x</span>}
                <button className="ml-auto text-[11px] text-slate-500 hover:text-red-300" onClick={() => (confirmDel === m.id ? dispatch({ type: 'PERSONAL_REMOVE', id: m.id }) : setConfirmDel(m.id))}>
                  {confirmDel === m.id ? 'confirmar remoção' : 'remover'}
                </button>
              </div>
              <h3 className="pl-1.5 font-semibold">{m.title}</h3>
              {m.description && <p className="pl-1.5 text-xs text-slate-400">{m.description}</p>}
              <div className="mt-2 flex items-center gap-2 pl-1.5">
                <span className="font-mono text-xs text-slate-400">
                  <Icon name="gold" /> {r.gold} · <Icon name="gem" /> {r.gems} · <Icon name="bolt" /> +{r.energy}
                </span>
                <button className="btn btn-primary ml-auto" disabled={done} onClick={() => dispatch({ type: 'PERSONAL_COMPLETE', id: m.id })}>
                  {done ? <><Icon name="check" size={12} /> Feito hoje</> : <><Icon name="check" size={12} /> Concluir</>}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
