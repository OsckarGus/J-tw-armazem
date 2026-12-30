import type { BuildingId, Hero } from '../../types';
import { MONSTERS, CHAPTER_MONSTERS, type MonsterKind } from '../../data/monsters';
import { CLASS_INFO } from '../../data/heroData';
import { DIFFICULTIES, ENEMY_BASE, type Difficulty } from '../../data/difficulty';
import { effectiveStats } from '../heroes';
import { floorScale } from '../tower';
import { chapterIndexOf } from '../towerLore';
import { DEFENSE_MAP, ISLAND_W } from '../islandMap';

/**
 * A ilha da V4.0 é 1,5x maior que a da V3 (320 px). Velocidades e alcances escalam junto,
 * para que a horda leve o mesmo tempo para chegar aos prédios (mesmo balanceamento da V3).
 */
const MAP_SCALE = ISLAND_W / 320;
import { mulberry32, randRange, type Rng } from '../rng';

/** Alvos e portal vêm do mapa compartilhado da ilha. */
export { DEFENSE_MAP };

export interface DUnit {
  id: string;
  side: 'hero' | 'enemy';
  heroId?: string;
  kind?: MonsterKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  range: number;
  speed: number;
  cd: number;
  rate: number;
  down: boolean;
  attackT: number;
  hurtT: number;
  facing: 1 | -1;
  /** Prédio que este monstro quer destruir (a horda se divide). */
  target?: BuildingId;
}

export interface DBuilding {
  id: BuildingId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export type DEvent =
  | { type: 'hit'; x: number; y: number; amount: number; side: 'hero' | 'enemy' | 'building' }
  | { type: 'down'; unit: DUnit }
  | { type: 'destroyed'; building: BuildingId }
  | { type: 'wave'; index: number; total: number }
  | { type: 'end'; victory: boolean };

export interface DefenseOptions {
  level: number;
  difficulty?: Difficulty;
  /** Bônus de HP dos prédios (Fortificações da Maestria). */
  fortify?: number;
  buildings: BuildingId[];
}

const WAVES = 3;
const TIME_LIMIT = 180;

/** Defesa do Portal: hordas saem do portal e atacam os prédios; heróis presentes na ilha defendem. */
export class DefenseEngine {
  units: DUnit[] = [];
  buildings: DBuilding[] = [];
  events: DEvent[] = [];
  time = 0;
  wave = 0;
  nextWaveAt = 2;
  done = false;
  victory = false;
  private rng: Rng;
  private id = 0;
  private kinds: MonsterKind[];
  private scale: number;
  private diff: (typeof DIFFICULTIES)[Difficulty];

  constructor(heroes: Hero[], readonly opts: DefenseOptions, seed: number) {
    this.rng = mulberry32(seed);
    this.kinds = CHAPTER_MONSTERS[chapterIndexOf(Math.max(1, opts.level))];
    // Invasões são mais fracas que a Torre do mesmo nível: heróis da ilha lutam sem formação.
    // Sem habilidades nem formação, a curva do Arco 2 é mais suave que a da Torre.
    const lv = Math.max(1, opts.level);
    this.scale = floorScale(Math.min(lv, 25)) * 0.6 * Math.pow(1.02, Math.max(0, lv - 25));
    this.diff = DIFFICULTIES[opts.difficulty ?? 'normal'];
    const bHp = (380 + 60 * opts.level) * (1 + (opts.fortify ?? 0));
    for (const b of opts.buildings) {
      const p = DEFENSE_MAP.buildings[b];
      this.buildings.push({ id: b, x: p.x, y: p.y, hp: bHp, maxHp: bHp });
    }
    heroes.forEach((h, i) => {
      const st = effectiveStats(h);
      const ranged = !CLASS_INFO[h.heroClass].front;
      const a = (i / Math.max(1, heroes.length)) * Math.PI * 2;
      this.units.push({
        id: `d${this.id++}`, side: 'hero', heroId: h.id,
        x: DEFENSE_MAP.rally.x + Math.cos(a) * 18 * MAP_SCALE, y: DEFENSE_MAP.rally.y + Math.sin(a) * 12 * MAP_SCALE,
        hp: st.hp, maxHp: st.hp, atk: h.heroClass === 'mago' ? Math.max(st.atk, st.int) : st.atk, def: st.def,
        range: (ranged ? 60 : 11) * MAP_SCALE, speed: 34 * MAP_SCALE, cd: this.rng(), rate: 1.3 * (12 / (12 + st.agi)),
        down: false, attackT: 0, hurtT: 0, facing: 1,
      });
    });
  }

  get heroes() {
    return this.units.filter((u) => u.side === 'hero');
  }
  get enemies() {
    return this.units.filter((u) => u.side === 'enemy');
  }

  private spawnWave() {
    this.wave++;
    const n = Math.min(12, 4 + this.wave * 2 + Math.floor(this.opts.level / 5));
    const targets = this.buildings.filter((b) => b.hp > 0);
    for (let i = 0; i < n; i++) {
      const kind = this.kinds[Math.floor(this.rng() * this.kinds.length)];
      const d = MONSTERS[kind];
      const hp = d.hp * this.scale * this.diff.hp * ENEMY_BASE.hp * (1 + 0.15 * this.wave);
      this.units.push({
        id: `d${this.id++}`, side: 'enemy', kind,
        x: DEFENSE_MAP.portal.x + randRange(this.rng, -14, 14) * MAP_SCALE, y: DEFENSE_MAP.portal.y + (8 + randRange(this.rng, 0, 10)) * MAP_SCALE,
        hp, maxHp: hp, atk: d.atk * this.scale * this.diff.atk * ENEMY_BASE.atk, def: d.def * Math.sqrt(this.scale),
        range: (d.range > 30 ? 40 : 10) * MAP_SCALE, speed: (14 + d.speed * 0.35) * MAP_SCALE, cd: this.rng() * 1.5, rate: 1.5 * (12 / (12 + d.agi + this.diff.agi)),
        down: false, attackT: 0, hurtT: 0, facing: 1,
        target: targets.length ? targets[(i + this.wave) % targets.length].id : undefined,
      });
    }
    this.events.push({ type: 'wave', index: this.wave, total: WAVES });
  }

