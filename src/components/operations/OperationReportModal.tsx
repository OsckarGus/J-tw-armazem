import type { OperationReport } from '../../types';
import { operationById } from '../../data/operations';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';

/** Relatório de uma operação encerrada (abre uma vez, também depois de voltar ao jogo). */
export function OperationReportModal({ report: r }: { report: OperationReport }) {
  const { state, dispatch } = useGame();
  const { openHero, setTab } = useUI();
  const t = operationById(r.templateId);
  const close = () => dispatch({ type: 'OPERATION_SEEN', id: r.id });
  const total = r.survivorIds.length + r.deadIds.length;
  const people = (ids: string[], dead: boolean) => (
    <div className="flex flex-wrap justify-center gap-3">
      {ids.map((id) => {
        const h = state.heroes.find((x) => x.id === id);
        return h ? (
          <button key={id} onClick={() => openHero(id)} className="flex flex-col items-center">
            <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} scale={2} gray={dead} />
            <span className={`text-xs ${dead ? 'text-red-300' : ''}`}>{dead && '✝ '}{h.name}</span>
            {r.woundedIds.includes(id) && <span className="text-[11px] text-amber-300">Ferido</span>}
          </button>
        ) : null;
      })}
    </div>
  );
  return (
    <Modal onClose={close} className="max-w-lg">
      <div className="p-5 text-center">
        <div className="font-mono text-xs tracking-widest text-slate-500">RELATÓRIO DE OPERAÇÃO</div>
        <h2 className={`text-2xl font-bold ${r.survivorIds.length ? 'text-amber-300' : 'text-red-400'}`}>{t?.name ?? 'Operação'}</h2>
        <p className="text-sm text-slate-400">{r.survivorIds.length ? `${r.survivorIds.length} de ${total} ${r.survivorIds.length === 1 ? 'voltou' : 'voltaram'} à ilha.` : 'Ninguém voltou.'}</p>
        {r.survivorIds.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2 font-mono text-sm">
            <span className="chip py-1 text-amber-300"><Icon name="gold" /> +{r.rewards.gold}</span>
            <span className="chip py-1 text-slate-200"><Icon name="pick" /> +{r.rewards.ferro} Ferro</span>
            {r.rewards.cristal > 0 && <span className="chip py-1 text-cyan-200"><Icon name="crystal" /> +{r.rewards.cristal} Cristal</span>}
            {r.rewards.essence > 0 && <span className="chip py-1 text-amber-200"><Icon name="star" /> +{r.rewards.essence} Essência</span>}
            <span className="chip py-1 text-cyan-300">XP +{r.rewards.xp} cada</span>
          </div>
        )}
        {r.deadIds.length > 0 && <div className="mt-4"><div className="label mb-2 text-red-400">Caídos</div>{people(r.deadIds, true)}</div>}
        {r.survivorIds.length > 0 && <div className="mt-4"><div className="label mb-2">Sobreviventes</div>{people(r.survivorIds, false)}</div>}
        <div className="mt-5 flex justify-center gap-2">
          {r.deadIds.length > 0 && <button className="btn min-h-10" onClick={() => { close(); setTab('memorial'); }}>Memorial</button>}
          <button className="btn btn-primary min-h-10" onClick={close}>Fechar relatório</button>
        </div>
      </div>
    </Modal>
  );
}
