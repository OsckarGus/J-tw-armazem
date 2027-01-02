import { describe, expect, it } from 'vitest';
import type { GameState, Hero, HeroClass, Rarity } from '../types';
import { ALL_CHAPTERS, ALL_LORE } from './towerLore';
import { QUESTIONS } from '../data/questions';
import { BETS } from '../data/bets';
import { BOSSES, MONSTERS } from '../data/monsters';
import { isWeakParty, recommendedPower } from './fairy';
import { prepareSummon } from './gacha';
import { gainHeroXp, generateHero, heroPower, lookKey } from './heroes';
import { killHeroes } from './death';
import { mulberry32 } from './rng';
import { createInitialState } from './state';
import { dayKey } from './missions';
import { reducer, type Action } from '../store/reducer';

const NOW = Date.UTC(2026, 9, 10, 12);
const CLASSES: HeroClass[] = ['escudeiro', 'guerreiro', 'arqueiro', 'mago', 'assassino'];
export const party = (n: number, level: number, rarity: Rarity): Hero[] => Array.from({ length: n }, (_, i) => {
  const h = generateHero(mulberry32(900 + i), rarity, new Set(), NOW, CLASSES[i % 5]);
  return { ...gainHeroXp({ ...h, id: `h${i}`, potential: 'D', traits: ['glutao', 'sociavel'], levelCap: level }, 1e9).hero, levelCap: Math.max(h.levelCap, level), energy: 100, satiety: 100 };
});
export const withHeroes = (heroes: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...createInitialState(NOW), heroes, ...extra });

/** Textos do jogo, lidos dos próprios arquivos. */
const DATA = import.meta.glob<string>(['../data/*.ts', './towerLore*.ts'], { query: '?raw', import: 'default', eager: true });

/** Um save rico: todo recurso disponível, um morto (`h4`) e quatro vivos. */
function richSave(): GameState {
  const [a, b, c, d, e] = party(5, 80, 7).map((h) => ({ ...h, memories: 1, loyalty: 90 }));
  const s = withHeroes([a, b, c, d, e], { currency: { gold: 1e7, gems: 1e5 }, tower: { unlocked: 50, bestCleared: 49, clears: 60 } });
  const full = Object.fromEntries(Object.keys(s.inventory).map((k) => [k, 500])) as GameState['inventory'];
  const dead = killHeroes(s, ['h4'], { floor: 9, witnessIds: [] }, NOW);
  return {
    ...dead, inventory: full, island: { ...s.island, buildings: { training: 5, library: 5, kitchen: 5, forge: 5, alchemy: 5, carpentry: 5, mansion: 5, maze: 5 }, banquets: ['lendaria'] },
    lobby: { ...dead.lobby, rank: 'S', faith: 90, lastUpkeepDay: dayKey(Date.now()), trial: { heroId: 'h4', crime: 'loot', at: Date.now(), taken: {}, stolen: {} } },
    master: { ...s.master, diagnosedAt: NOW, weaknesses: ['foco'], energy: 10, level: 30 },
  };
}

