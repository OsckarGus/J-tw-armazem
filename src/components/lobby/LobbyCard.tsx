import { useState } from 'react';
import { TrialDialog } from './TrialDialog';
import { LOBBY_RANKS, RANK_ORDER } from '../../data/monuments';
import { dayKey } from '../../game/missions';
import { CAPTAIN_WINS, dailyRations } from '../../game/lobby';
import { boatIsIn } from '../../game/merchant';
import { itemCount } from '../../game/inventory';
import { duelsLeft } from '../../game/plaza';
import type { LobbySpot } from './LobbyView';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { Bar } from '../ui/Bar';
import { Icon } from '../ui/Icon';

/** Patente, Fé, Capitão e atalhos da praça. */
export function LobbyCard({ onOpen, onCustomize }: { onOpen: (s: LobbySpot) => void; onCustomize: () => void }) {
  const { state, dispatch } = useGame();
  const { openHero, setTab } = useUI();
  const { rank, rankPoints, faith, captain } = state.lobby;
  const next = RANK_ORDER[RANK_ORDER.indexOf(rank) + 1];
  const cap = state.heroes.find((h) => h.id === captain.heroId);
  const boat = boatIsIn(dayKey());
  const accused = state.heroes.find((h) => h.id === state.lobby.trial?.heroId);
  const [judging, setJudging] = useState(false);
  return (
    <section className="panel space-y-2 p-3">
      {accused && (
        <button className="btn btn-danger min-h-12 w-full justify-start text-left text-sm" onClick={() => setJudging(true)}>
          <Icon name="eye" /> <span>Julgamento: {accused.name} espera o seu veredito</span>
        </button>
      )}
      {judging && accused && <TrialDialog onClose={() => setJudging(false)} />}
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 bg-ink-950 font-mono text-2xl font-bold" style={{ color: LOBBY_RANKS[rank].color, borderColor: LOBBY_RANKS[rank].color }}>{rank}</div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Patente do Lobby</div>
          <Bar value={rankPoints} max={next ? LOBBY_RANKS[next].min : rankPoints} color={LOBBY_RANKS[rank].color} label={next ? `para a Patente ${next}` : 'patente máxima'} />
        </div>
      </div>
      <div title="Sobe com Monumentos, pedidos atendidos e vitórias sem mortes. Cai com mortes e fome."><Bar value={faith} max={100} color="#fde68a" label="Fé no Mestre" /></div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-400"><Icon name="shield" /> Capitão</span>
        {cap ? (
          <button className="truncate text-amber-300 hover:underline" onClick={() => openHero(cap.id)}>
            {cap.name} · {captain.proven ? 'provado' : `em prova ${captain.wins}/${CAPTAIN_WINS}`}
          </button>
        ) : <button className="text-slate-300 hover:underline" onClick={() => setTab('herois')}>Escolher na aba Heróis</button>}
      </div>
      <div className="flex justify-between text-xs text-slate-400"><span><Icon name="ration" /> Racionamento</span><span>{dailyRations(state)} por dia · tem {itemCount(state, 'racao')}</span></div>
      <div className="grid grid-cols-3 gap-1.5">
        <button className="btn min-h-10 px-1 text-xs" onClick={() => onOpen('praca')}><Icon name="sword" /> Praça ({duelsLeft(state)})</button>
        <button className="btn min-h-10 px-1 text-xs" onClick={() => onOpen('fada')}><Icon name="star" color="#6ee7b7" /> Isel</button>
        <button className="btn min-h-10 px-1 text-xs" onClick={() => onOpen('barco')}><Icon name="crate" /> Mercador{!boat && <span className="sr-only"> (fora)</span>}</button>
      </div>
      <button className="btn min-h-10 w-full text-sm" onClick={onCustomize}><Icon name="house" /> Personalizar Lobby</button>
      <button className="min-h-10 w-full text-xs text-slate-400 hover:text-slate-200" disabled={state.tutorial.active} onClick={() => dispatch({ type: 'TUTORIAL', step: 'replay' })}>Rever Tutorial</button>
    </section>
  );
}
