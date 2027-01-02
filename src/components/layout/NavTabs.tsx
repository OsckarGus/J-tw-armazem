import { useUI, type Tab } from '../../store/UIContext';
import { useGame } from '../../store/GameProvider';
import { Icon, type IconName } from '../ui/Icon';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'jarvis', label: 'Jarvis', icon: 'terminal' },
  { id: 'mestre', label: 'Mestre', icon: 'target' },
  { id: 'altar', label: 'Altar', icon: 'crystal' },
  { id: 'herois', label: 'Heróis', icon: 'person' },
  { id: 'lobby', label: 'Lobby', icon: 'house' },
  { id: 'torre', label: 'Torre', icon: 'tower' },
  { id: 'inventario', label: 'Inventário', icon: 'bag' },
  { id: 'codice', label: 'Códice', icon: 'scroll' },
  { id: 'memorial', label: 'Memorial', icon: 'grave' },
  { id: 'save', label: 'Save', icon: 'disk' },
];

/** Abas que a Isel destaca no tutorial. */
const GUIDE: Partial<Record<Tab, string>> = { altar: 'altar-tab', lobby: 'lobby-tab', torre: 'tower-tab' };

export function NavTabs() {
  const { tab, setTab } = useUI();
  const { state } = useGame();
  const pending = state.missions.list.filter((m) => m.status === 'pending').length;
  const locked = !!state.expedition;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-700 bg-ink-900/95 backdrop-blur sm:sticky sm:top-[var(--header-h)] sm:bottom-auto sm:border-t-0 sm:border-b">
      <div className="mx-auto flex max-w-6xl overflow-x-auto px-1 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => {
          const active = tab === t.id;
          const disabled = locked && t.id !== 'lobby';
          return (
            <button
              key={t.id}
              data-tutorial={GUIDE[t.id]}
              disabled={disabled}
              onClick={() => setTab(t.id)}
              className={`relative flex min-w-[64px] flex-1 sm:min-w-fit flex-col items-center gap-0.5 px-2 py-2 text-[11px] transition sm:flex-row sm:justify-center sm:gap-1.5 sm:text-sm ${
                active ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              } disabled:opacity-30`}
            >
              <Icon name={t.icon} size={14} />
              {t.label}
              {t.id === 'jarvis' && pending > 0 && (
                <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-amber-400 sm:static sm:h-1.5 sm:w-1.5" />
              )}
              {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded bg-cyan-400 sm:-bottom-px" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
