import type { Hero } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { partneredInParty } from '../../game/bonds';
import { effectiveStats } from '../../game/heroes';
import { canJoin } from '../../game/tower';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon, CLASS_ICON } from '../ui/Icon';
import { Stars } from '../ui/Stars';

export const power = (h: Hero) => {
  const s = effectiveStats(h);
  return Math.round(s.hp / 6 + s.atk * 2 + s.def * 1.5 + s.agi + s.int * 1.5);
};

/** Lista de heróis para montar o grupo (Torre e Masmorras dividem a mesma escolha). */
export function PartyPicker({ heroes, party, onToggle }: { heroes: Hero[]; party: string[]; onToggle: (id: string) => void }) {
  const { state } = useGame();
  const { openHero } = useUI();
  const partnered = partneredInParty(state, party);
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {heroes.map((h) => {
        const reason = canJoin(h, state);
        const sel = party.includes(h.id);
        return (
          <div
            key={h.id}
            className={`flex items-center gap-2 rounded-lg border p-2 transition ${sel ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900'} ${reason ? 'opacity-50' : ''}`}
          >
            <button onClick={() => openHero(h.id)} title="Ver ficha">
              <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} glow={RARITY_INFO[h.rarity].color} />
            </button>
            <button className="min-w-0 flex-1 text-left" disabled={!!reason} onClick={() => onToggle(h.id)}>
              <div className="truncate text-sm">
                {h.name}
                {sel && partnered.has(h.id) && <span className="ml-1 text-pink-400" title="Luta ao lado de um Parceiro: +10% ATQ e DEF"><Icon name="heart" color="#f472b6" /></span>}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Stars rarity={h.rarity} /> <Icon name={CLASS_ICON[h.heroClass]} /> Nv.{h.level}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                PWR {power(h)} · EN {Math.floor(h.energy)} {reason && <span className="text-amber-300">· {reason}</span>}
              </div>
            </button>
            <span className={`font-mono text-lg ${sel ? 'text-fuchsia-300' : 'text-slate-600'}`}>{sel ? '☑' : '☐'}</span>
          </div>
        );
      })}
    </div>
  );
}
