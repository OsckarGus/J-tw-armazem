import { lobbyText } from '../../data/place';
import { IconText } from '../ui/IconText';
import type { FeatKind, Hero } from '../../types';
import { SCAR_NAME } from '../../game/feats';
import { Icon, type IconName } from '../ui/Icon';

const LOOK: Record<FeatKind, { icon: IconName; color: string }> = {
  invocado: { icon: 'star', color: '#c4b5fd' },
  andar: { icon: 'tower', color: '#67e8f9' },
  chefe: { icon: 'skull', color: '#f87171' },
  pessoal: { icon: 'up', color: '#fbbf24' },
  quase_morte: { icon: 'heart', color: '#fb923c' },
  promovido: { icon: 'star', color: '#fde047' },
  lendaria: { icon: 'sword', color: '#fbbf24' },
  parceiro: { icon: 'heart', color: '#f472b6' },
  luto: { icon: 'grave', color: '#94a3b8' },
  operacao: { icon: 'boot', color: '#4ade80' },
  masmorra: { icon: 'pick', color: '#fbbf24' },
  memoria: { icon: 'moon', color: '#a5b4fc' },
  passiva: { icon: 'bolt', color: '#fde047' },
  desperto: { icon: 'crown', color: '#fde047' },
  despertar: { icon: 'fire', color: '#f0abfc' },
  patente: { icon: 'shield', color: '#fbbf24' },
  arma_evoluiu: { icon: 'sword', color: '#f0abfc' },
  quebra_limite: { icon: 'bolt', color: '#fbbf24' },
  fenda: { icon: 'shield', color: '#a78bfa' },
};

export function ScarList({ hero }: { hero: Hero }) {
  if (!hero.scars.length) return null;
  return (
    <section>
      <div className="label mb-1">Cicatrizes</div>
      <ul className="space-y-0.5 text-xs text-slate-300">
        {hero.scars.map((s) => <li key={s.id}><span className="text-orange-300">{SCAR_NAME[s.kind]}</span>: {s.from}</li>)}
      </ul>
    </section>
  );
}

/** Feitos do herói, do mais recente ao mais antigo. */
export function FeatsTimeline({ hero }: { hero: Hero }) {
  if (!hero.feats.length) return null;
  return (
    <section>
      <div className="label mb-1">Linha do tempo</div>
      <ol className="max-h-72 overflow-y-auto pr-1" tabIndex={0} aria-label={`Feitos de ${hero.name}`}>
        {[...hero.feats].reverse().map((f, i, all) => (
          <li key={i} className="relative flex gap-2.5 pb-2 text-xs">
            {i < all.length - 1 && <span className="absolute top-5 bottom-0 left-[9px] w-px bg-ink-600" />}
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink-600 bg-ink-950"><Icon name={LOOK[f.kind].icon} size={10} color={LOOK[f.kind].color} /></span>
            <span className="min-w-0 pt-0.5 text-slate-300">
              <time className="mr-1.5 font-mono text-[11px] text-slate-500">{new Date(f.at).toLocaleDateString('pt-BR')}</time>
              <IconText>{lobbyText(f.text)}</IconText>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
