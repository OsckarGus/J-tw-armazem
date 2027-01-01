import type { Hero } from '../../types';
import { SANITY, sanityMax, sanityState } from '../../game/sanity';
import { Bar } from '../ui/Bar';

const LOOK = { estavel: { name: 'estável', color: '#a78bfa' }, abalado: { name: 'abalado', color: '#e879f9' }, panico: { name: 'em pânico', color: '#f43f5e' } };
const HELP = `Sobe: descanso sem tarefa (+${SANITY.restPerHour} por hora no Lobby), Chuva Revigorante (+${SANITY.rainOfRevive}), Banquete (+${SANITY.banquet}) e Elixir (+${SANITY.elixir}).\n`
  + `Desce: ver um aliado morrer (${SANITY.allyDeath}), perder um Parceiro (${SANITY.partnerDeath}), ser o principal na Síntese (${SANITY.synthesisMain}) faltar Ração (${SANITY.missingRation}) e encarar um Administrador do Andar 51 em diante (${SANITY.bossDread}).\n`
  + 'Abaixo de 25, pode hesitar no combate. Em 0, a mente cede.';

/** Barra de Sanidade e as marcas que as crises deixaram. */
export function SanityBar({ hero }: { hero: Hero }) {
  const look = LOOK[sanityState(hero)];
  const marks = hero.marks.flatMap((m) => (m.kind === 'trauma' ? ['Trauma: −10% ATQ'] : m.kind === 'ferida' ? [`Ferida Grave: fora de combate até ${new Date(m.until).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`] : m.kind === 'panico' ? ['Em choque: recua na próxima batalha'] : m.kind === 'despertar' ? ['Despertar: +10% nos atributos base'] : []));
  return (
    <div title={HELP}>
      <Bar label={`Sanidade (${look.name})`} value={hero.sanity} max={sanityMax(hero)} color={look.color} />
      {marks.map((m) => <div key={m} className="text-[11px] text-fuchsia-300">{m}</div>)}
    </div>
  );
}
