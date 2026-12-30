import { describe, expect, it } from 'vitest';
import { simulateDefense as simulateDefenseR } from './invasion/defense';
import { mulberry32 as mulberry32R } from './rng';
import { gainHeroXp as gainHeroXpR, generateHero as generateHeroR, heroXpToNext as heroXpToNextR } from './heroes';
import type { GameState, Hero } from '../types';
import { SAVE_VERSION, createInitialState, normalizeState } from './state';
import { bootState } from './boot';
import { generateHero } from './heroes';
import { mulberry32 } from './rng';
import { POWERS, powerCooldown, powerError, usePower } from './powers';
import { DEFENSE_MAP, simulateDefense } from './invasion/defense';
import * as islandMap from './islandMap';
import { BONFIRE, BRIDGES, BUILDINGS, HILL, ISLAND_H, ISLAND_W, PATHS, PORTAL, RIVER, bridgeRoute, crossesRiver, riverX, type Point } from './islandMap';
import { Ground, getIslandMap, groundAt, isWalkable, randomWalkPoint } from '../render/island/layout';
import { RECIPES } from '../data/forge';
import { MAX_UPGRADES, advanceForge, makeItem, startForgeJob, upgradeCost, upgradeError, upgradeItem } from './forge';
import { QUALITIES, applyQuality, qualityFromStrikes, stripQuality, type StrikeResult } from './forgeQuality';
import { TemperRun } from '../render/forgeMinigame';
import { nightLevel } from '../render/island/nature';

const party = (n: number): Hero[] => {
  const rng = mulberry32(3);
  return Array.from({ length: n }, (_, i) => ({ ...generateHero(rng, 4, new Set(), 0), id: `h${i}`, energy: 50, satiety: 50 }));
};
const base = (n = 3, energy = 5): GameState => {
  const s = createInitialState();
  return { ...s, heroes: party(n), master: { ...s.master, energy } };
};

describe('ilha expandida', () => {
  const inside = (p: Point) => p.x > 0 && p.y > 0 && p.x < ISLAND_W && p.y < ISLAND_H;

  it('slots, fogueira, portal e pontes ficam no mapa e são caminháveis', () => {
    const spots: Point[] = [
      BONFIRE,
      { x: PORTAL.x, y: PORTAL.y + 14 },
      ...BRIDGES.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })),
      ...Object.values(BUILDINGS).flatMap((b) => [b.door, ...b.slots]),
    ];
    for (const p of spots) expect(inside(p) && groundAt(p.x, p.y) >= Ground.Sand && groundAt(p.x, p.y) !== Ground.River, `${p.x},${p.y}`).toBe(true);
    // o Campo de Treino é aberto por dentro, mas ninguém passeia nele: só vai quem tem tarefa
    for (const p of [...BRIDGES.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })), BONFIRE]) expect(isWalkable(p.x, p.y)).toBe(true);
    for (const id of ['library', 'kitchen', 'forge'] as const) for (const p of BUILDINGS[id].slots) expect(isWalkable(p.x, p.y), `${id} ${p.x},${p.y}`).toBe(true);
  });

  it('o rio não é caminhável, as pontes são, e os caminhos só cruzam por elas', () => {
    let river = 0;
    for (let y = RIVER[0].y + 6; y < 300; y += 4) {
      const x = riverX(y);
      if (BRIDGES.some((b) => y >= b.y - 2 && y <= b.y + b.h + 2)) continue;
      expect(groundAt(x, y), `rio em ${y}`).toBe(Ground.River);
      expect(isWalkable(x, y)).toBe(false);
      river++;
    }
    expect(river).toBeGreaterThan(30);
    expect(BRIDGES).toHaveLength(2);
    for (const path of PATHS) for (let i = 1; i < path.length; i++) expect(crossesRiver({ x: path[i - 1][0], y: path[i - 1][1] }, { x: path[i][0], y: path[i][1] })).toBe(false);
  });

  it('a rota entre as margens passa por uma ponte sem molhar o pé', () => {
    const rng = mulberry32(8);
    let crossed = 0;
    for (let i = 0; i < 300; i++) {
      const a = randomWalkPoint(rng);
      const b = randomWalkPoint(rng);
      const via = bridgeRoute(a, b);
      if (!via.length) continue;
      crossed++;
      if (via.length === 2) expect(crossesRiver(via[0], via[1])).toBe(false);
    }
    expect(crossed).toBeGreaterThan(20);
  });

  it('a Defesa usa as posições do mapa compartilhado e continua terminando', () => {
    expect(DEFENSE_MAP).toBe(islandMap.DEFENSE_MAP);
    for (const [id, p] of Object.entries(DEFENSE_MAP.buildings)) {
      const r = BUILDINGS[id as keyof typeof BUILDINGS].rect;
      expect(p).toEqual({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    }
    expect(DEFENSE_MAP.portal.x).toBe(PORTAL.x);
    for (let seed = 0; seed < 6; seed++) {
      const r = simulateDefense(party(4), { level: 5, buildings: ['training', 'library', 'kitchen', 'forge'] }, seed);
      expect(r.time).toBeLessThanOrEqual(181);
    }
  });

  it('decoração não cai no rio nem na colina; há lampiões', () => {
    const m = getIslandMap();
    expect(m.lamps.length).toBeGreaterThan(6);
    for (const p of [...m.trees, ...m.details, ...m.lamps]) {
      expect(groundAt(p.x, p.y)).not.toBe(Ground.River);
      expect(islandMap.inRect(HILL, p.x, p.y)).toBe(false);
    }
  });

  it('a noite cai entre 18h e 20h e termina às 7h', () => {
    expect([12, 7, 17.9].map(nightLevel)).toEqual([0, 0, 0]);
    expect([22, 0, 3, 20].map(nightLevel)).toEqual([1, 1, 1, 1]);
    expect(nightLevel(19)).toBeCloseTo(0.5);
  });
});

