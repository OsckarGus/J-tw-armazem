import { nounOf } from '../../game/sex';
import { WORN } from '../../game/durability';
import { SQUAD_INFO, SQUAD_NUMBERS, squadIds } from '../../game/squads';
import { BETS, type BetId } from '../../data/bets';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/GameProvider';
import { BattleEngine, ORDERS, ORDER_COOLDOWN, type OrderKind } from '../../game/battle/engine';
import { SCAR_HP } from '../../game/feats';
import { battleTitle } from '../../game/promotionTrial';
import { calmText, expeditionPanic } from '../../game/panic';
import { PanicLines } from './PanicLines';
import { battleOptionsFor } from '../../game/battleOptions';
import { ARENA_H, ARENA_W, DungeonRenderer, arenaScale } from '../../render/dungeon';
import { RARITY_INFO } from '../../data/heroData';
import { HeroFace } from '../heroes/HeroFace';
import { expressionOf, type Expression } from '../../render/face/expression';
import { KIND_INFO, floorKind } from '../../data/floorModes';
import { chapterOf } from '../../game/towerLore';
import { Icon, type IconName } from '../ui/Icon';
import { OrnateFrame } from '../ui/OrnateFrame';

const END_DELAY = 2.6;

interface HudUnit {
  id: string;
  name: string;
  hp: number;
  max: number;
  dead: boolean;
  panic: boolean;
  /** Fração que resta da arma na mão; null sem arma. */
  arm: number | null;
  expr: Expression;
}

