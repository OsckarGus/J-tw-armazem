import type { EquipItem } from '../../types';
import { QUALITY_COLOR, QUALITY_NAME, qualityRank } from '../../game/forgeQuality';
import { Icon } from '../ui/Icon';

export const itemColor = (i: EquipItem) => (i.id ? QUALITY_COLOR[i.quality ?? 'comum'] : undefined);

/** Selo da qualidade de um item forjado (nada nos itens iniciais). */
export function QualitySeal({ item }: { item: EquipItem }) {
  if (!item.id) return null;
  const q = item.quality ?? 'comum';
  return (
    <span className="ml-1 inline-flex items-center gap-0.5 rounded border px-1 align-middle text-[10px] leading-4" style={{ color: QUALITY_COLOR[q], borderColor: QUALITY_COLOR[q] + '66' }}>
      {Array.from({ length: qualityRank(q) }, (_, i) => <Icon key={i} name="star" size={7} />)}
      <span className={q === 'mitica' ? 'prism-text' : ''}>{QUALITY_NAME[q]}</span>
      {!!item.upgrades && ` +${item.upgrades}`}
    </span>
  );
}
