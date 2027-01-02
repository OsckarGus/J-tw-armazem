interface Props {
  value: number;
  max: number;
  color: string;
  label?: React.ReactNode;
  showText?: boolean;
  className?: string;
}

/** Barra segmentada estilo pixel. */
export function Bar({ value, max, color, label, showText = true, className = '' }: Props) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={className}>
      {(label || showText) && (
        <div className="mb-0.5 flex justify-between font-mono text-[11px] text-slate-400">
          <span>{label}</span>
          {showText && (
            <span>
              {Math.floor(value)}/{Math.round(max)}
            </span>
          )}
        </div>
      )}
      <div className="h-2.5 overflow-hidden rounded-sm border border-black/60 bg-ink-950 p-px">
        <div
          className="h-full rounded-[1px] transition-[width] duration-500"
          style={{
            width: `${pct}%`,
            background: `repeating-linear-gradient(90deg, ${color} 0 6px, color-mix(in srgb, ${color} 75%, black) 6px 7px)`,
          }}
        />
      </div>
    </div>
  );
}
