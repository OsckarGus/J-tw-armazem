import { BET_RULES, type BetId } from '../../data/bets';
import { AMBUSHED } from '../tactics/investigation';
import { CLUTCH_HP } from '../titles';
import type { BattleRules, DoctrineId, Formation, Hero, LimitBreak, TacticResult, FlankKind, BattleReport } from '../../types';
import { CLASS_INFO } from '../../data/heroData';
import { BOSSES, CHAPTER_BOSS_MULT, ELITE_MULT, MONSTERS, type BossKind, type MonsterKind } from '../../data/monsters';
import { SKILLS, type SkillDef } from '../../data/skills';
import { critBonus, effectiveStats, hasTrait } from '../heroes';
import { bossTitle, floorConfig, type FloorConfig } from '../tower';
import { mulberry32, randRange, type Rng } from '../rng';
import { MANUAL_DAMAGE, fearLeft } from '../bestiary';
import { HESITATE_CHANCE, PANIC_FLEE_HP } from '../sanity';
import { CAPTAIN_BONUS } from '../lobby';
import type { FloorMode } from '../../data/floorModes';
import { AMBUSH, CASTER_GUARD, LANE_Y, PHALANX, PINCER, ROW_X, SHIELD_DEF, autoFormation, isAutoFormation } from '../formation';
import { limitSkill } from '../limitBreak';
import { bossAct } from './bossAi';
import { Arms, type Arm, type Rivals } from './arms';
import { SCAR_HP } from '../feats';
import { DIFFICULTIES, ENEMY_BASE, type Difficulty } from '../../data/difficulty';
import { PARTNER_BONUS, VONTADE_CRIT, vontadeChapters } from '../bonds';

const CHAPTER_BOSS_KINDS = new Set<string>(['sentinela', 'capataz', 'vane', 'arcebispo', 'soberano']);

export type Side = 'hero' | 'enemy';
export type Phase = 'advance' | 'fight' | 'victory' | 'defeat' | 'fled';

export interface Unit {
  id: string;
  side: Side;
  name: string;
  hero?: Hero;
  monster?: MonsterKind | BossKind;
  boss: boolean;
  x: number;
  y: number;
  formX: number;
  laneOff: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  agi: number;
  int: number;
  range: number;
  speed: number;
  size: number;
  cd: number;
  skills: { def: SkillDef; cd: number }[];
  crit: number;
  shield: number;
  taunt: number;
  poison: { dps: number; t: number } | null;
  dead: boolean;
  deathT: number;
  attackT: number;
  hurtT: number;
  castT: number;
  walkT: number;
  fleeing: boolean;
  coward: boolean;
  berserk: boolean;
  slamCd: number;
  elite: boolean;
  summoned: boolean;
  phase: 1 | 2 | 3;
  baseDef: number;
  buffT: number;
  /** Recargas das habilidades de chefe. */
  timers: Record<string, number>;
  /** Eco de um herói do Memorial (Capítulo 7 / Reflexo). */
  echo?: { name: string; heroClass: Hero['heroClass']; appearance: Hero['appearance'] };
  /** Fração do dano refletida de volta ao atacante. */
  reflect: number;
  /** Menor fração de vida na batalha (cicatrizes). */
  minHpRatio: number;
  /** Protegido da Escolta: luta do lado do grupo, mas não é um herói. */
  ally?: boolean;
  /** Casa na grade tática (heróis). */
  cell?: Formation[string];
  /** Regra de recuo ativa: fica na Retaguarda até se recuperar. */
  retreating?: boolean;
  /** Em Pânico: todos os atributos a 70% (V9.0). */
  panic?: boolean;
  /** Arma na mão e reserva ainda guardada (V9.0, só com `wear`). */
  arm?: Arm;
  spare?: Arm;
  /** Lutando com as mãos. */
  bare?: boolean;
  /** Rivalidade: a unidade que este herói está atacando. */
  assault?: string;
  /** Já tentou a Quebra de Limite nesta batalha. */
  limitTried?: boolean;
}

export type BattleEvent =
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; side: Side }
  | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'shield'; x: number; y: number; amount: number }
  | { type: 'death'; unit: Unit }
  | { type: 'cast'; unit: Unit; skill: SkillDef }
  | { type: 'aoe'; x: number; y: number; color: string; radius: number }
  | { type: 'wave'; index: number; total: number; boss: boolean; elite?: boolean }
  | { type: 'bossSkill'; unit: Unit; name: string; color: string }
  | { type: 'phase'; unit: Unit }
  | { type: 'bet'; bets: BetId[] }
  | { type: 'hesitate'; unit: Unit }
  | { type: 'artifact'; x: number; y: number }
  | { type: 'collapse' }
  | { type: 'flank'; kind: FlankKind; won: boolean }
  | { type: 'rockfall'; x: number; y: number }
  | { type: 'limitBreak'; unit: Unit; skill: SkillDef | null }
  | { type: 'order'; kind: OrderKind; name: string }
  | { type: 'shatter' | 'rearm'; unit: Unit; name: string }
  | { type: 'loot'; unit: Unit; from: string }
  | { type: 'aggression' | 'seize'; unit: Unit; target: Unit }
  | { type: 'end'; phase: Phase };

export type OrderKind = 'focus' | 'defend' | 'heal' | 'advance' | 'protect' | 'rally' | 'contain';
export const ORDERS: Record<OrderKind, { name: string; desc: string; color: string }> = {
  focus: { name: 'Focar no Chefe', desc: 'Todos atacam o inimigo mais forte por 8 s (+20% de dano nele).', color: '#f97316' },
  defend: { name: 'Postura Defensiva Total', desc: 'Grupo recebe metade do dano por 6 s.', color: '#60a5fa' },
  heal: { name: 'Pulso de Cura', desc: 'Cura 30% da vida de todos e remove venenos.', color: '#4ade80' },
  advance: { name: 'Avançar!', desc: 'Todos com +20% de ATQ e de velocidade por 6 s.', color: '#facc15' },
  protect: { name: 'Proteger', desc: 'Escolha um herói: o tanque mais próximo atrai os inimigos por 6 s.', color: '#22d3ee' },
  rally: { name: 'Encorajar', desc: 'A voz do Mestre tira o Pânico de todos. Uma vez por batalha.', color: '#f0abfc' },
  contain: { name: 'Contenção', desc: 'Para na hora quem se voltou contra um companheiro, que fica atordoado por 2 s. Uma vez por batalha.', color: '#ef4444' },
};
/** Atributos de quem está em Pânico. */
export const PANIC_MULT = 0.7;
export const ORDER_COOLDOWN = 4;

