import { useState } from 'react';
import { SESSION_BONUS, sessionLeft } from '../../game/maze';
import { REFLEX_PASS, TRAPS } from '../../game/minigames/reflex';
import { useGame } from '../../store/GameProvider';
import { CraftMinigame } from '../minigames/CraftMinigame';

const pct = (k: number) => `+${Math.round(k * 100)}%`;

/** Labirinto: sessão guiada pelo minigame de reflexo. */
export function MazeSection() {
  const { state, dispatch } = useGame();
  const [playing, setPlaying] = useState(false);
  const left = Math.ceil(sessionLeft(state, Date.now()) / 60_000);
  if (playing) {
    return (
      <CraftMinigame
        title="Sessão no Labirinto"
        game="labirinto"
        onCancel={() => setPlaying(false)}
        onDone={(strikes) => {
          dispatch({ type: 'MAZE_SESSION', strikes });
          setPlaying(false);
        }}
      />
    );
  }
  return (
    <section>
      <h3 className="label mb-1">Sessão guiada</h3>
      <p className="text-xs text-slate-400">Desvie de {REFLEX_PASS} das {TRAPS} armadilhas: {pct(SESSION_BONUS.pass)} de ganho no Labirinto por 1 h no Lobby. Abaixo disso, {pct(SESSION_BONUS.plain)}.</p>
      <button className="btn btn-gold mt-2 min-h-11 w-full text-sm" disabled={left > 0} onClick={() => setPlaying(true)}>
        {left > 0 ? `Sessão ativa: ${pct(state.maze!.bonus)} por mais ${left} min reais` : 'Começar sessão'}
      </button>
    </section>
  );
}
