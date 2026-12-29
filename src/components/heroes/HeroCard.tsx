import { useGame } from '../../store/GameProvider';
import { CLASS_INFO, RARITY_INFO, TRAITS } from '../../data/heroData';
import { SKILLS } from '../../data/skills';
import { effectiveStats, heroStatus, heroXpToNext, nextSpell } from '../../game/heroes';
import { Modal } from '../ui/Modal';
import { Bar } from '../ui/Bar';
import { Stars } from '../ui/Stars';
import { HeroAvatar } from './HeroAvatar';
import { TaskButtons } from './TaskButtons';
import type { Stats } from '../../types';
import { Icon, CLASS_ICON } from '../ui/Icon';

const STAT_LABEL: Record<keyof Stats, string> = { hp: 'HP', atk: 'ATQ', def: 'DEF', agi: 'AGI', int: 'INT' };

export function HeroCard({ heroId, onClose }: { heroId: string; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return null;

  const r = RARITY_INFO[hero.rarity];
  const cls = CLASS_INFO[hero.heroClass];
  const st = effectiveStats(hero);
  const away = !!state.expedition?.heroIds.includes(hero.id);
  const spell = nextSpell(hero);
  const memorial = state.memorial.find((m) => m.heroId === hero.id);

  return (
    <Modal onClose={onClose} className="max-w-3xl">
      <div className="relative" style={{ ['--glow' as string]: r.color }}>
        <div className="flex items-center justify-between border-b border-ink-700 bg-gradient-to-r from-ink-800 to-transparent px-4 py-2 font-mono text-[11px] tracking-widest" style={{ color: r.color }}>
          <span>◈ STATUS DO PERSONAGEM</span>
          <button onClick={onClose} className="text-lg leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="grid gap-4 p-4 md:grid-cols-[230px_1fr]">
          {/* Coluna do retrato */}
          <div className="flex flex-col items-center">
            <div
              className={`relative w-full rounded-xl border-2 bg-[radial-gradient(circle_at_50%_60%,#1d2536,#07090f)] p-2 ${hero.alive && hero.rarity >= 4 ? 'glow-pulse' : ''}`}
              style={{ borderColor: hero.alive ? r.color : '#3f3f46' }}
            >
              <div className="flex justify-center">
                <HeroAvatar appearance={hero.appearance} heroClass={hero.heroClass} scale={12} animated={hero.alive} gray={!hero.alive} glow={hero.alive ? r.color : undefined} className="max-w-full" />
              </div>
              <div className="absolute top-2 left-2 chip" style={{ color: r.color }}>{r.label}</div>
              {!hero.alive && <div className="absolute inset-x-0 bottom-3 text-center font-mono text-sm font-bold tracking-[0.3em] text-red-400">✝ MORTO</div>}
            </div>
            <h2 className="mt-2 text-center text-xl font-bold">{hero.name}</h2>
            <Stars rarity={hero.rarity} size={16} className="justify-center" />
            <div className="mt-1 flex gap-1.5 text-xs">
              <span className="chip"><Icon name={CLASS_ICON[hero.heroClass]} /> {cls.name}</span>
              <span className={`chip ${hero.alive ? 'text-emerald-300' : 'text-red-300'}`}>{heroStatus(hero, away)}</span>
            </div>
          </div>

          {/* Coluna de dados */}
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <Bar label={`Nível ${hero.level}`} value={hero.xp} max={heroXpToNext(hero.level)} color="#22d3ee" />
              <Bar label="Energia" value={hero.energy} max={100} color="#facc15" />
              <Bar label="Saciedade" value={hero.satiety} max={100} color="#fb923c" />
            </div>

            <div className="grid grid-cols-5 gap-1 text-center font-mono">
              {(Object.keys(STAT_LABEL) as (keyof Stats)[]).map((k) => (
                <div key={k} className="rounded-lg border border-ink-700 bg-ink-900 py-1.5">
                  <div className="text-[10px] text-slate-500">{STAT_LABEL[k]}</div>
                  <div className="text-sm text-slate-100">{Math.floor(st[k])}</div>
                </div>
              ))}
            </div>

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
                    {SKILLS[s]?.study !== undefined ? '✦' : '◆'} {SKILLS[s]?.name ?? s}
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
              <div>
                <div className="label mb-1">Equipamento</div>
                {[hero.equipment.weapon, hero.equipment.armor].map((it) => (
                  <div key={it.name} className="mb-1 flex justify-between rounded-md bg-ink-900 px-2 py-1 text-xs">
                    <span>{it.name}</span>
                    <span className="font-mono text-slate-400">
                      {Object.entries(it.bonus).map(([k, v]) => `+${v} ${STAT_LABEL[k as keyof Stats]}`).join(' ')}
                    </span>
                  </div>
                ))}
              </div>
              <div>
                <div className="label mb-1">Andares sobrevividos</div>
                {hero.floorsSurvived.length === 0 ? (
                  <p className="text-xs text-slate-500">Ainda não entrou na Torre.</p>
                ) : (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {hero.floorsSurvived.map((f, i) => (
                      <span key={i} className={`chip ${f.victory ? 'text-emerald-300' : 'text-amber-300'}`} title={new Date(f.at).toLocaleString('pt-BR')}>
                        {f.victory ? '♜' : '↩'} {f.floor}
                      </span>
                    ))}
                  </div>
                )}
                {memorial && <p className="mt-1 text-xs text-red-300">Caiu no Andar {memorial.floor} em {new Date(memorial.diedAt).toLocaleDateString('pt-BR')}.</p>}
              </div>
            </section>

            {hero.alive && !away && (
              <section className="space-y-2 border-t border-ink-700 pt-3">
                <TaskButtons hero={hero} />
                <div className="flex gap-2">
                  <button className="btn flex-1 text-xs" disabled={state.currency.tomes < 1} onClick={() => dispatch({ type: 'USE_TOME', heroId: hero.id })}>
                    ▤ Ler Tomo ({state.currency.tomes})
                  </button>
                  <button className="btn flex-1 text-xs" disabled={state.currency.ingredients < 1} onClick={() => dispatch({ type: 'FEED', heroId: hero.id })}>
                    ✿ Alimentar ({state.currency.ingredients})
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
