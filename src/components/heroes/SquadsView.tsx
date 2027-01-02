import { useState } from 'react';
import { RARITY_INFO } from '../../data/heroData';
import { SQUAD_INFO, SQUAD_MAX, SQUAD_NUMBERS, moveError, squadIds, squadOf, type SquadNumber } from '../../game/squads';
import { useGame } from '../../store/GameProvider';
import type { Hero } from '../../types';
import { Icon, CLASS_ICON } from '../ui/Icon';
import { HeroFace } from './HeroFace';

/** Três esquadrões lado a lado: arraste um herói, ou toque nele e depois no destino. */
export function SquadsView({ heroes }: { heroes: Hero[] }) {
  const { state, dispatch } = useGame();
  const [picked, setPicked] = useState<string | null>(null);
  const [over, setOver] = useState<SquadNumber | 0 | null>(null);
  const hero = heroes.find((h) => h.id === picked);

  const move = (id: string, to: SquadNumber | null) => {
    dispatch({ type: 'MOVE_SQUAD', heroId: id, to });
    setPicked(null);
    setOver(null);
  };
  const dropOn = (to: SquadNumber | null) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(to ?? 0); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), to); },
  });
  const row = (h: Hero) => (
    <li key={h.id}>
      <button
        draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', h.id); setPicked(h.id); }}
        onDragEnd={() => setOver(null)}
        aria-pressed={picked === h.id}
        onClick={() => setPicked(picked === h.id ? null : h.id)}
        className={`flex min-h-12 w-full items-center gap-2 border px-1.5 py-1 text-left text-sm ${picked === h.id ? 'border-white bg-slate-700/50' : 'border-ink-700 bg-ink-900'}`}
      >
        <span className="h-10 w-10 shrink-0 overflow-hidden border bg-slate-800" style={{ borderColor: RARITY_INFO[h.rarity].color }}><HeroFace hero={h} className="h-10 w-10" /></span>
        <span className="min-w-0 flex-1 truncate">{h.name}</span>
        <span className="shrink-0 font-mono text-xs text-slate-400"><Icon name={CLASS_ICON[h.heroClass]} /> {h.level}</span>
      </button>
    </li>
  );
  const free = heroes.filter((h) => !squadOf(state, h.id));

  return (
    <div>
      <p className="mb-3 text-sm text-slate-400">Cada herói fica em um esquadrão só. Toque num herói e escolha o destino, ou arraste.</p>
      <div className="grid gap-3 lg:grid-cols-3">
        {SQUAD_NUMBERS.map((n) => {
          const info = SQUAD_INFO[n];
          const ids = squadIds(state, n);
          const members = ids.map((id) => heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
          const why = hero && moveError(state, hero.id, n);
          return (
            <section key={n} {...dropOn(n)} className="panel p-3" style={{ borderTop: `3px solid ${info.color}`, background: over === n ? `${info.color}18` : undefined }}>
              <div className="flex items-baseline justify-between">
                <h2 className="font-bold" style={{ color: info.color }}>{info.name}</h2>
                <span className="font-mono text-xs text-slate-400">{members.length}/{SQUAD_MAX}</span>
              </div>
              <p className="mb-2 text-xs text-slate-400"><b className="text-slate-300">{info.role}.</b> {info.desc}</p>
              <ul className="space-y-1.5">{members.map(row)}</ul>
              {!members.length && <p className="border border-dashed border-ink-600 px-3 py-4 text-center text-xs text-slate-500">Ninguém por aqui.</p>}
              {hero && !ids.includes(hero.id) && <button className="btn mt-2 min-h-10 w-full text-xs" disabled={!!why} title={why ?? undefined} onClick={() => move(hero.id, n)}>{why ?? `Mover ${hero.name} para cá`}</button>}
            </section>
          );
        })}
      </div>
      <section {...dropOn(null)} className={`panel mt-3 p-3 ${over === 0 ? 'bg-slate-700/30' : ''}`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-200">Sem esquadrão <span className="font-mono text-xs text-slate-400">({free.length})</span></h2>
          {hero && squadOf(state, hero.id) && <button className="btn min-h-10 text-xs" onClick={() => move(hero.id, null)}>Tirar {hero.name} do esquadrão</button>}
        </div>
        <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{free.map(row)}</ul>
      </section>
      {hero && free.includes(hero) && (
        <div className="sticky bottom-20 z-10 mt-3 flex items-center gap-2 border border-slate-500 bg-ink-850 p-2 lg:hidden">
          <span className="min-w-0 flex-1 truncate text-sm">{hero.name} vai para</span>
          {SQUAD_NUMBERS.map((n) => <button key={n} className="btn min-h-10 min-w-11 px-2" disabled={!!moveError(state, hero.id, n)} aria-label={`Mover para o ${SQUAD_INFO[n].name}`} style={{ color: SQUAD_INFO[n].color }} onClick={() => move(hero.id, n)}>{n}º</button>)}
        </div>
      )}
    </div>
  );
}