export interface BattleOptions {
  /** Heróis que lutam ao lado de um Parceiro: +10% ATQ e DEF. */
  partnered?: Set<string>;
  /** Multiplicadores de inimigos (padrão: Normal). */
  difficulty?: Difficulty;
  /** Heróis do Memorial que podem virar ecos no Pântano. */
  echoes?: { name: string; heroClass: Hero['heroClass']; appearance: Hero['appearance'] }[];
  /** Recarga das Ordens do Mestre (Tática reduz). */
  orderCooldown?: number;
  /** Preparação Tática feita antes do chefe. */
  tactic?: TacticResult;
  /** Andar pronto (Masmorras Diárias); sem ele, vale o `floorConfig` do andar. */
  config?: FloorConfig;
  /** Sanidade de cada herói: abaixo de 25, ele pode hesitar na hora de atacar. */
  sanity?: Record<string, number>;
  /** Capitão de Campo no grupo: +5% ATQ e DEF para todos. */
  captain?: boolean;
  /** Heróis que ignoram doutrina e Ordens de Voz nesta batalha. */
  disobey?: string[];
  /** Grade 3×3. Ausente (ou igual à automática) = posição clássica. */
  formation?: Formation;
  doctrine?: DoctrineId;
  rules?: BattleRules;
  /** Quebra de Limite: a Fé no Mestre decide a chance. */
  limitBreak?: { faith: number };
  /** Portal Vermelho: sem Recuar, sem Ordens do Mestre e sem fuga. */
  sealed?: boolean;
  /** Objetivo próprio do andar. */
  mode?: FloorMode;
  /** O grupo foi descoberto: os inimigos agem primeiro, batem mais forte e não deixam recuar no começo. */
  ambush?: boolean;
  /** Dossiê do chefe. */
  /** Manuais Táticos: nível por chefe. Mais dano contra ele e menos medo diante dele. */
  bestiary?: Partial<Record<BossKind, 1 | 2 | 3>>;
  intel?: { bossHpMult: number; dmgVsBoss: number; firstStrike: boolean };
  /** Aposta dos Administradores que vale nesta luta. */
  bet?: BetId;
  /** Vieram de uma crise de pânico: recuam já na metade da vida. */
  panicked?: string[];
  /** Em Pânico: todos os atributos ×0,7 até alguém encorajar (V9.0). */
  panic?: string[];
  /** Desgaste das armas e armaduras, Luta Desarmada e saque (V9.0). */
  wear?: boolean;
  /** Rivais no grupo (V9.0). Só vale junto de `wear`. */
  rivals?: Rivals;
  /** Operação Dividida (V9.0): o que acontece no segundo `at`, quando a luta do flanco termina. */
  flank?: { kind: FlankKind; outcome: 'victory' | 'defeat'; at: number };
}
/** Flanco seguro: ATQ do grupo; suprimentos entregues: vida que volta. */
export const FLANK_EFFECT = { atk: 1.1, heal: 0.25 };

export interface Projectile {
  x: number;
  y: number;
  targetId: string;
  dmg: number;
  crit: boolean;
  color: string;
  speed: number;
  magic: boolean;
  poison?: { dps: number; t: number };
  srcId?: string;
}

export const GROUND_TOP = 104;
export const GROUND_BOTTOM = 164;
const LANES = [122, 146, 134, 114, 156];
/** Fé mínima para alguém quebrar o próprio limite. */
export const LIMIT_FAITH = 70;
const LIMIT = { hp: 0.15, heal: 0.4, atk: 1.3, time: 8 };
/** Escolta: chance de cada inimigo caçar o protegido, e onde ele anda. */
export const ESCORT = { chance: 0.25, x: 108, y: 134 };
/** Extração: segundos até o teto ceder, pancada do teto e peso do Artefato. */
export const EXTRACTION = { time: 30, afterWave: 1, every: 3, dmg: 0.04, exitX: 40, load: 0.55 };
/** Cerco: intervalo entre as ondas, vida da Barricada (em vidas médias do grupo) e até onde um herói segura um inimigo. */
export const SIEGE = { every: 12, hp: 1.5, x: 22, y: 134, hold: 30 };
/** Dano extra em quem o Vigia marcou. */
export const MARKED = 1.5;
/** Marca de provação: vencer depois de ficar abaixo disto. */
const NEAR_DEATH = 0.1;
const ORDER_TIME = { advance: 6, protect: 6 };
const ADVANCE_DIST = 150;
const MAX_TIME = 600;

export class BattleEngine {
  readonly cfg: FloorConfig;
  readonly rng: Rng;
  units: Unit[] = [];
  projectiles: Projectile[] = [];
  events: BattleEvent[] = [];
  phase: Phase = 'advance';
  camX = 0;
  time = 0;
  waveIndex = -1;
  advanced = 0;
  finalSpawned = false;
  focusT = 0;
  /** Arquiteto fase 2: curas pela metade. */
  rulesRewritten = false;
  defendT = 0;
  orderCd = 0;
  /** O Mestre já encorajou o grupo nesta batalha. */
  private rallied = false;
  advanceT = 0;
  /** Como terminou a outra frente, a partir do segundo em que se soube. */
  flankState: 'victory' | 'defeat' | null = null;
  /** Segundos de combate, sem contar a caminhada. */
  fightT = 0;
  /** `fightT` quando a onda atual entrou. */
  private waveT = 0;
  limitBreaks: LimitBreak[] = [];
  /** Extração: o Artefato no chão ou nas mãos de alguém, e o tempo até o desabamento. */
  artifact: { x: number; y: number; carrier: string | null } | null = null;
  collapseT: number | null = null;
  /** Casas dos heróis, mesmo na posição clássica (as doutrinas usam). */
  private cells: Formation;
  /** Há uma grade montada pelo jogador: valem a proteção por faixa e o escudo. */
  private grid: boolean;
  private nextId = 0;
  /** Apostas em vigor; alguns chefes escrevem novas no meio da luta. */
  bets: BetId[] = [];
  readonly seed: number;

  private opts: BattleOptions;
  /** Armas da luta; ausente sem `wear`. */
  private arms?: Arms;
  /** Quem está conjurando agora, para saber de quem foi o golpe final. */
  private actor?: Unit;

  constructor(heroes: Hero[], floor: number, seed: number, opts: BattleOptions = {}) {
    this.opts = opts;
    this.cfg = opts.config ?? floorConfig(floor);
    this.rng = mulberry32(seed);
    this.seed = seed;
    if (opts.bet) this.bets = [opts.bet];
    this.grid = !!opts.formation && !isAutoFormation(opts.formation, heroes);
    this.cells = this.grid ? opts.formation! : autoFormation(heroes);
    const front = heroes.filter((h) => CLASS_INFO[h.heroClass].front);
    const back = heroes.filter((h) => !CLASS_INFO[h.heroClass].front);
    front.forEach((h, i) => this.units.push(this.makeHero(h, i, 128 - i * 15)));
    back.forEach((h, i) => this.units.push(this.makeHero(h, front.length + i, 68 - i * 15)));
    if (opts.wear) this.arms = new Arms(this, opts.rivals);
    for (const u of this.units) if (u.hero && opts.panic?.includes(u.hero.id)) this.setPanic(u, true);
    if (heroes.length && (opts.mode === 'escolta' || opts.mode === 'cerco')) this.units.push(this.makeAlly(opts.mode === 'cerco'));
    // no Cerco ninguém marcha: a primeira onda vem até o grupo
    if (opts.mode === 'cerco') this.advanced = ADVANCE_DIST;
    if (opts.ambush) for (const h of this.heroes) h.cd += AMBUSHED.heroDelay;
  }

