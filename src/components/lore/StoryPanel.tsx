import { Icon } from '../ui/Icon';
import type { CodexEntry } from '../../types';
import type { BossKind } from '../../data/monsters';
import { ALL_CHAPTERS, ALL_CONNECTIONS, chapterIndexOf, loreFor } from '../../game/towerLore';
import { BIOMES } from '../../render/biomes';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { BossPortrait } from './BossPortrait';
import { useTyped } from './useTyped';

/** Painel narrativo estilo manhwa exibido na primeira vitória de um andar (1–25). */
export function StoryPanel({ entry, onContinue }: { entry: CodexEntry; onContinue: () => void }) {
  const { state } = useGame();
  const lore = loreFor(entry.floor)!;
  const ch = ALL_CHAPTERS[chapterIndexOf(entry.floor)];
  const accent = BIOMES[ch.biome].accent;
  const hero = state.heroes.find((h) => h.id === entry.heroId) ?? state.memorial.find((m) => m.heroId === entry.heroId);
  const record = useTyped(lore.record);
  const reveal = useTyped(lore.reveal ?? '', 2, !!lore.reveal && record.done);
  const unlocked = ALL_CONNECTIONS.filter((c) => c.unlockAt === entry.floor);
  const finished = record.done && (!lore.reveal || reveal.done);

  return (
    <div className="p-4 sm:p-5" onClick={() => (record.done ? reveal.finish() : record.finish())}>
      <div className="mb-3 flex items-baseline justify-between gap-2 border-b pb-2" style={{ borderColor: accent + '55' }}>
        <div>
          <div className="font-mono text-[11px] tracking-widest" style={{ color: accent }}>
            CAPÍTULO {ch.index + 1} · {ch.title.toUpperCase()}
          </div>
          <h2 className="text-xl font-bold">Andar {entry.floor}: {lore.title}</h2>
        </div>
        <span className="chip shrink-0" style={{ color: accent }}>{lore.reveal ? 'Revelação' : 'Fragmento'}</span>
      </div>

      {/* Registro do Jarvis */}
      <div className="mb-3 rounded-lg border border-cyan-900/60 bg-ink-950 p-3 font-mono text-[13px] leading-relaxed text-cyan-200">
        <div className="mb-1 text-[11px] text-cyan-600">JARVIS://registro/andar-{entry.floor}</div>
        <span className={record.done ? '' : 'caret'}>{record.shown}</span>
      </div>

      {/* Cena de revelação do chefe */}
      {lore.reveal && record.done && (
        <div className="mb-3 flex gap-3 rounded-lg border border-red-900/50 bg-gradient-to-r from-red-950/40 to-transparent p-3">
          <div className="hidden shrink-0 items-center sm:flex">
            <BossPortrait kind={ch.boss as BossKind} chapter={ch.index} scale={2} defeated />
          </div>
          <p className="text-sm leading-relaxed text-red-100/90 italic">
            <span className={reveal.done ? '' : 'caret'}>{reveal.shown}</span>
          </p>
        </div>
      )}

      {/* Fala do herói */}
      {record.done && entry.quote && hero && (
        <div className="pop-in flex items-end gap-3">
          <div className="shrink-0 rounded-lg border border-ink-600 bg-[radial-gradient(circle_at_50%_70%,#1d2536,#07090f)] p-1">
            <HeroAvatar appearance={hero.appearance} heroClass={hero.heroClass} scale={2} animated />
          </div>
          <div className="relative mb-3 flex-1 rounded-2xl rounded-bl-none border-2 border-slate-200 bg-slate-50 px-3 py-2 text-slate-900">
            <div className="text-[11px] font-semibold text-slate-500">
              {entry.by} <span className="font-normal italic">({entry.tone})</span>
              {entry.veteran && <span className="ml-1 rounded bg-amber-200 px-1 text-[10px] text-amber-900">veterano</span>}
            </div>
            <p className="text-sm font-medium">“{entry.quote}”</p>
          </div>
        </div>
      )}

      {finished && unlocked.length > 0 && (
        <div className="pop-in mt-3 rounded-lg border border-amber-500/50 bg-amber-950/30 p-3 text-sm">
          {unlocked.map((c) => (
            <div key={c.id}>
              <div className="font-semibold text-amber-300"><Icon name="diamond" /> Conexão desvendada: {c.title}</div>
              <p className="text-amber-100/80">{c.text}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button
          className="btn btn-primary"
          onClick={(e) => {
            e.stopPropagation();
            if (finished) onContinue();
            else {
              record.finish();
              reveal.finish();
            }
          }}
        >
          {finished ? 'Continuar' : 'Pular texto'} <Icon name={finished ? 'play' : 'next'} size={10} />
        </button>
      </div>
    </div>
  );
}
