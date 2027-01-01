import { ICONS, type IconName } from '../../render/icons';

export type { IconName };


interface Props {
  name: IconName;
  size?: number;
  color?: string;
  /** Cor do detalhe (Y). Padrão: cor principal clareada. */
  detail?: string;
  className?: string;
}

export function Icon({ name, size = 14, color = 'currentColor', detail, className = '' }: Props) {
  const rows = ICONS[name];
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch === '.') return;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={ch === 'Y' ? (detail ?? 'rgba(255,255,255,0.55)') : color} />);
    }),
  );
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" className={`inline-block shrink-0 ${className}`} aria-hidden>
      {rects}
    </svg>
  );
}

export const CLASS_ICON: Record<string, IconName> = {
  guerreiro: 'sword', arqueiro: 'bow', mago: 'staff', escudeiro: 'shield', assassino: 'dagger',
};