  get heroes() {
    return this.units.filter((u) => u.side === 'hero' && !u.ally);
  }
  /** Protegido da Escolta ou Barricada do Cerco. */
  get ally() {
    return this.units.find((u) => u.ally);
  }
  /** Cerco: o aliado é a Barricada. */
  get siege() {
    return this.opts.mode === 'cerco';
  }
  get enemies() {
    return this.units.filter((u) => u.side === 'enemy');
  }
  get boss() {
    const list = this.units.filter((u) => u.boss && !u.summoned);
    return list.find((u) => !u.dead) ?? list[0];
  }
  /** A Aposta Silêncio do Mestre corta as Ordens. */
  get silenced() {
    return this.bets.includes('silencio');
  }
  /** Quanto vale cada cura agora. */
  get healMult() {
    return (this.rulesRewritten ? 0.5 : 1) * this.betHeal;
  }
  private get betHeal() {
    return this.bets.includes('cura') ? BET_RULES.heal : 1;
  }
  private get heavy() {
    return this.bets.includes('gravidade');
  }
  /** Alcance que vale agora: a Névoa encurta o de quem ataca de longe. */
  reach(u: Unit) {
    return u.range > 30 && this.bets.includes('nevoa') ? u.range * BET_RULES.range : u.range;
  }
  writeBets(bets: BetId[]) {
    this.bets = bets;
    this.events.push({ type: 'bet', bets });
  }
  get done() {
    return this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'fled';
  }
  get deadHeroIds() {
    return this.heroes.filter((u) => u.dead).map((u) => u.hero!.id);
  }

  /** Sobreviventes que chegaram a ficar abaixo de `threshold` da vida. */
  lowHpHeroIds(threshold: number) {
    return this.heroes.filter((u) => !u.dead && u.minHpRatio < threshold).map((u) => u.hero!.id);
  }

  /** Quem está de pé e chegou a 1% da vida ou menos (título Desafiante da Morte). */
  get clutchHeroIds() {
    return this.heroes.filter((u) => !u.dead && u.minHpRatio <= CLUTCH_HP).map((u) => u.hero!.id);
  }

  /** Desgaste, apuros e brigas desta luta. */
  get report(): BattleReport | undefined {
    return this.arms && { gear: this.arms.gear, near: this.lowHpHeroIds(NEAR_DEATH), feuds: this.arms.feuds };
  }

  private makeHero(h: Hero, i: number, formX: number): Unit {
    const st = effectiveStats(h);
    if (this.opts.partnered?.has(h.id)) {
      st.atk *= 1 + PARTNER_BONUS;
      st.def *= 1 + PARTNER_BONUS;
    }
    if (this.opts.captain) {
      st.atk *= 1 + CAPTAIN_BONUS;
      st.def *= 1 + CAPTAIN_BONUS;
    }
    const info = CLASS_INFO[h.heroClass];
    const start = st.hp * (0.6 + 0.4 * (h.energy / 100)) * (this.opts.tactic?.startHp?.[h.id] ?? 1);
    const cell = this.cells[h.id];
    const x = this.grid && cell ? ROW_X[cell.row] : formX;
    return {
      id: `u${this.nextId++}`, side: 'hero', name: h.name, hero: h, boss: false, cell,
      x, y: this.grid && cell ? LANE_Y[cell.lane] : LANES[i % LANES.length],
      formX: x,
      laneOff: ((i % 3) - 1) * 9,
      hp: start, maxHp: st.hp, atk: st.atk, def: st.def, agi: st.agi, int: st.int,
      range: info.range, speed: 42, size: 12, cd: randRange(this.rng, 0.2, 0.8),
      skills: h.skills.filter((s) => SKILLS[s]).map((s) => ({ def: SKILLS[s], cd: randRange(this.rng, 1, 3) })),
      crit: 0.05 + st.agi * 0.004 + critBonus(h) + (vontadeChapters(h).has(this.cfg.chapter) ? VONTADE_CRIT : 0),
      shield: 0, taunt: 0, poison: null, dead: false, deathT: 0, attackT: 0, hurtT: 0, castT: 0, walkT: 0,
      fleeing: false, coward: hasTrait(h, 'medroso'), berserk: hasTrait(h, 'berserker'), slamCd: 0,
      elite: false, summoned: false, phase: 1, baseDef: st.def, buffT: 0, timers: {}, reflect: 0, minHpRatio: 1,
    };
  }

  /** Sobrevivente Ferido (60% da vida média do grupo) ou Barricada (150%). Nenhum dos dois ataca. */
  private makeAlly(wall: boolean): Unit {
    const mean = (k: 'maxHp' | 'def') => this.heroes.reduce((n, h) => n + h[k], 0) / this.heroes.length;
    const at = wall ? SIEGE : ESCORT;
    const hp = mean('maxHp') * (wall ? SIEGE.hp : 0.6);
    const u = this.makeMonster('slime', false, at.x, at.y);
    return { ...u, side: 'hero', ally: true, name: wall ? 'Barricada' : 'Sobrevivente Ferido', monster: undefined, formX: at.x, laneOff: 0, hp, maxHp: hp, def: mean('def'), baseDef: mean('def'), atk: 0, speed: 42, size: 12 };
  }

  makeMonster(kind: MonsterKind | BossKind, boss: boolean, x: number, y: number): Unit {
    const d = boss ? BOSSES[kind as BossKind] : MONSTERS[kind as MonsterKind];
    const sc = this.cfg.scale;
    const diff = DIFFICULTIES[this.opts.difficulty ?? 'normal'];
    const hp = d.hp * sc * diff.hp * ENEMY_BASE.hp * (this.cfg.hpMult ?? 1);
    return {
      id: `u${this.nextId++}`, side: 'enemy', name: boss ? bossTitle(d.name, this.cfg.floor) : d.name, monster: kind, boss,
      x, y, formX: 0, laneOff: boss ? 0 : randRange(this.rng, -8, 8),
      hp, maxHp: hp, atk: d.atk * sc * diff.atk * ENEMY_BASE.atk * (this.opts.ambush ? AMBUSHED.atk : 1), def: d.def * Math.sqrt(sc), agi: d.agi + diff.agi, int: 0,
      range: d.range, speed: d.speed, size: d.size, cd: randRange(this.rng, 0.5, 1.5), skills: [],
      crit: 0.05, shield: 0, taunt: 0, poison: null, dead: false, deathT: 0, attackT: 0, hurtT: 0, castT: 0, walkT: 0,
      fleeing: false, coward: false, berserk: false, slamCd: 6,
      elite: false, summoned: false, phase: 1, baseDef: d.def * Math.sqrt(sc), buffT: 0, timers: {}, reflect: 0, minHpRatio: 1,
    };
  }

  /** Alvo das ordens de foco: chefe, elite ou o inimigo com mais vida. */
  focusTarget(): Unit | undefined {
    const foes = this.enemies.filter((e) => !e.dead);
    return foes.find((e) => e.boss && !e.summoned) ?? foes.find((e) => e.elite) ?? foes.sort((a, b) => b.maxHp - a.maxHp)[0];
  }

  /** Ordem do Mestre (paga com Energia do Mestre na UI). */
  /** Entra ou sai do Pânico mexendo em todos os atributos de uma vez. A fração de vida se mantém. */
  private setPanic(u: Unit, on: boolean) {
    if (!!u.panic === on) return;
    const k = on ? PANIC_MULT : 1 / PANIC_MULT;
    u.crit += u.agi * (k - 1) * 0.004;
    for (const key of ['hp', 'maxHp', 'atk', 'def', 'baseDef', 'agi', 'int'] as const) u[key] *= k;
    u.panic = on;
  }