/** Um exemplo (ou mais) de cada ação, sempre apontando para o morto. Ação nova sem exemplo não compila. */
const on = 'h4';
const ACTIONS: { [K in Action['type']]: Extract<Action & { type: K }, { type: K }>[] } = {
  LOAD: [], TICK: [{ type: 'TICK', now: Date.now() + 40 * 86_400_000 }], DIAGNOSE: [{ type: 'DIAGNOSE', answers: Object.fromEntries(QUESTIONS.map((q) => [q.id, 3])) }], RENAME: [{ type: 'RENAME', name: 'x' }],
  TIMER_START: [{ type: 'TIMER_START', id: on }], TIMER_PAUSE: [{ type: 'TIMER_PAUSE', id: on }], TIMER_RESET: [{ type: 'TIMER_RESET', id: on }], MISSION_COMPLETE: [{ type: 'MISSION_COMPLETE', id: on }],
  MASTER_TITLE: [{ type: 'MASTER_TITLE', id: null }], HERO_TITLE: [{ type: 'HERO_TITLE', heroId: on, id: null }], PENALTY: [{ type: 'PENALTY', step: 'clear' }],
  SUMMON: [{ type: 'SUMMON', source: 'gems', hero: { ...party(5, 1, 1)[4], alive: true } }],
  ASSIGN: [{ type: 'ASSIGN', heroId: on, building: 'mansion', ms: 1000 }], CANCEL_TASK: [{ type: 'CANCEL_TASK', heroId: on }], USE_TOME: [{ type: 'USE_TOME', heroId: on }], FEED: [{ type: 'FEED', heroId: on }], USE_ELIXIR: [{ type: 'USE_ELIXIR', heroId: on }],
  START_EXPEDITION: [{ type: 'START_EXPEDITION', floor: 1, heroIds: [on] }, { type: 'START_EXPEDITION', floor: 1, heroIds: [on, 'h0'] }], START_DUNGEON: [{ type: 'START_DUNGEON', id: 'minas_minerio', tier: 1, heroIds: [on, 'h0'] }],
  TACTIC_BEGIN: [{ type: 'TACTIC_BEGIN', floor: 50, heroIds: [on, 'h0'], result: null }], TACTIC_FINISH: [{ type: 'TACTIC_FINISH', result: { kind: 'cerco' } }],
  OPERATION_START: [{ type: 'OPERATION_START', templateId: 'patrulha_costa', heroIds: [on, 'h0', 'h1'] }], OPERATION_GIFT: [{ type: 'OPERATION_GIFT', id: 'x', item: 'pocao', targetId: on }], OPERATION_SEEN: [{ type: 'OPERATION_SEEN', id: 'x' }],
  EXPEDITION_BATTLE: [{ type: 'EXPEDITION_BATTLE' }], INVESTIGATE: [{ type: 'INVESTIGATE', choice: null }], RESOLVE_EXPEDITION: [{ type: 'RESOLVE_EXPEDITION', outcome: 'victory', deadIds: [], lowHpIds: [] }], CLEAR_RESULT: [{ type: 'CLEAR_RESULT' }],
  START_TRIAL: [{ type: 'START_TRIAL', heroId: on }], SYNTHESIZE: [{ type: 'SYNTHESIZE', mainId: on, fodderIds: ['h0'], op: { kind: 'infuse' }, roll: 0 }],
  FORGE_START: [{ type: 'FORGE_START', recipeId: 'x', forHeroId: on, quality: 'comum' }], FORGE_UPGRADE: [{ type: 'FORGE_UPGRADE', itemId: 'x', strikes: [] }], FORGE_CANCEL: [{ type: 'FORGE_CANCEL' }], EQUIP_ITEM: [{ type: 'EQUIP_ITEM', heroId: on, itemId: 'x' }],
  EQUIP_RELIC: [{ type: 'EQUIP_RELIC', heroId: on, relicId: 'x' }], UNEQUIP_RELIC: [{ type: 'UNEQUIP_RELIC', heroId: on }],
  PERSONAL_ADD: [{ type: 'PERSONAL_ADD', title: 'a', description: '', pillar: 'foco', difficulty: 1 }], PERSONAL_REMOVE: [{ type: 'PERSONAL_REMOVE', id: on }], PERSONAL_COMPLETE: [{ type: 'PERSONAL_COMPLETE', id: on }], SPEND_MASTER_ENERGY: [{ type: 'SPEND_MASTER_ENERGY' }],
  USE_POWER: [{ type: 'USE_POWER', id: 'bencao', targetId: on }, { type: 'USE_POWER', id: 'chuva', targetId: null }], SET_DIFFICULTY: [{ type: 'SET_DIFFICULTY', difficulty: 'inferno' }], SET_GRAPHICS: [{ type: 'SET_GRAPHICS', graphics: 'baixo' }],
  MASTERY_INVEST: [{ type: 'MASTERY_INVEST', id: 'treino' }], MASTERY_RESPEC: [{ type: 'MASTERY_RESPEC' }], SET_CAPTAIN: [{ type: 'SET_CAPTAIN', heroId: on }], BUILD_MONUMENT: [{ type: 'BUILD_MONUMENT', id: 'chama' }, { type: 'BUILD_MONUMENT', id: 'estatua' }],
  EVOLVE_BUILDING: [{ type: 'EVOLVE_BUILDING', building: 'maze', strikes: [] }], BREW: [{ type: 'BREW', id: 'elixir_sanidade', strikes: [] }], CANCEL_BREW: [{ type: 'CANCEL_BREW' }], SERVE_BANQUET: [{ type: 'SERVE_BANQUET' }], PREPARE_BANQUET: [{ type: 'PREPARE_BANQUET', strikes: [] }],
  CARPENTRY_START: [{ type: 'CARPENTRY_START', recipeId: 'x', forHeroId: on, strikes: [] }], CARPENTRY_CANCEL: [{ type: 'CARPENTRY_CANCEL' }], MANUAL_CANCEL: [{ type: 'MANUAL_CANCEL' }], MANUAL_START: [{ type: 'MANUAL_START', boss: 'vane' }], MAZE_SESSION: [{ type: 'MAZE_SESSION', strikes: [] }],
  DECOMPOSE: [{ type: 'DECOMPOSE', heroId: on }], CRAFT_PROMOTION_STONE: [{ type: 'CRAFT_PROMOTION_STONE' }], RECALL: [{ type: 'RECALL', heroId: on }], JUDGE: (['perdoar', 'rebaixar', 'banir', 'executar'] as const).map((verdict) => ({ type: 'JUDGE', verdict })),
  TOGGLE_SQUAD: [{ type: 'TOGGLE_SQUAD', heroId: on }], DUEL: [{ type: 'DUEL', a: on, b: 'h0' }], DELIVER_REQUEST: [{ type: 'DELIVER_REQUEST', id: 'x' }], BUY_OFFER: [{ type: 'BUY_OFFER', id: 'racoes' }], BRIBE_FAIRY: [{ type: 'BRIBE_FAIRY', revealId: on }],
  TUTORIAL: (['next', 'skip', 'replay', 'grid'] as const).map((step) => ({ type: 'TUTORIAL', step })), RESET: [{ type: 'RESET' }],
};