describe('poderes do Mestre', () => {
  it('Bênção cobra 1 de energia do Mestre e dá +40 ao alvo, até 100', () => {
    const s = usePower(base(), 'bencao', 'h1', 1000);
    expect(s.master.energy).toBe(4);
    expect(s.heroes.map((h) => h.energy)).toEqual([50, 90, 50]);
    const again = usePower(s, 'bencao', 'h1', 1001);
    expect(again.heroes[1].energy).toBe(100);
    expect(powerError(again, 'bencao', 'h1', 1002)).toContain('cheia');
    expect(usePower(again, 'bencao', 'h1', 1002)).toBe(again);
    expect(s.log.length).toBeGreaterThan(base().log.length);
  });

  it('Chuva alcança todos na ilha e respeita a recarga de 6 h', () => {
    const s = usePower(base(), 'chuva', null, 1000);
    expect(s.master.energy).toBe(3);
    expect(s.heroes.every((h) => h.energy === 65 && h.satiety === 60)).toBe(true);
    expect(powerCooldown(s, 'chuva', 1000)).toBe(POWERS.chuva.cooldownMs);
    expect(usePower(s, 'chuva', null, 2000)).toBe(s);
    expect(powerError(s, 'chuva', null, 2000)).toContain('recarga');
    expect(usePower(s, 'chuva', null, 1000 + POWERS.chuva.cooldownMs).master.energy).toBe(1);
  });

  it('quem está na Torre não recebe', () => {
    const s: GameState = { ...base(), expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'battle' } };
    expect(powerError(s, 'bencao', 'h0', 0)).toContain('Torre');
    expect(usePower(s, 'chuva', null, 0).heroes.map((h) => h.energy)).toEqual([50, 65, 65]);
  });

  it('sem energia do Mestre há erro e nada muda', () => {
    const s = base(2, 1);
    expect(powerError(s, 'chuva', null, 0)).toContain('Energia do Mestre');
    expect(usePower(s, 'chuva', null, 0)).toBe(s);
    expect(powerError(base(2, 0), 'bencao', 'h0', 0)).toContain('Energia do Mestre');
  });
});

const MISS: StrikeResult = { hit: false, perfect: false };
const HIT: StrikeResult = { hit: true, perfect: false };
const PERFECT: StrikeResult = { hit: true, perfect: true };

