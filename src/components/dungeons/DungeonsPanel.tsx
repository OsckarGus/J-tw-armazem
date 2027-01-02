import { SquadButtons } from '../heroes/SquadButtons';
import { useEffect, useRef, useState } from 'react';
import type { BattlePlan, Hero } from '../../types';
import { DUNGEONS, DUNGEON_RUNS_PER_DAY, TIER_NAME, type DungeonDef, type DungeonId } from '../../data/dungeons';
import { MONSTERS, type MonsterKind } from '../../data/monsters';
import { battleOptionsFor, forecastPanic } from '../../game/battleOptions';
import { RED_PORTAL, dungeonConfig, dungeonError, dungeonRewards, dungeonRuns, tierUnlocked } from '../../game/dungeons';
import { MAX_PARTY, canJoin } from '../../game/tower';
import { CHAPTERS } from '../../game/towerLore';
import { ARENA_H, ARENA_W, BIOMES, BiomeScenery } from '../../render/biomes';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { ItemChips } from '../inventory/ItemChips';
import { PartyPicker } from '../tower/PartyPicker';
import { forecastColor, useForecast } from '../tower/useForecast';
import { Icon } from '../ui/Icon';

/** Faixa parada do cenário do capítulo (desenhada uma vez). */
function BiomeArt({ chapter }: { chapter: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const s = new BiomeScenery(CHAPTERS[chapter].biome, 'baixo');
    ctx.setTransform(1, 0, 0, 1, 0, -44);
    s.drawBack(ctx, 40, 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [chapter]);
  return <canvas ref={ref} width={ARENA_W} height={ARENA_H - 90} className="pixel block h-16 w-full object-cover" aria-hidden />;
}

function DungeonCard({ d, active, onPick }: { d: DungeonDef; active: boolean; onPick: () => void }) {
  const { state } = useGame();
  const left = DUNGEON_RUNS_PER_DAY - dungeonRuns(state, d.id);
  const best = state.dungeons.best[d.id];
  return (
    <button onClick={onPick} aria-pressed={active} className={`overflow-hidden rounded-lg border text-left transition ${active ? 'border-amber-400' : 'border-ink-700 hover:border-ink-600'}`}>
      <BiomeArt chapter={d.chapter} />
      <div className="bg-ink-900 p-2">
        <div className="text-sm font-semibold" style={{ color: active ? BIOMES[CHAPTERS[d.chapter].biome].accent : undefined }}>{d.name}</div>
        <div className="mt-0.5 flex justify-between font-mono text-[11px]">
          <span className={left ? 'text-emerald-300' : 'text-red-300'}>{left}/{DUNGEON_RUNS_PER_DAY} hoje</span>
          {!!best && <span className="text-slate-400">melhor: {TIER_NAME[best]}</span>}
        </div>
      </div>
    </button>
  );
}

/** Masmorras Diárias: três entradas por dia em cada uma, sem morte permanente. */
export function DungeonsPanel({ heroes, party, plan, onToggle, onPick }: { heroes: Hero[]; party: string[]; plan: BattlePlan; onToggle: (id: string) => void; onPick: (ids: string[]) => void }) {
  const { state, dispatch } = useGame();
  const [id, setId] = useState<DungeonId>('minas_minerio');
  const [tier, setTier] = useState(1);
  const [picking, setPicking] = useState(false);
  const def = DUNGEONS.find((d) => d.id === id)!;
  const config = dungeonConfig(id, tier);
  const rewards = dungeonRewards(state, id, tier);
  const members = party.map((hid) => state.heroes.find((h) => h.id === hid)).filter((h): h is Hero => !!h);
  const forecast = useForecast(members, config.floor, { ...battleOptionsFor(state, party, undefined, plan), ...forecastPanic(state, party, config.floor), config });
  const error = dungeonError(state, id, tier, party);
  const names = [...new Set(config.waves.flat())].map((k) => MONSTERS[k].name).join(', ');

  return (
    <div className="panel p-3">
      <h2 className="font-bold text-amber-200">Masmorras Diárias <span className="text-xs font-normal text-slate-500">sem morte permanente</span></h2>
      <p className="text-xs text-slate-400">Quem cai volta exausto. As entradas zeram à meia-noite.</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {DUNGEONS.map((d) => <DungeonCard key={d.id} d={d} active={d.id === id} onPick={() => setId(d.id)} />)}
      </div>

      <div className="mt-3 rounded-lg border border-ink-700 bg-ink-900 p-3">
        <p className="text-sm text-slate-300">{def.desc}</p>
        <div className="mt-2 flex gap-1.5" role="group" aria-label="Nível da masmorra">
          {def.tiers.map((t, i) => {
            const open = tierUnlocked(state, id, i + 1);
            return (
              <button
                key={i}
                aria-pressed={tier === i + 1}
                disabled={!open}
                title={open ? undefined : `Vença o Andar ${t.unlockAt} da Torre`}
                onClick={() => setTier(i + 1)}
                className={`btn min-h-10 flex-1 flex-col !gap-0 px-1 font-mono text-sm ${tier === i + 1 ? 'border-amber-400 text-amber-200' : ''}`}
              >
                {TIER_NAME[i + 1]}
                {!open && <span className="text-[10px] font-normal">Andar {t.unlockAt}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-400">
          <span>{config.waves.length} ondas ({names}) e {MONSTERS[config.final.kind as MonsterKind].name} de elite. Equivale ao Andar {config.floor}.</span>
          {forecast && (
            <span className="font-mono" title="O Jarvis simula 10 batalhas com o grupo atual">
              Simulação: <span className={forecastColor(forecast.wins)}>{forecast.wins}/10 vitórias</span>
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-xs">
          <span className="chip py-1 text-amber-300"><Icon name="gold" /> {rewards.gold}</span>
          <ItemChips bag={rewards.items} names />
          <span className="chip py-1 text-cyan-300">XP {rewards.xp}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {members.map((h) => (
            <button key={h.id} onClick={() => onToggle(h.id)} title={`Tirar ${h.name} do grupo`}>
              <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
            </button>
          ))}
          <SquadButtons can={(hid) => heroes.some((h) => h.id === hid && !canJoin(h, state))} onPick={onPick} />
          <button className="btn min-h-10 text-xs" aria-expanded={picking} onClick={() => setPicking(!picking)}>
            {picking ? 'Fechar lista' : `Escolher grupo (${party.length}/${MAX_PARTY})`}
          </button>
          <button
            className="btn btn-gold ml-auto min-h-10"
            disabled={!!error}
            onClick={() => dispatch({ type: 'START_DUNGEON', id, tier, heroIds: party, plan })}
          >
            Entrar na masmorra
          </button>
        </div>
        {tier >= RED_PORTAL.minTier && (
          <p className="mt-2 text-xs text-red-300">{Math.round(RED_PORTAL.chance * 100)}% de chance de Portal Vermelho: sem recuo, sem Ordens e com o chefe do capítulo no fim, mas com itens ×{String(RED_PORTAL.drops).replace('.', ',')} e 1 Minério Mítico. Quem cai fica 24 h fora.</p>
        )}
        {error && party.length > 0 && <p className="mt-1.5 text-right text-xs text-amber-300">{error}</p>}
        {picking && <div className="mt-3"><PartyPicker heroes={heroes} party={party} onToggle={onToggle} /></div>}
      </div>
    </div>
  );
}
