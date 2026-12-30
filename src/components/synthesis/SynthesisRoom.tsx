import { useMemo, useState } from 'react';
import type { Hero } from '../../types';
import { CLASS_INFO, RARITY_INFO } from '../../data/heroData';
import { MAX_FODDER, essenceFromBank, essenceOf, opCost, synthError, totalEssence, transferChance, type SynthOp } from '../../game/synthesis';
import { baseLevelCap } from '../../game/heroes';
import { gearOf } from '../../render/heroSprite';
import { useGame } from '../../store/GameProvider';
import { HeroAvatar } from '../heroes/HeroAvatar';
import { Modal } from '../ui/Modal';
import { Stars } from '../ui/Stars';
import { RitualCanvas } from './RitualCanvas';
import { TransferPicker, type TransferChoice } from './TransferPicker';
import { Icon } from '../ui/Icon';

type Kind = SynthOp['kind'];
const OPS: { kind: Kind; label: string; desc: string; color: string }[] = [
  { kind: 'promote', label: 'Promover Estrela', desc: 'No nível máximo da estrela atual, sobe 1★ (até 7★). Usa Ouro + Essência (sacrifícios e/ou Essência de Estrela).', color: '#f59e0b' },
  { kind: 'transfer', label: 'Transferir Habilidade', desc: 'Sacrifica 1 doador para passar uma magia ou traço ao receptor. Pode falhar: a chance aparece antes.', color: '#a855f7' },
];

