import { SQUAD_INFO, SQUAD_NUMBERS, squadIds } from '../../game/squads';
import { useGame } from '../../store/GameProvider';

/** Botões "1º, 2º, 3º": escolhem de uma vez quem do esquadrão está disponível. */
export function SquadButtons({ can, onPick, max = 5 }: { can: (heroId: string) => boolean; onPick: (ids: string[]) => void; max?: number }) {
  const { state } = useGame();
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label="Escolher um esquadrão inteiro">
      <span className="text-xs text-slate-400">Esquadrão</span>
      {SQUAD_NUMBERS.map((n) => {
        const ids = squadIds(state, n);
        const ready = ids.filter(can).slice(0, max);
        return (
          <button key={n} className="btn min-h-10 min-w-10 px-2 text-sm" style={{ color: SQUAD_INFO[n].color }} disabled={!ready.length} aria-label={SQUAD_INFO[n].name}
            title={ids.length ? `${SQUAD_INFO[n].name}: ${ready.length} de ${ids.length} disponíveis` : `${SQUAD_INFO[n].name} vazio: monte na aba Heróis`} onClick={() => onPick(ready)}>{n}º</button>
        );
      })}
    </div>
  );
}
