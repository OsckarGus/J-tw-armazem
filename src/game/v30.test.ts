import { describe, expect, it } from 'vitest';
import type { GameState, Hero, TraitId } from '../types';
import { SAVE_VERSION, createInitialState, normalizeState } from './state';
import { baseLevelCap, gainHeroXp, generateHero, heroXpToNext, lookKey } from './heroes';
import { RATES, summon } from './gacha';
import { mulberry32 } from './rng';
import { BattleEngine, simulateBattle } from './battle/engine';
import { PROMOTE_ESSENCE, synthError, synthesize, transferChance } from './synthesis';
import { CHAPTERS, CONNECTIONS, FLOOR_LORE, chapterOf } from './towerLore';
import { floorConfig, floorRewards } from './tower';
import { checkInvasion, finishRepairs, resolveDefense, startRepair, autoResolveInvasion, AUTO_RESOLVE_MS } from './invasion/invasion';
import { simulateDefense } from './invasion/defense';
import { assignTask, advanceTime } from './simulation';
import { closeDays, disciplineStats, recordDone, JARVIS_META } from './discipline';
import { investMastery, masteryError, masteryPoints } from './mastery';
import { applyDiagnosis } from './master';
import { QUESTIONS } from '../data/questions';
import { RECIPES } from '../data/forge';
import { dayKey } from './missions';

const T = (a: TraitId = 'sortudo', b: TraitId = 'teimoso') => [a, b] as [TraitId, TraitId];
const toLevel = (lv: number) => { let x = 0; for (let l = 1; l < lv; l++) x += heroXpToNext(l); return x; };
const FORGED: Record<string, string> = { guerreiro: 'espada_aco', assassino: 'espada_aco', mago: 'cajado_runico', escudeiro: 'escudo_pesado', arqueiro: 'arco_longo' };

function party(n: number, lvl: number, rarity: number, forged: boolean, seed = 1): Hero[] {
  const rng = mulberry32(seed);
  const cls = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
  return Array.from({ length: n }, (_, i) => {
    let h: Hero = { ...generateHero(rng, rarity as Hero['rarity'], new Set(), 0, cls[i]), traits: T(), levelCap: 80, id: `p${seed}-${i}` };
    h = gainHeroXp(h, toLevel(lvl)).hero;
    if (forged) {
      const r = RECIPES.find((x) => x.id === FORGED[h.heroClass])!;
      h = { ...h, equipment: { ...h.equipment, weapon: { name: r.name, bonus: r.bonus } } };
    }
    return h;
  });
}
const wins = (heroes: (s: number) => Hero[], floor: number, difficulty: 'normal' | 'inferno') =>
  Array.from({ length: 8 }, (_, s) => simulateBattle(heroes(s), floor, s, { difficulty }).phase === 'victory').filter(Boolean).length;
const diagnosed = (extra: Partial<GameState> = {}): GameState => ({
  ...applyDiagnosis(createInitialState(1), Object.fromEntries(QUESTIONS.map((q) => [q.id, 3])), 1),
  ...extra,
});

describe('7 estrelas e gacha sem repetidos', () => {
  it('tetos de nível por estrela', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(baseLevelCap)).toEqual([10, 20, 30, 40, 50, 65, 80]);
  });

  it('taxas somam 100% e incluem 6★ e 7★', () => {
    for (const r of Object.values(RATES)) {
      expect(r).toHaveLength(7);
      expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    }
  });

  it('300 invocações seguidas não repetem nome nem aparência+classe, nem do Memorial', () => {
    const ghost = generateHero(mulberry32(999), 3, new Set(), 0);
    let s: GameState = {
      ...createInitialState(0),
      currency: { ...createInitialState().currency, gems: 30 * 300 },
      memorial: [{ heroId: 'x', name: ghost.name, level: 1, rarity: 3, heroClass: ghost.heroClass, appearance: ghost.appearance, traits: ghost.traits, floor: 1, diedAt: 0 }],
    };
    const rng = mulberry32(3);
    for (let i = 0; i < 300; i++) s = summon(s, 'gems', rng, i).state;
    const all = [...s.heroes, ...s.memorial];
    expect(new Set(all.map((h) => h.name)).size).toBe(all.length);
    expect(new Set(all.map((h) => lookKey(h.appearance, h.heroClass))).size).toBe(all.length);
  });
});

