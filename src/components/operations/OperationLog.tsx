import { lobbyText } from '../../data/place';
import { useGame } from '../../store/GameProvider';
import { heroSex, voiceFor } from '../../game/sex';
import { GIFT_LOOK } from '../../game/operations/operations';
import { useEffect, useRef } from 'react';
import type { OpEvent, OpEventKind } from '../../game/operations/operations';
import { Icon, type IconName } from '../ui/Icon';

const LOOK: Record<OpEventKind, { icon: IconName; color: string }> = {
  viagem: { icon: 'boot', color: '#94a3b8' },
  acampamento: { icon: 'fire', color: '#fb923c' },
  combate: { icon: 'sword', color: '#f87171' },
  elite: { icon: 'skull', color: '#fbbf24' },
  ferido: { icon: 'heart', color: '#facc15' },
  descoberta: { icon: 'chest', color: '#fde047' },
  suprimento: { icon: 'crate', color: '#4ade80' },
  queda: { icon: 'grave', color: '#ef4444' },
  retorno: { icon: 'check', color: '#34d399' },
};

/** Diário da operação, hora a hora. */
export function OperationLog({ events, startedAt, className = '' }: { events: OpEvent[]; startedAt: number; className?: string }) {
  const { state } = useGame();
  const ref = useRef<HTMLDivElement>(null);
  // acompanha o último acontecimento, sem mexer na rolagem da página
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [events.length]);

  // o motor escreve no masculino; aqui a frase concorda com quem ela descreve
  const agree = (text: string) => {
    const h = state.heroes.find((x) => text.startsWith(x.name));
    return h ? voiceFor(heroSex(h), text) : text;
  };
  const hours = new Map<number, OpEvent[]>();
  for (const e of events) {
    const h = Math.floor(Math.max(0, e.at - startedAt - 1) / 3600_000) + 1;
    hours.set(h, [...(hours.get(h) ?? []), e]);
  }
  return (
    <div ref={ref} tabIndex={0} aria-label="Diário da operação" className={`overflow-y-auto pr-1 text-xs ${className}`}>
      {[...hours].map(([h, list]) => (
        <section key={h} className="mb-2">
          <h3 className="label sticky top-0 bg-ink-850 py-0.5">{h}ª hora</h3>
          <ul className="space-y-1">
            {list.map((e, i) => (
              <li key={i} className="flex gap-2">
                <time className="shrink-0 font-mono text-[11px] text-slate-500">{new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
                <Icon name={e.item ? GIFT_LOOK[e.item].icon : LOOK[e.kind].icon} size={12} color={e.item ? GIFT_LOOK[e.item].color : LOOK[e.kind].color} className="mt-0.5" />
                <span className={e.kind === 'queda' ? 'text-red-300' : e.kind === 'suprimento' || e.kind === 'retorno' ? 'text-emerald-200' : 'text-slate-300'}>{lobbyText(agree(e.text))}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
