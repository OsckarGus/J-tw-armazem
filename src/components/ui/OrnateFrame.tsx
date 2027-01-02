import type { ReactNode } from 'react';

type Tone = 'prata' | 'rubi' | 'jade' | 'ouro';
const METAL: Record<Tone, [string, string]> = { prata: ['#cbd5e1', '#64748b'], rubi: ['#fca5a5', '#991b1b'], jade: ['#a7f3d0', '#047857'], ouro: ['#fde68a', '#a16207'] };
const TURN = ['', 'right-0 rotate-90', 'right-0 bottom-0 rotate-180', 'bottom-0 -rotate-90'];

/** Cantos lavrados em prata e pedra, para pôr dentro de qualquer caixa `relative`. */
export function OrnateCorners({ tone = 'prata', size = 22 }: { tone?: Tone; size?: number }) {
  const [light, dark] = METAL[tone];
  return (
    <>
      {TURN.map((turn) => (
        <svg key={turn} viewBox="0 0 22 22" width={size} height={size} aria-hidden shapeRendering="crispEdges" className={`pointer-events-none absolute z-10 ${turn || 'top-0 left-0'} ${turn === TURN[1] ? 'top-0' : turn === TURN[3] ? 'left-0' : ''}`}>
          <path d="M0 0h22v3H3v19H0z" fill={dark} />
          <path d="M0 0h20v1H1v19H0z" fill={light} />
          <path d="M5 5h8v1H6v7H5z" fill={light} opacity=".7" />
          <path d="M3 3h5v2H5v3H3z" fill={light} />
          <path d="M14 3h3v2h-1v1h-2zM3 14h2v2H3zM3 16h1v1H3z" fill={dark} />
          <rect x="6" y="6" width="2" height="2" fill={light} />
        </svg>
      ))}
    </>
  );
}

/** Caixa escura das falas e notificações do Sistema. */
export function OrnateFrame({ tone, className = '', children, ...rest }: { tone?: Tone; className?: string; children: ReactNode; role?: string; 'aria-label'?: string }) {
  return (
    <section {...rest} className={`${/\bfixed\b/.test(className) ? '' : 'relative'} border border-slate-600/70 bg-[linear-gradient(160deg,#141a26,#0a0d15)] shadow-2xl shadow-black/50 ${className}`}>
      <OrnateCorners tone={tone} size={16} />
      {children}
    </section>
  );
}
