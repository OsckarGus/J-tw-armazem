import type { BattleReport, EquipItem, Hero } from '../../types';
import { WEAR, durabilityOf, isBroken, maxDurability, wearRate, type GearSlot } from '../durability';
import { critBonus, effectiveStats } from '../heroes';
import { itemName } from '../mythic';
import { mulberry32 } from '../rng';
import { unarmedLevel, unarmedMult } from '../technique';
import type { BattleEngine, Unit } from './engine';

/** Segundos para sacar a arma reserva. */
export const SWAP_TIME = 1.5;
/** Arma arrancada de um monstro: fraca, e se desfaz ao sair do andar. */
export const LOOT = { base: 0.35, perLevel: 0.02, atk: 3, durability: 20, name: 'Arma Saqueada (F)' };
const ARMED_MONSTERS = ['goblin', 'skeleton'];
export const FEUD = { every: 5, rival: 0.25, enemy: 0.4, captain: 0.15, disarmHp: 0.3, reach: 16, stun: 2 };

/** Rivais do grupo, como o motor precisa deles. */
export interface Rivals {
  pairs: { a: string; b: string; band: 'rival' | 'inimigo' }[];
  /** Espiões e quem tem Lealdade baixa: não precisam de Pânico para atacar. */
  restless: string[];
  /** Sangue Frio rank B ou mais: nunca atacam. */
  cold: string[];
  captainId?: string;
}

export interface Arm { item: EquipItem; left: number; max: number; owner: string; slot: GearSlot | 'loot' }

/** Armas, desgaste, saque e Rivalidade de uma luta. Só existe com `BattleOptions.wear`. */
export class Arms {
  private all: Arm[] = [];
  private armor = new Map<string, Arm>();
  /** Gerador próprio: o da batalha não gasta nada a mais. */
  private rng;
  /** Quem atacou quem, sem repetir. */
  readonly feuds: BattleReport['feuds'] = [];
  private contained = false;

  constructor(private eng: BattleEngine, private rivals?: Rivals) {
    this.rng = mulberry32((eng.seed ^ 0x61a5) >>> 0);
    for (const u of eng.heroes) this.enter(u);
  }

  private own(h: Hero, slot: GearSlot, item: EquipItem): Arm {
    const arm = { item, left: durabilityOf(item), max: maxDurability(item), owner: h.id, slot };
    this.all.push(arm);
    return arm;
  }

  /** Quem entra com a arma quebrada já saca a reserva; sem ela, luta com as mãos. */
  private enter(u: Unit) {
    const h = u.hero!;
    const { weapon, armor } = h.equipment;
    if (!isBroken(armor)) this.armor.set(u.id, this.own(h, 'armor', armor));
    if (h.spare && !isBroken(h.spare)) u.spare = this.own(h, 'spare', h.spare);
    if (!isBroken(weapon)) return void (u.arm = this.own(h, 'weapon', weapon));
    const ratio = u.hp / u.maxHp;
    u.arm = u.spare;
    u.spare = undefined;
    this.regear(u);
    u.hp = u.maxHp * ratio;
  }

  /** Sem arma na mão e sem reserva para sacar. */
  unarmed = (u: Unit) => !u.arm && !u.spare;

  /** Refaz os atributos com o que está na mão, guardando os multiplicadores da luta (Pânico, Capitão, Laços). */
  private regear(u: Unit, armorGone = false) {
    const old = u.hero!;
    const { weapon, armor } = old.equipment;
    const next: Hero = {
      ...old,
      equipment: { ...old.equipment, weapon: u.arm ? { ...u.arm.item, durability: undefined } : { ...weapon, durability: 0 }, armor: armorGone ? { ...armor, durability: 0 } : armor },
    };
    const stats = (h: Hero, bare: boolean) => {
      const s = effectiveStats(h);
      return bare ? { ...s, atk: s.atk * unarmedMult(h) } : s;
    };
    const a = stats(old, !!u.bare);
    const b = stats(next, !u.arm);
    const agi = u.agi;
    for (const k of ['atk', 'def', 'agi', 'int'] as const) if (a[k] > 0) u[k] *= b[k] / a[k];
    if (a.def > 0) u.baseDef *= b.def / a.def;
    u.crit += (u.agi - agi) * 0.004 + critBonus(next) - critBonus(old);
    u.maxHp *= b.hp / a.hp;
    u.hp = Math.min(u.hp, u.maxHp);
    u.bare = !u.arm;
    u.hero = next;
  }

  /** Um golpe do herói: aço contra armadura gasta; contra carne, pouco. */
  strike(u: Unit, target: Unit) {
    const arm = u.arm;
    if (!arm || target.side !== 'enemy') return;
    arm.left -= (target.boss || target.elite || target.monster === 'skeleton' ? WEAR.armored : WEAR.soft) * (u.range > 30 ? WEAR.ranged : 1) * (arm.slot === 'loot' ? 1 : wearRate(arm.item));
    if (arm.left > 0) return;
    arm.left = 0;
    this.eng.events.push({ type: 'shatter', unit: u, name: itemName(arm.item) });
    this.disarm(u);
  }

