import { Icon } from '../ui/Icon';
import type { Hero, TraitId } from '../../types';
import { TRAITS } from '../../data/heroData';
import { SKILLS } from '../../data/skills';

export interface TransferChoice {
  skill?: string;
  trait?: TraitId;
  replace?: 0 | 1;
}

/** Escolhe o que herdar do sacrifício: uma habilidade nova ou um traço (substituindo um dos atuais). */
export function TransferPicker({ main, fodder, value, onChange }: { main: Hero; fodder: Hero; value: TransferChoice; onChange: (v: TransferChoice) => void }) {
  const skills = fodder.skills.filter((s) => !main.skills.includes(s) && SKILLS[s]);
  const traits = fodder.traits.filter((t) => !main.traits.includes(t));
  return (
    <div className="space-y-2 rounded-lg border border-ink-700 bg-ink-900 p-3 text-xs">
      <div className="label">Herdar de {fodder.name}</div>
      <div className="flex flex-wrap gap-1">
        {skills.map((s) => (
          <button key={s} onClick={() => onChange({ skill: s })} className={`chip py-1 ${value.skill === s ? 'border-cyan-400 text-cyan-200' : ''}`} style={{ color: value.skill === s ? undefined : SKILLS[s].color }}>
            <Icon name="diamond" size={9} /> {SKILLS[s].name}
          </button>
        ))}
        {traits.map((t) => (
          <button key={t} onClick={() => onChange({ trait: t, replace: value.replace })} className={`chip py-1 ${value.trait === t ? 'border-cyan-400 text-cyan-200' : TRAITS[t].good ? 'text-emerald-300' : 'text-rose-300'}`}>
            <Icon name="spark" size={9} /> {TRAITS[t].name}
          </button>
        ))}
        {!skills.length && !traits.length && <span className="text-slate-500">Nada novo para herdar deste herói.</span>}
      </div>
      {value.trait && (
        <div>
          <div className="mb-1 text-slate-400">Substituir qual traço de {main.name}?</div>
          <div className="flex gap-1">
            {main.traits.map((t, i) => (
              <button key={t} onClick={() => onChange({ ...value, replace: i as 0 | 1 })} className={`chip flex-1 justify-center py-1 ${value.replace === i ? 'border-amber-400 text-amber-200' : 'text-slate-300'}`}>
                {TRAITS[t].name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