  update(dt: number) {
    if (this.done) return;
    this.time += dt;
    if (this.wave < WAVES && this.time >= this.nextWaveAt) {
      this.spawnWave();
      this.nextWaveAt = this.time + 22;
    }
    for (const u of this.units) {
      u.attackT = Math.max(0, u.attackT - dt);
      u.hurtT = Math.max(0, u.hurtT - dt);
      if (!u.down) this.act(u, dt);
    }
    const foes = this.enemies.filter((e) => !e.down);
    const standing = this.buildings.filter((b) => b.hp > 0);
    if (!standing.length || this.time > TIME_LIMIT) return this.finish(false);
    if (this.wave >= WAVES && !foes.length) return this.finish(true);
    // Sem defensores, a horda destrói tudo o que estiver de pé.
    if (!this.heroes.some((h) => !h.down) && foes.length) {
      for (const b of standing) b.hp = Math.max(0, b.hp - foes.length * 30 * dt);
    }
  }

  private finish(victory: boolean) {
    this.done = true;
    this.victory = victory;
    this.events.push({ type: 'end', victory });
  }

  private nearestUnit(u: DUnit, side: 'hero' | 'enemy') {
    let best: DUnit | undefined;
    let bd = Infinity;
    for (const o of this.units) {
      if (o.side !== side || o.down) continue;
      const d = Math.hypot(o.x - u.x, o.y - u.y);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best ? { unit: best, dist: bd } : null;
  }

  private act(u: DUnit, dt: number) {
    u.cd -= dt;
    let tx: number;
    let ty: number;
    let range = u.range;
    let attack: (() => void) | null = null;

    if (u.side === 'hero') {
      const t = this.nearestUnit(u, 'enemy');
      if (!t) {
        tx = DEFENSE_MAP.rally.x;
        ty = DEFENSE_MAP.rally.y;
        range = 20 * MAP_SCALE;
      } else {
        tx = t.unit.x;
        ty = t.unit.y;
        attack = () => this.damage(t.unit, u.atk);
      }
    } else {
      // Monstros atacam heróis que cruzam o caminho; senão, o prédio mais próximo de pé.
      const h = this.nearestUnit(u, 'hero');
      const standing = this.buildings.filter((x) => x.hp > 0);
      const b = standing.find((x) => x.id === u.target) ?? standing.sort((p, q) => Math.hypot(p.x - u.x, p.y - u.y) - Math.hypot(q.x - u.x, q.y - u.y))[0];
      if (h && h.dist < 28 * MAP_SCALE) {
        tx = h.unit.x;
        ty = h.unit.y;
        attack = () => this.damage(h.unit, u.atk);
      } else if (b) {
        tx = b.x;
        ty = b.y;
        range = u.range + 10 * MAP_SCALE;
        attack = () => this.damageBuilding(b, u.atk);
      } else return;
    }

    const dx = tx - u.x;
    const dy = ty - u.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.5) u.facing = dx > 0 ? 1 : -1;
    if (dist > range) {
      u.x += (dx / dist) * u.speed * dt;
      u.y += (dy / dist) * u.speed * dt;
      return;
    }
    if (attack && u.cd <= 0) {
      u.cd = u.rate;
      u.attackT = 0.25;
      attack();
    }
  }

  private damage(t: DUnit, atk: number) {
    const dmg = Math.max(1, atk * (50 / (50 + t.def)) * randRange(this.rng, 0.9, 1.1));
    t.hp -= dmg;
    t.hurtT = 0.15;
    this.events.push({ type: 'hit', x: t.x, y: t.y - 10, amount: Math.round(dmg), side: t.side });
    if (t.hp <= 0) {
      t.hp = 0;
      t.down = true;
      this.events.push({ type: 'down', unit: t });
    }
  }

  private damageBuilding(b: DBuilding, atk: number) {
    const dmg = Math.max(1, atk * randRange(this.rng, 0.9, 1.1));
    b.hp = Math.max(0, b.hp - dmg);
    this.events.push({ type: 'hit', x: b.x, y: b.y - 12, amount: Math.round(dmg), side: 'building' });
    if (b.hp <= 0) this.events.push({ type: 'destroyed', building: b.id });
  }

  /** Prédios destruídos (e, na derrota, também o mais danificado que restou). */
  destroyed(): BuildingId[] {
    const out = this.buildings.filter((b) => b.hp <= 0).map((b) => b.id);
    if (!this.victory) {
      const worst = this.buildings.filter((b) => b.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (worst) out.push(worst.id);
    }
    return out;
  }

  knockedOut(): string[] {
    return this.heroes.filter((h) => h.down).map((h) => h.heroId!);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}

export function simulateDefense(heroes: Hero[], opts: DefenseOptions, seed: number) {
  const eng = new DefenseEngine(heroes, opts, seed);
  while (!eng.done) {
    eng.update(1 / 20);
    eng.events.length = 0;
  }
  return { victory: eng.victory, destroyed: eng.destroyed(), ko: eng.knockedOut(), time: eng.time };
}
