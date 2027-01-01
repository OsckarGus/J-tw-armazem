import { IconText, StarCount } from '../ui/IconText';
import { useMemo, useState } from 'react';
import type { Hero } from '../../types';
import { CLASS_INFO, RARITY_INFO } from '../../data/heroData';
import { INFUSE_SHARE, MAX_FODDER, MAX_INFUSIONS, infusionGain, opCost, synthError, transferChance, type SynthOp } from '../../game/synthesis';
import { onIsland } from '../../game/availability';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Modal } from '../ui/Modal';
import { Stars } from '../ui/Stars';
import { RitualCanvas } from './RitualCanvas';
import { DecomposePanel, SoulStonesPanel } from './SoulPanels';
import { TransferPicker, type TransferChoice } from './TransferPicker';
import { Icon } from '../ui/Icon';

type Kind = SynthOp['kind'];
type Tab = Kind | 'decompose' | 'stones';
const OPS: { kind: Tab; label: string; desc: string; color: string }[] = [
  { kind: 'transfer', label: 'Transferir Habilidade', desc: 'Sacrifica 1 doador para passar uma magia ou traço ao receptor. Pode falhar: a chance aparece antes.', color: '#a855f7' },
  { kind: 'infuse', label: 'Infundir Atributos', desc: `Sacrifica até ${MAX_FODDER} doadores. Cada um passa ${INFUSE_SHARE * 100}% dos atributos base por estrela que tem. Sempre dá certo, até ${MAX_INFUSIONS} doadores por herói.`, color: '#22d3ee' },
  { kind: 'decompose', label: 'Decompor', desc: 'Desfaz um herói em Pedras de Alma: estrelas ao quadrado, mais 1 a cada 10 níveis. Não há volta, e os Parceiros dele sentem.', color: '#a5b4fc' },
  { kind: 'stones', label: 'Pedras de Alma', desc: 'O que fazer com o que sobrou de quem se foi.', color: '#fde68a' },
];
const STAT_LABEL = { hp: 'HP', atk: 'ATQ', def: 'DEF', agi: 'AGI', int: 'INT' } as const;

