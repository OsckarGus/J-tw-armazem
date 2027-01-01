import type { Rarity } from '../../types';
import { PRISM, RARITY_INFO } from '../../data/heroData';
import { Icon } from './Icon';

/** Estrelas preenchidas (1 a 7). Até 5★ mostra as vagas apagadas; 7★ usa as cores do prisma. */
export function Stars({ rarity, size = 10, className = '' }: { rarity: Rarity; size?: number; className?: string }) {
  const color = RARITY_INFO[rarity].color;
  const slots = Math.max(5, rarity);
  return (
    <span className={`inline-flex items-center gap-px ${className}`} title={`${rarity} ${rarity > 1 ? 'estrelas' : 'estrela'}: ${RARITY_INFO[rarity].label}`}>
      {Array.from({ length: slots }, (_, i) => {
        const c = i >= rarity ? '#2a3550' : rarity === 7 ? PRISM[i % PRISM.length] : color;
        return <Icon key={i} name="star" size={size} color={c} detail={c} />;
      })}
    </span>
  );
}
