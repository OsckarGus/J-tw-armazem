import type { OperationReport } from '../../types';
import { operationById } from '../../data/operations';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { useUI } from '../../store/UIContext';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { ItemChips } from '../inventory/ItemChips';

/** Relatório de uma operação encerrada (abre uma vez, também depois de voltar ao jogo). */
export function OperationReportModal({ report: r }: { report: OperationReport }) {
  const { state, dispatch } = useGame();
  const { openHero, setTab } = useUI();
  const t = operationById(r.templateId);
  const close = () => dispatch({ type: 'OPERATION_SEEN', id: r.id });
  const homeName = state.heroes.find((h) => h.id === r.home?.heroId)?.name ?? 'O herói';
  const total = r.survivorIds.length + r.deadIds.length;
  const people = (ids: string[], dead: boolean) => (
    <div className="flex flex-wrap justify-center gap-3">
      {ids.map((id) => {
        const h = state.heroes.find((x) => x.id === id);
        return h ? (
          <button key={id} onClick={() => openHero(id)} className="flex flex-col items-center">
            <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} scale={2} gray={dead} />
            <span className={`text-xs ${dead ? 'text-red-300' : ''}`}>{dead && <><Icon name="cross" size={10} /> </>}{h.name}</span>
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
        <p className="text-sm text-slate-400">{r.survivorIds.length ? `${r.survivorIds.length} de ${total} ${r.survivorIds.length === 1 ? 'voltou' : 'voltaram'} ao Lobby.` : 'Ninguém voltou.'}</p>
        {r.home && r.home.outcome !== 'caiu' && (
          <p className={`mt-3 rounded-lg border p-3 text-sm ${r.home.outcome === 'desperto' ? 'border-amber-500/60 bg-amber-950/30 text-amber-100' : 'border-red-900/60 bg-red-950/20 text-red-200'}`}>
            {r.home.outcome === 'desperto' ? `Despertar Definitivo: ${homeName} salvou o próprio mundo. Teto 100 e +10% em todos os atributos.` : `${homeName} voltou sem conseguir salvar o próprio mundo. Nova tentativa em 7 dias.`}
          </p>
        )}
        {r.survivorIds.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2 font-mono text-sm">
            <span className="chip py-1 text-amber-300"><Icon name="gold" /> +{r.rewards.gold}</span>
            <ItemChips bag={r.rewards.items} prefix="+" names />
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