describe('forja com qualidade', () => {
  const rich = (s: GameState): GameState => ({ ...s, currency: { ...s.currency, gold: 10000 }, inventory: { ...s.inventory, minerio_ferro: 100, minerio_cristal: 100 } });

  it('as marteladas definem a qualidade em todas as combinações', () => {
    const kinds = [MISS, HIT, PERFECT];
    for (const a of kinds) for (const b of kinds) for (const c of kinds) {
      const s = [a, b, c];
      const hits = s.filter((x) => x.hit).length;
      const want = hits < 2 ? 'comum' : hits === 2 ? 'refinada' : s.every((x) => x.perfect) ? 'lendaria' : 'obra_prima';
      expect(qualityFromStrikes(s)).toBe(want);
    }
    expect(qualityFromStrikes([])).toBe('comum');
  });

  it('cada qualidade supera a anterior; comum = V3 e lendária fica perto de 1,75x', () => {
    for (const r of RECIPES) {
      expect(makeItem(r).bonus).toEqual(r.bonus);
      const made = QUALITIES.map((q) => makeItem(r, q));
      for (let i = 1; i < made.length; i++) {
        for (const k of Object.keys(r.bonus) as (keyof typeof r.bonus)[]) expect(made[i].bonus[k]!).toBeGreaterThanOrEqual(made[i - 1].bonus[k]!);
        expect(made[i].bonus).not.toEqual(made[i - 1].bonus);
        expect(stripQuality(made[i].bonus, QUALITIES[i])).toEqual(r.bonus);
      }
    }
    expect(applyQuality({ atk: 12 }, 'lendaria').atk).toBe(21);
  });

  it('a encomenda guarda a qualidade do minigame até o item ficar pronto', () => {
    let s = startForgeJob(rich(base(1)), 'espada_aco', null, 'obra_prima', 0);
    expect(s.forge.job?.quality).toBe('obra_prima');
    s = advanceForge(s, 999, 0);
    expect(s.items[0]).toMatchObject({ quality: 'obra_prima', upgrades: 0, bonus: applyQuality({ atk: 12, agi: 2 }, 'obra_prima') });
  });

  it('aprimorar cobra materiais, sobe no máximo 1 nível e para em 3', () => {
    const item = makeItem(RECIPES[0]);
    let s: GameState = { ...rich(base(1)), items: [item] };
    expect(upgradeCost(item)).toEqual({ minerio_ferro: 4, minerio_cristal: 0, gold: 300 });
    s = upgradeItem(s, item.id!, [PERFECT, PERFECT, PERFECT], 0);
    expect(s.items[0]).toMatchObject({ quality: 'refinada', upgrades: 1, bonus: applyQuality(RECIPES[0].bonus, 'refinada') });
    expect({ ...s.currency, ...s.inventory }).toMatchObject({ minerio_ferro: 96, minerio_cristal: 100, gold: 9700 });
    s = upgradeItem(s, item.id!, [MISS, MISS, MISS], 0); // falhou: paga, mas não piora
    expect(s.items[0]).toMatchObject({ quality: 'refinada', upgrades: 2 });
    expect({ ...s.currency, ...s.inventory }).toMatchObject({ minerio_ferro: 90, minerio_cristal: 98, gold: 9100 });
    s = upgradeItem(s, item.id!, [HIT, HIT, HIT], 0);
    expect(s.items[0]).toMatchObject({ quality: 'obra_prima', upgrades: MAX_UPGRADES });
    expect(upgradeError(s, item.id!)).toContain('Limite');
    expect(upgradeItem(s, item.id!, [PERFECT, PERFECT, PERFECT], 0)).toBe(s);
  });

  it('aprimora item equipado; recusa sem materiais, lendária e herói na Torre', () => {
    const item = makeItem(RECIPES[4], 'obra_prima');
    const eq = (s: GameState): GameState => ({ ...s, heroes: s.heroes.map((h) => ({ ...h, equipment: { ...h.equipment, armor: item } })) });
    const s = upgradeItem(eq(rich(base(1))), item.id!, [PERFECT, PERFECT, PERFECT], 0);
    expect(s.heroes[0].equipment.armor.quality).toBe('lendaria');
    expect(upgradeError(s, item.id!)).toContain('Lendária');
    const poor = eq(base(1));
    expect(upgradeError(poor, item.id!)).toContain('materiais');
    expect(upgradeItem(poor, item.id!, [HIT, HIT, HIT], 0)).toBe(poor);
    const away: GameState = { ...eq(rich(base(1))), expedition: { floor: 1, heroIds: ['h0'], seed: 1, startedAt: 0, phase: 'battle' } };
    expect(upgradeError(away, item.id!)).toContain('Torre');
  });
});

describe('minigame de têmpera', () => {
  it('golpe no centro é perfeito, na zona é acerto e fora dela é erro', () => {
    const at = (off: number) => {
      const r = new TemperRun(30, 4);
      r.pos = r.center + off * r.half;
      return r.strike();
    };
    expect(at(0)).toEqual(PERFECT);
    expect(at(0.8)).toEqual(HIT);
    expect(at(-0.8)).toEqual(HIT);
    expect(at(1.2)).toEqual(MISS);
  });

  it('cursor não sai da barra, acelera a cada golpe e termina no terceiro', () => {
    const r = new TemperRun(40, 9);
    const speeds: number[] = [];
    for (let i = 0; i < 3; i++) {
      speeds.push(r.speed);
      for (let k = 0; k < 200; k++) {
        r.update(0.016);
        expect(r.pos >= 0 && r.pos <= 1).toBe(true);
      }
      r.strike();
      r.strike(); // durante a pausa não conta
      expect(r.strikes).toHaveLength(i + 1);
    }
    expect(speeds[2]).toBeGreaterThan(speeds[1]);
    expect(speeds[1]).toBeGreaterThan(speeds[0]);
    expect(r.done).toBe(true);
  });

  it('receita mais trabalhosa tem zona menor; desistir conta como erro', () => {
    expect(new TemperRun(50).half).toBeLessThan(new TemperRun(30).half);
    const r = new TemperRun(30);
    r.pos = r.center;
    r.strike();
    expect(qualityFromStrikes(r.giveUp())).toBe('comum');
    expect(r.strikes).toHaveLength(3);
  });
});

