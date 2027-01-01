import { ChronicleBook } from './ChronicleBook';
import { infiniteOpen } from '../../game/infinite';
import { ALL_CHAPTERS, ALL_CONNECTIONS, LORE_MAX_FLOOR } from '../../game/towerLore';
import { useGame } from '../../store/GameProvider';
import { ChapterSection } from './ChapterSection';
import { ConnectionCard } from './ConnectionCard';

/** Aba Códice: pistas por capítulo e conexões descobertas. */
export function CodexView() {
  const { state } = useGame();
  const open = infiniteOpen(state);
  const beyond = Object.values(state.codex.entries).filter((e) => e.floor > LORE_MAX_FLOOR).sort((a, b) => b.floor - a.floor);
  const found = Object.keys(state.codex.entries).length - beyond.length;
  const solved = ALL_CONNECTIONS.filter((c) => state.codex.entries[c.unlockAt]).length;
  const next = ALL_CONNECTIONS.find((c) => !state.codex.entries[c.unlockAt]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <div>
          <h1 className="text-lg font-bold">Códice da Torre</h1>
          <p className="text-xs text-slate-400">
            O Jarvis organiza aqui cada pista recuperada. {found}/{LORE_MAX_FLOOR} registros · {solved}/{ALL_CONNECTIONS.length} mistérios desvendados.
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded bg-ink-950">
            <div className="h-full bg-cyan-400 transition-[width]" style={{ width: `${(found / LORE_MAX_FLOOR) * 100}%` }} />
          </div>
        </div>
        {open && <ChronicleBook />}
        {beyond.length > 0 && (
          <section className="panel p-3">
            <h2 className="font-bold">Torre Infinita</h2>
            <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto font-mono text-xs text-cyan-200/90">
              {beyond.map((e) => <li key={e.floor}>Registro do Andar {e.floor}{e.by ? `: ${e.by} voltou para contar.` : '.'}</li>)}
            </ul>
          </section>
        )}
        {ALL_CHAPTERS.map((ch) => (
          <ChapterSection key={ch.index} ch={ch} />
        ))}
      </div>

      <aside className="space-y-2 lg:sticky lg:top-[var(--content-top)] lg:self-start">
        <div className="panel border-cyan-900/60 bg-ink-950 p-3 font-mono text-[12px] text-cyan-200">
          <div className="mb-1 text-[11px] text-cyan-600">JARVIS://análise</div>
          {next
            ? `Hipótese em aberto: "${next.hint}" Preciso do Andar ${next.unlockAt} para confirmar.`
            : 'Todas as conexões confirmadas. A história do selo está completa, Mestre.'}
        </div>
        <div className="label px-1">Conexões</div>
        {ALL_CONNECTIONS.map((c) => (
          <ConnectionCard key={c.id} c={c} />
        ))}
      </aside>
    </div>
  );
}