  /** Alguém de pé ainda precisa ouvir o Mestre, e ele ainda não falou. */
  get canRally() {
    return !this.rallied && this.heroes.some((h) => !h.dead && (h.panic || this.panicked(h)));
  }

  /** Há alguém para conter, e a voz do Mestre chega. */
  get canContain() {
    return !this.done && !this.opts.sealed && !this.silenced && !!this.arms?.canContain;
  }

  order(kind: OrderKind, targetId?: string): boolean {
    // emergência: não espera a recarga das outras Ordens
    if (kind === 'contain') {
      if (!this.canContain) return false;
      this.arms!.contain();
      this.events.push({ type: 'order', kind, name: ORDERS[kind].name });
      return true;
    }
    if (this.done || this.opts.sealed || this.silenced || this.orderCd > 0) return false;
    if (kind === 'rally' && !this.canRally) return false;
    const guard = kind === 'protect' ? this.guardFor(targetId) : null;
    if (kind === 'protect' && !guard) return false;
    this.orderCd = this.opts.orderCooldown ?? ORDER_COOLDOWN;
    if (kind === 'focus') this.focusT = 8;
    else if (kind === 'defend') this.defendT = 6;
    else if (kind === 'advance') this.advanceT = ORDER_TIME.advance;
    else if (guard) guard.taunt = ORDER_TIME.protect;
    else if (kind === 'rally') {
      this.rallied = true;
      for (const h of this.heroes) if (!h.dead) this.setPanic(h, false);
    }
    else
      for (const h of [...this.heroes, ...(this.ally && this.opts.mode !== 'cerco' ? [this.ally] : [])]) {
        if (h.dead || !this.obeys(h)) continue;
        const amount = h.maxHp * 0.3 * this.healMult;
        h.hp = Math.min(h.maxHp, h.hp + amount);
        h.poison = null;
        this.events.push({ type: 'heal', x: h.x, y: h.y - 12, amount: Math.round(amount) });
      }
    this.events.push({ type: 'order', kind, name: ORDERS[kind].name });
    return true;
  }

  /** Tanque de pé mais próximo do protegido: Escudeiro, ou outra classe de frente na falta dele. */
  private guardFor(targetId?: string): Unit | undefined {
    const ward = this.heroes.find((h) => h.hero!.id === targetId && !h.dead);
    if (!ward) return undefined;
    const able = this.heroes.filter((h) => h !== ward && !h.dead && this.obeys(h) && CLASS_INFO[h.hero!.heroClass].front);
    const tanks = able.filter((h) => h.hero!.heroClass === 'escudeiro');
    return (tanks.length ? tanks : able).sort((a, b) => Math.hypot(a.x - ward.x, a.y - ward.y) - Math.hypot(b.x - ward.x, b.y - ward.y))[0];
  }

  flee() {
    if (!this.done && !this.opts.sealed && !this.trapped) this.end('fled');
  }

  /** Emboscada: nos primeiros segundos não há para onde recuar. */
  get trapped() {
    return !!this.opts.ambush && this.time < AMBUSHED.lock;
  }

  private end(phase: Phase) {
    this.phase = phase;
    this.events.push({ type: 'end', phase });
  }

  private spawnNextWave() {
    this.waveIndex++;
    this.waveT = this.fightT;
    const total = this.cfg.waves.length;
    const tactic = this.opts.tactic;
    // ondas já repelidas no Cerco
    if (this.waveIndex === 0 && tactic?.skipWaves) this.waveIndex = Math.min(total, tactic.skipWaves);
    const right = this.camX + 340;
    if (this.waveIndex < total) {
      const echoes = this.cfg.chapter === 6 ? this.opts.echoes ?? [] : [];
      this.cfg.waves[this.waveIndex].forEach((k, i) => {
        const x = right + i * 18 + this.rng() * 10;
        const y = LANES[i % LANES.length] + randRange(this.rng, -3, 3);
        // No Pântano dos Ecos, até 2 monstros por onda assumem a forma de heróis do Memorial.
        if (i < 2 && echoes.length) this.spawnEcho(echoes[Math.floor(this.rng() * echoes.length)], x, y, false);
        else this.units.push(this.makeMonster(k, false, x, y));
      });
      if (this.opts.ambush && this.waveIndex === 0) for (const e of this.enemies) e.cd = 0;
      if (this.opts.doctrine === 'emboscada' && this.fightT === 0) for (const e of this.enemies) e.cd += AMBUSH.delay;
      this.events.push({ type: 'wave', index: this.waveIndex, total, boss: false });
    } else {
      this.finalSpawned = true;
      const { kind, boss, hp, atk } = this.cfg.final;
      const u = this.makeMonster(kind, boss, right, 130);
      if (hp) u.hp = u.maxHp = u.maxHp * hp;
      if (atk) u.atk *= atk;
      if (!boss) {
        u.elite = true;
        u.name = `Elite: ${u.name}`;
        u.hp = u.maxHp = u.maxHp * ELITE_MULT.hp;
        u.atk *= ELITE_MULT.atk;
        u.laneOff = 0;
      }
      if (boss && CHAPTER_BOSS_KINDS.has(kind)) {
        u.hp = u.maxHp = u.maxHp * CHAPTER_BOSS_MULT.hp;
        u.atk *= CHAPTER_BOSS_MULT.atk;
      }
      if (boss && tactic) {
        u.hp = u.maxHp = u.maxHp * (tactic.bossHpMult ?? 1);
        u.atk *= tactic.bossAtkMult ?? 1;
        if (tactic.firstStrike) for (const h of this.heroes) h.cd = 0;
      }
      const intel = boss ? this.opts.intel : undefined;
      if (intel) {
        u.hp = u.maxHp = u.maxHp * intel.bossHpMult;
        if (intel.firstStrike) for (const h of this.heroes) h.cd = 0;
      }
      this.units.push(u);
      // Prova de Promoção: o elite vem em dupla
      if (this.cfg.final.twins) this.units.push({ ...u, id: `u${this.nextId++}`, x: u.x + 26, y: 146, cd: u.cd + 0.7, timers: {} });
      this.events.push({ type: 'wave', index: this.waveIndex, total, boss, elite: !boss });
    }
    this.phase = 'fight';
  }

