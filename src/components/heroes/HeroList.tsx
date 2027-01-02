import { DurabilityBar } from './DurabilityBar';
import { SquadsView } from './SquadsView';
import { useMemo, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { RARITY_INFO } from '../../data/heroData';
import { heroStatus } from '../../game/heroes';
import { awayReason } from '../../game/availability';
import { HeroAvatar } from './HeroAvatar';
import { PotentialBadge } from './PotentialBadge';
import { Stars } from '../ui/Stars';
import { PromotionChamber } from '../chambers/PromotionChamber';
import { SynthesisChamber } from '../chambers/SynthesisChamber';
import { readyToPromote } from '../../game/promotion';
import { Icon, CLASS_ICON } from '../ui/Icon';
import { gearOf } from '../../render/heroSprite';

type Sort = 'rarity' | 'level' | 'recent';

export function HeroList() {
  const { state } = useGame();
  const { openHero, setTab } = useUI();
  const [sort, setSort] = useState<Sort>('rarity');
  const [chamber, setChamber] = useState<'promocao' | 'sintese' | null>(null);
  const [view, setView] = useState<'lista' | 'esquadroes'>('lista');
  const ready = state.heroes.filter(readyToPromote).length;

  const heroes = useMemo(() => {
    const alive = state.heroes.filter((h) => h.alive);
    const cmp = {
      rarity: (a: typeof alive[0], b: typeof alive[0]) => b.rarity - a.rarity || b.level - a.level,
      level: (a: typeof alive[0], b: typeof alive[0]) => b.level - a.level || b.rarity - a.rarity,
      recent: (a: typeof alive[0], b: typeof alive[0]) => b.createdAt - a.createdAt,
    }[sort];
    return [...alive].sort(cmp);
  }, [state.heroes, sort]);

  if (!heroes.length) {
    return (
      <div className="panel mx-auto max-w-md p-6 text-center">
        <p className="mb-3 text-slate-300">Nenhum herói vivo no Lobby.</p>
        <button className="btn btn-gold" onClick={() => setTab('altar')}><Icon name="spark" /> Ir ao Altar de Invocação</button>
      </div>
    );
  }

  const tabs = (
    <div className="mb-3 flex gap-1.5">
      {(['lista', 'esquadroes'] as const).map((v) => (
        <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`btn min-h-10 ${view === v ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>{v === 'lista' ? 'Heróis' : 'Esquadrões'}</button>
      ))}
    </div>
  );
  if (view === 'esquadroes') return <div>{tabs}<SquadsView heroes={heroes} /></div>;

  return (
    <div>
      {tabs}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Heróis <span className="font-mono text-sm text-slate-500">({heroes.length})</span></h1>
        <div className="flex flex-wrap gap-1">
          <button className="btn border-amber-500/60 bg-amber-600/15 px-2 py-1 text-xs text-amber-200" onClick={() => setChamber('promocao')}><Icon name="star" /> Câmara de Promoção{ready > 0 && ` (${ready})`}</button>
          <button className="btn border-fuchsia-500/60 bg-fuchsia-600/15 px-2 py-1 text-xs text-fuchsia-200" onClick={() => setChamber('sintese')}><Icon name="flask" /> Câmara de Síntese</button>
          {(['rarity', 'level', 'recent'] as Sort[]).map((s) => (
            <button key={s} onClick={() => setSort(s)} className={`chip py-1 ${sort === s ? 'border-cyan-500 text-cyan-300' : 'text-slate-400'}`}>
              {{ rarity: 'Raridade', level: 'Nível', recent: 'Recentes' }[s]}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {heroes.map((h) => {
          const r = RARITY_INFO[h.rarity];
          return (
            <button
              key={h.id}
              onClick={() => openHero(h.id)}
              className="panel group flex flex-col items-center p-2 text-left transition hover:-translate-y-0.5"
              style={{ borderColor: r.color + '66' }}
            >
              <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={2} glow={r.color} />
              <div className="w-full truncate text-center text-sm font-semibold">{h.name}</div>
              <div className="flex items-center gap-1.5"><Stars rarity={h.rarity} className="text-xs" /><PotentialBadge hero={h} />{h.sanity < 25 && <span title={`Em pânico: sanidade ${Math.floor(h.sanity)}`}><Icon name="skull" size={12} color="#c4b5fd" /></span>}</div>
              <div className="mt-0.5 flex w-full justify-between font-mono text-[11px] text-slate-400">
                <span><Icon name={CLASS_ICON[h.heroClass]} /> Nv.{h.level}</span>
                <span>{heroStatus(h, awayReason(state, h.id))}</span>
              </div>
              <div className="mt-1 flex w-full gap-1">
                <div className="h-1 flex-1 rounded bg-ink-950"><div className="h-full rounded bg-yellow-400" style={{ width: `${h.energy}%` }} /></div>
                <div className="h-1 flex-1 rounded bg-ink-950"><div className="h-full rounded bg-orange-400" style={{ width: `${h.satiety}%` }} /></div>
              </div>
              <div className="mt-1 flex w-full gap-1"><DurabilityBar item={h.equipment.weapon} text={false} className="flex-1" /><DurabilityBar item={h.equipment.armor} text={false} className="flex-1" /></div>
            </button>
          );
        })}
      </div>
      {chamber === 'promocao' && <PromotionChamber onClose={() => setChamber(null)} />}
      {chamber === 'sintese' && <SynthesisChamber onClose={() => setChamber(null)} />}
    </div>
  );
}
