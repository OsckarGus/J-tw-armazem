import { classOf } from '../../game/sex';
import { GemCures } from './GemCures';
import { PersonalSection } from './PersonalSection';
import { RivalsSection } from './RivalsSection';
import { perceptionOf } from '../../game/perception';
import { IconText, StarCount } from '../ui/IconText';
import { useState } from 'react';
import { PromotionChamber } from '../chambers/PromotionChamber';
import { promoteLabel, readyToPromote } from '../../game/promotion';
import { useGame } from '../../store/GameProvider';
import { CLASS_INFO, RARITY_INFO, TRAITS } from '../../data/heroData';
import { SKILLS } from '../../data/skills';
import { heroLevelCap, summonQuote, heroStatus, isSealed, heroXpToNext, nextSpell } from '../../game/heroes';
import { LOYALTY, loyaltyOf } from '../../game/loyalty';
import { awayReason, heldReason } from '../../game/availability';
import { Modal } from '../ui/Modal';
import { Bar } from '../ui/Bar';
import { Stars } from '../ui/Stars';
import { FeatsTimeline, ScarList } from './FeatsTimeline';
import { HomeWorldSection } from './HomeWorldSection';
import { PotentialBadge } from './PotentialBadge';
import { SanityBar } from './SanityBar';
import { CAPTAIN_WINS } from '../../game/lobby';
import { elixirError } from '../../game/sanity';
import { HERO_TITLES, heroTitle, heroTitles } from '../../data/titles';
import { TitlePicker } from '../ui/TitlePicker';
import { HeroBody } from './HeroBody';
import { HeroPortrait } from './HeroPortrait';
import { TaskButtons } from './TaskButtons';
import { EquipmentSection } from './EquipmentSection';
import { BondsSection } from './BondsSection';
import { StatsPanel } from './StatsPanel';
import { Icon, CLASS_ICON } from '../ui/Icon';
import { itemCount } from '../../game/inventory';
import { ItemIcon } from '../inventory/ItemChips';

const LOYALTY_HELP = `Sobe: pedido atendido (+${LOYALTY.request}), dia com Ração (+${LOYALTY.meal}), sobreviver a uma vitória na Torre (+${LOYALTY.win}) e descanso na Mansão (+${LOYALTY.mansionPerHour} por hora no Lobby).\nDesce: dia com fome (${LOYALTY.hungry}), pedido esquecido (${LOYALTY.forgotten}) e injustiça no tribunal.\nAbaixo de 25, pode trair. Com 80, pode viver a História Pessoal.`;

