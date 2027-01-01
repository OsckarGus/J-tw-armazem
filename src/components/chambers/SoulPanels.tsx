import { useState } from 'react';
import type { Hero } from '../../types';
import { HOME_WORLDS } from '../../data/memories';
import { itemCount } from '../../game/inventory';
import { RECALL_COST, RECALL_RARITY, STONE_COST, decomposeError, needsName, recallError, soulStones } from '../../game/soulStones';
import { canSpend } from '../../game/inventory';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { ItemIcon } from '../inventory/ItemChips';
import { Icon } from '../ui/Icon';
import { IconText, StarCount } from '../ui/IconText';
import { NameConfirm } from '../ui/NameConfirm';

/** Escolha de um herói, com o motivo quando ele não pode. */
function HeroPick({ heroes, value, errorOf, note, onPick }: { heroes: Hero[]; value: string; errorOf: (h: Hero) => string | null; note: (h: Hero) => string; onPick: (id: string) => void }) {
  return (
    <div className="grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
      {heroes.map((h) => {
        const why = errorOf(h);
        return (
          <button key={h.id} aria-pressed={h.id === value} disabled={!!why} title={why ?? undefined} onClick={() => onPick(h.id)} className={`flex min-h-12 items-center gap-2 rounded-md border p-1.5 text-left text-xs disabled:opacity-45 ${h.id === value ? 'border-indigo-400 bg-indigo-500/10' : 'border-ink-700 bg-ink-900'}`}>
            <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{h.name}</span>
              <span className="text-slate-400"><StarCount n={h.rarity} /> Nv.{h.level} · {note(h)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Decompor: o herói vira Pedras de Alma, sem volta. */
export function DecomposePanel() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState('');
  const [asking, setAsking] = useState(false);
  const alive = state.heroes.filter((h) => h.alive).sort((a, b) => a.rarity - b.rarity || a.level - b.level);
  const hero = alive.find((h) => h.id === id);
  const error = hero && decomposeError(state, id);
  return (
    <div className="space-y-3">
      <HeroPick heroes={alive} value={id} errorOf={(h) => decomposeError(state, h.id)} note={(h) => `rende ${soulStones(h)}`} onPick={(x) => { setId(x); setAsking(false); }} />
      {hero && !error && (asking ? (
        <NameConfirm key={hero.id} name={hero.name} simple={!needsName(hero)} action="Decompor" onCancel={() => setAsking(false)} text={`${hero.name} some para sempre e rende ${soulStones(hero)} de Pedra de Alma. Itens forjados voltam para a mochila.`} onConfirm={() => { dispatch({ type: 'DECOMPOSE', heroId: hero.id }); setId(''); setAsking(false); }} />
      ) : (
        <button className="btn btn-danger min-h-11 w-full" onClick={() => setAsking(true)}>Decompor {hero.name}: <ItemIcon id="pedra_alma" /> +{soulStones(hero)}</button>
      ))}
    </div>
  );
}

/** Usos das Pedras de Alma: Pedra de Promoção e Ritual de Recordação. */
export function SoulStonesPanel() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState('');
  const have = itemCount(state, 'pedra_alma');
  const list = state.heroes.filter((h) => h.alive && h.rarity >= RECALL_RARITY);
  const hero = list.find((h) => h.id === id);
  const error = hero ? recallError(state, id) : null;
  return (
    <div className="space-y-4">
      <p className="text-sm"><ItemIcon id="pedra_alma" /> Você tem {have} {have === 1 ? 'Pedra' : 'Pedras'} de Alma.</p>
      <section className="flex flex-wrap items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 p-3">
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold"><ItemIcon id="pedra_promocao" /> Pedra de Promoção</div>
          <div className="text-xs text-slate-400">{STONE_COST.pedra_alma} Pedras de Alma e {STONE_COST.gold} Ouro</div>
        </div>
        <button className="btn btn-gold min-h-11" disabled={!canSpend(state, STONE_COST)} onClick={() => dispatch({ type: 'CRAFT_PROMOTION_STONE' })}>Fabricar 1</button>
      </section>
      <section>
        <h3 className="label mb-1">Ritual de Recordação</h3>
        <p className="mb-2 text-xs text-slate-400"><IconText>{`Devolve uma memória do mundo natal a um herói de ${RECALL_RARITY}★ ou mais, uma vez por dia. Custa ${RECALL_COST.pedra_alma} Pedras de Alma e ${RECALL_COST.gold} Ouro.`}</IconText></p>
        {list.length ? (
          <HeroPick heroes={list} value={id} errorOf={(h) => (h.memories >= HOME_WORLDS[h.homeWorld].fragments.length ? 'Já se lembra de tudo.' : null)} note={(h) => `memórias ${h.memories}/6`} onPick={setId} />
        ) : <p className="text-xs text-slate-500">Nenhum herói com estrelas suficientes ainda.</p>}
        {hero && <button className="btn btn-primary mt-2 min-h-11 w-full" disabled={!!error} onClick={() => dispatch({ type: 'RECALL', heroId: hero.id })}><Icon name="moon" /> <IconText>{error ?? `Recordar com ${hero.name}`}</IconText></button>}
      </section>
    </div>
  );
}