describe('migração v4 → v5', () => {
  /** Save da V3.0: sem poderes, sem gráficos e com itens forjados sem qualidade. */
  const v4 = () => {
    const s = createInitialState(1000);
    const forged = (id: string, slot: 'weapon' | 'armor') => ({ id, name: 'Espada de Aço', bonus: { atk: 12, agi: 2 }, style: 'aco', slot, classes: [] });
    const [a, b] = party(2);
    const old = JSON.parse(JSON.stringify({
      ...s,
      currency: { ...s.currency, gold: 777, gems: 12, ferro: 5 },
      heroes: [{ ...a, level: 14, equipment: { ...a.equipment, weapon: forged('w1', 'weapon') } }, b],
      items: [forged('i1', 'weapon')],
      forge: { job: { recipeId: 'placas', progress: 10, forHeroId: null }, crafted: 2 },
      settings: { difficulty: 'normal' },
      version: 4,
    }));
    delete old.powers;
    return old as Partial<GameState>;
  };

  it('preenche os campos novos e mantém heróis e moedas', () => {
    const raw = v4();
    const s = normalizeState(raw);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(5);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings).toEqual({ difficulty: 'normal', graphics: 'alto' });
    expect(s.powers).toEqual({ lastUsed: {} });
    expect(s.items[0]).toMatchObject({ id: 'i1', quality: 'comum', upgrades: 0, bonus: { atk: 12, agi: 2 } });
    expect(s.heroes[0].equipment.weapon).toMatchObject({ id: 'w1', quality: 'comum', upgrades: 0 });
    expect(s.heroes[0].equipment.armor).not.toHaveProperty('quality'); // item inicial
    expect(s.forge).toEqual({ job: { recipeId: 'placas', progress: 10, forHeroId: null, quality: 'comum' }, crafted: 2 });
    expect(s.currency).toEqual({ gold: 777, gems: 12 });
    expect(s.inventory.minerio_ferro).toBe(5);
    expect(s.heroes.map((h) => [h.id, h.level, h.stats])).toEqual(raw.heroes!.map((h) => [h.id, h.level, h.stats]));
  });

  it('não mexe em save já na versão 5 e avisa no Jarvis só uma vez', () => {
    const now = 2000;
    const first = bootState(v4(), now);
    const notices = (s: GameState) => s.log.filter((l) => l.text.includes('Atualização 4.0')).length;
    expect(notices(first)).toBe(1);
    const done: GameState = { ...first, items: [makeItem(RECIPES[0], 'lendaria')], settings: { ...first.settings, graphics: 'baixo' }, powers: { lastUsed: { chuva: 5 } } };
    const again = bootState(JSON.parse(JSON.stringify(done)), now);
    expect(notices(again)).toBe(1);
    expect(again.items).toEqual(done.items);
    expect(again.settings.graphics).toBe('baixo');
    expect(again.powers).toEqual({ lastUsed: { chuva: 5 } });
  });
});

describe('invasões no mapa maior (revisão da V4)', () => {
  const toLv = (lv: number) => { let x = 0; for (let l = 1; l < lv; l++) x += heroXpToNextR(l); return x; };
  const squad = (n: number, lvl: number, rarity: number, seed: number) => {
    const rng = mulberry32R(seed);
    const cls = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'] as const;
    return Array.from({ length: n }, (_, i) =>
      gainHeroXpR({ ...generateHeroR(rng, rarity as 1, new Set(), 0, cls[i]), traits: ['sortudo', 'teimoso'] as never, levelCap: 80 }, toLv(lvl)).hero,
    );
  };
  const wins = (n: number, lvl: number, rarity: number, level: number) =>
    Array.from({ length: 12 }, (_, s) => simulateDefenseR(squad(n, lvl, rarity, s), { level, difficulty: 'inferno', buildings: ['training', 'library', 'kitchen', 'forge'] }, s).victory).filter(Boolean).length;

  it('grupo fraco continua perdendo a Fenda do nível 5 no Inferno (como na V3)', () => {
    expect(wins(3, 8, 3, 5)).toBeLessThanOrEqual(4);
  });
  it('grupo preparado continua vencendo', () => {
    expect(wins(4, 20, 3, 5)).toBe(12);
  });
});
