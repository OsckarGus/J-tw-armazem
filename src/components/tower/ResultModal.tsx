import { nounFor, sexOf } from '../../game/sex';
import { FLANK_INFO } from '../../game/flank';
import { loreFor } from '../../game/towerLore';
import { BETS } from '../../data/bets';
import { intelText } from '../../game/tactics/investigation';
import { StarCount } from '../ui/IconText';
import { useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { StoryPanel } from '../lore/StoryPanel';
import { useUI } from '../../store/UIContext';
import { BUILDING_INFO } from '../../game/simulation';
import { Modal } from '../ui/Modal';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { RitualCanvas } from '../chambers/RitualCanvas';
import { Icon } from '../ui/Icon';
import { gearOf } from '../../render/heroSprite';
import { dungeonName } from '../../data/dungeons';
import { bagEntries } from '../../game/inventory';
import { ItemChips } from '../inventory/ItemChips';

const TITLE = {
  victory: { text: 'Vitória', color: 'text-amber-300', icon: 'crown' },
  defeat: { text: 'Derrota', color: 'text-red-400', icon: 'cross' },
  fled: { text: 'Recuo', color: 'text-slate-300', icon: 'back' },
} as const;

export function ResultModal() {
  const { state, dispatch } = useGame();
  const { setTab, openHero } = useUI();
  const r = state.lastResult!;
  const t = TITLE[r.outcome];
  const byId = new Map(state.heroes.map((h) => [h.id, h]));
  const close = () => dispatch({ type: 'CLEAR_RESULT' });
  // Primeira vitória num andar com história: mostra a pista antes das recompensas.
  const entry = r.firstClear ? state.codex.entries[r.floor] : undefined;
  // Prova vencida: o ritual da estrela nova vem antes do resumo
  const risen = r.trial && r.outcome === 'victory' && !r.auto ? byId.get(r.trial.heroId) : undefined;
  const [ritual, setRitual] = useState(!!risen);
  const [story, setStory] = useState(!!entry && entry.at === r.at && !!loreFor(r.floor));

  if (ritual && risen) {
    return (
      <Modal locked className="max-w-2xl">
        <div className="p-3">
          <RitualCanvas main={risen} fodder={[]} color="#f59e0b" onDone={() => setRitual(false)} />
          <p className="mt-2 text-center font-mono text-xs text-amber-200">As Pedras se desfazem em luz…</p>
        </div>
      </Modal>
    );
  }

  if (story && entry) {
    return (
      <Modal className="max-w-2xl" locked>
        <StoryPanel entry={entry} onContinue={() => setStory(false)} />
      </Modal>
    );
  }

  return (
    <Modal onClose={close} className="max-w-lg">
      <div className="p-5 text-center">
        <div className="font-mono text-xs tracking-widest text-slate-500">{r.redPortal ? <span className="text-red-400">PORTAL VERMELHO</span> : r.dungeon ? 'MASMORRA DIÁRIA' : r.trial ? 'PROVA DE PROMOÇÃO' : `ANDAR ${r.floor}`}</div>
        {r.dungeon && <div className="text-sm text-slate-300">{dungeonName(r.dungeon)}</div>}
        <h2 className={`text-3xl font-bold ${t.color}`}><Icon name={t.icon} size={24} /> {t.text}</h2>
        {r.auto && <p className="mt-1 text-xs text-amber-300">A batalha foi decidida enquanto o app estava fechado.</p>}

        {r.trial && (
          <p className="mt-2 text-sm text-slate-300">
            {r.outcome === 'victory' ? <span className="text-amber-200">Ascendeu para <StarCount n={r.trial.toRarity} /> e recuperou uma memória do mundo natal.</span>
              : r.outcome === 'fled' ? 'O herói vive, mas as Pedras e o Ouro se foram.' : 'A Torre cobrou o preço da ambição.'}
          </p>
        )}

        {(r.rewards.gold > 0 || r.rewards.xp > 0 || bagEntries(r.rewards.items).length > 0) && (
          <div className="mt-4 flex flex-wrap justify-center gap-2 font-mono text-sm">
            {r.rewards.gold > 0 && <span className="chip py-1 text-amber-300"><Icon name="gold" /> +{r.rewards.gold}</span>}
            {r.rewards.xp > 0 && <span className="chip py-1 text-cyan-300">XP +{r.rewards.xp} cada</span>}
            <ItemChips bag={r.rewards.items} prefix="+" names />
          </div>
        )}
        {r.intel && <p className="mt-1 text-sm text-indigo-200">Ninguém viu o grupo. Dossiê {r.intel}: {intelText(r.intel)}.</p>}
        {r.bet && <p className="mt-1 text-sm text-emerald-200">Aposta dos Administradores: {BETS[r.bet].name}. {r.outcome === 'victory' ? 'O prêmio já está somado.' : 'Desta vez, a mesa ganhou.'}</p>}
        {r.flank && <p className={`mt-1 text-sm ${r.flank.won ? 'text-sky-200' : 'text-red-300'}`}>{FLANK_INFO[r.flank.kind].name}: {r.flank.won ? 'o 2º grupo venceu a frente dele.' : 'o 2º grupo perdeu a frente dele.'}</p>}
        {!!r.notes?.length && <ul className="mt-3 space-y-1 border-y border-ink-700 py-2 text-sm text-slate-300">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        {r.firstClear && <p className="mt-2 text-sm text-emerald-300">Primeira conquista! Andar {r.floor + 1} desbloqueado.</p>}
        {r.upgraded && <p className="text-sm text-amber-200">{BUILDING_INFO[r.upgraded].name} subiu para o nível {state.island.buildings[r.upgraded]}.</p>}

        {r.deadIds.length > 0 && (
          <div className="mt-4">
            <div className="label mb-2 text-red-400">Caídos</div>
            <div className="flex flex-wrap justify-center gap-3">
              {r.deadIds.map((id) => {
                const h = byId.get(id);
                return h ? (
                  <button key={id} onClick={() => openHero(id)} className="flex flex-col items-center">
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} scale={2} gray />
                    <span className="text-xs text-red-300"><Icon name="cross" size={10} /> {h.name}</span>
                  </button>
                ) : null;
              })}
            </div>
          </div>
        )}
        {(r.exhaustedIds?.length ?? 0) > 0 && (
          <p className="mt-3 text-sm text-amber-200">{r.exhaustedIds!.map((id) => byId.get(id)?.name).filter(Boolean).join(', ')} {r.exhaustedIds!.length > 1 ? `voltaram ${nounFor(r.exhaustedIds!.every((id) => sexOf(id) === 'feminino') ? 'feminino' : 'masculino', 'exaustos')}` : `voltou ${nounFor(sexOf(r.exhaustedIds![0]), 'exausto')}`}, {r.redPortal ? 'com Ferida Grave: 24 h fora de combate e Sanidade abalada.' : 'sem energia.'} {r.guided ? 'Nesta primeira subida a Isel tira quem cai. Na próxima, a morte é permanente.' : 'Ninguém morre nas Masmorras.'}</p>
        )}
        {(r.relicIds?.length ?? 0) > 0 && (
          <p className="mt-2 text-xs text-zinc-300"><Icon name="cross" size={10} /> {r.relicIds.length === 1 ? 'Uma Relíquia do Caído foi guardada' : `${r.relicIds.length} Relíquias foram guardadas`} no Memorial. Equipe num sobrevivente pela ficha.</p>
        )}
        {r.survivorIds.length > 0 && (
          <div className="mt-4">
            <div className="label mb-2">{r.dungeon ? 'De pé' : 'Sobreviventes'}</div>
            <div className="flex flex-wrap justify-center gap-3">
              {r.survivorIds.map((id) => {
                const h = byId.get(id);
                return h ? (
                  <button key={id} onClick={() => openHero(id)} className="flex flex-col items-center">
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} scale={2} />
                    <span className="text-xs">{h.name} <span className="text-slate-500">Nv.{h.level}</span></span>
                  </button>
                ) : null;
              })}
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-center gap-2">
          {r.deadIds.length > 0 && (
            <button className="btn" onClick={() => { close(); setTab('memorial'); }}><Icon name="cross" size={11} /> Memorial</button>
          )}
          {entry && (
            <button className="btn" onClick={() => { close(); setTab('codice'); }}>Abrir Códice</button>
          )}
          <button className="btn btn-primary" onClick={() => { close(); setTab('lobby'); }}>Voltar ao Lobby</button>
        </div>
      </div>
    </Modal>
  );
}