/** Ícone e nome curto de cada Ordem, para caber no botão redondo. */
const ORDER_LOOK: Record<OrderKind, [IconName, string]> = {
  focus: ['target', 'Focar'], defend: ['shield', 'Defender'], heal: ['heart', 'Curar'], advance: ['swords', 'Avançar'], protect: ['person', 'Proteger'], rally: ['flag', 'Encorajar'], contain: ['hand', 'Conter'],
};
const RING = 2 * Math.PI * 22;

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
  const [front, setFront] = useState<'victory' | 'defeat' | null>(null);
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
  /** Briga no grupo: quem atacou quem, enquanto durar. */
  const [brawl, setBrawl] = useState<{ from: string; to: string } | null>(null);
  const cooldown = useRef(ORDER_COOLDOWN);
  /** Regras da Aposta abertas: no começo da luta e ao tocar no selo. */
  const [showBets, setShowBets] = useState(true);

  if (!engineRef.current) {
    const party = exp.heroIds.map((id) => state.heroes.find((h) => h.id === id)!).filter(Boolean);
    const opts = battleOptionsFor(state, exp.heroIds);
    rebels.current = opts.disobey ?? [];
    cooldown.current = opts.orderCooldown ?? ORDER_COOLDOWN;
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
        setHud(eng.heroes.map((u) => ({ id: u.hero!.id, name: u.name, hp: u.hp, max: u.maxHp, dead: u.dead, panic: !!u.panic, arm: u.arm ? u.arm.left / u.arm.max : null, expr: expressionOf(u.hero!, { hp: u.hp / u.maxHp, panic: !!u.panic, resolve: renderer.captainId === u.hero!.id && eng.phase === 'fight' }) })));
        setCanRally(eng.canRally);
        const mad = eng.heroes.find((u) => u.assault && !u.dead);
        const prey = mad && eng.heroes.find((u) => u.id === mad.assault);
        setBrawl((old) => (!mad || !prey ? null : old?.from === mad.name && old.to === prey.name ? old : { from: mad.name, to: prey.name }));
        setPhase(eng.phase);
        setOrderCd(eng.orderCd);
        setTrapped(eng.trapped);
        setBets(eng.bets);
        setFront(eng.flankState);
      }
      if (eng.done) {
        endT += real;
        if (endT > (eng.phase === 'fled' ? 1.2 : END_DELAY) && !resolved.current) {
          resolved.current = true;
          const outcome = eng.phase === 'victory' ? 'victory' : eng.phase === 'defeat' ? 'defeat' : 'fled';
          dispatch({ type: 'RESOLVE_EXPEDITION', outcome, deadIds: eng.deadHeroIds, lowHpIds: eng.lowHpHeroIds(SCAR_HP), limitBreaks: eng.limitBreaks, clutchIds: eng.clutchHeroIds, report: eng.report });
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [dispatch, stateRef]);

  const hasBets = bets.length > 0;
  useEffect(() => {
    if (!hasBets) return;
    const id = setTimeout(() => setShowBets(false), 9000);
    return () => clearTimeout(id);
  }, [hasBets]);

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

  const ranked = !exp.dungeon && !exp.trial && !exp.redPortal;
  // o nome do esquadrão só aparece se o segundo grupo inteiro vier dele
  const sameSquad = exp.flank && SQUAD_NUMBERS.find((n) => exp.flank!.heroIds.every((id) => squadIds(state, n).includes(id)));
  const flankSquad = sameSquad ? SQUAD_INFO[sameSquad].name : '2º grupo';
  const kind = KIND_INFO[exp.ambush ? 'investigacao' : floorKind(exp.floor)];
  const fate = exp.redPortal ? 'Sem volta, mas sem morte permanente' : exp.dungeon ? 'Sem morte permanente' : exp.guided ? 'Primeira subida: a Isel protege' : 'Morte permanente ativa';
  const orders = (Object.keys(ORDERS) as OrderKind[]).filter((k) => (k === 'contain' ? !!brawl : k === 'rally' ? scared.current.length > 0 : k !== 'protect' || exp.heroIds.length > 1));

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black">
      {/* bússola: onde o grupo está */}
      <header className="relative flex items-center gap-2 border-b border-slate-700 bg-[linear-gradient(180deg,#141a26,#07090f)] px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 bg-ink-950 font-mono text-base font-bold shadow-[inset_0_0_0_3px_#1b2230] ${exp.redPortal ? 'border-red-500 text-red-300' : 'border-slate-400 text-slate-100'}`} aria-hidden>
            {ranked ? exp.floor : <Icon name={exp.redPortal ? 'skull' : exp.trial ? 'star' : 'rook'} size={18} />}
          </span>
          <div className="min-w-0">
            <div className={`truncate font-mono text-sm ${exp.redPortal ? 'text-red-300' : 'text-slate-100'}`}>{exp.redPortal ? 'Portal Vermelho · ' : ''}{battleTitle(exp) ?? <>Andar {exp.floor} <span className="text-fuchsia-300">· {exp.ambush ? 'Emboscada' : kind.name}</span></>}</div>
            <div className="truncate text-[11px] text-slate-400">{ranked && <>{chapterOf(exp.floor).title} · </>}{fate}</div>
          </div>
          {hasBets && <button className="chip min-h-10 min-w-10 shrink-0 justify-center border-emerald-600 px-2 text-emerald-200" aria-label="Aposta dos Administradores" aria-expanded={showBets} onClick={() => setShowBets(!showBets)}><Icon name="crown" size={12} /><span className="hidden sm:inline">Aposta</span></button>}
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button className="btn min-h-10 min-w-10 px-2 font-mono text-xs" onClick={toggleSpeed} disabled={done} aria-label={`Velocidade ${speed}x`}>{speed}x</button>
          {exp.redPortal ? <span className="chip border-red-500/50 text-red-300">Saída selada</span> : confirmFlee ? (
            <>
              <button className="btn btn-danger min-h-10 px-2 text-xs" onClick={() => engineRef.current?.flee()}>Confirmar recuo</button>
              <button className="btn min-h-10 px-2 text-xs" onClick={() => setConfirmFlee(false)}>Continuar</button>
            </>
          ) : (
            <button className="btn btn-danger min-h-10 min-w-10 px-2 text-xs" aria-label="Recuar" disabled={done || trapped} title={trapped ? 'Emboscada: nos primeiros 10 s não há para onde recuar' : undefined} onClick={() => setConfirmFlee(true)}><Icon name="back" size={12} /><span className="hidden sm:inline">Recuar</span></button>
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col sm:flex-row">
        {/* grupo: fileira em cima no celular, coluna à esquerda no desktop */}
        <ul className="z-10 flex w-full shrink-0 flex-row justify-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-[#07090f] p-1.5 sm:w-52 sm:flex-col sm:justify-start sm:gap-2 sm:overflow-x-visible sm:overflow-y-auto sm:border-r sm:border-b-0 sm:p-2" aria-label="Grupo">
          {hud.map((u) => {
            const h = heroes.get(u.id);
            if (!h) return null;
            const pct = (u.hp / u.max) * 100;
            const rebel = rebels.current.includes(u.id);
            const note = u.dead ? (exp.dungeon ? 'Caiu' : nounOf(h, 'Morto')) : u.panic ? 'Pânico' : brawl?.from === u.name ? 'Traiu' : rebel ? 'Desobedece' : u.arm === null ? 'S/ arma' : '';
            return (
              <li key={u.id} className="w-[60px] shrink-0 sm:w-auto">
                <button disabled={!choosing || u.dead || done} onClick={() => giveOrder('protect', u.id)} aria-label={`${u.name}: HP ${Math.ceil(u.hp)} de ${Math.round(u.max)}, Energia ${Math.floor(h.energy)}${u.dead ? '' : u.arm === null ? `, ${nounOf(h, 'desarmado')}` : `, arma ${Math.ceil(u.arm * 100)}%`}${note ? `, ${note}` : ''}`}
                  title={rebel ? 'Não aceita este Capitão: ignora doutrina e ordens nesta batalha' : undefined}
                  className={`flex w-full flex-col items-center gap-1 text-left sm:flex-row sm:gap-2 ${choosing && !u.dead ? 'outline-2 outline-offset-1 outline-cyan-300' : ''}`}>
                  <span className={`relative block h-10 w-10 shrink-0 overflow-hidden border-2 ${u.panic && !u.dead ? 'bg-red-950' : 'bg-slate-800'}`} style={{ borderColor: u.dead ? '#7f1d1d' : RARITY_INFO[h.rarity].color }}>
                    <HeroFace hero={h} expr={u.expr} gray={u.dead} className="-m-0.5 h-10 w-10" />
                    {u.dead && <span className="absolute inset-0 grid place-items-center bg-black/45 text-red-400"><Icon name="cross" size={20} /></span>}
                  </span>
                  <span className="w-full min-w-0 flex-1">
                    <span className="hidden truncate text-xs sm:block" style={{ color: u.dead ? '#f87171' : RARITY_INFO[h.rarity].color }}>{u.name}</span>
                    <span className="block h-1.5 overflow-hidden bg-slate-900 ring-1 ring-black sm:h-2"><span className="block h-full transition-[width]" style={{ width: `${pct}%`, background: pct > 50 ? '#22c55e' : pct > 25 ? '#facc15' : '#ef4444' }} /></span>
                    <span className="mt-0.5 block h-1 overflow-hidden bg-slate-900 ring-1 ring-black"><span className="block h-full bg-sky-400" style={{ width: `${h.energy}%` }} /></span>
                    <span className="mt-0.5 block h-[3px] overflow-hidden bg-slate-900 ring-1 ring-black" title="Durabilidade da arma"><span className="block h-full" style={{ width: `${(u.arm ?? 0) * 100}%`, background: (u.arm ?? 0) < WORN ? '#ef4444' : '#cbd5e1' }} /></span>
                    <span className="mt-0.5 hidden font-mono text-[11px] text-slate-400 sm:block">{Math.ceil(u.hp)}/{Math.round(u.max)}{note && <span className={u.panic || u.dead ? 'text-red-300' : 'text-rose-300'}> · {note}</span>}</span>
                    {note && <span className={`block truncate text-center text-[10px] leading-tight sm:hidden ${u.panic || u.dead ? 'text-red-300' : 'text-rose-300'}`}>{note}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="relative flex min-w-0 flex-1 items-center justify-center p-1 sm:p-2">
          <canvas ref={canvasRef} width={ARENA_W * arenaScale(state.settings.graphics)} height={ARENA_H * arenaScale(state.settings.graphics)} className="pixel max-h-full w-full max-w-[1100px] object-contain" style={{ aspectRatio: `${ARENA_W}/${ARENA_H}` }} />

          {exp.flank && (
            <p role="status" className={`absolute bottom-2 left-2 max-w-[45%] border-l-4 bg-black/75 px-2 py-1 text-xs sm:bottom-4 sm:left-4 ${front === 'defeat' ? 'border-red-500 text-red-200' : front ? 'border-sky-400 text-sky-200' : 'border-slate-400 text-slate-200'}`}>
              <b>{exp.flank.kind === 'flanco' ? 'Flanco' : 'Suprimentos'} · {flankSquad}:</b>{' '}
              {front === 'defeat' ? (exp.flank.kind === 'flanco' ? 'o flanco caiu' : 'o comboio caiu') : front ? (exp.flank.kind === 'flanco' ? 'flanco seguro' : 'entregues') : exp.flank.kind === 'flanco' ? 'segurando…' : 'a caminho…'}
            </p>
          )}

          {/* avisos do Sistema, por cima da arena */}
          <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-col items-center gap-2">
            {brawl && !done && (
              <OrnateFrame role="alert" tone="rubi" className="w-full max-w-xl px-4 py-3 text-xs font-semibold text-red-200">
                {brawl.from} se voltou contra {brawl.to} para tomar a arma!
              </OrnateFrame>
            )}
            {notice && (
              <OrnateFrame role="status" tone={notice === 'panic' ? 'rubi' : 'jade'} className={`w-full max-w-xl px-4 py-3 text-xs font-semibold ${notice === 'panic' ? 'text-red-200' : 'text-emerald-200'}`}>
                {notice === 'panic' ? <PanicLines heroes={state.heroes.filter((h) => scared.current.includes(h.id) && hud.some((u) => u.id === h.id && u.panic))} /> : calmed.map(calmText).join(' ')}
              </OrnateFrame>
            )}
            {hasBets && showBets && (
              <OrnateFrame role="status" tone="jade" className="w-full max-w-xl px-4 py-3 text-xs text-emerald-100">
                <b className="block text-emerald-300">Aposta dos Administradores</b>
                {bets.map((b) => <p key={b} className="mt-1"><Icon name={BETS[b].icon} size={11} /> <b>{BETS[b].name}:</b> {BETS[b].desc}</p>)}
              </OrnateFrame>
            )}
          </div>

          {/* Ordens do Mestre */}
          {exp.redPortal ? (
            <p className="absolute right-3 bottom-3 max-w-72 border border-red-900 bg-red-950/80 px-3 py-2 text-xs text-red-200">A voz do Mestre não atravessa o Portal Vermelho. O grupo luta sozinho.</p>
          ) : (
            <div className="absolute right-2 bottom-2 flex flex-col items-end gap-1.5 sm:right-4 sm:bottom-4">
              {(choosing || refused) && !done && <span className={`bg-black/80 px-2 py-1 text-xs ${choosing ? 'text-cyan-200' : 'text-amber-300'}`}>{choosing ? 'Toque em quem deve ser protegido.' : 'Não há outro herói de frente para cobrir.'}</span>}
              <span className="bg-black/70 px-2 py-0.5 font-mono text-xs text-yellow-300" title="Ganhe Energia do Mestre cumprindo missões pessoais e o quadro do Jarvis"><Icon name="bolt" /> {state.master.energy} · Ordens</span>
              <div className="flex max-w-[176px] flex-wrap justify-end gap-x-2 gap-y-1.5 sm:max-w-none">
                {orders.map((k) => {
                  const off = done || state.master.energy < 1 || (orderCd > 0 && k !== 'contain') || silenced || (k === 'contain' && !engineRef.current?.canContain) || (k === 'rally' && !canRally);
                  const [icon, short] = ORDER_LOOK[k];
                  return (
                    <button key={k} disabled={off} title={`${ORDERS[k].name}: ${ORDERS[k].desc}`} aria-label={ORDERS[k].name} aria-pressed={k === 'protect' ? choosing : undefined} onClick={() => giveOrder(k)} className="group flex w-[50px] flex-col items-center gap-0.5">
                      <span className="relative grid h-12 w-12 place-items-center rounded-full border-2 bg-ink-950/90 transition group-active:scale-95 group-disabled:opacity-55" style={{ borderColor: choosing && k === 'protect' ? '#ffffff' : ORDERS[k].color + '88', color: ORDERS[k].color }}>
                        <Icon name={icon} size={20} />
                        {orderCd > 0 && !done && k !== 'contain' && (
                          <svg viewBox="0 0 48 48" className="absolute -inset-0.5 -rotate-90" aria-hidden>
                            <circle cx="24" cy="24" r="22" fill="none" stroke={ORDERS[k].color} strokeWidth="3" strokeDasharray={RING} strokeDashoffset={RING * Math.min(1, orderCd / cooldown.current)} className="transition-[stroke-dashoffset] duration-200 ease-linear" />
                          </svg>
                        )}
                      </span>
                      <span className="bg-black/60 text-[10px] leading-tight text-slate-200 group-disabled:text-slate-500">{short}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
