import { useGame } from '../../store/GameProvider';
import { POWERS, powerCooldown, type PowerId } from '../../game/powers';
import { Icon, type IconName } from '../ui/Icon';

export type MasterTool = 'mao' | PowerId;

const TOOLS: { id: MasterTool; name: string; icon: IconName; hint: string }[] = [
  { id: 'mao', name: 'Mão', icon: 'hand', hint: 'Arraste um herói até uma sala para dar uma tarefa.' },
  { id: 'bencao', name: POWERS.bencao.name, icon: 'bolt', hint: `Toque num herói do Lobby: ${POWERS.bencao.desc}.` },
  { id: 'chuva', name: POWERS.chuva.name, icon: 'rain', hint: `Toque no Lobby: ${POWERS.chuva.desc}.` },
];

const waitLabel = (ms: number) => (ms >= 3600_000 ? `${Math.ceil(ms / 3600_000)} h` : `${Math.ceil(ms / 60_000)} min`);

/** Barra de ferramentas da Mão do Mestre, sobre o canvas do Lobby. */
export function MasterToolbar({ tool, onChange }: { tool: MasterTool; onChange: (t: MasterTool) => void }) {
  const { state } = useGame();
  return (
    <div className="mb-2">
      <div className="flex gap-1.5" role="toolbar" aria-label="Mão do Mestre">
        {TOOLS.map((o) => {
          const power = o.id === 'mao' ? null : POWERS[o.id];
          const wait = o.id === 'mao' ? 0 : powerCooldown(state, o.id, Date.now());
          const blocked = !!power && (wait > 0 || state.master.energy < power.cost);
          const active = tool === o.id;
          return (
            <button
              key={o.id}
              className={`chip min-h-10 ${o.id === 'mao' ? 'px-3' : 'flex-1 px-2'} justify-center gap-1.5 text-xs ${active ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'text-slate-300'} disabled:opacity-40`}
              aria-pressed={active}
              disabled={blocked && !active}
              title={o.hint}
              onClick={() => onChange(active ? 'mao' : o.id)}
            >
              <Icon name={o.icon} color={o.id === 'chuva' ? '#7dd3fc' : '#fde68a'} />
              <span className="leading-tight">{o.name}</span>
              {power && <span className="whitespace-nowrap font-mono text-yellow-300">{wait > 0 ? waitLabel(wait) : <><Icon name="bolt" size={9} /> {power.cost}</>}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-slate-400" aria-live="polite">
        {TOOLS.find((o) => o.id === tool)!.hint} Energia do Mestre: <span className="font-mono text-yellow-300">{state.master.energy}</span>
      </p>
    </div>
  );
}
