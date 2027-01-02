import { useEffect, type ReactNode } from 'react';
import { OrnateCorners } from './OrnateFrame';

interface Props {
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  /** Impede fechar clicando fora (ex.: animação em andamento). */
  locked?: boolean;
}

export function Modal({ onClose, children, className = '', locked }: Props) {
  useEffect(() => {
    if (locked || !onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, locked]);

  // a largura fica na moldura; o resto, na caixa que rola
  const parts = className.split(' ');
  const width = parts.filter((c) => c.includes('max-w-')).join(' ');
  const inner = parts.filter((c) => !c.includes('max-w-')).join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => !locked && onClose?.()}
    >
      <div className={`pop-in relative w-full ${width}`} onClick={(e) => e.stopPropagation()}>
        <OrnateCorners />
        <div className={`max-h-[95dvh] w-full overflow-y-auto border border-slate-600/70 bg-ink-850 shadow-2xl ${inner}`}>{children}</div>
      </div>
    </div>
  );
}