describe('dificuldade infernal', () => {
  it('heróis recém-invocados morrem no Andar 1 no Inferno', () => {
    expect(wins((s) => party(3, 1, 2, false, s), 1, 'inferno')).toBe(0);
  });

  it('treinados (Nv8, 3★, armas forjadas, com tanque) vencem o Andar 1 e caem no chefe do 5', () => {
    expect(wins((s) => party(4, 8, 3, true, s), 1, 'inferno')).toBe(8);
    expect(wins((s) => party(4, 8, 3, true, s), 5, 'inferno')).toBe(0);
    expect(wins((s) => party(5, 20, 3, true, s), 5, 'inferno')).toBe(8);
  });

  it('Normal é mais brando e Inferno paga mais', () => {
    expect(wins((s) => party(3, 1, 2, false, s), 1, 'normal')).toBeGreaterThan(0);
    expect(floorRewards(3, true, 'inferno').gold).toBeGreaterThan(floorRewards(3, true, 'normal').gold);
  });

  it('o Andar 50 é vencível por um grupo 7★ no nível máximo', () => {
    expect(wins((s) => party(5, 80, 7, true, s), 50, 'inferno')).toBeGreaterThanOrEqual(6);
  });

  it('sem vanguarda, monstros caçam o herói mais frágil', () => {
    const [tank, , archer, mage] = party(4, 5, 3, false);
    const eng = new BattleEngine([tank, archer, mage], 1, 1);
    eng.heroes[0].dead = true; // escudeiro caiu
    const fragile = eng.heroes[2];
    fragile.hp = 5;
    const enemy = eng.makeMonster('goblin', false, eng.heroes[1].x + 5, eng.heroes[1].y);
    eng.units.push(enemy);
    expect((eng as unknown as { enemyTarget(u: unknown): unknown }).enemyTarget(enemy)).toBe(fragile);
  });
});

describe('síntese V3', () => {
  const rich = (heroes: Hero[], essence = 0) => ({ ...createInitialState(0), heroes, currency: { ...createInitialState().currency, gold: 1e6 }, inventory: { ...createInitialState().inventory, pedra_promocao: essence } });

  it('promover exige o nível máximo da estrela e aceita Essência do banco', () => {
    const [main] = party(1, 5, 1, false);
    let s = rich([{ ...main, levelCap: baseLevelCap(1) }], 10);
    expect(synthError(s, main.id, [], { kind: 'promote' })).toMatch(/Nv\.10/);
    const maxed = { ...gainHeroXp({ ...main, levelCap: baseLevelCap(1) }, 1e7).hero };
    expect(maxed.level).toBe(10);
    s = rich([maxed], 10);
    s = synthesize(s, main.id, [], { kind: 'promote' });
    expect(s.heroes[0].rarity).toBe(2);
    expect(s.heroes[0].levelCap).toBe(20);
    expect(s.inventory.pedra_promocao).toBe(10 - PROMOTE_ESSENCE[1]);
  });

  it('chega até 7★', () => {
    let [h] = party(1, 80, 6, false);
    h = { ...h, level: 65 };
    const s = synthesize(rich([h], 100), h.id, [], { kind: 'promote' });
    expect(s.heroes[0].rarity).toBe(7);
    expect(synthError(s, h.id, [], { kind: 'promote' })).toMatch(/7★/);
  });

  it('transferência mostra a chance e pode falhar consumindo o doador', () => {
    const [a, b] = party(2, 3, 2, false);
    const donor = { ...b, traits: T('genio', 'corajoso') };
    const op = { kind: 'transfer' as const, trait: 'genio' as TraitId, replace: 0 as const };
    const chance = transferChance(a, donor, op);
    expect(chance).toBeGreaterThan(10);
    expect(chance).toBeLessThan(95);
    const fail = synthesize(rich([a, donor]), a.id, [donor.id], op, 0, 0.999);
    expect(fail.heroes).toHaveLength(1);
    expect(fail.heroes[0].traits).toEqual(a.traits);
    const ok = synthesize(rich([a, donor]), a.id, [donor.id], op, 0, 0);
    expect(ok.heroes[0].traits[0]).toBe('genio');
  });
});

