import type { Pillar } from '../../types';
import { PILLARS, PILLAR_INFO } from '../../data/pillars';

interface Props {
  values: Record<Pillar, number>;
  weaknesses: Pillar[];
  size?: number;
  /** Avaliação anterior (contorno tracejado). */
  compare?: Record<Pillar, number>;
}

/** Radar hexagonal dos 6 pilares (0–100). */
export function RadarChart({ values, weaknesses, size = 260, compare }: Props) {
  const c = size / 2;
  const r = size / 2 - 34;
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / PILLARS.length - Math.PI / 2;
    return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v] as const;
  };
  const poly = (v: (i: number) => number) => PILLARS.map((_, i) => pt(i, v(i)).join(',')).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px]" role="img" aria-label="Gráfico dos atributos do Mestre">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={poly(() => f)} fill="none" stroke="#1d2536" strokeWidth={1} />
      ))}
      {PILLARS.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#1d2536" />;
      })}
      {compare && <polygon points={poly((i) => compare[PILLARS[i]] / 100)} fill="none" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 3" />}
      <polygon points={poly((i) => values[PILLARS[i]] / 100)} fill="rgba(34,211,238,0.18)" stroke="#22d3ee" strokeWidth={2} />
      {PILLARS.map((p, i) => {
        const [x, y] = pt(i, values[p] / 100);
        const [lx, ly] = pt(i, 1.22);
        const weak = weaknesses.includes(p);
        return (
          <g key={p}>
            <circle cx={x} cy={y} r={3.5} fill={weak ? '#ef4444' : PILLAR_INFO[p].color} />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontFamily="monospace" fill={weak ? '#f87171' : '#94a3b8'}>
              {PILLAR_INFO[p].short} {values[p]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
