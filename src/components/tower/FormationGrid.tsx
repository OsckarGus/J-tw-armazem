import { RivalWarning } from './RivalWarning';
import { useRef, useState } from 'react';
import type { BattlePlan, BattleRules, DoctrineId, Formation, Hero, Lane, Row } from '../../types';
import { CLASS_INFO, RARITY_INFO } from '../../data/heroData';
import { DOCTRINES, LANES3, LANE_NAME, ROW_NAME, arrange, autoFormation, coveredBy, doctrineUnlocked, moveTo } from '../../game/formation';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon } from '../ui/Icon';

/** Alcance da classe: seta curta para corpo a corpo, longa para quem ataca de longe. */
function Reach({ range }: { range: number }) {
  const len = range > 30 ? 30 : 10;
  return (
    <svg width={len + 6} height={7} viewBox={`0 0 ${len + 6} 7`} shapeRendering="crispEdges" aria-hidden>
      <rect x={0} y={3} width={len} height={1} fill="#fbbf24" strokeDasharray="2" />
      <path d={`M${len} 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z`} fill="#fbbf24" />
    </svg>
  );
}

const RULES: { id: keyof BattleRules; name: string; desc: string }[] = [
  { id: 'focusCasters', name: 'Focar conjuradores', desc: 'Preferir inimigos à distância quando der para alcançar.' },
  { id: 'retreatBelow30', name: 'Recuar abaixo de 30%', desc: 'Volta à Retaguarda até passar de 50% de vida.' },
];

interface Props {
  heroes: Hero[];
  /** Grade atual; sem `formation`, vale a posição clássica. */
  plan: BattlePlan;
  onChange: (p: BattlePlan) => void;
  onRemove: (id: string) => void;
}

/** Grade tática 3×3, com a Vanguarda à direita como na arena. Toque para escolher e mover, ou arraste. */
export function FormationGrid({ heroes, plan, onChange, onRemove }: Props) {
  const { state } = useGame();
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const manual = !!plan.formation;
  const cells: Formation = plan.formation ? arrange(heroes, plan.formation) : autoFormation(heroes);
  const at = (row: Row, lane: Lane) => heroes.find((h) => cells[h.id]?.row === row && cells[h.id].lane === lane);

  const put = (id: string, row: Row, lane: Lane) => {
    onChange({ ...plan, formation: { ...plan.formation, ...moveTo(cells, id, { row, lane }) } });
    setHeld(null);
  };
  const cellAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]')?.dataset.cell ?? null;

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setOver(null);
    if (!d?.moved) return;
    const c = cellAt(e.clientX, e.clientY);
    if (c) put(d.id, Number(c[0]) as Row, Number(c[1]) as Lane);
    setHeld(null);
  };
  const tap = (row: Row, lane: Lane) => {
    const here = at(row, lane);
    if (held && here?.id !== held) return put(held, row, lane);
    setHeld(here && here.id !== held ? here.id : null);
  };
  const chosen = heroes.find((h) => h.id === held);

  return (
    <div>
      <div className="mb-1 grid grid-cols-3 gap-1.5 text-center text-[11px] text-slate-400">
        {([2, 1, 0] as Row[]).map((r) => <span key={r}>{ROW_NAME[r]}</span>)}
      </div>
      <div
        className="grid touch-none grid-cols-3 gap-1.5 select-none"
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) {
            d.moved = true;
            setHeld(d.id);
          }
          if (d.moved) setOver(cellAt(e.clientX, e.clientY));
        }}
        onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; setOver(null); setHeld(null); }}
      >
        {LANES3.map((lane) => ([2, 1, 0] as Row[]).map((row) => {
          const h = at(row, lane);
          const cover = manual && h ? coveredBy(cells, h, heroes) : undefined;
          const active = over === `${row}${lane}` || (!!h && h.id === held);
          return (
            <button
              key={`${row}${lane}`}
              data-cell={`${row}${lane}`}
              aria-label={`${ROW_NAME[row]}, ${LANE_NAME[lane]}: ${h?.name ?? 'vazia'}`}
              onPointerDown={(e) => {
                if (!h) return;
                drag.current = { id: h.id, x: e.clientX, y: e.clientY, moved: false };
              }}
              onClick={() => tap(row, lane)}
              className={`relative flex h-20 items-center justify-center rounded-lg border ${active ? 'border-amber-400 bg-amber-400/15' : held ? 'border-dashed border-amber-500/50 bg-ink-900' : row === 0 ? 'border-fuchsia-900 bg-fuchsia-950/20' : 'border-ink-700 bg-ink-900'}`}
            >
              {h && (
                <>
                  <span className="pointer-events-none flex flex-col items-center">
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} glow={RARITY_INFO[h.rarity].color} />
                    <span className="max-w-[88px] truncate text-[11px] leading-tight">{h.name}</span>
                  </span>
                  <span className="absolute top-1/3 right-1"><Reach range={CLASS_INFO[h.heroClass].range} /></span>
                  {cover && <span className="absolute top-1 left-1" title={`${cover.name} cobre esta faixa: +10% de DEF`}><Icon name="shield" color="#93c5fd" size={12} /></span>}
                </>
              )}
            </button>
          );
        }))}
      </div>
      <div className="mt-1.5 flex min-h-10 flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        {chosen ? (
          <span className="flex items-center gap-2">Toque na casa de {chosen.name}. <button className="btn min-h-10 text-xs" onClick={() => { onRemove(chosen.id); setHeld(null); }}>Tirar do grupo</button></span>
        ) : <span>{manual ? 'Grade montada: corpo a corpo inimigo para na primeira fileira da faixa.' : 'Posição clássica. Mova alguém para ativar a proteção por faixa.'}</span>}
        <button className="btn min-h-10 text-xs" disabled={!manual} onClick={() => onChange({ ...plan, formation: undefined })}>Automático</button>
      </div>

      <RivalWarning ids={heroes.map((h) => h.id)} />

      <div className="label mt-3 mb-1">Doutrina</div>
      <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
        {(Object.keys(DOCTRINES) as DoctrineId[]).map((d) => {
          const open = doctrineUnlocked(state.lobby.rank, d);
          const on = plan.doctrine === d && open;
          return (
            <button key={d} aria-pressed={on} disabled={!open} title={DOCTRINES[d].desc} onClick={() => onChange({ ...plan, doctrine: on ? undefined : d })} className={`btn min-h-10 px-2 text-xs ${on ? 'border-amber-400 bg-amber-400/10 text-amber-200' : ''}`}>
              {DOCTRINES[d].name}{!open && <span className="text-[10px] font-normal">(Patente {DOCTRINES[d].rank})</span>}
            </button>
          );
        })}
      </div>
      {plan.doctrine && doctrineUnlocked(state.lobby.rank, plan.doctrine) && <p className="mt-1 text-xs text-slate-400">{DOCTRINES[plan.doctrine].desc}</p>}

      <div className="label mt-3 mb-1">Regras</div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {RULES.map((r) => {
          const on = !!plan.rules?.[r.id];
          return (
            <button key={r.id} role="switch" aria-checked={on} onClick={() => onChange({ ...plan, rules: { ...plan.rules, [r.id]: !on } })} className="flex min-h-11 items-center gap-2.5 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-left">
              <span className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${on ? 'justify-end bg-amber-500' : 'bg-ink-600'}`}><span className="h-4 w-4 rounded-full bg-white" /></span>
              <span className="text-xs"><span className="block text-slate-200">{r.name}</span><span className="text-slate-500">{r.desc}</span></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