describe('arco 2', () => {
  it('capítulos 6–10 com chefes nos andares 30–50, biomas e conexões', () => {
    expect(CHAPTERS.slice(5).map((c) => floorConfig(c.floors[1]).final.kind)).toEqual(['arquivista', 'reflexo', 'comandante', 'valquiria', 'arquiteto']);
    expect(chapterOf(33).biome).toBe('pantano');
    expect(FLOOR_LORE.filter((l) => l.floor > 25 && l.reveal)).toHaveLength(5);
    expect(CONNECTIONS.filter((c) => c.unlockAt > 25)).toHaveLength(5);
  });

  it('no Pântano, heróis do Memorial voltam como ecos', () => {
    const eng = new BattleEngine(party(5, 60, 6, true), 32, 1, { echoes: [{ name: 'Kael', heroClass: 'mago', appearance: party(1, 1, 1, false)[0].appearance }] });
    let echo = false;
    for (let i = 0; i < 30 * 30 && !eng.done; i++) {
      eng.update(1 / 30);
      if (eng.units.some((u) => u.echo?.name === 'Kael')) echo = true;
    }
    expect(echo).toBe(true);
  });

  it('o Arquiteto reescreve as regras na segunda fase', () => {
    const eng = new BattleEngine(party(5, 80, 7, true), 50, 2, { difficulty: 'normal' });
    while (!eng.done) eng.update(1 / 30);
    expect(eng.rulesRewritten).toBe(true);
  });
});

describe('invasões reversas', () => {
  const island = (extra: Partial<GameState> = {}) => diagnosed({ heroes: party(4, 20, 3, true), tower: { unlocked: 6, bestCleared: 5, clears: 5 }, ...extra });

  it('a Fenda abre a cada 5 andares e não retroage em saves antigos', () => {
    const s = checkInvasion(island(), 1000);
    expect(s.invasion.pending?.level).toBe(5);
    const old = normalizeState({ ...JSON.parse(JSON.stringify(island())), invasion: undefined, version: 3 });
    expect(checkInvasion(old, 1000).invasion.pending).toBeNull();
  });

  it('a defesa termina; derrota danifica prédios, que bloqueiam tarefas até o reparo', () => {
    const r = simulateDefense(party(4, 20, 3, true), { level: 5, buildings: ['training', 'library', 'kitchen', 'forge'] }, 1);
    expect(typeof r.victory).toBe('boolean');
    let s = checkInvasion(island(), 1000);
    s = resolveDefense(s, { victory: false, destroyed: ['library'], ko: [s.heroes[0].id] }, 2000);
    s = { ...s, currency: { ...s.currency, gold: 10_000 } };
    expect(s.invasion.pending).toBeNull();
    expect(s.heroes[0].energy).toBe(0);
    const blocked = assignTask(s, s.heroes[1].id, 'library', 3600_000, 3000);
    expect(blocked.heroes[1].task).toBeNull();
    s = startRepair(s, 'library', 3000);
    expect(s.invasion.damaged.library?.repairEndsAt).toBeGreaterThan(3000);
    s = finishRepairs(s, 1e12);
    expect(s.invasion.damaged.library).toBeUndefined();
  });

  it('Fenda ignorada por 24h é resolvida sozinha', () => {
    const s = checkInvasion(island(), 0);
    const later = autoResolveInvasion(s, AUTO_RESOLVE_MS + 1);
    expect(later.invasion.pending).toBeNull();
    expect(later.invasion.lastResult?.auto).toBe(true);
  });
});

