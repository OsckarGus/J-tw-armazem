import { useEffect, type ReactNode } from 'react';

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => !locked && onClose?.()}
    >
      <div
        className={`pop-in max-h-[95dvh] w-full overflow-y-auto rounded-t-2xl border border-ink-600 bg-ink-850 shadow-2xl sm:rounded-2xl ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
