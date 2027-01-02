import type { EquipItem } from '../../types';
import { WORN, durabilityOf, isBroken, maxDurability } from '../../game/durability';

/** Barrinha de durabilidade; vermelha abaixo de 25%. */
export function DurabilityBar({ item, text = true, className = '' }: { item: EquipItem; text?: boolean; className?: string }) {
  const max = maxDurability(item);
  const left = durabilityOf(item);
  const k = left / max;
  const label = isBroken(item) ? 'Quebrada: sem bônus' : `Durabilidade ${Math.ceil(left)}/${max}`;
  return (
    <div className={`flex items-center gap-2 ${className}`} title={label}>
      <div className="h-1 flex-1 overflow-hidden rounded bg-ink-950" role="img" aria-label={label}><div className="h-full rounded" style={{ width: `${k * 100}%`, background: k < WORN ? '#ef4444' : '#94a3b8' }} /></div>
      {text && <span className={`font-mono text-[11px] ${k < WORN ? 'text-red-300' : 'text-slate-400'}`}>{isBroken(item) ? 'Quebrada' : `${Math.ceil(left)}/${max}`}</span>}
    </div>
  );
}
