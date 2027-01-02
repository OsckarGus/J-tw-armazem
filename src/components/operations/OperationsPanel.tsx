import { SquadButtons } from '../heroes/SquadButtons';
import { useMemo, useState } from 'react';
import { DIFFICULTIES } from '../../data/difficulty';
import { BIOME_NAME, OPERATIONS, operationById } from '../../data/operations';
import {
  MAX_ACTIVE_OPERATIONS, OPERATION_ENERGY_COST, OPERATION_MIN_ENERGY, draftOperation, heroOperationError, operationError, operationHp, operationPower, recommendedPower, successChance,
  openOperations,
} from '../../game/operations/operations';
import { HOME_WORLDS } from '../../data/memories';
import { homeError } from '../../game/homecoming';
import { useGame } from '../../store/GameProvider';
import { Icon } from '../ui/Icon';
import { Stars } from '../ui/Stars';
import { LiveBroadcast } from './LiveBroadcast';
import { clockText } from './time';
import { ItemChips } from '../inventory/ItemChips';
import { scaleBag } from '../../game/inventory';

/** Operações longas: escolha do modelo e do grupo, chance estimada e operações em andamento. */
export function OperationsPanel() {
  const { state, dispatch } = useGame();
  const [templateId, setTemplateId] = useState(OPERATIONS[0].id);
  const [picked, setPicked] = useState<string[]>([]);
  const [live, setLive] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const t = operationById(templateId)!;
  /** Heróis que podem voltar para casa: cada um abre a missão do próprio mundo. */
  const homebound = state.heroes.filter((h) => homeError(h) === null);
  const lead = t.home ? picked[0] : undefined;
  const reward = DIFFICULTIES[state.settings.difficulty].reward;
  const now = Date.now();

  const heroes = state.heroes.filter((h) => h.alive).map((h) => ({ h, error: heroOperationError(state, h) })).sort((a, b) => Number(!!a.error) - Number(!!b.error) || b.h.level - a.h.level);
  // quem ficou indisponível depois de escolhido sai da seleção
  const ids = picked.filter((id) => heroes.some((x) => x.h.id === id && !x.error)).slice(0, t.maxHeroes);
  const error = operationError(state, templateId, ids);
  const key = ids.map((id) => { const h = state.heroes.find((x) => x.id === id)!; return `${id}:${h.level}:${Math.round(h.stats.atk + h.stats.int)}`; }).join();
  const forecast = useMemo(() => {
    const op = draftOperation(state, templateId, ids, 0);
    return op && { chance: successChance(op), power: operationPower(op.snapshot) };
  }, [key, templateId, state.settings.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => {
    setConfirm(false);
    if (id === lead) return; // quem volta para casa não sai do grupo
    setPicked(ids.includes(id) ? ids.filter((x) => x !== id) : t.solo ? [id] : ids.length < t.maxHeroes ? [...ids, id] : ids);
  };
  const start = () => {
    if (!confirm) return setConfirm(true);
    dispatch({ type: 'OPERATION_START', templateId, heroIds: ids });
    setPicked([]);
    if (t.home) setTemplateId(OPERATIONS[0].id);
    setConfirm(false);
  };

  return (
    <div className="panel p-3">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-bold text-cyan-200">Operações</h2>
        <span className="font-mono text-xs text-slate-400">{openOperations(state)}/{MAX_ACTIVE_OPERATIONS} em andamento</span>
      </div>
      <p className="mb-3 text-xs text-slate-400">Expedições longas no tempo real, mesmo com o jogo fechado. Não há como chamar de volta, e quem cai morre de vez.</p>

      {state.operations.active.map((op) => {
        const m = operationById(op.templateId);
        const hp = operationHp(op, now);
        return (
          <div key={op.id} className="mb-2 rounded-lg border border-cyan-500/40 bg-cyan-950/20 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{m?.name}</div>
                <div className="text-xs text-slate-400">
                  {op.snapshot.map((h) => `${h.name} ${hp[h.heroId] > 0 ? `${Math.max(1, Math.round(hp[h.heroId] * 100))}%` : '(caiu)'}`).join(' · ')}
                </div>
              </div>
              <span className="font-mono text-xs text-cyan-300">faltam {clockText(op.endsAt - now)}</span>
              <button className="btn min-h-10 border-red-500/60 text-red-200" onClick={() => setLive(op.id)}>
                <span className="h-2 w-2 rounded-full bg-red-500" /> Transmissão ao Vivo
              </button>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded bg-ink-950"><div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, ((now - op.startedAt) / (op.endsAt - op.startedAt)) * 100)}%` }} /></div>
          </div>
        );
      })}

      <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
        {OPERATIONS.map((o) => (
          <button
            key={o.id}
            aria-pressed={o.id === templateId}
            onClick={() => { setTemplateId(o.id); if (t.home) setPicked([]); setConfirm(false); }}
            className={`rounded-lg border p-2 text-left transition ${o.id === templateId ? 'border-cyan-500 bg-cyan-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{o.name}</span>
              <span className="font-mono text-xs text-cyan-300">{o.hours} h</span>
            </div>
            <div className={`text-[11px] ${o.solo ? 'text-red-300' : 'text-slate-400'}`}>{o.solo ? 'Provação Solitária · 1 herói' : `${o.minHeroes} a ${o.maxHeroes} heróis`} · {BIOME_NAME[o.biome]}</div>
          </button>
        ))}
      </div>
      {homebound.length > 0 && (
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {homebound.map((h) => {
            const world = HOME_WORLDS[h.homeWorld];
            const on = lead === h.id;
            return (
              <button key={h.id} aria-pressed={on} onClick={() => { setTemplateId(`natal_${h.homeWorld}`); setPicked([h.id]); setConfirm(false); }} className="min-h-12 rounded-lg border bg-ink-900 p-2 text-left" style={{ borderColor: on ? world.color : `${world.color}66`, background: on ? `${world.color}1a` : undefined }}>
                <span className="flex items-baseline justify-between gap-2"><span className="text-sm font-semibold" style={{ color: world.color }}>História Pessoal</span><span className="font-mono text-xs text-cyan-300">12 h</span></span>
                <span className="text-[11px] text-slate-400">{h.name} volta a {world.name} com até 4 aliados</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 rounded-lg border border-ink-700 bg-ink-900 p-3">
        <p className="text-sm text-slate-300">{t.desc}</p>
        {t.home && <p className="mt-1 text-xs text-amber-200">Se {state.heroes.find((h) => h.id === lead)?.name ?? 'o herói'} voltar com mais da metade do grupo, recebe o Despertar Definitivo: teto 100 e +10% em tudo. Senão, perde 10 de Lealdade e espera 7 dias.</p>}
        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-xs">
          <span className="chip py-1 text-amber-300"><Icon name="gold" /> {Math.round(t.rewards.gold * reward)}</span>
          <ItemChips bag={scaleBag(t.rewards.items, reward)} />
          <span className="chip py-1 text-cyan-300">XP {Math.round(t.rewards.xp * reward)}</span>
        </div>
        {!t.solo && <div className="mt-3"><SquadButtons max={t.maxHeroes} can={(id) => heroes.some((x) => x.h.id === id && !x.error)} onPick={(ids) => { setConfirm(false); setPicked((lead ? [lead, ...ids.filter((x) => x !== lead)] : ids).slice(0, t.maxHeroes)); }} /></div>}
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {heroes.map(({ h, error: why }) => {
            const sel = ids.includes(h.id);
            return (
              <button
                key={h.id}
                disabled={!!why}
                aria-pressed={sel}
                title={why ?? undefined}
                onClick={() => toggle(h.id)}
                className={`flex min-h-10 items-center gap-2 rounded-md border px-2 py-1 text-left text-xs ${sel ? 'border-cyan-500 bg-cyan-500/10' : 'border-ink-700 bg-ink-950'} disabled:opacity-45`}
              >
                <span className="min-w-0 flex-1 truncate">{h.name}</span>
                <Stars rarity={h.rarity} size={8} />
                <span className="font-mono text-slate-400">Nv.{h.level}</span>
                <span className="font-mono text-yellow-300">EN {Math.floor(h.energy)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-xs text-slate-400">
            {forecast ? (
              <>
                Chance de todos voltarem:{' '}
                <span className={`font-mono text-sm ${forecast.chance >= 0.8 ? 'text-emerald-300' : forecast.chance >= 0.4 ? 'text-amber-300' : 'text-red-300'}`}>{Math.round(forecast.chance * 100)}%</span>
                <span className="block font-mono">Poder {forecast.power} · recomendado {recommendedPower(t, state.settings.difficulty)}</span>
              </>
            ) : (
              `Heróis livres, com energia ≥ ${OPERATION_MIN_ENERGY}. A partida gasta ${OPERATION_ENERGY_COST}.`
            )}
            {ids.length > 0 && error && <span className="block text-amber-300">{error}</span>}
          </div>
          <button className={`btn min-h-10 ${confirm ? 'btn-danger' : 'btn-primary'}`} disabled={!!error} onClick={start}>
            {confirm ? `Confirmar partida (${t.hours} h, sem volta)` : 'Iniciar Operação'}
          </button>
        </div>
      </div>
      {live && <LiveBroadcast operationId={live} onClose={() => setLive(null)} />}
    </div>
  );
}
