import { useState } from 'react';
import type { Hero } from '../../types';
import { MAX_ALERT, RUSH_ALERT, STEALTH_ZONES, stealthChance, stealthResult, stealthStep, startStealth, type StealthChoice } from '../../game/tactics/stealth';
import { tacticText } from '../../game/tactics/tactics';
import { StealthScene, TACTIC_H, TACTIC_SCALE, TACTIC_W } from '../../render/tacticScene';
import { useGame } from '../../store/GameProvider';
import { Icon, type IconName } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { useScene } from './useScene';

const CHOICES: { id: StealthChoice; name: string; icon: IconName; hint: string }[] = [
  { id: 'sombras', name: 'Pelas sombras', icon: 'moon', hint: 'Teste de AGI do mais ágil' },
  { id: 'distracao', name: 'Criar distração', icon: 'fire', hint: 'Teste de INT do mais astuto' },
  { id: 'avancar', name: 'Avançar rápido', icon: 'boot', hint: `Sem teste, +${RUSH_ALERT} de alerta` },
];
const DONE: Record<StealthChoice, string> = { sombras: 'pelas sombras', distracao: 'com uma distração', avancar: 'correndo' };

/** Reconhecimento Furtivo: 5 zonas, uma escolha em cada. */
export function StealthMission({ heroes, floor, onClose }: { heroes: Hero[]; floor: number; onClose: () => void }) {
  const { dispatch } = useGame();
  const [run, setRun] = useState(() => startStealth(heroes, floor, Date.now()));
  const [scene] = useState(() => new StealthScene(heroes));
  const ref = useScene((ctx, dt) => scene.draw(ctx, dt, run));
  const result = stealthResult(run);
  const last = run.steps[run.steps.length - 1];

  const choose = (c: StealthChoice) => {
    const next = stealthStep(run, c);
    setRun(next);
    const r = stealthResult(next);
    if (r) dispatch({ type: 'TACTIC_FINISH', result: r });
  };

  return (
    <Modal className="max-w-2xl" locked>
      <div className="p-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-indigo-200">Reconhecimento Furtivo</h2>
          <span className="font-mono text-xs text-slate-400">zona {Math.min(STEALTH_ZONES, run.steps.length + 1)}/{STEALTH_ZONES}</span>
        </div>
        <canvas ref={ref} width={TACTIC_W * TACTIC_SCALE} height={TACTIC_H * TACTIC_SCALE} className="pixel w-full rounded-lg border border-ink-700" style={{ aspectRatio: `${TACTIC_W}/${TACTIC_H}` }} />
        <div className="mt-2">
          <div className="flex justify-between font-mono text-xs"><span className="text-slate-400">Alerta</span><span className={run.alert > 65 ? 'text-red-300' : 'text-amber-200'}>{run.alert}/{MAX_ALERT}</span></div>
          <div className="mt-0.5 h-2 overflow-hidden rounded bg-ink-950" role="progressbar" aria-label="Alerta" aria-valuenow={run.alert} aria-valuemax={MAX_ALERT}>
            <div className="h-full transition-[width]" style={{ width: `${run.alert}%`, background: run.alert > 65 ? '#ef4444' : run.alert > 35 ? '#f59e0b' : '#eab308' }} />
          </div>
        </div>
        <p className="mt-2 min-h-5 text-sm text-slate-300" aria-live="polite">
          {result
            ? run.detected
              ? 'O alarme soou. O grupo recuou, mas o chefe já espera por vocês.'
              : 'Cinco zonas sem alarme. O ponto fraco do chefe está mapeado.'
            : last
              ? last.success ? `O grupo passou ${DONE[last.choice]}. +${last.alert} de alerta.` : `Um guarda desconfiou. +${last.alert} de alerta.`
              : 'A guarda já anda desconfiada. Passe pelas 5 zonas sem o alerta chegar a 100.'}
        </p>
        {result ? (
          <div className="mt-3 text-center">
            <p className={`text-sm font-semibold first-letter:uppercase ${run.detected ? 'text-red-300' : 'text-emerald-300'}`}>{tacticText(result).join(' · ')}</p>
            <button className="btn btn-primary mt-3 min-h-10" onClick={onClose}>Voltar à preparação</button>
          </div>
        ) : (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {CHOICES.map((c) => (
                <button key={c.id} className="btn min-h-12 flex-col items-start !gap-0 text-left" onClick={() => choose(c.id)}>
                  <span className="flex w-full items-center gap-1.5 text-sm"><Icon name={c.icon} /> {c.name}{c.id !== 'avancar' && <span className="ml-auto font-mono text-cyan-300">{Math.round(stealthChance(run, c.id) * 100)}%</span>}</span>
                  <span className="text-[11px] font-normal text-slate-400">{c.hint}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Passar com sucesso soma 5 a 10 de alerta; falhar soma 25 a 40. Sair agora conta como detecção.</p>
            <button className="btn mt-2 min-h-10 text-xs" onClick={onClose}>Abandonar reconhecimento</button>
          </>
        )}
      </div>
    </Modal>
  );
}
