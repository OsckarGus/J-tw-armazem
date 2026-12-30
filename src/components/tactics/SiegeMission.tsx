import { useEffect, useMemo, useState } from 'react';
import type { Hero } from '../../types';
import { SIEGE_WAVES, defaultRole, siegeForces, siegeSnapshot, siegeTactic, siegeThreats, simulateSiege, type SiegeResult, type SiegeRole } from '../../game/tactics/siege';
import { tacticText } from '../../game/tactics/tactics';
import { SIEGE_WAVE_TIME, SiegeScene, TACTIC_H, TACTIC_SCALE, TACTIC_W } from '../../render/tacticScene';
import { useGame } from '../../store/GameProvider';
import { CLASS_ICON, Icon, type IconName } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { useScene } from './useScene';

const ROLES: { id: SiegeRole; name: string; icon: IconName; hint: string }[] = [
  { id: 'defesa', name: 'Defesa', icon: 'shield', hint: 'DEF e HP seguram a linha' },
  { id: 'area', name: 'Área', icon: 'fire', hint: 'Dano: ATQ e INT (Mago e Arqueiro +30%)' },
  { id: 'suporte', name: 'Suporte', icon: 'heart', hint: 'INT e AGI curam entre as ondas' },
];

/** Cerco de Ondas: distribuir o grupo em três funções e segurar 3 ondas. */
export function SiegeMission({ heroes, floor, onClose }: { heroes: Hero[]; floor: number; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const difficulty = state.settings.difficulty;
  const [roles, setRoles] = useState<Record<string, SiegeRole>>(() => Object.fromEntries(heroes.map((h) => [h.id, defaultRole(h.heroClass)])));
  const [result, setResult] = useState<SiegeResult | null>(null);
  const snapshot = useMemo(() => siegeSnapshot(heroes), [heroes]);
  const forces = siegeForces(roles, snapshot);
  const threats = siegeThreats(floor, difficulty);
  const forecast = useMemo(() => {
    const runs = Array.from({ length: 10 }, (_, i) => simulateSiege(roles, snapshot, floor, (i + 1) * 9973, difficulty));
    const loss = runs.reduce((s, r) => s + Object.values(r.hpLoss).reduce((a, b) => a + b, 0) / Math.max(1, snapshot.length), 0) / runs.length;
    return { repelled: runs.reduce((s, r) => s + r.repelled, 0) / runs.length, loss };
  }, [roles, snapshot, floor, difficulty]);

  const move = (id: string, role?: SiegeRole) =>
    setRoles((r) => ({ ...r, [id]: role ?? ROLES[(ROLES.findIndex((x) => x.id === r[id]) + 1) % ROLES.length].id }));
  const start = () => {
    const r = simulateSiege(roles, snapshot, floor, Date.now() >>> 0, difficulty);
    dispatch({ type: 'TACTIC_BEGIN', floor, heroIds: heroes.map((h) => h.id), result: siegeTactic(r) });
    setResult(r);
  };

  return (
    <Modal className="max-w-2xl" locked={!!result} onClose={onClose}>
      <div className="p-4">
        <h2 className="mb-2 text-lg font-bold text-orange-200">Cerco de Ondas</h2>
        {result ? (
          <SiegeReplay heroes={heroes} roles={roles} result={result} floor={floor} onClose={onClose} />
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-400">Segure {SIEGE_WAVES} ondas antes do chefe. Toque num herói para mudar de função ou arraste-o. Ninguém morre no cerco, mas o dano sofrido vai junto para a arena.</p>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((c) => (
                <div
                  key={c.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { const id = e.dataTransfer.getData('text'); if (id in roles) move(id, c.id); }}
                  className="min-h-40 rounded-lg border border-ink-700 bg-ink-900 p-2"
                >
                  <div className="flex items-center gap-1 text-sm font-semibold"><Icon name={c.icon} /> <span className="truncate">{c.name}</span></div>
                  <div className="font-mono text-xs text-cyan-300">{Math.round(forces[c.id])}</div>
                  <div className="mb-2 hidden text-[11px] text-slate-500 sm:block">{c.hint}</div>
                  <div className="space-y-1">
                    {heroes.filter((h) => roles[h.id] === c.id).map((h) => (
                      <button
                        key={h.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text', h.id)}
                        onClick={() => move(h.id)}
                        aria-label={`${h.name}: ${c.name}. Mudar de função`}
                        className="flex min-h-10 w-full items-center gap-1 rounded-md border border-ink-600 bg-ink-950 px-1.5 text-left text-xs hover:border-orange-400"
                      >
                        <Icon name={CLASS_ICON[h.heroClass]} /> <span className="min-w-0 truncate">{h.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-xs text-slate-400">
                Força da linha <span className="text-cyan-300">{forces.defesa ? Math.round(forces.defesa + forces.area) : 0}</span> · ameaça das ondas {threats.map(Math.round).join(' / ')} (±10%)
                <div>Previsão: <span className="text-emerald-300">{forecast.repelled.toFixed(1)} de {SIEGE_WAVES} ondas</span>, <span className="text-amber-300">−{Math.round(forecast.loss * 100)}% de vida</span></div>
                {!forces.defesa && <div className="text-red-300">Sem ninguém na defesa, a linha cai na primeira onda.</div>}
              </div>
              <div className="flex gap-2">
                <button className="btn min-h-10" onClick={onClose}>Voltar</button>
                <button className="btn btn-primary min-h-10" onClick={start}>Iniciar cerco</button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function SiegeReplay({ heroes, roles, result, floor, onClose }: { heroes: Hero[]; roles: Record<string, SiegeRole>; result: SiegeResult; floor: number; onClose: () => void }) {
  const [scene] = useState(() => new SiegeScene(heroes, roles, result.waves, floor));
  const [wave, setWave] = useState(0);
  const ref = useScene((ctx, dt) => scene.draw(ctx, dt));
  useEffect(() => {
    const t = setInterval(() => setWave(scene.wave), 100);
    return () => clearInterval(t);
  }, [scene]);
  const over = wave >= result.waves.length;
  return (
    <>
      <canvas ref={ref} width={TACTIC_W * TACTIC_SCALE} height={TACTIC_H * TACTIC_SCALE} className="pixel w-full rounded-lg border border-ink-700" style={{ aspectRatio: `${TACTIC_W}/${TACTIC_H}` }} />
      <ol className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        {Array.from({ length: SIEGE_WAVES }, (_, i) => {
          const w = result.waves[i];
          const known = i < wave;
          return (
            <li key={i} className={`rounded-md border px-2 py-1.5 ${!known || !w ? 'border-ink-700 text-slate-500' : w.won ? 'border-emerald-600 text-emerald-300' : 'border-red-700 text-red-300'}`}>
              Onda {i + 1}
              <span className="block font-semibold">{known && w ? (w.won ? 'Repelida' : 'Linha rompida') : i === wave && w ? 'Em combate' : over ? 'Não enfrentada' : '...'}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 text-center">
        {over ? (
          <>
            <p className="first-letter:uppercase text-sm font-semibold text-amber-200">{tacticText(siegeTactic(result)).join(' · ')}</p>
            <button className="btn btn-primary mt-3 min-h-10" onClick={onClose}>Voltar à preparação</button>
          </>
        ) : (
          <button className="btn min-h-10 text-xs" onClick={onClose}>Pular (faltam {Math.ceil((result.waves.length - wave) * SIEGE_WAVE_TIME)} s)</button>
        )}
      </div>
    </>
  );
}
