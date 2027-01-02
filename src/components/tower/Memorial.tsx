import { classFor, sexOf } from '../../game/sex';
import { IconText } from '../ui/IconText';
import { Icon } from '../ui/Icon';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Stars } from '../ui/Stars';
import { RelicVault } from './RelicVault';

export function Memorial() {
  const { state } = useGame();
  const { openHero } = useUI();
  const list = [...state.memorial].sort((a, b) => b.diedAt - a.diedAt);

  return (
    <div>
      <div className="mb-4 text-center">
        <h1 className="text-xl font-bold tracking-wide text-slate-200"><Icon name="cross" size={16} /> Memorial do Lobby</h1>
        <p className="text-sm text-slate-500">Aqui ficam os que partiram e não voltaram.</p>
      </div>
      <RelicVault />
      {list.length === 0 ? (
        <div className="panel mx-auto max-w-sm p-6 text-center text-sm text-slate-500">Nenhuma lápide ainda. Que continue assim.</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {list.map((m) => (
            <button
              key={m.heroId}
              onClick={() => state.heroes.some((h) => h.id === m.heroId) && openHero(m.heroId)}
              className="group flex flex-col items-center rounded-t-[40px] rounded-b-lg border border-zinc-700 bg-gradient-to-b from-zinc-800 to-zinc-900 px-2 pt-4 pb-3 transition hover:border-zinc-500"
            >
              <div className="text-xs text-zinc-500"><Icon name="cross" size={10} /></div>
              <HeroAvatar appearance={m.appearance} heroClass={m.heroClass} scale={2} gray />
              <div className="mt-1 w-full truncate text-center text-sm font-semibold text-zinc-200">{m.name}</div>
              <Stars rarity={m.rarity} className="text-[11px] opacity-60 grayscale" />
              <div className="font-mono text-[11px] text-zinc-400">{classFor(m.sex ?? sexOf(m.heroId), m.heroClass)} · Nv.{m.level}</div>
              <div className="mt-1 font-mono text-[11px] text-red-400/80"><IconText>{m.place ?? `Caiu no Andar ${m.floor}`}</IconText></div>
              <div className="font-mono text-[10px] text-zinc-600">{new Date(m.diedAt).toLocaleDateString('pt-BR')}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
