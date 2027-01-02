import { nounOf } from '../../game/sex';
import { useState } from 'react';
import type { Verdict } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { EXECUTION_SANITY, TRIAL, VERDICT_FAITH, evidence, listItems } from '../../game/judgment';
import { LOYALTY, loyaltyOf } from '../../game/loyalty';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { NameConfirm } from '../ui/NameConfirm';

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

/** Julgamento de Traição: provas e os quatro vereditos. */
export function TrialDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [pick, setPick] = useState<Verdict | null>(null);
  const t = state.lobby.trial;
  const h = t && state.heroes.find((x) => x.id === t.heroId);
  if (!t || !h) return null;
  const left = Math.max(1, Math.ceil((t.at + TRIAL.fleeMs - Date.now()) / 3600_000));
  const spy = !!h.spy;
  const judge = (verdict: Verdict) => {
    dispatch({ type: 'JUDGE', verdict });
    onClose();
  };
  const assault = t.crime === 'agressao' || t.crime === 'assassinato';
  const all = assault ? '' : `Devolve ${listItems(t.stolen)}. `;
  const options: { id: Verdict; name: string; text: string; danger?: boolean }[] = [
    { id: 'perdoar', name: 'Perdoar', text: `${assault ? 'Volta ao grupo como se nada tivesse acontecido.' : 'Devolve só metade do que foi recuperado.'} Lealdade ${signed(LOYALTY.pardon)}.${spy ? ` Continua ${nounOf(h, 'espião')}.` : ''}` },
    { id: 'rebaixar', name: 'Trabalhos Pesados', text: `${all}Por 3 dias, só Oficina, Restaurante e Marcenaria. Lealdade ${signed(LOYALTY.demoted)}, Fé ${signed(VERDICT_FAITH.demote)}.` },
    { id: 'banir', name: 'Banir', text: `${all}Sai do Lobby para sempre. Fé ${signed(spy ? VERDICT_FAITH.banishSpy : VERDICT_FAITH.banish)}.`, danger: true },
    { id: 'executar', name: 'Executar', text: `${all}Morre, sem Relíquia. ${spy ? `Fé ${signed(VERDICT_FAITH.executeSpy)}.` : `Fé ${signed(VERDICT_FAITH.execute)}; todos perdem ${-EXECUTION_SANITY} de Sanidade e ${-LOYALTY.executed} de Lealdade.`}`, danger: true },
  ];
  const chosen = options.find((o) => o.id === pick);
  return (
    <Modal onClose={onClose} className="max-w-lg">
      <div className="p-4">
        <div className="flex items-start justify-between">
          <h2 className="text-lg font-bold text-red-300">{t.crime === 'assassinato' ? 'Julgamento por Assassinato' : assault ? 'Julgamento por Agressão' : 'Julgamento de Traição'}</h2>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={2} glow={RARITY_INFO[h.rarity].color} />
          <div className="text-sm">
            <div className="font-semibold">{h.name} <span className="text-xs text-slate-400">Nv.{h.level}</span></div>
            <div className="text-xs text-slate-400">Lealdade {Math.floor(loyaltyOf(h))}/100</div>
            <div className="text-xs text-amber-300"><Icon name="clock" /> Sem veredito, foge em {left} h</div>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5 rounded-lg border border-ink-700 bg-ink-950 p-3 text-sm text-slate-300">
          {evidence(state, t).map((l) => <li key={l}>{l}</li>)}
        </ul>
        {chosen?.danger ? (
          <NameConfirm key={chosen.id} name={h.name} text={chosen.text} action={chosen.name} onConfirm={() => judge(chosen.id)} onCancel={() => setPick(null)} />
        ) : (
          <div className="mt-3 space-y-1.5">
            {options.map((o) => (
              <button key={o.id} onClick={() => (o.danger ? setPick(o.id) : judge(o.id))} className={`min-h-12 w-full rounded-lg border bg-ink-900 px-3 py-2 text-left ${o.danger ? 'border-red-900/70 hover:border-red-500' : 'border-ink-600 hover:border-amber-500'}`}>
                <span className={`block text-sm font-semibold ${o.danger ? 'text-red-300' : 'text-amber-200'}`}>{o.name}</span>
                <span className="block text-xs text-slate-400">{o.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
