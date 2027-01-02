import type { Hero } from '../../types';
import { HIDDEN_PASSIVES, HOME_WORLDS, PASSIVE_AT } from '../../data/memories';

import { HOME_NEEDS, homeError } from '../../game/homecoming';
import { loyaltyOf } from '../../game/loyalty';
import { Icon } from '../ui/Icon';
import { IconText } from '../ui/IconText';

/** Mundo natal: fragmentos recuperados a cada promoção e as passivas que eles despertam. */
export function HomeWorldSection({ hero }: { hero: Hero }) {
  const world = HOME_WORLDS[hero.homeWorld];
  const total = world.fragments.length;
  const next = PASSIVE_AT.find((n) => n > hero.memories);
  const needs: [boolean, string][] = [
    [hero.rarity >= HOME_NEEDS.rarity, `${HOME_NEEDS.rarity}★`],
    [hero.level >= HOME_NEEDS.level, `Nv.${HOME_NEEDS.level}`],
    [loyaltyOf(hero) >= HOME_NEEDS.loyalty, `Lealdade ${HOME_NEEDS.loyalty}`],
    [hero.memories >= HOME_NEEDS.memories, `${HOME_NEEDS.memories} memórias`],
    [false, `Completar a missão em ${world.name}`],
    [false, 'Despertar: teto 100 e +10% em tudo'],
  ];
  return (
    <section>
      <div className="label mb-1">Mundo natal</div>
      {hero.memories === 0 ? (
        <p className="text-xs text-slate-500">Não se lembra de nada. Cada promoção devolve uma memória.</p>
      ) : (
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between"><span className="font-semibold" style={{ color: world.color }}>{world.name}</span><span className="font-mono text-slate-500">{hero.memories}/{total}</span></div>
          <ul className="max-h-40 space-y-1 overflow-y-auto text-slate-300 italic">
            {world.fragments.slice(0, hero.memories).map((f) => <li key={f} className="border-l-2 pl-2" style={{ borderColor: world.color + '66' }}>{f}</li>)}
          </ul>
          {hero.hiddenPassives.map((id) => HIDDEN_PASSIVES[id]).filter(Boolean).map((p) => (
            <div key={p.id} className="rounded-md border border-amber-600/40 bg-amber-950/20 px-2 py-1"><span className="font-semibold text-amber-200">{p.name}</span> <span className="text-slate-400">{p.desc}</span></div>
          ))}
          {next && <p className="text-slate-500">Passiva oculta no {next}º fragmento.</p>}
        </div>
      )}
      {hero.alive && hero.awakened ? (
        <p className="mt-2 text-xs text-amber-200"><Icon name="crown" /> História Pessoal completa. Teto 100.</p>
      ) : hero.alive && hero.rarity >= 6 && (
        <div className="mt-2 rounded-md border border-ink-700 p-2 text-xs">
          <div className="font-semibold text-slate-200">História Pessoal</div>
          <ul className="mt-1 space-y-0.5">
            {needs.map(([ok, text]) => <li key={text} className={ok ? 'text-emerald-300' : 'text-slate-400'}><Icon name={ok ? 'boxOn' : 'box'} /> <IconText>{text}</IconText></li>)}
          </ul>
          <p className="mt-1 text-slate-400">{homeError(hero) === null ? 'Pronto: a missão está em Operações, na aba Torre.' : hero.homeReturnAt && hero.homeReturnAt > Date.now() ? homeError(hero) : ''}</p>
        </div>
      )}
    </section>
  );
}
