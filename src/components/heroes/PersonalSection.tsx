import type { Hero } from '../../types';
import { RANK_COLOR } from '../../data/personalSkills';
import { personalProgress, personalSkill } from '../../game/personalSkill';

const HELP = 'Uma marca por provação, e só para quem volta vivo: vencer depois de ficar abaixo de 10% da vida, vencer chefe no Inferno ou Portal Vermelho, passar na Prova de Promoção, voltar de uma Fenda, investigar sem ser visto ou vencer a segunda frente de uma Operação Dividida.';

/** Habilidade Pessoal: rank em destaque e as marcas até o próximo. */
export function PersonalSection({ hero }: { hero: Hero }) {
  const skill = personalSkill(hero);
  const p = personalProgress(hero);
  const color = RANK_COLOR[p.rank];
  return (
    <section>
      <div className="label mb-1">Habilidade Pessoal</div>
      <div className="flex items-center gap-3 rounded-lg border bg-ink-900 px-3 py-2" style={{ borderColor: color + '66' }} title={HELP}>
        <span className={`w-9 shrink-0 text-center font-mono text-2xl font-bold ${p.rank === 'EX' ? 'prism-text' : ''}`} style={{ color }} aria-label={`Rank ${p.rank}`}>{p.rank}</span>
        <div className="min-w-0 flex-1 text-xs">
          <div className="text-sm font-semibold" style={{ color }}>{skill.name}</div>
          <div className="text-slate-400">{skill.desc}.{p.rank === 'F' && ' No rank F ainda não faz efeito.'}</div>
          {p.need !== null && (
            <div className="mt-1 flex items-center gap-1" aria-label={`${p.marks} de ${p.need} marcas de provação`}>
              {Array.from({ length: p.need }, (_, i) => <span key={i} className="h-2 w-2 rotate-45 border" style={{ borderColor: color, background: i < p.marks ? color : 'transparent' }} />)}
              <span className="ml-1.5 text-slate-400">{p.locked ? 'EX só para Despertos' : `para o rank ${p.next}`}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
