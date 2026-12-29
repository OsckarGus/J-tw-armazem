import type { Rarity } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { Icon } from './Icon';

export function Stars({ rarity, size = 10, className = '' }: { rarity: Rarity; size?: number; className?: string }) {
  const color = RARITY_INFO[rarity].color;
  return (
    <span className={`inline-flex items-center gap-px ${className}`} title={`${rarity}★ ${RARITY_INFO[rarity].label}`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Icon key={i} name="star" size={size} color={i < rarity ? color : '#2a3550'} detail={i < rarity ? color : '#2a3550'} />
      ))}
    </span>
  );
}
