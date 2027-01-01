import { useState } from 'react';
import type { Hero, Sector, SectorChoice } from '../../types';
import { INVESTIGATION, SECTORS, alertRange, choicesFor, intelOf, intelText, sectorChance } from '../../game/tactics/investigation';
import { StealthScene, TACTIC_H, TACTIC_SCALE, TACTIC_W } from '../../render/tacticScene';
import { useGame } from '../../store/GameProvider';
import { useScene } from '../tactics/useScene';
import { Icon, type IconName } from '../ui/Icon';
import { Modal } from '../ui/Modal';

const SECTOR: Record<Sector, { name: string; icon: IconName; text: string }> = {
  patrulha: { name: 'Patrulha', icon: 'boot', text: 'Guardas em ronda. Dá para contornar.' },
  armadilha: { name: 'Armadilha', icon: 'trap', text: 'Fios no chão. Desarmar marca a armadilha no mapa.' },
  arquivo: { name: 'Arquivo', icon: 'scroll', text: 'Registros do Administrador. Investigar rende uma pista.' },
  sentinela: { name: 'Sentinela', icon: 'eye', text: 'Um olho que não dorme. Falhar aqui soma o dobro de Alerta.' },
};
const CHOICE: Record<SectorChoice, { name: string; icon: IconName; hint: string }> = {
  esgueirar: { name: 'Esgueirar', icon: 'moon', hint: 'Furtividade: o mais ágil do grupo' },
  desarmar: { name: 'Desarmar', icon: 'trap', hint: 'Percepção do grupo' },
  investigar: { name: 'Investigar', icon: 'scroll', hint: 'Percepção e Inteligência' },
  avancar: { name: 'Avançar', icon: 'next', hint: 'Sem teste' },
};
const span = ([a, b]: [number, number]) => (a === b ? `+${a}` : `+${a} a ${b}`);

/** Andar de Investigação: mapa de 6 setores, uma escolha em cada. */
export function InvestigationView() {
  const { state, dispatch } = useGame();
  const run = state.expedition!.investigation!;
  const heroes = state.expedition!.heroIds.map((id) => state.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const [leaving, setLeaving] = useState(false);
  const [scene] = useState(() => new StealthScene(heroes, run.sectors.map((s) => SECTOR[s].icon)));
  const ref = useScene((ctx, dt) => scene.draw(ctx, dt, run));
  const at = run.steps.length;
  const last = run.steps[at - 1];
  const sector = run.sectors[Math.min(at, SECTORS - 1)];
  const intel = intelOf(run);
  const end = () => dispatch({ type: 'INVESTIGATE', choice: null });

  const outcome = !last ? 'Atravesse os 6 setores sem o Alerta chegar a 100.'
    : last.choice === 'avancar' ? `O grupo passou correndo. +${last.alert} de Alerta.`
      : last.success ? `${last.choice === 'investigar' ? 'Pista encontrada.' : last.choice === 'desarmar' ? 'Armadilha desarmada.' : 'Ninguém viu.'} +${last.alert} de Alerta.`
        : `${last.choice === 'investigar' ? 'Uma estante caiu.' : last.choice === 'desarmar' ? 'O fio estalou.' : 'Alguém ouviu passos.'} +${last.alert} de Alerta.`;

  return (
    <Modal className="max-w-2xl" locked>
      <div className="p-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-indigo-200">Investigação · Andar {run.floor}</h2>
          <span className="flex gap-3 font-mono text-xs text-slate-300">
            <span title="Pistas"><Icon name="scroll" /> {run.clues}/2</span>
            <span title="Armadilhas desarmadas"><Icon name="trap" /> {run.traps}/1</span>
          </span>
        </div>
        <canvas ref={ref} width={TACTIC_W * TACTIC_SCALE} height={TACTIC_H * TACTIC_SCALE} className="pixel w-full rounded-lg border border-ink-700" style={{ aspectRatio: `${TACTIC_W}/${TACTIC_H}` }} />
        <ol className="mt-2 grid grid-cols-6 gap-1 text-center text-[11px]">
          {run.sectors.map((s, i) => {
            const step = run.steps[i];
            const color = i === at && !run.done ? 'border-cyan-400 text-cyan-200' : !step ? 'border-ink-700 text-slate-400' : step.choice === 'avancar' ? 'border-ink-600 text-slate-300' : step.success ? 'border-emerald-600 text-emerald-300' : 'border-red-700 text-red-300';
            return <li key={i} className={`rounded-md border bg-ink-900 px-0.5 py-1 ${color}`}><Icon name={SECTOR[s].icon} size={12} className="mx-auto block" /><span className="hidden sm:inline">{SECTOR[s].name}</span><span className="sm:hidden">{i + 1}</span></li>;
          })}
        </ol>
        <div className="mt-2">
          <div className="flex justify-between font-mono text-xs"><span className="text-slate-400">Alerta</span><span className={run.alert > 65 ? 'text-red-300' : 'text-amber-200'}>{run.alert}/{INVESTIGATION.max}</span></div>
          <div className="mt-0.5 h-2 overflow-hidden rounded bg-ink-950" role="progressbar" aria-label="Alerta" aria-valuenow={run.alert} aria-valuemax={INVESTIGATION.max}>
            <div className="h-full transition-[width]" style={{ width: `${run.alert}%`, background: run.alert > 65 ? '#ef4444' : run.alert > 35 ? '#f59e0b' : '#eab308' }} />
          </div>
        </div>
        <p className="mt-2 min-h-5 text-sm text-slate-300" aria-live="polite">{outcome}</p>

        {run.done ? (
          <div className="mt-3 text-center">
            {intel ? (
              <p className="text-sm text-emerald-300">Dossiê {intel}: {intelText(intel)}.</p>
            ) : (
              <p className="text-sm text-red-300">O Alerta chegou a 100. Os inimigos atacam primeiro, com +25% de ATQ, e quem cair morre.</p>
            )}
            <button className={`btn mt-3 min-h-11 ${intel ? 'btn-primary' : 'btn-danger'}`} onClick={end}>{intel ? 'Voltar com o Dossiê' : 'Lutar'}</button>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm"><b className="text-cyan-200">Setor {at + 1}: {SECTOR[sector].name}.</b> <span className="text-slate-400">{SECTOR[sector].text}</span></p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {choicesFor(sector).map((c) => (
                <button key={c} className="btn min-h-12 flex-col items-start !gap-0.5 text-left" onClick={() => dispatch({ type: 'INVESTIGATE', choice: c })}>
                  <span className="flex w-full items-center gap-1.5 text-sm"><Icon name={CHOICE[c].icon} /> {CHOICE[c].name}{c !== 'avancar' && <span className="ml-auto font-mono text-cyan-300">{Math.round(sectorChance(run, c) * 100)}%</span>}</span>
                  <span className="text-[11px] font-normal text-slate-400">{CHOICE[c].hint}</span>
                  <span className="font-mono text-[11px] font-normal text-slate-400">{span(alertRange(run, c, true))}{c !== 'avancar' && <span className="text-red-300">, falha {span(alertRange(run, c, false))}</span>}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {leaving ? (
                <><span className="text-red-300">Sair agora é ser descoberto: começa a emboscada.</span><button className="btn btn-danger text-xs" onClick={end}>Sair e lutar</button><button className="btn text-xs" onClick={() => setLeaving(false)}>Ficar</button></>
              ) : <button className="btn text-xs" onClick={() => setLeaving(true)}>Abandonar</button>}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
