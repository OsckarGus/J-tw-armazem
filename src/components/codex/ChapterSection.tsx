import { useState } from 'react';
import type { BossKind } from '../../data/monsters';
import { ALL_LORE, type Chapter } from '../../game/towerLore';
import { BIOMES } from '../../render/biomes';
import { useGame } from '../../store/GameProvider';
import { BossPortrait } from '../lore/BossPortrait';
import { StoryPanel } from '../lore/StoryPanel';
import { Icon } from '../ui/Icon';
import { manualLevel } from '../../game/bestiary';
import { Modal } from '../ui/Modal';

export function ChapterSection({ ch }: { ch: Chapter }) {
  const { state } = useGame();
  const [replay, setReplay] = useState<number | null>(null);
  const accent = BIOMES[ch.biome].accent;
  const floors = ALL_LORE.filter((l) => l.chapter === ch.index);
  const found = floors.filter((l) => state.codex.entries[l.floor]);
  const manual = manualLevel(state, ch.boss);
  const reached = state.tower.unlocked >= ch.floors[0];
  const bossDown = !!state.codex.entries[ch.floors[1]];

  return (
    <section className="panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-ink-700 p-3" style={{ background: `linear-gradient(90deg, ${accent}22, transparent)` }}>
        <div className="shrink-0 rounded-md bg-ink-950/60 p-1" title={reached ? ch.bossName : 'Chefe desconhecido'}>
          <div className={reached ? '' : 'brightness-0'}>
            <BossPortrait kind={ch.boss as BossKind} chapter={ch.index} scale={1} defeated={bossDown} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] tracking-widest" style={{ color: accent }}>
            CAPÍTULO {ch.index + 1} · ANDARES {ch.floors[0]}–{ch.floors[1]}
          </div>
          <h2 className="truncate font-bold">{reached ? ch.title : '???'}</h2>
          <p className="text-xs text-slate-400">{reached ? ch.intro : 'Avance na Torre para descobrir este capítulo.'}</p>
        </div>
        <div className="shrink-0 text-right font-mono text-xs text-slate-400">
          {found.length}/5
          {manual > 0 && <div className="mt-1 text-violet-300" title={`Manual Tático nível ${manual}`}><Icon name="book" /> Manual {manual}</div>}
        </div>
      </header>

      {reached && (
        <ol className="divide-y divide-ink-800">
          {floors.map((l) => {
            const e = state.codex.entries[l.floor];
            const boss = !!l.reveal;
            return (
              <li key={l.floor} className={`p-3 ${e ? '' : 'opacity-50'}`}>
                <div className="mb-1 flex items-center gap-2">
                  <span className="chip font-mono" style={e ? { color: accent } : undefined}>A{l.floor}</span>
                  <span className="text-sm font-semibold">{e ? l.title : '???'}</span>
                  {boss && <span className="chip border-red-800 text-red-300">{e ? 'Revelação' : 'Chefe'}</span>}
                  {e?.recovered && <span className="chip text-slate-400" title="Andar vencido antes da V2.1">recuperado</span>}
                  {e && !e.recovered && (
                    <button className="ml-auto text-[11px] text-cyan-400 hover:underline" onClick={() => setReplay(l.floor)}>rever cena</button>
                  )}
                </div>
                {e ? (
                  <>
                    <p className="font-mono text-xs leading-relaxed text-cyan-200/90">{l.record}</p>
                    {boss && <p className="mt-1 text-xs text-red-200/80 italic">{l.reveal}</p>}
                    {e.quote && (
                      <p className="mt-1 text-xs text-slate-300">
                        <span className="font-semibold text-slate-200">{e.by}:</span> “{e.quote}”
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500 italic">{boss ? `Derrote ${ch.bossName} para revelar.` : 'Vença este andar para recuperar o fragmento.'}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {replay !== null && state.codex.entries[replay] && (
        <Modal onClose={() => setReplay(null)} className="max-w-2xl">
          <StoryPanel entry={state.codex.entries[replay]} onContinue={() => setReplay(null)} />
        </Modal>
      )}
    </section>
  );
}