describe('jarvis 3.0', () => {
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();

  it('Disciplina: concluídos e falhados por dia, mês e consistência', () => {
    let s = diagnosed({ personalMissions: [{ id: 'agua', title: 'Beber 4L de água', description: '', pillar: 'vitalidade', difficulty: 1, createdAt: day(2030, 1, 1), lastDoneDay: null, timesDone: 0 }] });
    s = closeDays(s, day(2030, 1, 1)); // começa a contar
    for (let d = 1; d <= 30; d++) {
      if (d % 10 !== 0) s = recordDone(s, 'agua', 'Beber 4L de água', day(2030, 1, d));
      s = closeDays(s, day(2030, 1, d + 1));
    }
    const st = disciplineStats(s, 'agua', 'month', day(2030, 1, 15));
    expect(st.done).toBe(27);
    expect(st.failed).toBe(3);
    expect(Math.round(st.pct * 100)).toBe(90);
    expect(st.days.find((x) => x.day === dayKey(day(2030, 1, 10)))?.status).toBe('f');
    expect(s.discipline.log[JARVIS_META]).toBeDefined();
  });

  it('fechar o mês com ≥ 85% rende Gemas e Essência', () => {
    let s = diagnosed();
    s = closeDays(s, day(2030, 3, 1));
    for (let d = 1; d <= 31; d++) {
      s = recordDone(s, 'x', 'Treinar', day(2030, 3, d));
      if (d !== 5) s = recordDone(s, JARVIS_META, 'Quadro', day(2030, 3, d)); // 61/62 = 98%
      s = closeDays(s, day(2030, 3, d + 1));
    }
    const gems = s.currency.gems;
    s = closeDays(s, day(2030, 4, 2));
    expect(s.discipline.monthsClosed).toContain('2030-03');
    expect(s.currency.gems).toBeGreaterThanOrEqual(gems);
    expect(s.inventory.pedra_promocao).toBeGreaterThan(0);
  });

  it('Árvore de Maestria: pontos por nível, pré-requisitos e efeito no treino', () => {
    let s = diagnosed();
    s = { ...s, master: { ...s.master, level: 4 } };
    expect(masteryPoints(s)).toBe(3);
    expect(masteryError(s, 'estudo')).toMatch(/Requer/);
    s = investMastery(investMastery(s, 'treino'), 'treino');
    expect(masteryPoints(s)).toBe(1);
    const h = party(1, 3, 3, false)[0];
    const base = advanceTime(assignTask({ ...diagnosed(), heroes: [h] }, h.id, 'training', 3600_000, 0), 3600_000).state.heroes[0];
    const buffed = advanceTime(assignTask({ ...s, heroes: [h], lastTick: 0 }, h.id, 'training', 3600_000, 0), 3600_000).state.heroes[0];
    expect(buffed.stats.atk).toBeGreaterThan(base.stats.atk);
  });

  it('Reavaliação Mensal guarda o histórico de avaliações', () => {
    let s = diagnosed();
    s = applyDiagnosis(s, Object.fromEntries(QUESTIONS.map((q) => [q.id, 5])), 1000);
    expect(s.master.assessments).toHaveLength(2);
  });
});

describe('migração v3 → v4', () => {
  it('mantém o progresso e preenche os sistemas novos', () => {
    const h = { ...party(1, 12, 1, false)[0], level: 12, levelCap: 15 };
    const raw = JSON.parse(JSON.stringify(diagnosed({ heroes: [h] }))) as Record<string, unknown>;
    for (const k of ['settings', 'invasion', 'discipline']) delete raw[k];
    const m = raw.master as Record<string, unknown>;
    delete m.mastery;
    delete m.assessments;
    raw.version = 3;
    const s = normalizeState(raw as Partial<GameState>);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings.difficulty).toBe('inferno');
    expect(s.heroes[0].levelCap).toBe(15); // nunca abaixo do teto antigo
    expect(s.master.assessments).toHaveLength(1);
    expect(s.inventory.pedra_promocao).toBe(0);
    expect(s.discipline.log).toEqual({});
  });
});
