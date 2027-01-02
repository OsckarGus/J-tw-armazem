import { dayKey } from '../../game/missions';
import { clockHour, dayPhase, type DayPhase } from '../../render/island/nature';
import { WEATHER_INFO, weatherFor, type Weather } from '../../render/weather';
import { Icon, type IconName } from '../ui/Icon';

const ICON: Record<Weather, IconName> = { limpo: 'sun', chuva: 'rain', vento: 'wind', neblina: 'fog' };
const PHASE: Record<DayPhase, string> = { aurora: 'Aurora', dia: 'Dia', entardecer: 'Entardecer', noite: 'Noite' };

/** Clima e fase do dia no topo do Lobby. */
export function WeatherChip() {
  const w = weatherFor(dayKey());
  const { phase } = dayPhase(clockHour());
  const night = phase === 'noite';
  return (
    <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-300">
      <span className="chip py-1"><Icon name={w === 'limpo' && night ? 'moon' : ICON[w]} color={w === 'limpo' ? '#fde047' : '#93c5fd'} /> {WEATHER_INFO[w].name}</span>
      <span className="chip py-1 text-slate-400">{PHASE[phase]}</span>
    </div>
  );
}