  update(dt: number) {
    if (this.done) return;
    this.time += dt;
    this.focusT = Math.max(0, this.focusT - dt);
    this.defendT = Math.max(0, this.defendT - dt);
    this.advanceT = Math.max(0, this.advanceT - dt);
    this.orderCd = Math.max(0, this.orderCd - dt);
    if (this.time > MAX_TIME) return this.end('fled');
    if (this.opts.flank && !this.flankState && this.time >= this.opts.flank.at) this.settleFlank(this.opts.flank);

    for (const u of this.units) {
      u.attackT = Math.max(0, u.attackT - dt);
      u.hurtT = Math.max(0, u.hurtT - dt);
      u.castT = Math.max(0, u.castT - dt);
      if (u.dead) u.deathT += dt;
    }

    const aliveHeroes = this.heroes.filter((u) => !u.dead);
    if (!aliveHeroes.length || this.ally?.dead) return this.end('defeat');

    if (this.phase === 'advance') {
      const step = this.siege ? 0 : 40 * (this.opts.doctrine === 'falange' ? PHALANX.speed : 1) * (this.heavy ? BET_RULES.speed : 1) * dt;
      this.camX += step;
      this.advanced += step;
      for (const u of this.ally ? [...aliveHeroes, this.ally] : aliveHeroes) {
        u.x += (this.camX + u.formX - u.x) * Math.min(1, dt * 4);
        u.walkT += dt;
      }
      if (this.advanced >= ADVANCE_DIST) {
        this.advanced = 0;
        this.spawnNextWave();
      }
    } else if (this.phase === 'fight') {
      this.fightT += dt;
      this.guardCasters(dt);
      this.arms?.tick(dt);
      if (this.artifact) return this.updateExtraction(dt);
      for (const u of this.units) if (!u.dead) this.updateUnit(u, dt);
      this.updateProjectiles(dt);
      if (this.opts.mode === 'cerco' && !this.finalSpawned) {
        if (this.fightT >= (this.waveIndex + 1) * SIEGE.every) this.spawnNextWave();
        return;
      }
      if (!this.enemies.some((e) => !e.dead)) {
        if (this.finalSpawned) this.end('victory');
        else if (this.opts.mode === 'extracao' && this.waveIndex === EXTRACTION.afterWave) {
          this.artifact = { x: this.camX + 250, y: 134, carrier: null };
          this.events.push({ type: 'artifact', x: this.artifact.x, y: this.artifact.y });
        }
        else this.phase = 'advance';
      }
    }
  }

  /** A outra frente se decidiu: o bônus do flanco, a vida dos suprimentos ou uma cópia da última onda. */
  private settleFlank({ kind, outcome }: NonNullable<BattleOptions['flank']>) {
    this.flankState = outcome;
    this.events.push({ type: 'flank', kind, won: outcome === 'victory' });
    if (outcome === 'victory') {
      if (kind !== 'suprimentos') return;
      for (const h of this.heroes) {
        if (h.dead) continue;
        const amount = Math.min(h.maxHp - h.hp, h.maxHp * FLANK_EFFECT.heal * this.healMult);
        h.hp += amount;
        this.events.push({ type: 'heal', x: h.x, y: h.y, amount });
      }
      return;
    }
    this.cfg.waves[this.cfg.waves.length - 1].forEach((k, i) => this.units.push(this.makeMonster(k, false, this.camX + 340 + i * 18, LANES[i % LANES.length])));
    // pegou o grupo na marcha: a luta recomeça ali mesmo
    this.phase = 'fight';
  }

  private walk(u: Unit, x: number, y: number, speed: number, dt: number) {
    const step = speed * dt;
    u.x += Math.max(-step, Math.min(step, x - u.x));
    u.y += Math.max(-step, Math.min(step, y - u.y));
    u.walkT += dt;
  }

  /** O Artefato foi arrancado do lugar: o teto cede, a saída fica para trás e o resto do andar acorda. */
  private startCollapse() {
    this.collapseT = EXTRACTION.time;
    const from = this.artifact!.x;
    const rest = this.cfg.waves.slice(this.waveIndex + 1);
    rest.forEach((wave, w) => {
      // as ondas que faltam barram o caminho de volta
      const x = from * (1 - (w + 1) / (rest.length + 1));
      wave.forEach((k, i) => this.units.push(this.makeMonster(k, false, x + i * 10 + this.rng() * 8, LANES[i % LANES.length])));
    });
    const guard = this.makeMonster(this.cfg.final.kind, this.cfg.final.boss, this.camX + 360, 130);
    guard.elite = true;
    guard.name = `Elite: ${guard.name}`;
    guard.hp = guard.maxHp = guard.maxHp * ELITE_MULT.hp;
    guard.atk *= ELITE_MULT.atk;
    this.units.push(guard);
    this.finalSpawned = true;
    this.events.push({ type: 'collapse' });
  }

  /** Extração: alguém carrega o Artefato até a saída enquanto os outros abrem caminho. */
  private updateExtraction(dt: number) {
    const art = this.artifact!;
    const alive = this.heroes.filter((h) => !h.dead && !h.assault);
    if (!alive.length) alive.push(...this.heroes.filter((h) => !h.dead));
    let carrier = alive.find((h) => h.id === art.carrier);
    if (!carrier) {
      // caiu no chão: o mais próximo vai buscar
      art.carrier = null;
      const next = alive.reduce((a, b) => (Math.hypot(b.x - art.x, b.y - art.y) < Math.hypot(a.x - art.x, a.y - art.y) ? b : a));
      if (Math.hypot(next.x - art.x, next.y - art.y) < 6) {
        art.carrier = next.id;
        carrier = next;
        if (this.collapseT === null) this.startCollapse();
      } else this.walk(next, art.x, art.y, this.speedOf(next), dt);
      carrier ??= next;
    } else {
      this.walk(carrier, EXTRACTION.exitX, 134, this.speedOf(carrier) * EXTRACTION.load, dt);
      art.x = carrier.x;
      art.y = carrier.y;
    }
    for (const u of this.units) {
      if (u.dead || u === carrier) continue;
      const foe = u.hero && this.collapseT !== null ? this.nearest(u, 'enemy') : undefined;
      if (u.side === 'enemy' || u.assault || (foe && Math.abs(foe.x - u.x) < this.reach(u) + 40)) this.updateUnit(u, dt);
      else if (Math.abs(carrier.x - u.x) > 24) this.walk(u, carrier.x + (u.x > carrier.x ? 20 : -20), u.y, this.speedOf(u), dt);
    }
    this.updateProjectiles(dt);
    this.camX += (Math.max(0, carrier.x - 150) - this.camX) * Math.min(1, dt * 3);
    if (this.collapseT === null) return;
    const before = this.collapseT;
    this.collapseT = Math.max(0, before - dt);
    if (Math.ceil(before / EXTRACTION.every) !== Math.ceil(this.collapseT / EXTRACTION.every)) {
      for (const h of alive) {
        if (h.dead) continue;
        this.events.push({ type: 'rockfall', x: h.x, y: h.y });
        this.applyDamage(h, h.maxHp * EXTRACTION.dmg, false, false);
      }
    }
    if (art.carrier && !carrier.dead && carrier.x <= EXTRACTION.exitX + 1) this.end('victory');
    else if (this.heroes.every((h) => h.dead) || this.collapseT <= 0) this.end('defeat');
  }