export function HeroCard({ heroId, onClose }: { heroId: string; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const hero = state.heroes.find((h) => h.id === heroId);
  const [promoting, setPromoting] = useState(false);
  if (!hero) return null;
  if (promoting) return <PromotionChamber heroId={hero.id} onClose={() => setPromoting(false)} />;

  const r = RARITY_INFO[hero.rarity];
  const cls = CLASS_INFO[hero.heroClass];
  const away = awayReason(state, hero.id);
  const held = hero.alive ? heldReason(state, hero) : null;
  const spell = nextSpell(hero);
  const sealed = isSealed(hero);
  const captain = state.lobby.captain.heroId === hero.id;
  const memorial = state.memorial.find((m) => m.heroId === hero.id);

  return (
    <Modal onClose={onClose} className="max-w-3xl">
      <div className="relative" style={{ ['--glow' as string]: r.color }}>
        <div className="flex items-center justify-between border-b border-ink-700 bg-gradient-to-r from-ink-800 to-transparent px-4 py-2 font-mono text-[11px] tracking-widest" style={{ color: r.color }}>
          <span><Icon name="diamond" /> STATUS DO PERSONAGEM</span>
          <button onClick={onClose} className="text-lg leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="grid gap-4 p-4 md:grid-cols-[230px_1fr] md:grid-rows-[auto_1fr]">
          {/* Coluna do retrato */}
          <div className="flex flex-col items-center">
            <div
              className={`relative w-full rounded-xl border-2 bg-[radial-gradient(circle_at_50%_60%,#1d2536,#07090f)] p-2 ${hero.alive && hero.rarity >= 7 ? 'prism-border' : hero.alive && hero.rarity >= 4 ? 'glow-pulse' : ''}`}
              style={{ borderColor: hero.alive ? r.color : '#3f3f46' }}
            >
              <HeroBody hero={hero} />
              <div className="pointer-events-none absolute top-3 right-3 w-[68px] overflow-hidden rounded-full border-2 bg-ink-950" style={{ borderColor: r.color }}>
                <HeroPortrait hero={hero} />
              </div>
              <div className="absolute top-3 left-3 chip bg-ink-950/80" style={{ color: r.color }}>{r.label}</div>
              {!hero.alive && <div className="absolute inset-x-0 bottom-3 text-center font-mono text-sm font-bold tracking-[0.3em] text-red-400"><Icon name="cross" /> MORTO</div>}
            </div>
            <h2 className="mt-2 text-center text-xl font-bold">{hero.name}</h2>
            {heroTitle(hero) && <div className="text-xs font-semibold text-amber-300">{heroTitle(hero)!.name}</div>}
            <p className="my-1 text-center text-xs text-slate-400 italic">“{summonQuote(hero)}”</p>
            <div className="flex items-center gap-2"><Stars rarity={hero.rarity} size={16} className="justify-center" /><PotentialBadge hero={hero} long /></div>
            <div className="mt-1 flex flex-wrap justify-center gap-1.5 text-xs">
              {held && <span className="chip text-red-300">{held}</span>}
              {hero.awakened && <span className="chip text-amber-200" title="Despertar Definitivo: teto 100 e +10% em todos os atributos"><Icon name="crown" /> Desperto</span>}
              {captain && <span className="chip text-amber-300" title={state.lobby.captain.proven ? 'Capitão provado' : `Capitão em prova: ${state.lobby.captain.wins}/${CAPTAIN_WINS} vitórias`}><Icon name="shield" /> Capitão</span>}
              <span className="chip"><Icon name={CLASS_ICON[hero.heroClass]} /> {classOf(hero)}</span>
              <span className={`chip ${hero.alive ? 'text-emerald-300' : 'text-red-300'}`}>{heroStatus(hero, away)}</span>
            </div>
          </div>

          {/* Coluna de dados */}
          <div className="space-y-3 md:col-start-2 md:row-span-2 md:row-start-1">
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <Bar label={<>{sealed && <Icon name="lock" size={10} color="#fbbf24" />} Nível {hero.level}/{hero.levelCap}</>} value={hero.level >= hero.levelCap ? heroXpToNext(hero.level) : hero.xp} max={heroXpToNext(hero.level)} color={hero.level >= hero.levelCap ? '#f59e0b' : '#22d3ee'} />
                {hero.alive && sealed && <p className="mt-0.5 text-[11px] font-semibold text-amber-300">Teto 80: conclua a História Pessoal</p>}
                {hero.alive && !sealed && hero.levelCap !== heroLevelCap(hero) && <p className="mt-0.5 text-[11px] text-amber-200">{promoteLabel(hero)}</p>}
              </div>
              <Bar label="Energia" value={hero.energy} max={100} color="#facc15" />
              <Bar label="Saciedade" value={hero.satiety} max={100} color="#fb923c" />
              <SanityBar hero={hero} />
              <div title={LOYALTY_HELP}><Bar label="Lealdade" value={loyaltyOf(hero)} max={100} color="#f472b6" /></div>
            </div>

            <StatsPanel hero={hero} />

            <p className="flex items-center gap-1.5 text-xs text-slate-300" title="Acha pistas e desarma armadilhas nas Investigações. Sobe com o nível e no Labirinto."><Icon name="eye" className="text-teal-300" /> Percepção <span className="font-mono text-slate-100">{Math.floor(perceptionOf(hero))}</span></p>

            <PersonalSection hero={hero} />

            <section>
              <div className="label mb-1">Traços</div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {hero.traits.map((t) => (
                  <div key={t} className={`rounded-lg border px-2 py-1.5 text-xs ${TRAITS[t].good ? 'border-emerald-700/50 bg-emerald-950/30' : 'border-rose-700/50 bg-rose-950/30'}`}>
                    <div className={`font-semibold ${TRAITS[t].good ? 'text-emerald-300' : 'text-rose-300'}`}>{TRAITS[t].name}</div>
                    <div className="text-slate-400">{TRAITS[t].desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="label mb-1">Habilidades</div>
              <div className="flex flex-wrap gap-1.5">
                {hero.skills.map((s) => (
                  <span key={s} className="chip py-1" style={{ color: SKILLS[s]?.color }} title={SKILLS[s]?.desc}>
                    <Icon name={SKILLS[s]?.study !== undefined ? 'spark' : 'diamond'} size={9} /> {SKILLS[s]?.name ?? s}
                  </span>
                ))}
              </div>
              {hero.alive && spell && (
                <Bar className="mt-1.5" label={`Próxima magia: ${spell.name}`} value={hero.studyPoints} max={spell.study ?? 1} color="#818cf8" />
              )}
              {hero.alive && hero.level < 5 && (
                <p className="mt-1 text-[11px] text-slate-500">Nível 5: {SKILLS[cls.lv5Skill].name}</p>
              )}
            </section>

            <section className="grid gap-2 sm:grid-cols-2">
              <EquipmentSection hero={hero} editable={hero.alive && !away} />
              <div>
                <div className="label mb-1">Andares sobrevividos</div>
                {hero.floorsSurvived.length === 0 ? (
                  <p className="text-xs text-slate-500">Ainda não entrou na Torre.</p>
                ) : (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {hero.floorsSurvived.map((f, i) => (
                      <span key={i} className={`chip ${f.victory ? 'text-emerald-300' : 'text-amber-300'}`} title={new Date(f.at).toLocaleString('pt-BR')}>
                        <Icon name={f.victory ? 'rook' : 'back'} size={10} /> {f.floor}
                      </span>
                    ))}
                  </div>
                )}
                {memorial && <p className="mt-1 text-xs text-red-300">Caiu <IconText>{memorial.place ? `em ${memorial.place}` : `no Andar ${memorial.floor}`}</IconText> em {new Date(memorial.diedAt).toLocaleDateString('pt-BR')}.</p>}
              </div>
            </section>

            {hero.alive && (
              <details className="rounded-lg border border-ink-700 p-2" open={!!hero.titles?.unlocked.length}>
                <summary className="label cursor-pointer">Títulos ({hero.titles?.unlocked.length ?? 0}/{Object.keys(HERO_TITLES).length})</summary>
                <div className="mt-2"><TitlePicker titles={heroTitles(hero)} book={hero.titles} disabled={!!away} onEquip={(id) => dispatch({ type: 'HERO_TITLE', heroId: hero.id, id })} /></div>
              </details>
            )}

            <BondsSection hero={hero} />
            {hero.alive && <RivalsSection hero={hero} />}

            {hero.alive && !away && (
              <section className="space-y-2 border-t border-ink-700 pt-3">
                {readyToPromote(hero) && (
                  <button className="btn btn-gold min-h-10 w-full text-sm" onClick={() => setPromoting(true)}><Icon name="star" /> Promover para <StarCount n={hero.rarity + 1} /></button>
                )}
                <button
                  className="btn min-h-10 w-full text-xs"
                  disabled={!!state.expedition}
                  title={`No grupo da Torre, o Capitão dá +5% de ATQ e DEF a todos. Heróis de 4 estrelas ou mais podem desobedecer a um Capitão de 1 ou 2 estrelas até ele vencer ${CAPTAIN_WINS} vezes.`}
                  onClick={() => dispatch({ type: 'SET_CAPTAIN', heroId: captain ? null : hero.id })}
                >
                  <Icon name="shield" /> {captain ? 'Dispensar do posto de Capitão' : 'Nomear Capitão de Campo'}
                </button>
                <GemCures hero={hero} />
                <TaskButtons hero={hero} />
                <div className="flex flex-wrap gap-2">
                  <button className="btn flex-1 text-xs" disabled={!itemCount(state, 'livro_habilidade')} onClick={() => dispatch({ type: 'USE_TOME', heroId: hero.id })}>
                    <ItemIcon id="livro_habilidade" /> Ler Livro de Habilidade ({itemCount(state, 'livro_habilidade')})
                  </button>
                  <button className="btn flex-1 text-xs" disabled={!itemCount(state, 'racao')} onClick={() => dispatch({ type: 'FEED', heroId: hero.id })}>
                    <ItemIcon id="racao" /> Dar Ração ({itemCount(state, 'racao')})
                  </button>
                  <button className="btn flex-1 text-xs" disabled={!!elixirError(state, hero.id)} title={elixirError(state, hero.id) ?? undefined} onClick={() => dispatch({ type: 'USE_ELIXIR', heroId: hero.id })}>
                    <ItemIcon id="elixir_sanidade" /> Dar Elixir ({itemCount(state, 'elixir_sanidade')})
                  </button>
                  {itemCount(state, 'elixir_maior') > 0 && <button className="btn flex-1 text-xs" disabled={!!elixirError(state, hero.id, 'elixir_maior')} title={elixirError(state, hero.id, 'elixir_maior') ?? undefined} onClick={() => dispatch({ type: 'USE_ELIXIR', heroId: hero.id, item: 'elixir_maior' })}>
                    <ItemIcon id="elixir_maior" /> Dar Elixir Maior ({itemCount(state, 'elixir_maior')})
                  </button>}
                </div>
              </section>
            )}
          </div>

          {/* História: abaixo do retrato no computador, no fim do cartão no celular */}
          <div className="space-y-3">
            <HomeWorldSection hero={hero} />
            <ScarList hero={hero} />
            <FeatsTimeline hero={hero} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
