import type { EquipItem } from '../../types';
import { MYTHIC_MILESTONES, MYTHIC_PASSIVES } from '../../data/mythic';

/** Vitórias e passivas de uma peça Mítica (nada nas outras). */
export function MythicInfo({ item }: { item: EquipItem }) {
  if (item.quality !== 'mitica') return null;
  const wins = item.victories ?? 0;
  const next = MYTHIC_MILESTONES.find((m) => m > wins);
  return (
    <div className="mt-0.5 text-[11px] text-fuchsia-200">
      {(item.passives ?? []).map((id) => <div key={id}>{MYTHIC_PASSIVES[id].name}: {MYTHIC_PASSIVES[id].desc}</div>)}
      <div className="text-slate-400">{item.name} · {wins} {wins === 1 ? 'vitória' : 'vitórias'} na Torre{next ? ` · evolui com ${next}` : ''}</div>
    </div>
  );
}
