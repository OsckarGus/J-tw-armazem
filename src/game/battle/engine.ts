import type { Hero, TacticResult } from '../../types';
import { CLASS_INFO } from '../../data/heroData';
import { BOSSES, CHAPTER_BOSS_MULT, ELITE_MULT, MONSTERS, type BossKind, type MonsterKind } from '../../data/monsters';
import { SKILLS, type SkillDef } from '../../data/skills';
import { critBonus, effectiveStats, hasTrait } from '../heroes';
import { floorConfig, type FloorConfig } from '../tower';
import { mulberry32, randRange, type Rng } from '../rng';
import { HESITATE_CHANCE, PANIC_FLEE_HP } from '../sanity';
import { CAPTAIN_BONUS } from '../lobby';
import { bossAct } from './bossAi';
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
  phase: 1 | 2;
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
  | { type: 'hesitate'; unit: Unit }
  | { type: 'order'; kind: OrderKind; name: string }
  | { type: 'end'; phase: Phase };

export type OrderKind = 'focus' | 'defend' | 'heal';
export const ORDERS: Record<OrderKind, { name: string; desc: string; color: string }> = {
  focus: { name: 'Focar no Chefe', desc: 'Todos atacam o inimigo mais forte por 8 s (+20% de dano nele).', color: '#f97316' },
  defend: { name: 'Postura Defensiva Total', desc: 'Grupo recebe metade do dano por 6 s.', color: '#60a5fa' },
  heal: { name: 'Pulso de Cura', desc: 'Cura 30% da vida de todos e remove venenos.', color: '#4ade80' },
};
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
  /** Vieram de uma crise de pânico: recuam já na metade da vida. */
  panicked?: string[];
}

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
  private nextId = 0;

  private opts: BattleOptions;

  constructor(heroes: Hero[], floor: number, seed: number, opts: BattleOptions = {}) {
    this.opts = opts;
    this.cfg = opts.config ?? floorConfig(floor);
    this.rng = mulberry32(seed);
    const front = heroes.filter((h) => CLASS_INFO[h.heroClass].front);
    const back = heroes.filter((h) => !CLASS_INFO[h.heroClass].front);
    front.forEach((h, i) => this.units.push(this.makeHero(h, i, 128 - i * 15)));
    back.forEach((h, i) => this.units.push(this.makeHero(h, front.length + i, 68 - i * 15)));
  }

  get heroes() {
    return this.units.filter((u) => u.side === 'hero');
  }
  get enemies() {
    return this.units.filter((u) => u.side === 'enemy');
  }
  get boss() {
    return this.units.find((u) => u.boss && !u.summoned);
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
    return {
      id: `u${this.nextId++}`, side: 'hero', name: h.name, hero: h, boss: false,
      x: formX, y: LANES[i % LANES.length],
      formX,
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

  makeMonster(kind: MonsterKind | BossKind, boss: boolean, x: number, y: number): Unit {
    const d = boss ? BOSSES[kind as BossKind] : MONSTERS[kind as MonsterKind];
    const sc = this.cfg.scale;
    const diff = DIFFICULTIES[this.opts.difficulty ?? 'normal'];
    return {
      id: `u${this.nextId++}`, side: 'enemy', name: d.name, monster: kind, boss,
      x, y, formX: 0, laneOff: boss ? 0 : randRange(this.rng, -8, 8),
      hp: d.hp * sc * diff.hp * ENEMY_BASE.hp, maxHp: d.hp * sc * diff.hp * ENEMY_BASE.hp, atk: d.atk * sc * diff.atk * ENEMY_BASE.atk, def: d.def * Math.sqrt(sc), agi: d.agi + diff.agi, int: 0,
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
  order(kind: OrderKind): boolean {
    if (this.done || this.orderCd > 0) return false;
    this.orderCd = this.opts.orderCooldown ?? ORDER_COOLDOWN;
    if (kind === 'focus') this.focusT = 8;
    else if (kind === 'defend') this.defendT = 6;
    else
      for (const h of this.heroes) {
        if (h.dead || !this.obeys(h)) continue;
        const amount = h.maxHp * 0.3 * (this.rulesRewritten ? 0.5 : 1);
        h.hp = Math.min(h.maxHp, h.hp + amount);
        h.poison = null;
        this.events.push({ type: 'heal', x: h.x, y: h.y - 12, amount: Math.round(amount) });
      }
    this.events.push({ type: 'order', kind, name: ORDERS[kind].name });
    return true;
  }

  flee() {
    if (!this.done) this.end('fled');
  }

  private end(phase: Phase) {
    this.phase = phase;
    this.events.push({ type: 'end', phase });
  }

  private spawnNextWave() {
    this.waveIndex++;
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
      this.events.push({ type: 'wave', index: this.waveIndex, total, boss: false });
    } else {
      this.finalSpawned = true;
      const { kind, boss } = this.cfg.final;
      const u = this.makeMonster(kind, boss, right, 130);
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
      this.units.push(u);
      this.events.push({ type: 'wave', index: this.waveIndex, total, boss, elite: !boss });
    }
    this.phase = 'fight';
  }

  update(dt: number) {
    if (this.done) return;
    this.time += dt;
    this.focusT = Math.max(0, this.focusT - dt);
    this.defendT = Math.max(0, this.defendT - dt);
    this.orderCd = Math.max(0, this.orderCd - dt);
    if (this.time > MAX_TIME) return this.end('fled');

    for (const u of this.units) {
      u.attackT = Math.max(0, u.attackT - dt);
      u.hurtT = Math.max(0, u.hurtT - dt);
      u.castT = Math.max(0, u.castT - dt);
      if (u.dead) u.deathT += dt;
    }

    const aliveHeroes = this.heroes.filter((u) => !u.dead);
    if (!aliveHeroes.length) return this.end('defeat');

    if (this.phase === 'advance') {
      const step = 40 * dt;
      this.camX += step;
      this.advanced += step;
      for (const u of aliveHeroes) {
        u.x += (this.camX + u.formX - u.x) * Math.min(1, dt * 4);
        u.walkT += dt;
      }
      if (this.advanced >= ADVANCE_DIST) {
        this.advanced = 0;
        this.spawnNextWave();
      }
    } else if (this.phase === 'fight') {
      for (const u of this.units) if (!u.dead) this.updateUnit(u, dt);
      this.updateProjectiles(dt);
      if (!this.enemies.some((e) => !e.dead)) {
        if (this.finalSpawned) this.end('victory');
        else this.phase = 'advance';
      }
    }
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
    const vanguard = alive.some((h) => h.hero && CLASS_INFO[h.hero.heroClass].front);
    if (vanguard) return this.nearest(u, 'hero');
    return alive.reduce((a, b) => (b.hp < a.hp ? b : a));
  }

  /** Cumpre ordens (todos, menos os desobedientes desta batalha). */
  private obeys = (u: Unit) => !u.hero || !this.opts.disobey?.includes(u.hero.id);
  private panicked = (u: Unit) => !!u.hero && !!this.opts.panicked?.includes(u.hero.id);

  private nearest(u: Unit, side: Side): Unit | undefined {
    if (side === 'enemy' && this.focusT > 0 && this.obeys(u)) {
      const f = this.focusTarget();
      if (f) return f;
    }
    let best: Unit | undefined;
    let bd = Infinity;
    for (const o of this.units) {
      if (o.side !== side || o.dead) continue;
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
    for (const s of u.skills) s.cd -= dt;
    if (u.poison) {
      this.applyDamage(u, u.poison.dps * dt, false, true);
      u.poison.t -= dt;
      if (u.poison.t <= 0) u.poison = null;
      if (u.dead) return;
    }

    const foeSide: Side = u.side === 'hero' ? 'enemy' : 'hero';
    const target = u.side === 'enemy' ? this.enemyTarget(u) : this.nearest(u, foeSide);
    if (!target) return;

    // Medroso: recua com pouca vida.
    u.fleeing = (u.coward && u.hp < u.maxHp * 0.3) || (u.hp < u.maxHp * PANIC_FLEE_HP && this.panicked(u));
    if (u.fleeing) {
      const safe = this.camX + 20;
      if (u.x > safe) {
        u.x -= u.speed * dt;
        u.walkT += dt;
      }
      return;
    }

    this.separate(u, dt);
    const dx = target.x - u.x;
    const dist = Math.abs(dx);
    if (u.boss && !u.summoned && bossAct(this, u, dt, dist <= u.range + 20)) return;
    if (u.echo && dist <= u.range) {
      u.timers.echo = (u.timers.echo ?? 3) - dt;
      if (u.timers.echo <= 0) {
        u.timers.echo = 6;
        u.castT = 0.45;
        this.bossSkill(u, `Eco: ${SKILLS[CLASS_INFO[u.echo.heroClass].startSkill].name}`, '#a78bfa');
        this.hit(u, target, u.atk, false, 1.8);
        return;
      }
    }
    if (dist > u.range) {
      u.x += Math.sign(dx) * u.speed * dt;
      // Corpo a corpo aproxima-se do alvo, mas mantém um desvio de faixa para não empilhar.
      if (u.range < 30) u.y += (target.y + u.laneOff - u.y) * Math.min(1, dt * 2);
      u.walkT += dt;
      return;
    }


    if (u.cd > 0) return;
    u.cd = 1.4 * (12 / (12 + u.agi));
    if (u.hero && (this.opts.sanity?.[u.hero.id] ?? 100) < 25 && this.rng() < HESITATE_CHANCE) {
      this.events.push({ type: 'hesitate', unit: u });
      return;
    }
    u.attackT = 0.25;

    if (u.side === 'hero' && this.tryCast(u, target)) return;
    const ranged = u.range > 30;
    const { dmg, crit } = this.roll(u, u.atk, 1, target, false);
    if (ranged) this.shoot(u, target, dmg, crit, u.hero?.heroClass === 'mago' ? '#c084fc' : u.side === 'hero' ? '#fef08a' : '#f87171', false);
    else this.applyDamage(target, dmg, crit, false, u);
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
    return u.berserk && u.hp < u.maxHp * 0.35 ? u.atk * 1.4 : u.atk;
  }

  private roll(u: Unit, base: number, power: number, target: Unit, forceCrit: boolean) {
    const b = base === u.atk ? this.atkValue(u) : base;
    let dmg = b * power * (50 / (50 + target.def)) * randRange(this.rng, 0.9, 1.1);
    const crit = forceCrit || this.rng() < u.crit;
    if (crit) dmg *= 1.8;
    if (this.focusT > 0 && u.side === 'hero' && this.obeys(u) && target === this.focusTarget()) dmg *= 1.2;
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
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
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
    }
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
        const amount = (base * def.power + 10) * (this.rulesRewritten ? 0.5 : 1);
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
export function simulateBattle(heroes: Hero[], floor: number, seed: number, opts: BattleOptions = {}): { phase: Phase; deadIds: string[]; time: number; lowHpIds: string[] } {
  const eng = new BattleEngine(heroes, floor, seed, opts);
  while (!eng.done) {
    eng.update(1 / 30);
    eng.events.length = 0;
  }
  return { phase: eng.phase, deadIds: eng.deadHeroIds, time: eng.time, lowHpIds: eng.lowHpHeroIds(SCAR_HP) };
}