/** Câmara de Síntese: transferir e infundir com ritual, Decompor e os usos das Pedras de Alma. */
export function SynthesisChamber({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const alive = useMemo(() => onIsland(state).sort((a, b) => b.rarity - a.rarity || b.level - a.level), [state.heroes, state.operations]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mainId, setMainId] = useState(alive[0]?.id ?? '');
  const [tab, setTab] = useState<Tab>('transfer');
  const kind: Kind = tab === 'infuse' ? 'infuse' : 'transfer';
  const [fodderIds, setFodderIds] = useState<string[]>([]);
  const [choice, setChoice] = useState<TransferChoice>({});
  const [ritual, setRitual] = useState<{ main: Hero; fodder: Hero[] } | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const main = alive.find((h) => h.id === mainId);
  const fodder = fodderIds.map((id) => alive.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const op: SynthOp = kind === 'transfer' ? { kind, ...choice } : { kind };
  const error = main ? synthError(state, main.id, fodderIds, op) : 'Escolha um herói principal.';
  const cost = main ? opCost(op, main, Math.max(1, fodder.length)) : null;
  const gain = kind === 'infuse' && fodder.length ? infusionGain(fodder) : null;
  const color = OPS.find((o) => o.kind === tab)!.color;

  const toggle = (id: string) => {
    setResult(null);
    if (kind === 'transfer') {
      setFodderIds((f) => (f[0] === id ? [] : [id]));
      setChoice({});
      return;
    }
    setFodderIds((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length < MAX_FODDER ? [...f, id] : f));
  };

  const finish = () => {
    if (!ritual) return;
    const before = ritual.main;
    dispatch({ type: 'SYNTHESIZE', mainId: before.id, fodderIds: ritual.fodder.map((f) => f.id), op, roll: Math.random() });
    setResult(kind === 'infuse' ? `${before.name} ficou mais forte.` : 'Ritual concluído. Veja o resultado no terminal do Jarvis e na ficha.');
    setRitual(null);
    setFodderIds([]);
    setChoice({});
  };

  if (ritual) {
    return (
      <Modal locked className="max-w-2xl">
        <div className="p-3">
          <RitualCanvas main={ritual.main} fodder={ritual.fodder} color={color} onDone={finish} />
          <p className="mt-2 text-center font-mono text-xs text-slate-400">O círculo de síntese está ativo…</p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} className="max-w-4xl">
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-fuchsia-200"><Icon name="flask" size={16} /> Câmara de Síntese</h2>
            <p className="text-xs text-slate-400">Quem é sacrificado some para sempre e não vai ao Memorial.</p>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="mb-1 grid grid-cols-2 gap-1 sm:grid-cols-4" role="tablist">
          {OPS.map((o) => (
            <button key={o.kind} role="tab" aria-selected={tab === o.kind} onClick={() => { setTab(o.kind); setFodderIds([]); setChoice({}); setResult(null); }} className={`min-h-11 rounded-t-lg border-b-2 px-3 text-sm font-semibold transition ${tab === o.kind ? 'bg-ink-800' : 'border-ink-700 text-slate-400'}`} style={tab === o.kind ? { borderColor: o.color, color: o.color } : undefined}>
              {o.label}
            </button>
          ))}
        </div>
        <p className="mb-3 text-xs text-slate-400">{OPS.find((o) => o.kind === tab)!.desc}</p>

        {tab === 'decompose' ? <DecomposePanel /> : tab === 'stones' ? <SoulStonesPanel /> : <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <div className="space-y-3">
            <div>
              <div className="label mb-1">Herói principal</div>
              <select value={mainId} onChange={(e) => { setMainId(e.target.value); setFodderIds((f) => f.filter((x) => x !== e.target.value)); setResult(null); }} className="w-full rounded-md border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm">
                {alive.map((h) => <option key={h.id} value={h.id}>{h.name} · {h.rarity} {h.rarity > 1 ? 'estrelas' : 'estrela'} · {CLASS_INFO[h.heroClass].name} Nv.{h.level}/{h.levelCap}</option>)}
              </select>
            </div>
            {main && (
              <div className="flex items-center gap-3 rounded-lg border p-2" style={{ borderColor: RARITY_INFO[main.rarity].color + '88' }}>
                <HeroAvatar appearance={main.appearance} heroClass={main.heroClass} gear={gearOf(main)} rarity={main.rarity} scale={2} animated glow={RARITY_INFO[main.rarity].color} />
                <div className="text-xs">
                  <div className="font-semibold">{main.name}</div>
                  <Stars rarity={main.rarity} />
                  <div className="text-slate-400">Infusões {main.infusions}/{MAX_INFUSIONS}</div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="label">
              {kind === 'transfer' ? 'Doador (escolha 1)' : `Doadores (${fodder.length}/${MAX_FODDER})`}
            </div>
            <div className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
              {alive.filter((h) => h.id !== mainId).map((h) => {
                const sel = fodderIds.includes(h.id);
                return (
                  <button key={h.id} onClick={() => toggle(h.id)} className={`flex items-center gap-2 rounded-md border p-1.5 text-left text-xs transition ${sel ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}>
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={1} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{h.name}</span>
                      <span className="text-slate-400"><StarCount n={h.rarity} /> Nv.{h.level}{kind === 'infuse' && ` · ${Math.round(INFUSE_SHARE * h.rarity * 100)}%`}</span>
                    </span>
                  </button>
                );
              })}
              {alive.length < 2 && <p className="col-span-full text-xs text-slate-500">Você precisa de pelo menos 2 heróis vivos na ilha.</p>}
            </div>

            {kind === 'transfer' && main && fodder[0] && <TransferPicker main={main} fodder={fodder[0]} value={choice} onChange={setChoice} />}

            {gain && (
              <p className="font-mono text-xs text-cyan-200">
                {(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => `+${gain[k].toFixed(1)} ${STAT_LABEL[k]}`).join(' · ')}
              </p>
            )}
            {main && cost && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-950 p-3 font-mono text-xs">
                {kind === 'transfer' && fodder[0] && (choice.skill || choice.trait) && (
                  <span className="text-fuchsia-300">Chance de sucesso: {transferChance(main, fodder[0], op)}%</span>
                )}
                <span className={state.currency.gold >= cost.gold ? 'text-amber-300' : 'text-red-300'}><Icon name="gold" /> {cost.gold} Ouro</span>
                <span className="ml-auto" />
                <button className="btn btn-primary" disabled={!!error} onClick={() => setRitual({ main, fodder })}>Iniciar ritual</button>
              </div>
            )}
            {error && fodderIds.length > 0 && <p className="text-xs text-amber-300"><IconText>{error}</IconText></p>}
            {result && <p className="text-sm text-emerald-300"><Icon name="check" /> {result}</p>}
          </div>
        </div>}
      </div>
    </Modal>
  );
}