  private disarm(u: Unit) {
    u.arm = undefined;
    this.regear(u);
    if (!u.spare) return;
    u.timers.swap = this.eng.time + SWAP_TIME;
    u.cd = Math.max(u.cd, SWAP_TIME);
  }

  /** Pancada pesada castiga a armadura. */
  struck(u: Unit, dmg: number) {
    const a = this.armor.get(u.id);
    if (!a || dmg < u.maxHp * WEAR.heavyHit) return;
    a.left -= WEAR.heavy * wearRate(a.item);
    if (a.left > 0) return;
    a.left = 0;
    this.armor.delete(u.id);
    this.eng.events.push({ type: 'shatter', unit: u, name: itemName(a.item) });
    this.regear(u, true);
  }

  /** Golpe final de um desarmado num inimigo armado: a arma pode mudar de dono. */
  slain(killer: Unit | undefined, victim: Unit) {
    if (!killer?.hero || killer.dead || !this.unarmed(killer) || victim.boss || victim.echo || !ARMED_MONSTERS.includes(victim.monster ?? '')) return;
    if (this.rng() >= LOOT.base + LOOT.perLevel * unarmedLevel(killer.hero)) return;
    killer.arm = { item: { name: LOOT.name, bonus: { atk: LOOT.atk } }, left: LOOT.durability, max: LOOT.durability, owner: killer.hero.id, slot: 'loot' };
    this.regear(killer);
    this.eng.events.push({ type: 'loot', unit: killer, from: victim.name });
  }

  tick(dt: number) {
    for (const u of this.eng.heroes) {
      if (u.dead || u.arm || !u.spare || this.eng.time < (u.timers.swap ?? 0)) continue;
      u.arm = u.spare;
      u.spare = undefined;
      this.regear(u);
      this.eng.events.push({ type: 'rearm', unit: u, name: itemName(u.arm.item) });
    }
    if (!this.rivals?.pairs.length) return;
    const t = this.eng.fightT;
    if (Math.floor(t / FEUD.every) !== Math.floor((t - dt) / FEUD.every) && !this.aggressor) this.feud();
  }

  // ---------------------------------------------------------------- Rivalidade

  get aggressor(): Unit | undefined {
    return this.eng.heroes.find((u) => u.assault && !u.dead);
  }

  /** Um desarmado com motivo pode se voltar contra um rival armado. */
  private feud() {
    const { pairs, restless, cold, captainId } = this.rivals!;
    const up = this.eng.heroes.filter((u) => !u.dead);
    for (const a of up) {
      const id = a.hero!.id;
      if (!this.unarmed(a) || cold.includes(id) || this.eng.artifact?.carrier === a.id) continue;
      const led = captainId !== id && up.some((u) => u.hero!.id === captainId);
      for (const b of up) {
        const other = b.hero!.id;
        const band = b.arm && pairs.find((p) => (p.a === id && p.b === other) || (p.b === id && p.a === other))?.band;
        if (!band || !(band === 'inimigo' || restless.includes(id) || this.eng.inPanic(a))) continue;
        if (this.rng() >= (band === 'inimigo' ? FEUD.enemy : FEUD.rival) - (led ? FEUD.captain : 0)) continue;
        a.assault = b.id;
        if (!this.feuds.some((f) => f.from === id && f.to === other)) this.feuds.push({ from: id, to: other });
        this.eng.events.push({ type: 'aggression', unit: a, target: b });
        return;
      }
    }
  }

  /** O agressor larga os monstros e vai até o rival. Verdadeiro enquanto durar. */
  assault(a: Unit, dt: number): boolean {
    const b = this.eng.heroes.find((u) => u.id === a.assault);
    if (!b || b.dead || !b.arm) {
      a.assault = undefined;
      return false;
    }
    if (Math.hypot(b.x - a.x, b.y - a.y) > FEUD.reach) {
      this.eng.approach(a, b, dt);
      return true;
    }
    if (b.hp >= b.maxHp * FEUD.disarmHp) {
      if (a.cd <= 0) this.eng.brawl(a, b);
      if (b.dead) a.assault = undefined;
      if (b.dead || b.hp >= b.maxHp * FEUD.disarmHp) return true;
    }
    a.arm = b.arm;
    a.assault = undefined;
    this.disarm(b);
    this.regear(a);
    this.eng.events.push({ type: 'seize', unit: a, target: b });
    return true;
  }

  get canContain() {
    return !this.contained && !!this.aggressor;
  }
  contain() {
    const a = this.aggressor!;
    this.contained = true;
    a.assault = undefined;
    a.timers.rooted = this.eng.time + FEUD.stun;
  }

  /** O que sobrou de cada peça que gastou. Arma saqueada não entra: ela se desfaz. */
  get gear(): BattleReport['gear'] {
    const out: BattleReport['gear'] = {};
    for (const a of this.all) if (a.slot !== 'loot' && a.left < durabilityOf(a.item)) out[a.owner] = { ...out[a.owner], [a.slot]: a.left };
    return out;
  }
}
