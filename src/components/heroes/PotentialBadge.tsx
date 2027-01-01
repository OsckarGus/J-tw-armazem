import type { Hero } from '../../types';
import { POTENTIAL, REVEAL_LEVEL } from '../../data/potential';
import { potentialKnown, potentialLabel } from '../../game/potential';

/** Selo do Potencial Oculto: "???" até ser revelado. */
export function PotentialBadge({ hero, long = false }: { hero: Hero; long?: boolean }) {
  const known = potentialKnown(hero);
  const p = POTENTIAL[hero.potential];
  const color = known ? p.color : '#64748b';
  const title = known
    ? `Potencial ${p.name}: crescimento ×${p.growth.toLocaleString('pt-BR')} por nível${p.capBonus ? ` e +${p.capBonus} no nível máximo` : ''}.`
    : `Potencial desconhecido. Revela na primeira promoção, no Nv.${REVEAL_LEVEL} ou com a Fada Guia.`;
  return (
    <span className="rounded border px-1 font-mono text-[10px] leading-4 font-bold" style={{ color, borderColor: color }} title={title}>
      {long && 'Rank '}{potentialLabel(hero)}
    </span>
  );
}