describe('A: morto é morto', () => {
  it('nenhuma ação devolve um herói morto', () => {
    const s = richSave();
    expect(s.heroes.find((h) => h.id === on)!.alive).toBe(false);
    for (const list of Object.values(ACTIONS) as Action[][]) {
      for (const a of list) {
        const next = reducer(s, a)!;
        expect(next.heroes.find((h) => h.id === on)?.alive ?? false, JSON.stringify(a).slice(0, 80)).toBe(false);
        expect(next.heroes.filter((h) => h.alive && s.memorial.some((m) => m.heroId === h.id || m.name === h.name)), a.type).toEqual([]);
      }
    }
  });

  it('o Altar nunca chama alguém do Memorial', () => {
    const s = richSave();
    const gone = s.memorial[0];
    for (let i = 0; i < 400; i++) {
      // mesma semente que gerou o morto, para provocar a repetição
      const h = prepareSummon(s, 'gems', mulberry32(900 + i), NOW)!;
      expect([h.name === gone.name, h.id === gone.heroId, lookKey(h.appearance, h.heroClass) === lookKey(gone.appearance, gone.heroClass)]).toEqual([false, false, false]);
    }
  });

  it('nenhum texto promete trazer um morto de volta', () => {
    expect(Object.keys(DATA).length).toBeGreaterThan(20);
    for (const [file, text] of Object.entries(DATA)) expect(text, file).not.toMatch(/\breviver|ressuscit|trazer de volta/i);
  });
});

describe('A: Torre sem comércio e com aviso de risco', () => {
  it('capítulos, registros, chefes e Apostas não oferecem troca', () => {
    const texts = [...ALL_LORE.map((l) => JSON.stringify(l)), ...ALL_CHAPTERS.map((c) => JSON.stringify(c)), ...Object.values(BOSSES).map((b) => b.name), ...Object.values(MONSTERS).map((m) => m.name), ...Object.values(BETS).flatMap((b) => [b.name, b.desc])];
    for (const t of texts) expect(t).not.toMatch(/negoci|fazer negócio|comprar|vender|\bloja\b|mercador ferido/i);
  });

  it('avisa abaixo da metade do poder recomendado', () => {
    const team = party(3, 10, 2);
    const mine = team.reduce((n, h) => n + heroPower(h), 0);
    const weakAt = Array.from({ length: 50 }, (_, i) => i + 1).find((f) => isWeakParty(team, f, 'normal'))!;
    expect(mine).toBeLessThan(recommendedPower(weakAt, 'normal') / 2);
    expect(isWeakParty(team, 1, 'normal')).toBe(false);
    expect(isWeakParty([], 50, 'normal')).toBe(false);
  });
});
