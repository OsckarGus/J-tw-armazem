import { BETS, type BetId } from '../../data/bets';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { BattleEngine, ORDERS, type OrderKind } from '../../game/battle/engine';
import { SCAR_HP } from '../../game/feats';
import { battleTitle } from '../../game/promotionTrial';
import { calmText, expeditionPanic } from '../../game/panic';
import { PanicLines } from './PanicLines';
import { battleOptionsFor } from '../../game/battleOptions';
import { ARENA_H, ARENA_W, DungeonRenderer, arenaScale } from '../../render/dungeon';
import { RARITY_INFO } from '../../data/heroData';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { gearOf } from '../../render/heroSprite';
import { Icon } from '../ui/Icon';

const END_DELAY = 2.6;

interface HudUnit {
  id: string;
  name: string;
  hp: number;
  max: number;
  dead: boolean;
  panic: boolean;
}

/** Arena em tempo real. Ao terminar, despacha o resultado (mortes, recompensas). */
export function BattleView() {
  const { state, dispatch, stateRef } = useGame();
  const exp = state.expedition!;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const resolved = useRef(false);
  const speedRef = useRef(1);
  const [speed, setSpeed] = useState(1);
  const [hud, setHud] = useState<HudUnit[]>([]);
  const [phase, setPhase] = useState('advance');
  const [confirmFlee, setConfirmFlee] = useState(false);
  const [trapped, setTrapped] = useState(!!exp.ambush);
  const [bets, setBets] = useState<BetId[]>([]);
  const [orderCd, setOrderCd] = useState(0);
  /** Escolhendo quem a ordem Proteger vai cobrir. */
  const [choosing, setChoosing] = useState(false);
  const [refused, setRefused] = useState(false);
  const rebels = useRef<string[]>([]);
  /** Quem entrou em Pânico nesta luta, quem o Capitão acalmou, e o aviso na tela. */
  const scared = useRef<string[]>([]);
  const [notice, setNotice] = useState<'panic' | 'calm' | null>(null);
  const [calmed, setCalmed] = useState<string[]>([]);
  const [canRally, setCanRally] = useState(false);

  if (!engineRef.current) {
    const party = exp.heroIds.map((id) => state.heroes.find((h) => h.id === id)!).filter(Boolean);
    const opts = battleOptionsFor(state, exp.heroIds);
    rebels.current = opts.disobey ?? [];
    scared.current = [...new Set([...(opts.panic ?? []), ...(opts.panicked ?? [])])];
    engineRef.current = new BattleEngine(party, exp.floor, exp.seed, opts);
  }

  useEffect(() => {
    const start = expeditionPanic(stateRef.current);
    if (start.calmed.length) setCalmed(stateRef.current.heroes.filter((h) => start.calmed.includes(h.id)).map((h) => h.name));
    setNotice(start.panic.length ? 'panic' : start.calmed.length ? 'calm' : null);
  }, [stateRef]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), notice === 'panic' ? 8000 : 4000);
    return () => clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    const eng = engineRef.current!;
    const ctx = canvasRef.current!.getContext('2d')!;
    const renderer = new DungeonRenderer(eng, stateRef.current.settings.graphics, exp.redPortal ? 'PORTAL VERMELHO: NÃO HÁ SAÍDA' : exp.ambush ? `ANDAR ${exp.floor}: EMBOSCADA` : battleTitle(exp), !!exp.trial, !!exp.redPortal);
    renderer.captainId = stateRef.current.lobby.captain.heroId;
    let raf = 0;
    let last = performance.now();
    let endT = 0;
    let hudT = 0;
    const loop = (now: number) => {
      const real = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dt = real * speedRef.current;
      // subpassos para estabilidade em 2x
      let rem = dt;
      while (rem > 0) {
        const s = Math.min(rem, 1 / 30);
        eng.update(s);
        rem -= s;
      }
      renderer.draw(ctx, dt);
      hudT += real;
      if (hudT > 0.2) {
        hudT = 0;
        setHud(eng.heroes.map((u) => ({ id: u.hero!.id, name: u.name, hp: u.hp, max: u.maxHp, dead: u.dead, panic: !!u.panic })));
        setCanRally(eng.canRally);
        setPhase(eng.phase);
        setOrderCd(eng.orderCd);
        setTrapped(eng.trapped);
        setBets(eng.bets);
      }
      if (eng.done) {
        endT += real;
        if (endT > (eng.phase === 'fled' ? 1.2 : END_DELAY) && !resolved.current) {
          resolved.current = true;
          const outcome = eng.phase === 'victory' ? 'victory' : eng.phase === 'defeat' ? 'defeat' : 'fled';
          dispatch({ type: 'RESOLVE_EXPEDITION', outcome, deadIds: eng.deadHeroIds, lowHpIds: eng.lowHpHeroIds(SCAR_HP), limitBreaks: eng.limitBreaks, clutchIds: eng.clutchHeroIds });
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [dispatch, stateRef]);

  const toggleSpeed = () => {
    const s = speed === 1 ? 2 : 1;
    speedRef.current = s;
    setSpeed(s);
  };

  const giveOrder = (k: OrderKind, targetId?: string) => {
    if (state.master.energy < 1) return;
    setRefused(false);
    if (k === 'protect' && !targetId) return setChoosing(!choosing);
    setChoosing(false);
    const before = k === 'rally' ? engineRef.current!.heroes.filter((u) => u.panic && !u.dead).map((u) => u.name) : [];
    const ok = engineRef.current?.order(k, targetId);
    if (k === 'protect' && !ok) setRefused(true);
    if (ok) {
      dispatch({ type: 'SPEND_MASTER_ENERGY', ...(before.length ? { calmed: before } : {}) });
      if (before.length) {
        setCalmed(before);
        setNotice('calm');
      }
      setOrderCd(engineRef.current!.orderCd);
    }
  };

  const heroes = new Map(state.heroes.map((h) => [h.id, h]));
  const silenced = bets.includes('silencio');
  const done = phase === 'victory' || phase === 'defeat' || phase === 'fled';

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black">
      <div className="flex items-center gap-2 border-b border-ink-700 bg-ink-950 px-3 py-2">
        <span className={`font-mono text-sm ${exp.redPortal ? 'text-red-400' : 'text-fuchsia-300'}`}><Icon name="rook" /> {exp.redPortal ? 'Portal Vermelho · ' : ''}{battleTitle(exp) ?? `Torre · Andar ${exp.floor}`}</span>
        <span className="hidden text-xs text-slate-500 sm:inline">{exp.redPortal ? 'Sem volta, mas sem morte permanente' : exp.dungeon ? 'Sem morte permanente' : exp.guided ? 'Primeira subida: a Isel protege' : 'Morte permanente ativa'}</span>
        <div className="ml-auto flex gap-2">
          <button className="btn px-2 py-1 font-mono text-xs" onClick={toggleSpeed} disabled={done}>{speed}x</button>
          {exp.redPortal ? <span className="chip border-red-500/50 text-red-300">Saída selada</span> : confirmFlee ? (
            <>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => engineRef.current?.flee()}>Confirmar recuo</button>
              <button className="btn px-2 py-1 text-xs" onClick={() => setConfirmFlee(false)}>Continuar</button>
            </>
          ) : (
            <button className="btn btn-danger px-2 py-1 text-xs" disabled={done || trapped} title={trapped ? 'Emboscada: nos primeiros 10 s não há para onde recuar' : undefined} onClick={() => setConfirmFlee(true)}><Icon name="back" size={11} /> Recuar</button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        <canvas ref={canvasRef} width={ARENA_W * arenaScale(state.settings.graphics)} height={ARENA_H * arenaScale(state.settings.graphics)} className="pixel max-h-full w-full max-w-[1100px] rounded-lg border border-ink-700 object-contain" style={{ aspectRatio: `${ARENA_W}/${ARENA_H}` }} />
      </div>

      {notice && (
        <div role="status" className={`border-t px-3 py-1.5 text-xs font-semibold ${notice === 'panic' ? 'border-red-800 bg-red-950/60 text-red-200' : 'border-emerald-800 bg-emerald-950/50 text-emerald-200'}`}>
          {notice === 'panic' ? <PanicLines heroes={state.heroes.filter((h) => scared.current.includes(h.id) && hud.some((u) => u.id === h.id && u.panic))} /> : calmed.map(calmText).join(' ')}
        </div>
      )}
      {bets.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-emerald-900 bg-emerald-950/40 px-3 py-1.5 text-xs text-emerald-200">
          <b>Aposta dos Administradores</b>
          {bets.map((b) => <span key={b}><Icon name={BETS[b].icon} size={11} /> <b>{BETS[b].name}:</b> {BETS[b].desc}</span>)}
        </p>
      )}
      {exp.redPortal ? <p className="border-t border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-200">A voz do Mestre não atravessa o Portal Vermelho. O grupo luta sozinho.</p> : <div className="flex flex-wrap items-center gap-2 border-t border-ink-700 bg-ink-900 px-3 py-2">
        <span className="font-mono text-xs text-yellow-300" title="Ganhe Energia do Mestre cumprindo missões pessoais e o quadro do Jarvis"><Icon name="bolt" /> {state.master.energy} · Ordem do Mestre</span>
        {(Object.keys(ORDERS) as OrderKind[]).filter((k) => (k === 'rally' ? scared.current.length > 0 : k !== 'protect' || exp.heroIds.length > 1)).map((k) => (
          <button
            key={k}
            className="btn min-h-10 px-2 py-1 text-xs"
            style={{ borderColor: ORDERS[k].color + '99', color: ORDERS[k].color }}
            disabled={done || state.master.energy < 1 || orderCd > 0 || silenced || (k === 'rally' && !canRally)}
            title={ORDERS[k].desc}
            aria-pressed={k === 'protect' ? choosing : undefined}
            onClick={() => giveOrder(k)}
          >
            {ORDERS[k].name}
          </button>
        ))}
        {choosing && !done && <span className="text-xs text-cyan-200">Toque em quem deve ser protegido.</span>}
        {refused && !done && <span className="text-xs text-amber-300">Não há outro herói de frente para cobrir.</span>}
        {orderCd > 0 && !done && <span className="font-mono text-[11px] text-slate-500">recarga {orderCd.toFixed(1)}s</span>}
      </div>}

      <div className="flex gap-2 overflow-x-auto border-t border-ink-700 bg-ink-950 px-3 py-2">
        {hud.map((u) => {
          const h = heroes.get(u.id);
          if (!h) return null;
          const pct = (u.hp / u.max) * 100;
          return (
            <button key={u.id} disabled={!choosing || u.dead || done} onClick={() => giveOrder('protect', u.id)} className={`flex min-w-[140px] flex-1 items-center gap-2 rounded-lg border bg-ink-900 px-2 py-1 text-left ${u.dead ? 'border-red-900 opacity-60' : choosing ? 'border-cyan-400' : 'border-ink-700'}`}>
              <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} scale={1} gray={u.dead} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs" style={{ color: u.dead ? '#f87171' : RARITY_INFO[h.rarity].color }}>
                  {u.dead && !exp.dungeon && <><Icon name="cross" size={10} /> </>}{u.name}
                </div>
                <div className="h-1.5 overflow-hidden rounded bg-ink-950">
                  <div className="h-full transition-[width]" style={{ width: `${pct}%`, background: pct > 50 ? '#22c55e' : pct > 25 ? '#facc15' : '#ef4444' }} />
                </div>
                <div className="font-mono text-[10px] text-slate-500">{Math.ceil(u.hp)}/{Math.round(u.max)}{rebels.current.includes(u.id) && <span className="text-rose-300" title="Não aceita este Capitão: ignora doutrina e ordens nesta batalha"> · desobedece</span>}{u.panic && !u.dead && <span className="text-red-300"> · Pânico</span>}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
