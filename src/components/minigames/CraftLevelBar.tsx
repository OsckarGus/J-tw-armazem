import { craftBonus, craftProgress, marginAt } from '../../game/craft';
import { useGame } from '../../store/GameProvider';
import { Bar } from '../ui/Bar';

/** "Proficiência de Ofício Nv.X", no topo dos minigames e na aba Mestre. */
export function CraftLevelBar({ details = false, className = '' }: { details?: boolean; className?: string }) {
  const { state } = useGame();
  const { level, xp, need } = craftProgress(state.craft?.xp ?? 0);
  const margin = marginAt(level);
  return (
    <div className={className}>
      <Bar label={`Proficiência de Ofício Nv.${level}${need === null ? ' (máximo)' : ''}`} value={need === null ? 1 : xp} max={need ?? 1} showText={need !== null} color="#fb923c" />
      {details && (
        <p className="mt-1 text-xs text-slate-400">
          Sobe só quando você joga os minigames de ofício. Suas peças saem com +{craftBonus(state)}% nos atributos.{' '}
          {margin === 2 ? 'Um erro é perdoado e um acerto vira perfeito.' : margin === 1 ? 'Um erro por peça é perdoado. No Nv.8, um acerto vira perfeito.' : 'No Nv.4, um erro por peça é perdoado.'}
        </p>
      )}
    </div>
  );
}