  /**
   * IA dos monstros: enquanto a vanguarda (classes de frente) estiver de pé, atacam o mais próximo.
   * Quando ela cai, caçam o alvo mais frágil (menos vida restante).
   */
  private enemyTarget(u: Unit): Unit | undefined {
    const alive = this.heroes.filter((h) => !h.dead);
    if (!alive.length) return undefined;
    const taunting = alive.find((h) => h.taunt > 0);
    if (taunting) return taunting;
    const ally = this.ally;
    if (ally && !ally.dead && this.opts.mode === 'cerco') {
      // corpo a corpo que ninguém segura passa direto para a Barricada
      if (u.range <= 30 && !alive.some((h) => Math.abs(h.x - u.x) + Math.abs(h.y - u.y) * 0.5 <= SIEGE.hold)) return ally;
    } else if (ally && !ally.dead) {
      // cada inimigo decide uma vez se vai atrás do protegido
      u.timers.hunt ??= this.rng() < ESCORT.chance ? 1 : 0;
      if (u.timers.hunt) return ally;
    }
    if (this.grid) {
      const t = this.gridTarget(u, alive);
      if (t) return t;
    }
    const vanguard = alive.some((h) => h.hero && CLASS_INFO[h.hero.heroClass].front);
    if (vanguard) return this.nearest(u, 'hero');
    return alive.reduce((a, b) => (b.hp < a.hp ? b : a));
  }

  /**
   * Com a grade montada: corpo a corpo só alcança a fileira mais à frente na sua faixa ou nas vizinhas.
   * Entre os inimigos à distância, metade procura o Meio e a Retaguarda.
   */
  private gridTarget(u: Unit, alive: Unit[]): Unit | undefined {
    const closest = (list: Unit[]) => list.reduce<Unit | undefined>((a, b) => (!a || Math.abs(b.x - u.x) + Math.abs(b.y - u.y) * 0.5 < Math.abs(a.x - u.x) + Math.abs(a.y - u.y) * 0.5 ? b : a), undefined);
    if (u.range > 30) return Number(u.id.slice(1)) % 2 ? closest(alive.filter((h) => h.cell && h.cell.row > 0)) : undefined;
    const lane = LANE_Y.reduce((best, y, i) => (Math.abs(y - u.y) < Math.abs(LANE_Y[best] - u.y) ? i : best), 0);
    const near = alive.filter((h) => h.cell && Math.abs(h.cell.lane - lane) <= 1);
    const row = Math.min(...near.map((h) => h.cell!.row));
    return closest(near.filter((h) => h.cell!.row === row));
  }

  /** Doutrina em vigor para este herói (desobedientes ficam de fora). */
  private follows = (u: Unit, d: DoctrineId) => this.opts.doctrine === d && u.side === 'hero' && !!u.hero && this.obeys(u);

  /** Proteger Conjuradores: o Escudeiro provoca de tempos em tempos. */
  private guardCasters(dt: number) {
    if (this.opts.doctrine !== 'conjuradores') return;
    if (Math.floor(this.fightT / CASTER_GUARD.every) === Math.floor((this.fightT - dt) / CASTER_GUARD.every)) return;
    for (const h of this.heroes) if (!h.dead && h.hero!.heroClass === 'escudeiro' && h.cell?.row === 0 && this.obeys(h)) h.taunt = CASTER_GUARD.taunt;
  }

  /** DEF que vale agora: doutrina e o escudo de quem está na frente. */
  defenseOf(u: Unit): number {
    let def = u.def;
    if (this.follows(u, 'falange') && u.cell?.row === 0) def *= PHALANX.def;
    if (this.follows(u, 'pinca') && u.cell?.lane === 1) def *= PINCER.def;
    if (this.grid && u.cell && u.cell.row > 0 && this.heroes.some((o) => !o.dead && o.hero!.heroClass === 'escudeiro' && o.cell?.row === 0 && o.cell.lane === u.cell!.lane)) def *= 1 + SHIELD_DEF;
    return def;
  }

  /** Cumpre ordens (todos, menos os desobedientes desta batalha). */
  private obeys = (u: Unit) => !u.hero || !this.opts.disobey?.includes(u.hero.id);
  private panicked = (u: Unit) => !this.rallied && !!u.hero && !!this.opts.panicked?.includes(u.hero.id);

