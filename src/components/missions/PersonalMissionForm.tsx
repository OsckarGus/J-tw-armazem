import { useState } from 'react';
import type { Pillar } from '../../types';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';
import { personalReward } from '../../game/personal';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';

const DIFF = [
  { v: 1 as const, label: 'Leve' },
  { v: 2 as const, label: 'Médio' },
  { v: 3 as const, label: 'Difícil' },
];

/** Formulário de "+ Nova Missão Pessoal". */
export function PersonalMissionForm({ onDone }: { onDone: () => void }) {
  const { state, dispatch } = useGame();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pillar, setPillar] = useState<Pillar>(state.master.weaknesses[0] ?? 'disciplina');
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(2);
  const r = personalReward({ pillar, difficulty }, state.master.weaknesses);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    dispatch({ type: 'PERSONAL_ADD', title, description, pillar, difficulty });
    onDone();
  };

  return (
    <form onSubmit={submit} className="panel space-y-3 border-cyan-800/60 p-3">
      <div>
        <label className="label mb-1 block">Hábito ou meta</label>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Ex.: Estudar inglês 20 min" className="w-full rounded-lg border border-ink-600 bg-ink-950 px-3 py-2 text-sm outline-none focus:border-cyan-500" />
      </div>
      <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={140} placeholder="Detalhe (opcional)" className="w-full rounded-lg border border-ink-600 bg-ink-950 px-3 py-1.5 text-xs outline-none focus:border-cyan-500" />
      <div>
        <div className="label mb-1">Pilar</div>
        <div className="flex flex-wrap gap-1">
          {PILLARS.map((p) => (
            <button type="button" key={p} onClick={() => setPillar(p)} className={`chip py-1 ${pillar === p ? 'border-current' : 'opacity-60'}`} style={{ color: PILLAR_INFO[p].color }}>
              {PILLAR_INFO[p].name}{state.master.weaknesses.includes(p) ? ' (fraqueza +50%)' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          {DIFF.map((d) => (
            <button type="button" key={d.v} onClick={() => setDifficulty(d.v)} className={`chip py-1 ${difficulty === d.v ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>{d.label}</button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-400"><Icon name="gold" /> {r.gold} · <Icon name="gem" /> {r.gems} · XP {r.xp} · <Icon name="bolt" /> +{r.energy}</span>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={onDone}>Cancelar</button>
        <button className="btn btn-primary flex-1" disabled={!title.trim()}>Salvar missão</button>
      </div>
    </form>
  );
}
