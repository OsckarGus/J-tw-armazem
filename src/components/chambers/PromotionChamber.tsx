import { Help } from '../ui/Help';
import { IconText, StarCount } from '../ui/IconText';
import { useMemo, useState } from 'react';
import type { Stats } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { onIsland } from '../../game/availability';
import { itemCount } from '../../game/inventory';
import { promoteCost, promoteLabel, promoted, readyToPromote } from '../../game/promotion';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { PotentialBadge } from '../heroes/PotentialBadge';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { ItemIcon } from '../inventory/ItemChips';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { Stars } from '../ui/Stars';
import { MONSTERS, type MonsterKind } from '../../data/monsters';
import { battleOptionsFor } from '../../game/battleOptions';
import { trialConfig, trialError } from '../../game/promotionTrial';
import { forecastColor, useForecast } from '../tower/useForecast';
import { useUI } from '../../store/UIContext';

const STATS: [keyof Stats, string][] = [['hp', 'HP'], ['atk', 'ATQ'], ['def', 'DEF'], ['agi', 'AGI'], ['int', 'INT']];

/** Câmara de Promoção: paga Pedras e Ouro e leva o herói à Prova. */
export function PromotionChamber({ heroId, onClose }: { heroId?: string; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const heroes = useMemo(
    () => onIsland(state).sort((a, b) => Number(readyToPromote(b)) - Number(readyToPromote(a)) || b.rarity - a.rarity || b.level - a.level),
    [state.heroes, state.operations], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [id, setId] = useState(heroId ?? heroes.find(readyToPromote)?.id ?? '');
  const { openHero } = useUI();

  const hero = heroes.find((h) => h.id === id);
  const next = hero && hero.rarity < 7 ? promoted(hero) : null;
  const { pedra_promocao: stones = 0, gold = 0 } = hero ? promoteCost(hero.rarity, state) : {};
  const have = itemCount(state, 'pedra_promocao');
  const error = hero ? trialError(state, hero.id) : null;
  const config = next && trialConfig(hero!);
  const forecast = useForecast(next ? [hero!] : [], config?.floor ?? 1, { ...battleOptionsFor(state, hero ? [hero.id] : [], undefined, undefined), ...(config ? { config } : {}) });
  const begin = () => {
    dispatch({ type: 'START_TRIAL', heroId: hero!.id });
    onClose();
    openHero(null);
  };

  return (
    <Modal onClose={onClose} className="max-w-4xl">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <Help title={<h2 className="text-lg font-bold text-amber-200"><Icon name="star" size={16} /> Câmara de Promoção</h2>}>
              No nível de promoção, o herói sobe uma estrela (até <StarCount n={7} />). Ele paga Pedras e Ouro e luta sozinho numa Prova. Se perder, morre para sempre e o custo não volta. Recuar salva a vida, mas perde o custo e 10 de Sanidade.
            </Help>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_320px]">
          <div className="grid max-h-72 grid-cols-2 content-start gap-1.5 overflow-y-auto sm:grid-cols-3">
            {heroes.map((h) => {
              const ready = readyToPromote(h);
              return (
                <button
                  key={h.id}
                  disabled={!ready}
                  aria-pressed={h.id === id}
                  onClick={() => setId(h.id)}
                  className={`flex min-h-12 items-center gap-2 rounded-md border p-1.5 text-left text-xs transition disabled:opacity-60 ${h.id === id ? 'border-amber-400 bg-amber-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}
                >
                  <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{h.name}</span>
                    <span className="flex flex-wrap items-center gap-1 text-slate-400"><StarCount n={h.rarity} /> Nv.{h.level}/{h.levelCap} <PotentialBadge hero={h} /></span>
                    <span className={`block ${ready ? 'text-emerald-300' : 'text-slate-400'}`}>{promoteLabel(h)}</span>
                  </span>
                </button>
              );
            })}
            {!heroes.some(readyToPromote) && <p className="col-span-full text-xs text-amber-300">Nenhum herói no Lobby chegou ao nível de promoção.</p>}
          </div>

          <div className="rounded-lg border border-ink-700 bg-ink-950 p-3 text-sm">
            {!hero ? <p className="text-slate-500">Escolha um herói pronto para promover.</p> : (
              <>
                <div className="flex items-center gap-3">
                  <HeroAvatar appearance={hero.appearance} heroClass={hero.heroClass} gear={gearOf(hero)} rarity={hero.rarity} scale={2} animated glow={RARITY_INFO[hero.rarity].color} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{hero.name}</div>
                    <div className="flex items-center gap-1.5"><Stars rarity={hero.rarity} /> <PotentialBadge hero={hero} /></div>
                    {next && <div className="text-xs text-slate-400">vira <Stars rarity={next.rarity} /></div>}
                  </div>
                </div>
                {next && (
                  <table className="mt-2 w-full font-mono text-xs">
                    <tbody>
                      <tr><td className="text-slate-500">Nível máx.</td><td className="text-right">{hero.levelCap}</td><td className="text-right text-emerald-300">{next.levelCap}</td></tr>
                      {STATS.map(([k, label]) => (
                        <tr key={k}><td className="text-slate-500">{label} base</td><td className="text-right">{Math.floor(hero.stats[k])}</td><td className="text-right text-emerald-300">{Math.floor(next.stats[k])}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {config && (
                  <div className="mt-3 rounded-md border border-red-900/60 bg-red-950/30 p-2.5 text-xs">
                    <p className="text-red-200">Se perder, {hero.name} morre para sempre.</p>
                    <p className="mt-1 text-slate-400">2 ondas e uma dupla de {MONSTERS[config.final.kind as MonsterKind].name} de elite.</p>
                    {forecast && <p className="mt-1 font-mono text-slate-300">Simulação: <span className={forecastColor(forecast.wins)}>{forecast.wins}/10 vitórias</span></p>}
                  </div>
                )}
                {next && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className={have >= stones ? 'text-amber-200' : 'text-red-300'}><ItemIcon id="pedra_promocao" /> {have}/{stones} Pedras</span>
                    <span className={state.currency.gold >= gold ? 'text-amber-300' : 'text-red-300'}><Icon name="gold" /> {gold} Ouro</span>
                    <button className="btn btn-gold ml-auto min-h-10" disabled={!!error} onClick={begin}>Iniciar Prova</button>
                  </div>
                )}
                {error && <p className="mt-1.5 text-xs text-amber-300"><IconText>{error}</IconText></p>}
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
