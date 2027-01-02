import { effectiveStats, statCeiling } from '../../game/heroes';
import { techniqueInfo, unarmedInfo } from '../../game/technique';
import type { Hero, Stats } from '../../types';
import { Bar } from '../ui/Bar';

/** Nomes do Sistema: o motor continua com HP, ATQ, DEF, AGI e INT. */
const OFFICIAL: [string, string, (s: Stats) => number][] = [
  ['Força', '#fca5a5', (s) => s.atk],
  ['Inteligência', '#c4b5fd', (s) => s.int],
  ['Vitalidade', '#86efac', (s) => s.hp / 10],
  ['Agilidade', '#7dd3fc', (s) => s.agi],
];

/** Atributos oficiais (atual/projetado no teto) e a técnica da classe. */
export function StatsPanel({ hero }: { hero: Hero }) {
  const now = effectiveStats(hero);
  const top = statCeiling(hero);
  const tech = techniqueInfo(hero);
  const fists = unarmedInfo(hero);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" title="Atual / no teto de nível, com o treino e o equipamento de hoje">
        {OFFICIAL.map(([name, color, of]) => (
          <div key={name} className="border border-slate-600/50 bg-ink-900 px-2 py-1.5 text-center">
            <div className="text-[11px]" style={{ color }}>{name}</div>
            <div className="font-mono text-slate-100">{Math.floor(of(now))}<span className="text-xs text-slate-500">/{Math.floor(of(top))}</span></div>
          </div>
        ))}
      </div>
      <p className="text-center font-mono text-[11px] text-slate-400">HP {Math.floor(now.hp)} · DEF {Math.floor(now.def)}</p>
      <div title={`Cresce com o Centro de Treino e o Labirinto${hero.heroClass === 'mago' ? ' e, para Magos, com a Biblioteca' : ''}. Cada nível dá +1% de ${tech.stat}.`}>
        <Bar
          label={<>{tech.label}{tech.bonus > 0 && <span className="text-emerald-300"> +{Math.round(tech.bonus * 100)}% {tech.stat}</span>}{tech.need === null && ' · no máximo'}</>} showText={tech.need !== null}
          value={tech.need ? Math.floor(tech.done / 60) : 1} max={tech.need ? Math.max(1, Math.ceil(tech.need / 60)) : 1} color="#e2e8f0"
        />
      </div>
      <div title="ATQ de quem luta sem arma. Sobe no Labirinto de Armadilhas e ajuda a arrancar a arma de goblins e esqueletos.">
        <Bar label={<>{fists.label} <span className="text-slate-400">· {Math.round(fists.mult * 100)}% do ATQ</span>{fists.need === null && ' · no máximo'}</>} showText={fists.need !== null} value={fists.need ? Math.floor(fists.done / 60) : 1} max={fists.need ? Math.max(1, Math.ceil(fists.need / 60)) : 1} color="#fdba74" />
      </div>
    </div>
  );
}
