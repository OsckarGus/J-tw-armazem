import { useState } from 'react';
import type { MonumentId } from '../../types';
import { craftMargin } from '../../game/craft';
import { STRIKES, qualityFromStrikes } from '../../game/forgeQuality';
import { CraftMinigame } from '../minigames/CraftMinigame';
import { MONUMENTS, MONUMENT_FAITH } from '../../data/monuments';
import { monumentError, monumentSlots } from '../../game/lobby';
import { DUELS_PER_DAY, DUEL_ENERGY, duelError, duelsLeft } from '../../game/plaza';
import { onIsland } from '../../game/availability';
import { heroPower } from '../../game/heroes';
import type { ItemBag } from '../../game/inventory';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { ItemChips } from '../inventory/ItemChips';
import { gearOf } from '../../render/heroSprite';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';

/** Praça: duelos do dia e Monumentos. */
export function PlazaPanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [pair, setPair] = useState<string[]>([]);
  const [raising, setRaising] = useState<MonumentId | null>(null);
  const people = onIsland(state);
  const chosen = pair.filter((id) => people.some((h) => h.id === id));
  const [a, b] = chosen;
  const error = a && b ? duelError(state, a, b) : null;
  const left = duelsLeft(state);
  const toggle = (id: string) => setPair(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen.slice(-1), id]);
  if (raising) {
    return (
      <CraftMinigame
        title={`Obra: ${MONUMENTS.find((m) => m.id === raising)!.name}`}
        game="obra"
        onCancel={() => setRaising(null)}
        onDone={(strikes) => {
          dispatch({ type: 'BUILD_MONUMENT', id: raising, quality: qualityFromStrikes(strikes, STRIKES, craftMargin(state)) });
          setRaising(null);
        }}
      />
    );
  }
  return (
    <Modal onClose={onClose} className="max-w-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">Praça de Duelos</h2>
        <button onClick={onClose} className="px-2 text-xl text-slate-400 hover:text-white" aria-label="Fechar">×</button>
      </div>

      <section className="mb-5">
        <div className="mb-1 flex justify-between"><h3 className="label">Duelo amistoso</h3><span className="font-mono text-xs text-slate-400">{left}/{DUELS_PER_DAY} hoje</span></div>
        <p className="mb-2 text-xs text-slate-400">Custa {DUEL_ENERGY} de energia de cada um. Quem vence ganha XP, quem perde fica 2 de sanidade abaixo, e os dois criam laço.</p>
        {people.length < 2 ? <p className="text-sm text-slate-500">É preciso ter dois heróis no Lobby.</p> : (
          <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
            {people.map((h) => (
              <button key={h.id} aria-pressed={chosen.includes(h.id)} onClick={() => toggle(h.id)} className={`flex items-center gap-2 rounded-lg border p-1.5 text-left ${chosen.includes(h.id) ? 'border-amber-400 bg-amber-400/10' : 'border-ink-700 bg-ink-900'}`}>
                <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
                <span className="min-w-0 text-xs"><span className="block truncate text-sm">{h.name}</span><span className="font-mono text-slate-500">PWR {heroPower(h)} · EN {Math.floor(h.energy)}</span></span>
              </button>
            ))}
          </div>
        )}
        {error && <p className="mt-2 text-xs text-amber-300">{error}</p>}
        <button className="btn btn-gold mt-2 min-h-10 w-full" disabled={!a || !b || !!error} onClick={() => { dispatch({ type: 'DUEL', a, b }); onClose(); }}>
          <Icon name="sword" /> Começar o duelo
        </button>
      </section>

      <section>
        <div className="mb-1 flex justify-between"><h3 className="label">Monumentos</h3><span className="font-mono text-xs text-slate-400">{state.lobby.monuments.length}/{monumentSlots(state)} vagas</span></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {MONUMENTS.map((m) => {
            const built = state.lobby.monuments.includes(m.id);
            const err = monumentError(state, m.id);
            const { gold, gems: _, ...bag } = m.cost;
            return (
              <div key={m.id} className={`rounded-lg border p-2.5 ${built ? 'border-amber-500/50 bg-amber-950/20' : 'border-ink-700 bg-ink-900'}`}>
                <div className="text-sm font-semibold">{m.name}</div>
                <p className="text-xs text-slate-400">{m.desc}</p>
                {built ? <p className="mt-1.5 text-xs text-amber-300">Erguido</p> : (
                  <>
                    <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-xs"><span className="chip text-amber-300"><Icon name="gold" /> {gold}</span><ItemChips bag={bag as ItemBag} /></div>
                    <button className="btn mt-1.5 min-h-10 w-full text-xs" disabled={!!err} onClick={() => setRaising(m.id)}>{err ?? `Erguir (+${MONUMENT_FAITH} de Fé ou mais)`}</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </Modal>
  );
}
