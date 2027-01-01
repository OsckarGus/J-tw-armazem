import { useMemo, useState } from 'react';
import type { Hero, Stats } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { onIsland } from '../../game/availability';
import { heroLevelCap } from '../../game/heroes';
import { itemCount } from '../../game/inventory';
import { promoteCost, promoteError, promoted, readyToPromote } from '../../game/promotion';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { PotentialBadge } from '../heroes/PotentialBadge';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { ItemIcon } from '../inventory/ItemChips';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { Stars } from '../ui/Stars';
import { RitualCanvas } from './RitualCanvas';

const STATS: [keyof Stats, string][] = [['hp', 'HP'], ['atk', 'ATQ'], ['def', 'DEF'], ['agi', 'AGI'], ['int', 'INT']];

/** Câmara de Promoção: só sobe estrela, com Pedras e Ouro. Ninguém é sacrificado. */
export function PromotionChamber({ heroId, onClose }: { heroId?: string; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const heroes = useMemo(
    () => onIsland(state).sort((a, b) => Number(readyToPromote(b)) - Number(readyToPromote(a)) || b.rarity - a.rarity || b.level - a.level),
    [state.heroes, state.operations], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [id, setId] = useState(heroId ?? heroes.find(readyToPromote)?.id ?? '');
  const [ritual, setRitual] = useState<Hero | null>(null);
  const [result, setResult] = useState<string | null>(null);

  if (ritual) {
    const finish = () => {
      dispatch({ type: 'PROMOTE', heroId: ritual.id });
      setResult(`${ritual.name} ascendeu para ${ritual.rarity + 1}★!`);
      setRitual(null);
    };
    return (
      <Modal locked className="max-w-2xl">
        <div className="p-3">
          <RitualCanvas main={ritual} fodder={[]} color="#f59e0b" onDone={finish} />
          <p className="mt-2 text-center font-mono text-xs text-amber-200">As Pedras se desfazem em luz…</p>
        </div>
      </Modal>
    );
  }

  const hero = heroes.find((h) => h.id === id);
  const next = hero && hero.rarity < 7 ? promoted(hero) : null;
  const { pedra_promocao: stones = 0, gold = 0 } = hero ? promoteCost(hero.rarity) : {};
  const have = itemCount(state, 'pedra_promocao');
  const error = hero ? promoteError(state, hero.id) : null;

  return (
    <Modal onClose={onClose} className="max-w-4xl">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-amber-200"><Icon name="star" size={16} /> Câmara de Promoção</h2>
            <p className="text-xs text-slate-400">No nível máximo da estrela atual, o herói sobe 1★ (até 7★). Gasta Pedras de Promoção e Ouro; ninguém é sacrificado.</p>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_320px]">
          <div className="grid max-h-72 grid-cols-2 content-start gap-1.5 overflow-y-auto sm:grid-cols-3">
            {heroes.map((h) => {
              const ready = readyToPromote(h);
              return (
                <button
                  key={h.id}
                  disabled={!ready}
                  aria-pressed={h.id === id}
                  onClick={() => { setId(h.id); setResult(null); }}
                  className={`flex min-h-12 items-center gap-2 rounded-md border p-1.5 text-left text-xs transition disabled:opacity-40 ${h.id === id ? 'border-amber-400 bg-amber-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}
                >
                  <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{h.name}</span>
                    <span className={ready ? 'text-emerald-300' : 'text-slate-500'}>{h.rarity >= 7 ? '7★, no topo' : `${h.rarity}★ Nv.${h.level}/${heroLevelCap(h)}`} <PotentialBadge hero={h} /></span>
                  </span>
                </button>
              );
            })}
            {!heroes.some(readyToPromote) && <p className="col-span-full text-xs text-amber-300">Nenhum herói na ilha chegou ao nível máximo da própria estrela.</p>}
          </div>

          <div className="rounded-lg border border-ink-700 bg-ink-950 p-3 text-sm">
            {!hero ? <p className="text-slate-500">Escolha um herói no nível máximo.</p> : (
              <>
                <div className="flex items-center gap-3">
                  <HeroAvatar appearance={hero.appearance} heroClass={hero.heroClass} gear={gearOf(hero)} rarity={hero.rarity} scale={2} animated glow={RARITY_INFO[hero.rarity].color} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{hero.name}</div>
                    <div className="flex items-center gap-1.5"><Stars rarity={hero.rarity} /> <PotentialBadge hero={hero} /></div>
                    {next && <div className="text-xs text-slate-400">vira <Stars rarity={next.rarity} /></div>}
                  </div>
                </div>
                {next && (
                  <table className="mt-2 w-full font-mono text-xs">
                    <tbody>
                      <tr><td className="text-slate-500">Nível máx.</td><td className="text-right">{hero.levelCap}</td><td className="text-right text-emerald-300">{next.levelCap}</td></tr>
                      {STATS.map(([k, label]) => (
                        <tr key={k}><td className="text-slate-500">{label} base</td><td className="text-right">{Math.floor(hero.stats[k])}</td><td className="text-right text-emerald-300">{Math.floor(next.stats[k])}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {next && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className={have >= stones ? 'text-amber-200' : 'text-red-300'}><ItemIcon id="pedra_promocao" /> {have}/{stones} Pedras</span>
                    <span className={state.currency.gold >= gold ? 'text-amber-300' : 'text-red-300'}><Icon name="gold" /> {gold} Ouro</span>
                    <button className="btn btn-gold ml-auto min-h-10" disabled={!!error} onClick={() => { setResult(null); setRitual(hero); }}>Promover</button>
                  </div>
                )}
                {error && !result && <p className="mt-1.5 text-xs text-amber-300">{error}</p>}
                {result && <p className="mt-1.5 text-emerald-300">{result}</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