/** Sala de Síntese: escolhe herói principal, operação e sacrifícios; toca o ritual e aplica. */
export function SynthesisRoom({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const away = new Set(state.expedition?.heroIds ?? []);
  const alive = useMemo(() => state.heroes.filter((h) => h.alive && !away.has(h.id)).sort((a, b) => b.rarity - a.rarity || b.level - a.level), [state.heroes]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mainId, setMainId] = useState(alive[0]?.id ?? '');
  const [kind, setKind] = useState<Kind>('promote');
  const [fodderIds, setFodderIds] = useState<string[]>([]);
  const [choice, setChoice] = useState<TransferChoice>({});
  const [ritual, setRitual] = useState<{ main: Hero; fodder: Hero[] } | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const main = alive.find((h) => h.id === mainId);
  const fodder = fodderIds.map((id) => alive.find((h) => h.id === id)).filter((h): h is Hero => !!h);
  const op: SynthOp = kind === 'transfer' ? { kind, ...choice } : { kind };
  const error = main ? synthError(state, main.id, fodderIds, op) : 'Escolha um herói principal.';
  const cost = main ? opCost(op, main) : null;
  const color = OPS.find((o) => o.kind === kind)!.color;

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
    setResult(kind === 'promote' ? `${before.name} ascendeu!` : 'Ritual concluído. Veja o resultado no terminal do Jarvis e na ficha.');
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
            <h2 className="text-lg font-bold text-fuchsia-200"><Icon name="flask" size={16} /> Sala de Síntese</h2>
            <p className="text-xs text-slate-400">Sacrifique heróis para fortalecer um herói principal. Sacrifícios somem para sempre (não vão ao Memorial).</p>
          </div>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">×</button>
        </div>

        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <div className="space-y-3">
            <div>
              <div className="label mb-1">Herói principal</div>
              <select value={mainId} onChange={(e) => { setMainId(e.target.value); setFodderIds((f) => f.filter((x) => x !== e.target.value)); setResult(null); }} className="w-full rounded-md border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm">
                {alive.map((h) => <option key={h.id} value={h.id}>{h.name} · {h.rarity}★ {CLASS_INFO[h.heroClass].name} Nv.{h.level}/{h.levelCap}</option>)}
              </select>
            </div>
            {main && (
              <div className="flex items-center gap-3 rounded-lg border p-2" style={{ borderColor: RARITY_INFO[main.rarity].color + '88' }}>
                <HeroAvatar appearance={main.appearance} heroClass={main.heroClass} gear={gearOf(main)} rarity={main.rarity} scale={4} animated glow={RARITY_INFO[main.rarity].color} />
                <div className="text-xs">
                  <div className="font-semibold">{main.name}</div>
                  <Stars rarity={main.rarity} />
                  <div className="text-slate-400">Nível máx. {main.levelCap}</div>
                </div>
              </div>
            )}
            <div className="space-y-1">
              {OPS.map((o) => (
                <button key={o.kind} onClick={() => { setKind(o.kind); setFodderIds([]); setChoice({}); setResult(null); }} className={`block w-full rounded-lg border px-3 py-2 text-left text-xs transition ${kind === o.kind ? 'bg-ink-800' : 'border-ink-700 bg-ink-900'}`} style={kind === o.kind ? { borderColor: o.color } : undefined}>
                  <div className="font-semibold" style={{ color: o.color }}>{o.label}</div>
                  <div className="text-slate-400">{o.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="label">
              {kind === 'transfer' ? 'Doador (escolha 1)' : `Sacrifícios opcionais (até ${MAX_FODDER}) · essência = estrelas, +1 se mesma classe · banco: ✧${state.currency.essence}`}
            </div>
            <div className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
              {alive.filter((h) => h.id !== mainId).map((h) => {
                const sel = fodderIds.includes(h.id);
                return (
                  <button key={h.id} onClick={() => toggle(h.id)} className={`flex items-center gap-2 rounded-md border p-1.5 text-left text-xs transition ${sel ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}>
                    <HeroAvatar appearance={h.appearance} heroClass={h.heroClass} gear={gearOf(h)} rarity={h.rarity} scale={2} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{h.name}</span>
                      <span className="text-slate-500">{h.rarity}★ Nv.{h.level}{main ? ` · ✧${essenceOf(h, main)}` : ''}</span>
                    </span>
                  </button>
                );
              })}
              {alive.length < 2 && <p className="col-span-full text-xs text-slate-500">Você precisa de pelo menos 2 heróis vivos na ilha.</p>}
            </div>

            {kind === 'transfer' && main && fodder[0] && <TransferPicker main={main} fodder={fodder[0]} value={choice} onChange={setChoice} />}

            {main && kind === 'promote' && (
              <p className={`text-xs ${main.level >= baseLevelCap(main.rarity) ? 'text-emerald-300' : 'text-amber-300'}`}>
                Requisito: Nv.{baseLevelCap(main.rarity)} (máximo de {main.rarity}★). {main.name} está no Nv.{main.level}.
                {main.rarity < 7 && ` Promovido, o teto vai para Nv.${baseLevelCap(main.rarity + 1)}.`}
              </p>
            )}
            {main && cost && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-950 p-3 font-mono text-xs">
                {kind === 'promote' && (
                  <span className={totalEssence(fodder, main) + state.currency.essence >= cost.essence ? 'text-emerald-300' : 'text-red-300'}>
                    ✧ {totalEssence(fodder, main)} dos sacrifícios + {essenceFromBank(state, main, fodder)} do banco / {cost.essence}
                  </span>
                )}
                {kind === 'transfer' && fodder[0] && (choice.skill || choice.trait) && (
                  <span className="text-fuchsia-300">Chance de sucesso: {transferChance(main, fodder[0], op)}%</span>
                )}
                <span className={state.currency.gold >= cost.gold ? 'text-amber-300' : 'text-red-300'}>● {cost.gold} Ouro</span>
                <span className="ml-auto" />
                <button className="btn btn-primary" disabled={!!error} onClick={() => setRitual({ main, fodder })}>Iniciar ritual ▸</button>
              </div>
            )}
            {error && fodderIds.length > 0 && <p className="text-xs text-amber-300">{error}</p>}
            {result && <p className="text-sm text-emerald-300">✓ {result}</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
