import type { Hero, HeroMark } from '../../types';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { BOND_LEVELS, PARTNER_MIN, bondLevel, bondsOf, inMourning } from '../../game/bonds';
import { ALL_CHAPTERS } from '../../game/towerLore';
import { Icon } from '../ui/Icon';

/** Laços de afinidade e marcas de luto/vontade. */
export function BondsSection({ hero }: { hero: Hero }) {
  const { state } = useGame();
  const { openHero } = useUI();
  const bonds = bondsOf(state, hero.id).slice(0, 6);
  const byId = new Map(state.heroes.map((h) => [h.id, h]));
  const now = Date.now();
  const marks = hero.marks.filter((m): m is Extract<HeroMark, { kind: 'vontade' | 'luto' }> => m.kind === 'vontade' || (m.kind === 'luto' && inMourning(hero, now)));

  return (
    <section>
      <div className="label mb-1">Laços</div>
      {marks.map((m, i) => (
        <div key={i} className={`mb-1 rounded-md border px-2 py-1 text-xs ${m.kind === 'vontade' ? 'border-amber-600/50 bg-amber-950/30 text-amber-200' : 'border-indigo-700/50 bg-indigo-950/40 text-indigo-200'}`}>
          {m.kind === 'vontade'
            ? <><Icon name="fire" /> {`Vontade Herdada (${m.from}): +15% crítico em "${ALL_CHAPTERS[m.chapter]?.title ?? 'Além do selo'}".`}</>
            : <><Icon name="umbrella" /> {`Luto por ${m.from}: treina 50% mais devagar até ${new Date(m.until).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`}</>}
        </div>
      ))}
      {bonds.length === 0 ? (
        <p className="text-xs text-slate-500">Treine ou estude junto de outros heróis para criar laços. Parceiros ganham +10% ATQ e DEF lutando lado a lado.</p>
      ) : (
        <ul className="space-y-1">
          {bonds.map(({ otherId, points }) => {
            const other = byId.get(otherId);
            const lv = bondLevel(points);
            const partner = points >= PARTNER_MIN;
            const top = lv.next ?? PARTNER_MIN;
            const prev = BOND_LEVELS[lv.index].min;
            return (
              <li key={otherId} className="flex items-center gap-2 text-xs">
                <span className={partner ? 'text-pink-400' : 'text-slate-600'} title={partner ? 'Parceiros' : lv.name}><Icon name="heart" color={partner ? '#f472b6' : '#334155'} /></span>
                <button className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => other && openHero(otherId)} disabled={!other}>
                  {other?.name ?? 'Herói fundido'}
                  {other && !other.alive && <span className="text-red-400"> <Icon name="cross" size={10} /></span>}
                </button>
                <span className={`chip ${partner ? 'border-pink-500/50 text-pink-300' : 'text-slate-400'}`}>{lv.name}</span>
                {!partner && (
                  <span className="h-1 w-12 overflow-hidden rounded bg-ink-950">
                    <span className="block h-full bg-pink-400" style={{ width: `${((points - prev) / (top - prev)) * 100}%` }} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