  private nearest(u: Unit, side: Side): Unit | undefined {
    if (side === 'enemy' && this.focusT > 0 && this.obeys(u)) {
      const f = this.focusTarget();
      if (f) return f;
    }
    if (side === 'enemy' && this.opts.rules?.focusCasters) {
      const casters = this.enemies.filter((e) => !e.dead && e.range > 30 && Math.abs(e.x - u.x) <= this.reach(u) + 90);
      if (casters.length) return casters.reduce((a, b) => (Math.abs(b.x - u.x) < Math.abs(a.x - u.x) ? b : a));
    }
    let best: Unit | undefined;
    let bd = Infinity;
    for (const o of this.units) {
      if (o.side !== side || o.dead || o.ally) continue;
      let d = Math.abs(o.x - u.x) + Math.abs(o.y - u.y) * 0.5;
      if (side === 'hero' && o.taunt > 0) d *= 0.2;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  private updateUnit(u: Unit, dt: number) {
    u.cd -= dt;
    u.taunt = Math.max(0, u.taunt - dt);
    if (u.ally) return;
    for (const s of u.skills) s.cd -= dt;
    if (u.poison) {
      this.applyDamage(u, u.poison.dps * dt, false, true);
      u.poison.t -= dt;
      if (u.poison.t <= 0) u.poison = null;
      if (u.dead) return;
    }

    // Raiz Primordial: preso no lugar
    if (u.timers.rooted > this.time) return;
    if (u.assault && this.arms!.assault(u, dt)) return;
    const foeSide: Side = u.side === 'hero' ? 'enemy' : 'hero';
    const target = u.side === 'enemy' ? this.enemyTarget(u) : this.nearest(u, foeSide);
    if (!target) {
      // entre as ondas do Cerco, cada um volta ao seu posto
      if (u.hero && Math.abs(this.camX + u.formX - u.x) > 2) this.walk(u, this.camX + u.formX, u.y, this.speedOf(u), dt);
      return;
    }

    // Medroso: recua com pouca vida.
    u.fleeing = !this.opts.sealed && ((u.coward && u.hp < u.maxHp * 0.3) || (u.hp < u.maxHp * PANIC_FLEE_HP && this.panicked(u)));
    if (u.fleeing) {
      const safe = this.camX + 20;
      if (u.x > safe) {
        u.x -= u.speed * (this.heavy ? BET_RULES.speed : 1) * dt;
        u.walkT += dt;
      }
      return;
    }

    if (u.hero && this.opts.rules?.retreatBelow30 && this.retreat(u, target, dt)) return;

    this.separate(u, dt);
    const dx = target.x - u.x;
    const dist = Math.abs(dx);
    if (u.boss && !u.summoned && bossAct(this, u, dt, dist <= this.reach(u) + 20)) return;
    if (u.echo && dist <= this.reach(u)) {
      u.timers.echo = (u.timers.echo ?? 3) - dt;
      if (u.timers.echo <= 0) {
        u.timers.echo = 6;
        u.castT = 0.45;
        this.bossSkill(u, `Eco: ${SKILLS[CLASS_INFO[u.echo.heroClass].startSkill].name}`, '#a78bfa');
        this.hit(u, target, u.atk, false, 1.8);
        return;
      }
    }
    if (dist > this.reach(u)) {
      u.x += Math.sign(dx) * this.speedOf(u) * dt;
      // Corpo a corpo aproxima-se do alvo, mas mantém um desvio de faixa para não empilhar.
      if (u.range < 30) u.y += (target.y + u.laneOff - u.y) * Math.min(1, dt * 2);
      u.walkT += dt;
      return;
    }


    if (u.cd > 0) return;
    u.cd = 1.4 * (12 / (12 + u.agi)) * (this.heavy ? BET_RULES.attack : 1);
    if (u.hero && (this.opts.sanity?.[u.hero.id] ?? 100) < 25 && this.rng() < HESITATE_CHANCE * this.fear) {
      this.events.push({ type: 'hesitate', unit: u });
      return;
    }
    u.attackT = 0.25;

    if (u.side === 'hero' && !this.bets.includes('sem_magia') && this.cast(u, target)) return;
    const ranged = u.range > 30;
    const { dmg, crit } = this.roll(u, u.atk, 1, target, false);
    if (u.hero) this.arms?.strike(u, target);
    if (ranged) this.shoot(u, target, dmg, crit, u.hero?.heroClass === 'mago' ? '#c084fc' : u.side === 'hero' ? '#fef08a' : '#f87171', false);
    else this.applyDamage(target, dmg, crit, false, u);
  }

  // ---- usados por `Arms`
  inPanic = (u: Unit) => !!u.panic || this.panicked(u);
  /** Anda em linha reta até outra unidade. */
  approach(u: Unit, to: Unit, dt: number) {
    this.walk(u, to.x, to.y, this.speedOf(u), dt);
  }
  /** Um golpe de herói contra herói. */
  brawl(u: Unit, target: Unit) {
    u.cd = 1.4 * (12 / (12 + u.agi));
    u.attackT = 0.25;
    this.hit(u, target, u.atk, false);
  }

  private speedOf(u: Unit) {
    let v = u.speed;
    if (this.heavy) v *= BET_RULES.speed;
    if (this.follows(u, 'falange')) v *= PHALANX.speed;
    if (this.advanceT > 0 && u.hero && this.obeys(u)) v *= 1.2;
    return v;
  }

  /** Regra de recuo: volta à Retaguarda da própria faixa. Retorna true se só andou neste quadro. */
  private retreat(u: Unit, target: Unit, dt: number): boolean {
    u.retreating = u.hp < u.maxHp * 0.3 || (!!u.retreating && u.hp <= u.maxHp * 0.5);
    // com o grupo todo ferido, alguém precisa lutar
    if (!u.retreating || !this.heroes.some((h) => !h.dead && !h.retreating)) return false;
    const home = { x: this.camX + ROW_X[2], y: LANE_Y[u.cell?.lane ?? 1] };
    if (u.x > home.x + 1) {
      u.x = Math.max(home.x, u.x - this.speedOf(u) * dt);
      u.y += (home.y - u.y) * Math.min(1, dt * 2);
      u.walkT += dt;
      return true;
    }
    return Math.abs(target.x - u.x) > this.reach(u);
  }

  /** Empurra aliados sobrepostos para que cada boneco fique visível. */
  private separate(u: Unit, dt: number) {
    for (const o of this.units) {
      if (o === u || o.dead || o.side !== u.side) continue;
      const dx = u.x - o.x;
      const dy = u.y - o.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 7) {
        u.y += (dy >= 0 ? 1 : -1) * 14 * dt;
        u.x += (dx >= 0 ? 1 : -1) * 6 * dt;
      }
    }
    u.y = Math.max(GROUND_TOP + 10, Math.min(GROUND_BOTTOM - 4, u.y));
  }

  bossSkill(unit: Unit, name: string, color: string) {
    this.events.push({ type: 'bossSkill', unit, name, color });
  }

  echoPool() {
    return this.opts.echoes ?? [];
  }

  /** Eco: monstro com a aparência e a habilidade de classe de um herói morto. */
  spawnEcho(e: NonNullable<BattleOptions['echoes']>[number], x: number, y: number, summoned = true) {
    const u = this.makeMonster('ghost', false, x, y);
    u.echo = e;
    u.name = `Eco de ${e.name}`;
    u.summoned = summoned;
    u.range = CLASS_INFO[e.heroClass].range;
    u.hp = u.maxHp = u.maxHp * 1.2;
    this.units.push(u);
  }

  /** Invocação de chefe: monstro mais fraco que não conta para a onda. */
  spawnSummon(kind: MonsterKind, x: number, y: number) {
    const u = this.makeMonster(kind, false, x, y);
    u.summoned = true;
    u.hp = u.maxHp = u.maxHp * 0.6;
    this.units.push(u);
  }

  private atkValue(u: Unit) {
    let atk = u.berserk && u.hp < u.maxHp * 0.35 ? u.atk * 1.4 : u.atk;
    if (!u.hero) return u.timers.rush > this.time ? atk * 1.25 : atk;
    if (u.timers.limit > this.time) atk *= LIMIT.atk;
    if (this.advanceT > 0 && this.obeys(u)) atk *= 1.2;
    if (this.flankState === 'victory' && this.opts.flank?.kind === 'flanco') atk *= FLANK_EFFECT.atk;
    if (this.follows(u, 'pinca') && u.range <= 30 && u.cell && u.cell.lane !== 1) atk *= PINCER.atk;
    return atk;
  }

  /** Janela da Emboscada: o grupo volta às sombras a cada onda. */
  private get ambushed() {
    const long = this.waveT === 0 && (this.opts.mode === 'extracao' || this.opts.mode === 'investigacao');
    return this.fightT - this.waveT < (long ? AMBUSH.long : AMBUSH.time);
  }

  /** Emboscada: o primeiro golpe de cada herói em cada onda é crítico garantido. */
  private openingBlow(u: Unit): boolean {
    if (u.timers.opened === this.waveIndex || !this.follows(u, 'emboscada')) return false;
    u.timers.opened = this.waveIndex;
    return true;
  }

  /** Pinça: anota de que ponta veio o golpe e diz se o alvo está entre as duas. */
  private surrounded(u: Unit, target: Unit): boolean {
    if (!this.follows(u, 'pinca')) return false;
    if (u.cell && u.cell.lane !== 1) target.timers[`flank${u.cell.lane}`] = this.fightT + PINCER.window;
    return target.timers.flank0 > this.fightT && target.timers.flank2 > this.fightT;
  }

  /** Medo que sobra diante do chefe em campo, com o manual dele. */
  private get fear() {
    const b = this.opts.bestiary && this.boss;
    return b && !b.dead ? fearLeft(this.opts.bestiary![b.monster as BossKind]) : 1;
  }

  private roll(u: Unit, base: number, power: number, target: Unit, forceCrit: boolean) {
    const b = base === u.atk ? this.atkValue(u) : base;
    let dmg = b * power * (50 / (50 + this.defenseOf(target))) * randRange(this.rng, 0.9, 1.1);
    const crit = forceCrit || this.openingBlow(u) || this.rng() < u.crit;
    if (crit) dmg *= 1.8;
    if (this.focusT > 0 && u.side === 'hero' && this.obeys(u) && target === this.focusTarget()) dmg *= 1.2;
    if (this.ambushed && this.follows(u, 'emboscada')) dmg *= AMBUSH.dmg;
    if (u.range > 30 && u.cell?.row === 2 && this.follows(u, 'conjuradores')) dmg *= CASTER_GUARD.atk;
    if (this.opts.intel && target.boss && u.side === 'hero') dmg *= this.opts.intel.dmgVsBoss;
    if (target.boss && u.side === 'hero' && this.opts.bestiary) dmg *= 1 + MANUAL_DAMAGE * (this.opts.bestiary[target.monster as BossKind] ?? 0);
    if (this.surrounded(u, target)) dmg *= PINCER.surround;
    return { dmg: Math.max(1, dmg), crit };
  }

  hit(src: Unit, target: Unit, base: number, forceCrit: boolean, power = 1) {
    const { dmg, crit } = this.roll(src, base, power, target, forceCrit);
    this.applyDamage(target, dmg, crit, false, src);
  }

  private applyDamage(target: Unit, raw: number, crit: boolean, silent: boolean, src?: Unit) {
    if (target.dead) return;
    let dmg = raw;
    if (target.reflect > 0 && src && !src.dead && src.side !== target.side) {
      this.applyDamage(src, raw * target.reflect, false, false);
    }
    if (target.side === 'hero' && this.defendT > 0 && this.obeys(target)) dmg *= 0.5;
    if (target.timers.marked > this.time) dmg *= MARKED;
    if (target.side === 'enemy' && target.timers.guarded > this.time) dmg *= 0.5;
    if (this.follows(target, 'conjuradores') && target.range > 30) dmg *= CASTER_GUARD.taken;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
    if (target.hero && !silent) this.arms?.struck(target, dmg);
    target.minHpRatio = Math.min(target.minHpRatio, Math.max(0, target.hp / target.maxHp));
    target.hurtT = 0.18;
    if (!silent) {
      this.events.push({ type: 'damage', x: target.x, y: target.y - target.size, amount: Math.round(raw), crit, side: target.side });
    }
    if (target.hp <= 0) {
      target.hp = 0;
      target.dead = true;
      target.deathT = 0;
      this.events.push({ type: 'death', unit: target });
      if (!silent) this.arms?.slain(src ?? this.actor, target);
    } else if (this.opts.limitBreak) this.tryLimitBreak(target);
  }

  /** À beira da morte pela primeira vez, a Fé no Mestre pode virar a luta. */
  private tryLimitBreak(u: Unit) {
    const { faith } = this.opts.limitBreak!;
    if (!u.hero || u.limitTried || faith < LIMIT_FAITH || u.hp >= u.maxHp * LIMIT.hp) return;
    u.limitTried = true;
    if (this.rng() >= 0.08 + (faith - LIMIT_FAITH) / 300) return;
    const skillId = limitSkill(u.hero);
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * LIMIT.heal * this.betHeal);
    u.timers.limit = this.time + LIMIT.time;
    u.castT = 0.6;
    this.limitBreaks.push({ heroId: u.hero.id, skillId });
    this.events.push({ type: 'limitBreak', unit: u, skill: skillId ? SKILLS[skillId] : null });
  }

