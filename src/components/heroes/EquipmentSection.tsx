import { DurabilityBar } from './DurabilityBar';
import { RepairButtons } from './RepairButtons';
import type { Hero } from '../../types';
import { useGame } from '../../store/GameProvider';
import { usableItems } from '../../game/forge';
import { bonusText } from '../forge/ForgePanel';
import { QualitySeal, itemColor } from '../forge/QualitySeal';
import { QUALITY_NAME } from '../../game/forgeQuality';
import { itemName } from '../../game/mythic';
import { MythicInfo } from '../forge/MythicInfo';
import { Icon } from '../ui/Icon';

/** Arma, armadura e Relíquia do Caído, com troca a partir do inventário. */
export function EquipmentSection({ hero, editable }: { hero: Hero; editable: boolean }) {
  const { state, dispatch } = useGame();
  const items = usableItems(state, hero);
  const relic = hero.equipment.relic;

  return (
    <div>
      <div className="label mb-1">Equipamento</div>
      {(['weapon', 'armor'] as const).map((slot) => {
        const it = hero.equipment[slot];
        const options = items.filter((i) => i.slot === slot);
        return (
          <div key={slot} className="mb-1 rounded-md bg-ink-900 px-2 py-1 text-xs">
            <div className="flex justify-between gap-2">
              <span style={{ color: itemColor(it) }}>{it.id && <Icon name="hammer" size={10} className="mr-1" />}{itemName(it)}<QualitySeal item={it} /></span>
              <span className="font-mono text-slate-400">{bonusText(it.bonus)}</span>
            </div>
            <MythicInfo item={it} />
            {hero.alive && <DurabilityBar item={it} className="mt-1" />}
            {editable && <RepairButtons item={it} piece={{ heroId: hero.id, slot }} />}
            {editable && options.length > 0 && (
              <select
                className="mt-1 w-full rounded border border-ink-600 bg-ink-950 px-1 py-0.5 text-[11px] text-slate-300"
                value=""
                onChange={(e) => e.target.value && dispatch({ type: 'EQUIP_ITEM', heroId: hero.id, itemId: e.target.value })}
              >
                <option value="">Trocar por item forjado…</option>
                {options.map((i) => <option key={i.id} value={i.id}>{itemName(i)} {QUALITY_NAME[i.quality ?? 'comum']} ({bonusText(i.bonus)})</option>)}
              </select>
            )}
          </div>
        );
      })}

      {(hero.spare || (editable && items.some((i) => i.slot === 'weapon'))) && (
        <div className="mb-1 rounded-md bg-ink-900 px-2 py-1 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Reserva: {hero.spare ? <span style={{ color: itemColor(hero.spare) }}>{itemName(hero.spare)}<QualitySeal item={hero.spare} /></span> : 'nenhuma'}</span>
            {editable && hero.spare && <button className="min-h-10 px-1 text-cyan-400 hover:underline" onClick={() => dispatch({ type: 'SET_SPARE', heroId: hero.id, itemId: null })}>guardar no baú</button>}
          </div>
          {hero.spare && hero.alive && <DurabilityBar item={hero.spare} />}
          {hero.spare && editable && <RepairButtons item={hero.spare} piece={{ heroId: hero.id, slot: 'spare' }} />}
          {editable && items.some((i) => i.slot === 'weapon') && (
            <select aria-label="Escolher arma reserva" className="mt-1 min-h-10 w-full rounded border border-ink-600 bg-ink-950 px-1 text-[11px] text-slate-300" value="" onChange={(e) => e.target.value && dispatch({ type: 'SET_SPARE', heroId: hero.id, itemId: e.target.value })}>
              <option value="">Levar uma arma reserva…</option>
              {items.filter((i) => i.slot === 'weapon').map((i) => <option key={i.id} value={i.id}>{itemName(i)} {QUALITY_NAME[i.quality ?? 'comum']} ({bonusText(i.bonus)})</option>)}
            </select>
          )}
          <p className="mt-0.5 text-[11px] text-slate-500">Entra em 1,5 s se a principal quebrar na luta.</p>
        </div>
      )}

      <div className="rounded-md border border-zinc-700/70 bg-zinc-900/60 px-2 py-1 text-xs">
        {relic ? (
          <>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-200"><Icon name="cross" size={10} /> Relíquia de {relic.heroName}</span>
              <span className="font-mono text-slate-400">{bonusText(relic.bonus)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-zinc-500">
              <span>Caiu no Andar {relic.floor}</span>
              {editable && <button className="text-cyan-400 hover:underline" onClick={() => dispatch({ type: 'UNEQUIP_RELIC', heroId: hero.id })}>remover</button>}
            </div>
          </>
        ) : editable && state.relics.length > 0 ? (
          <select
            className="w-full rounded border border-ink-600 bg-ink-950 px-1 py-0.5 text-[11px] text-slate-300"
            value=""
            onChange={(e) => e.target.value && dispatch({ type: 'EQUIP_RELIC', heroId: hero.id, relicId: e.target.value })}
          >
            <option value="">Carregar uma Relíquia do Caído…</option>
            {state.relics.map((r) => <option key={r.id} value={r.id}>{r.heroName} · A{r.floor} ({bonusText(r.bonus)})</option>)}
          </select>
        ) : (
          <span className="text-zinc-500">Slot de Relíquia vazio</span>
        )}
      </div>
    </div>
  );
}
