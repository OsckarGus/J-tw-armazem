import { useMemo, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { RARITY_INFO } from '../../data/heroData';
import { effectiveStats } from '../../game/heroes';
import { MAX_PARTY, MIN_ENERGY, canJoin, floorRewards, floorScale, floorThreat, upgradeTarget } from '../../game/tower';
import { BUILDING_INFO } from '../../game/simulation';
import { simulateBattle } from '../../game/battle/engine';
import { partneredInParty } from '../../game/bonds';
import { battleOptionsFor } from '../../game/battleOptions';
import type { BattleOptions } from '../../game/battle/engine';
import { LORE_MAX_FLOOR, chapterOf, isBossFloor, loreFor } from '../../game/towerLore';
import { BIOMES } from '../../render/biomes';
import type { Hero } from '../../types';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Stars } from '../ui/Stars';
import { OperationsPanel } from '../operations/OperationsPanel';
import { tacticFor } from '../../game/tactics/tactics';
import { TacticPanel } from '../tactics/TacticPanel';
import { DifficultyPicker } from './DifficultyPicker';
import { Icon, CLASS_ICON } from '../ui/Icon';
import { gearOf } from '../../render/heroSprite';

/** Previsão honesta: roda o motor real sem tela com 10 sementes. */
function useForecast(heroes: Hero[], floor: number, opts: BattleOptions) {
  const key = heroes.map((h) => `${h.id}:${h.level}:${Math.round(h.energy / 10)}`).join('|');
  return useMemo(() => {
    if (!heroes.length) return null;
    let wins = 0;
    let deaths = 0;
    for (let s = 1; s <= 10; s++) {
      const r = simulateBattle(heroes, floor, s * 9973, opts);
      if (r.phase === 'victory') wins++;
      deaths += r.deadIds.length;
    }
    return { wins, deaths: deaths / 10 };
  }, [key, floor, [...(opts.partnered ?? [])].join(), opts.difficulty, opts.echoes?.length, opts.tactic]); // eslint-disable-line react-hooks/exhaustive-deps
}

const power = (h: Hero) => {
  const s = effectiveStats(h);
  return Math.round(s.hp / 6 + s.atk * 2 + s.def * 1.5 + s.agi + s.int * 1.5);
};

