import { SQUAD_SIZE } from '../../game/squad';
import { useGame } from '../../store/GameProvider';
import { gearOf } from '../../render/heroSprite';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon } from '../ui/Icon';

/** Mansão: escolha dos titulares do 1º Esquadrão. */
export function MansionSection() {
  const { state, dispatch } = useGame();
  const { squad } = state.lobby;
  const alive = state.heroes.filter((h) => h.alive);
  const count = alive.filter((h) => squad.includes(h.id)).length;
  return (
    <section>
      <h3 className="label mb-1">Titulares ({count}/{SQUAD_SIZE})</h3>
      <p className="mb-2 text-xs text-slate-400">Só titulares descansam aqui: energia 50% mais rápida, o dobro de Sanidade e Lealdade que sobe com as horas. O nível aumenta os bônus.</p>
      <ul className="grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
        {alive.map((h) => {
          const on = squad.includes(h.id);
          return (
            <li key={h.id}>
              <button aria-pressed={on} disabled={!on && count >= SQUAD_SIZE} onClick={() => dispatch({ type: 'TOGGLE_SQUAD', heroId: h.id })} className={`flex min-h-12 w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-sm disabled:opacity-40 ${on ? 'border-amber-500/70 bg-amber-950/30' : 'border-ink-700 bg-ink-900'}`}>
                <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
                <span className="min-w-0 flex-1 truncate">{h.name} <span className="text-xs text-slate-500">Nv.{h.level}</span></span>
                <Icon name={on ? 'boxOn' : 'box'} className={on ? 'text-amber-300' : 'text-slate-500'} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