  private shoot(u: Unit, target: Unit, dmg: number, crit: boolean, color: string, magic: boolean, poison?: Projectile['poison']) {
    this.projectiles.push({ x: u.x + 6, y: u.y - 6, targetId: target.id, dmg, crit, color, speed: magic ? 180 : 240, magic, poison, srcId: u.id });
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      const t = this.units.find((x) => x.id === p.targetId);
      if (!t || t.dead) {
        p.dmg = -1;
        continue;
      }
      const tx = t.x;
      const ty = t.y - 6;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (d <= step) {
        this.applyDamage(t, p.dmg, p.crit, false, this.units.find((x) => x.id === p.srcId));
        if (p.poison && !t.dead) t.poison = { ...p.poison };
        p.dmg = -1;
      } else {
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.dmg >= 0);
  }

  private cast(u: Unit, target: Unit): boolean {
    this.actor = u;
    const done = this.tryCast(u, target);
    this.actor = undefined;
    return done;
  }

  private tryCast(u: Unit, target: Unit): boolean {
    const allies = this.heroes.filter((h) => !h.dead);
    const foes = this.enemies.filter((e) => !e.dead);
    for (const s of u.skills) {
      if (s.cd > 0) continue;
      const def = s.def;
      const base = def.scale === 'int' ? u.int : this.atkValue(u);
      if (def.kind === 'heal') {
        const hurt = allies.filter((a) => a.hp < a.maxHp * 0.65).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (!hurt) continue;
        const amount = (base * def.power + 10) * this.healMult;
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + amount);
        this.events.push({ type: 'heal', x: hurt.x, y: hurt.y - 12, amount: Math.round(amount) });
      } else if (def.kind === 'shield') {
        if (!allies.some((a) => a.hp < a.maxHp * 0.85)) continue;
        for (const a of allies) {
          a.shield = Math.min(a.maxHp * 0.5, a.shield + base * def.power);
          this.events.push({ type: 'shield', x: a.x, y: a.y - 12, amount: Math.round(base * def.power) });
        }
      } else if (def.kind === 'taunt') {
        u.taunt = 4;
        u.shield = Math.min(u.maxHp * 0.5, u.shield + base * def.power);
        this.events.push({ type: 'shield', x: u.x, y: u.y - 12, amount: Math.round(base * def.power) });
      } else if (def.kind === 'aoe') {
        const hits = def.ranged ? foes : foes.filter((f) => Math.abs(f.x - u.x) < 40);
        if (!hits.length) continue;
        const cx = hits.reduce((a, f) => a + f.x, 0) / hits.length;
        this.events.push({ type: 'aoe', x: cx, y: 132, color: def.color, radius: def.ranged ? 60 : 36 });
        for (const f of hits) this.hit(u, f, base, false, def.power);
      } else if (def.kind === 'dot') {
        const { dmg, crit } = this.roll(u, base, 1, target, false);
        this.applyDamage(target, dmg, crit, false);
        if (!target.dead) target.poison = { dps: base * def.power, t: 5 };
      } else {
        const force = def.id === 'golpe_sombrio';
        const { dmg, crit } = this.roll(u, base, def.power, target, force);
        if (def.ranged) this.shoot(u, target, dmg, crit, def.color, def.scale === 'int');
        else this.applyDamage(target, dmg, crit, false);
      }
      if (def.kind !== 'heal' && def.kind !== 'shield' && def.kind !== 'taunt') this.arms?.strike(u, target);
      s.cd = def.cooldown;
      u.castT = 0.45;
      this.events.push({ type: 'cast', unit: u, skill: def });
      return true;
    }
    return false;
  }

  drainEvents(): BattleEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Resolve a batalha sem tela, em passos fixos (usado quando a página fecha durante o combate). */
export function simulateBattle(heroes: Hero[], floor: number, seed: number, opts: BattleOptions = {}): { phase: Phase; deadIds: string[]; time: number; lowHpIds: string[]; limitBreaks: LimitBreak[]; clutchIds: string[]; report?: BattleReport } {
  const eng = new BattleEngine(heroes, floor, seed, opts);
  while (!eng.done) {
    eng.update(1 / 30);
    eng.events.length = 0;
  }
  return { phase: eng.phase, deadIds: eng.deadHeroIds, time: eng.time, lowHpIds: eng.lowHpHeroIds(SCAR_HP), limitBreaks: eng.limitBreaks, clutchIds: eng.clutchHeroIds, ...(eng.report ? { report: eng.report } : {}) };
}