export function TowerView() {
  const { state, dispatch } = useGame();
  const { openHero } = useUI();
  const { unlocked, bestCleared } = state.tower;
  const [floor, setFloor] = useState(Math.min(unlocked, bestCleared + 1));
  const [party, setParty] = useState<string[]>([]);

  const alive = useMemo(() => state.heroes.filter((h) => h.alive).sort((a, b) => power(b) - power(a)), [state.heroes]);
  const first = floor > bestCleared;
  const rewards = floorRewards(floor, first, state.settings.difficulty);
  const partyHeroes = party.map((id) => state.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const partnered = partneredInParty(state, party);
  const forecast = useForecast(partyHeroes, floor, battleOptionsFor(state, party, tacticFor(state, floor, party)));

  const toggle = (id: string) =>
    setParty((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_PARTY ? [...p, id] : p));

  const start = () => {
    dispatch({ type: 'START_EXPEDITION', floor, heroIds: party });
    setParty([]);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <section className="panel p-3">
        <div className="label mb-2">Andares</div>
        <div className="flex max-h-[420px] flex-col-reverse gap-1 overflow-y-auto">
          {Array.from({ length: unlocked + 1 }, (_, i) => i + 1).map((f) => {
            const locked = f > unlocked;
            const cleared = f <= bestCleared;
            return (
              <button
                key={f}
                disabled={locked}
                onClick={() => setFloor(f)}
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition ${
                  floor === f ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'
                } disabled:opacity-40`}
              >
                <span className="min-w-0">
                  <span className="font-mono">{isBossFloor(f) ? '☠' : '♜'} Andar {f}</span>
                  {f % 5 === 1 && f <= LORE_MAX_FLOOR && <span className="block truncate text-[10px] text-slate-500">{chapterOf(f).title}</span>}
                </span>
                <span className="text-xs">{locked ? '🔒' : cleared ? <span className="text-emerald-400">✓</span> : <span className="text-amber-300">novo</span>}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <DifficultyPicker />
        <div className="panel p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              {floor <= LORE_MAX_FLOOR && (
                <div className="font-mono text-[11px] tracking-widest" style={{ color: BIOMES[chapterOf(floor).biome].accent }}>
                  CAPÍTULO {chapterOf(floor).index + 1} · {chapterOf(floor).title.toUpperCase()}
                </div>
              )}
              <h1 className="text-xl font-bold text-fuchsia-200">
                Andar {floor}
                {state.codex.entries[floor] && loreFor(floor) && <span className="text-slate-400">: {loreFor(floor)!.title}</span>}
              </h1>
              <p className="text-sm text-slate-400">{floorThreat(floor)}</p>
              {isBossFloor(floor) && floor <= LORE_MAX_FLOOR && <p className="mt-1 text-xs text-red-300">☠ {chapterOf(floor).bossDesc}</p>}
            </div>
            <div className="text-right font-mono text-xs">
              <div className="text-slate-400">Força do andar <span className="text-red-300">×{floorScale(floor).toFixed(2)}</span></div>
              {forecast ? (
                <div className="text-slate-400" title="O Jarvis simula 10 batalhas com o grupo atual">
                  Simulação: <span className={forecast.wins >= 8 ? 'text-emerald-300' : forecast.wins >= 4 ? 'text-amber-300' : 'text-red-300'}>{forecast.wins}/10 vitórias</span>
                  {' '}· {forecast.deaths.toFixed(1)} mortes/batalha
                </div>
              ) : (
                <div className="text-slate-500">Selecione heróis para simular</div>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-xs">
            <span className="chip py-1 text-amber-300"><Icon name="gold" /> {rewards.gold}</span>
            {rewards.gems > 0 && <span className="chip py-1 text-fuchsia-300"><Icon name="gem" /> {rewards.gems}</span>}
            <span className="chip py-1 text-sky-300"><Icon name="tome" /> {rewards.tomes}</span>
            <span className="chip py-1 text-lime-300"><Icon name="herb" /> {rewards.ingredients}</span>
            <span className="chip py-1 text-cyan-300">XP {rewards.xp}</span>
            {first && <span className="chip py-1 text-emerald-300">1ª vitória: {BUILDING_INFO[upgradeTarget(floor)].name} +1 nível</span>}
          </div>
          <p className="mt-3 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-300">
            ✝ Morte permanente: herói com HP 0 morre para sempre e vai para o Memorial. Heróis com pouca energia entram com menos HP.
          </p>
        </div>

        <div className="panel p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="label">Grupo ({party.length}/{MAX_PARTY})</div>
            <button className="btn btn-primary" disabled={!party.length || !!state.expedition} onClick={start}>
              ♜ Iniciar expedição
            </button>
          </div>
          {alive.length === 0 && <p className="text-sm text-slate-500">Nenhum herói vivo. Invoque heróis no Altar.</p>}
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {alive.map((h) => {
              const reason = canJoin(h, state);
              const sel = party.includes(h.id);
              return (
                <div
                  key={h.id}
                  className={`flex items-center gap-2 rounded-lg border p-2 transition ${sel ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900'} ${reason ? 'opacity-50' : ''}`}
                >
                  <button onClick={() => openHero(h.id)} title="Ver ficha">
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} glow={RARITY_INFO[h.rarity].color} />
                  </button>
                  <button className="min-w-0 flex-1 text-left" disabled={!!reason} onClick={() => toggle(h.id)}>
                    <div className="truncate text-sm">
                      {h.name}
                      {sel && partnered.has(h.id) && <span className="ml-1 text-pink-400" title="Luta ao lado de um Parceiro: +10% ATQ e DEF"><Icon name="heart" color="#f472b6" /></span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Stars rarity={h.rarity} /> <Icon name={CLASS_ICON[h.heroClass]} /> Nv.{h.level}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      PWR {power(h)} · EN {Math.floor(h.energy)} {reason && <span className="text-amber-300">· {reason}</span>}
                    </div>
                  </button>
                  <span className={`font-mono text-lg ${sel ? 'text-fuchsia-300' : 'text-slate-600'}`}>{sel ? '☑' : '☐'}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Requisitos: vivo, livre (sem tarefa) e energia ≥ {MIN_ENERGY}.</p>
        </div>
        {isBossFloor(floor) && <TacticPanel floor={floor} heroes={partyHeroes} onRestore={(f, ids) => { setFloor(f); setParty(ids.filter((id) => alive.some((h) => h.id === id && !canJoin(h, state)))); }} />}
        <OperationsPanel />
      </section>
    </div>
  );
}
