import { expressionOf } from './face/expression';
import { BETS } from '../data/bets';
import { drawIcon, type IconName } from './icons';
import type { HeroClass } from '../types';
import { EXTRACTION, type BattleEngine, type BattleEvent, type Unit } from '../game/battle/engine';
import { FOOT, attackFrame, castFrame, drawWeaponQuality, gearOf, heroSprite, silhouette, trailColor, type Anim } from './heroSprite';
import { drawAura } from './aura';
import { monsterAttackFrame, monsterSprite } from './monsterSprite';
import { Particles } from './particles';
import { ARENA_H, ARENA_W } from './biomes';
import { HdScenery } from './hd2d/scenery';
import { HeavyBlow, Shake, Slashes } from './hd2d/fx';
import { castsFor, drawCast } from './hd2d/light';
import { QUALITY, type QualitySpec } from './hd2d/quality';
import { project, type Spot } from './hd2d/scene';
import { ALL_CHAPTERS } from '../game/towerLore';
import { shade } from './palette';
import { artifactSprite, exitSprite, barricadeSprite, survivorSprite } from './floorModeProps';
import { depthScale, snapScale } from './projection';
import { ELEMENT_FX, elementOf, type Element } from './elements';
import { LightLayer, prefersReducedMotion, type GraphicsQuality } from './lighting';

export { ARENA_W, ARENA_H };
/** Pixels reais por pixel lógico. Com 4 (Ultra e Alto), heróis em escala real 3 e chefes em 4; com 3 (Baixo), 2 e 3. */
export const arenaScale = (q: GraphicsQuality) => QUALITY[q].scale;
/** Altura lógica de cada tipo de unidade, para barras, miras e textos. */
const tall = (u: Unit) => (u.boss ? 48 : u.hero || u.echo || u.ally ? 35 : 25);
/** Ponta da arma no frame do golpe (px do sprite, a partir do pé). */
const TIP: Record<HeroClass, [number, number]> = { guerreiro: [16, -20], assassino: [16, -20], mago: [15, -22], escudeiro: [16, -18], arqueiro: [12, -21] };


interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
  big: boolean;
  icon?: IconName;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  t: number;
  element: Element | null;
}

/** Escurece as bordas; pintada uma vez por andar. */
function makeVignette(edge: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ARENA_W;
  c.height = ARENA_H;
  const ctx = c.getContext('2d')!;
  const v = ctx.createRadialGradient(ARENA_W / 2, ARENA_H / 2, 60, ARENA_W / 2, ARENA_H / 2, 200);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(0,0,0,${edge})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  return c;
}

/** Desenha a arena e transforma eventos do motor em efeitos visuais. */
export class DungeonRenderer {
  /** Capitão de Campo, se estiver no grupo: luta com o rosto fechado. */
  captainId?: string | null;
  private scenery: HdScenery;
  private spec: QualitySpec;
  /** Escala lógica dos sprites 32×48: o pixel do sprite cai sempre em pixels reais inteiros. */
  private unitScale: number;
  private slashes = new Slashes();
  private heavy = new HeavyBlow();
  /** Último `attackT` de cada herói: o arco do golpe nasce no quadro do impacto. */
  private swings = new Map<string, number>();
  /** Há quanto tempo cada inimigo está em cena (entra surgindo da neblina). */
  private seen = new Map<string, number>();
  private stepT = 0;
  private accent: string;
  private particles = new Particles();
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private casts: { unit: Unit; name: string; color: string; t: number }[] = [];
  private banner: { text: string; sub: string; color: string; t: number } | null = null;
  private shake: Shake;
  /** Distância voada desde a última partícula do rastro, por projétil. */
  private trails = new WeakMap<object, number>();
  private redFlash = 0;
  /** Clarão dourado da Quebra de Limite. */
  private goldFlash = 0;
  private lastWalk = new Map<string, number>();
  private graves: { x: number; y: number; name: string }[] = [];
  /** Clarões curtos (críticos, áreas, conjurações), em coordenadas do mundo. */
  private flashes: { x: number; y: number; r: number; color: string; t: number; dur: number }[] = [];
  /** Só existe na qualidade alta; criada uma vez por andar. */
  private lights: LightLayer | null;
  private vignette: HTMLCanvasElement;
  private calm = prefersReducedMotion();
  t = 0;

  constructor(private eng: BattleEngine, quality: GraphicsQuality = 'alto', private title?: string, private trial = false, private red = false) {
    const ch = ALL_CHAPTERS[eng.cfg.chapter];
    this.spec = QUALITY[quality];
    this.unitScale = (this.spec.scale - 1) / this.spec.scale;
    this.scenery = new HdScenery(ch.biome, quality);
    this.lights = this.spec.liveLight ? new LightLayer(ARENA_W, ARENA_H) : null;
    this.vignette = makeVignette(this.spec.liveLight ? 0.35 : 0.6);
    this.particles.density = this.spec.particles;
    this.shake = new Shake(this.calm, this.spec.liveLight ? 6 : 3);
    this.accent = this.scenery.def.accent;
    this.banner = { text: title?.toUpperCase() ?? `ANDAR ${eng.cfg.floor}`, sub: red ? 'O chefe espera no fim' : ch.title, color: red ? '#ef4444' : this.accent, t: 0 };
    if (eng.bets.length) this.betBanner();
  }

  /** Revela a Aposta dos Administradores em vigor. */
  private betBanner() {
    const bets = this.eng.bets.map((b) => BETS[b]);
    this.banner = { text: `APOSTA: ${bets.map((b) => b.name.toUpperCase()).join(' + ')}`, sub: bets.length > 1 ? 'Os Administradores dobraram a mesa' : bets[0].desc, color: '#34d399', t: 0 };
  }

  private addTrauma(v: number) {
    this.shake.add(v);
  }

  /** Pé da unidade na tela. */
  private spot(u: Pick<Unit, 'x' | 'y'>): Spot {
    return project(u.x, u.y, this.eng.camX);
  }

  /** Ponto solto do motor (dano, explosão) preso à unidade mais próxima, em coordenadas de tela + câmera. */
  private pin(x: number, y: number) {
    let gy = y;
    let best = 46;
    for (const u of this.eng.units) {
      const d = Math.abs(u.x - x) + Math.abs(u.y - y) * 0.3;
      if (d < best && u.y >= y - 4) [best, gy] = [d, u.y];
    }
    const p = project(x, gy, this.eng.camX);
    return { x: p.x + this.eng.camX, y: p.y + (y - gy) * 1.1 };
  }

  /** Partículas no comportamento do elemento; `n` pontos espalhados em `spreadX`. */
  private emitElement(el: Element, x: number, y: number, n: number, spreadX = 2) {
    const f = ELEMENT_FX[el];
    for (let i = 0; i < n; i++) this.particles.emit(x + (Math.random() - 0.5) * spreadX, y + (Math.random() - 0.5) * 3, 1, f.colors, { speed: f.speed, life: f.life, gravity: f.gravity, size: f.size });
  }

  private flash(x: number, y: number, r: number, color: string, dur = 0.3) {
    if (this.lights) this.flashes.push({ x, y, r, color, t: 0, dur });
  }

  /** Escuridão do bioma furada pelas luzes do cenário, do grupo e da magia. */
  private composeLights(ctx: CanvasRenderingContext2D, cam: number, dt: number) {
    const L = this.lights;
    if (!L) return;
    const { ambient, darkness, torch } = this.scenery.def.light;
    L.begin(ambient, darkness);
    for (const l of this.scenery.lights) L.add(l, this.t);
    // lanterna do grupo: a ação nunca fica no breu
    const alive = this.eng.heroes.filter((h) => !h.dead);
    if (alive.length) {
      const cx = alive.reduce((s, h) => s + this.spot(h).x, 0) / alive.length;
      L.add({ x: cx + 24, y: 134, r: 110, color: '#000000', intensity: 0.5 }, this.t);
    }
    this.scenery.beams(L, this.t);
    for (const u of this.eng.units) {
      if (u.dead) continue;
      const at = this.spot(u);
      const casting = u.castT > 0;
      const r = casting ? 38 : u.boss ? 40 : 24;
      L.add({ x: at.x, y: at.y - tall(u) * 0.45, r, color: u.boss ? torch : '#000000', intensity: casting ? 0.8 : 0.55 }, this.t);
    }
    const glows = { lendaria: '#fde047', mitica: '#f0abfc' } as Record<string, string | undefined>;
    for (const h of alive) if (glows[h.hero?.equipment.weapon.quality ?? '']) L.add({ x: this.spot(h).x + 6, y: this.spot(h).y - 10, r: 24, color: glows[h.hero!.equipment.weapon.quality!]!, intensity: 0.6, flicker: 0.06 }, this.t);
    for (const p of this.eng.projectiles) if (p.magic) L.add({ ...this.flight(p), r: 20, color: p.color, intensity: 0.9 }, this.t);
    for (const f of this.flashes) {
      f.t += dt;
      const k = Math.max(0, 1 - f.t / f.dur);
      L.add({ x: f.x - cam, y: f.y, r: f.r * (0.6 + 0.4 * k), color: f.color, intensity: k }, this.t);
    }
    this.flashes = this.flashes.filter((f) => f.t < f.dur);
    L.composite(ctx);
  }

  private consume(events: BattleEvent[]) {
    for (const raw of events) {
      // daqui em diante os pontos do evento já são da tela (mais a câmera)
      const e = 'x' in raw ? { ...raw, ...this.pin(raw.x, raw.y) } : raw;
      const at = 'unit' in e ? this.pin(e.unit.x, e.unit.y) : { x: 0, y: 0 };
      switch (e.type) {
        case 'damage':
          this.floaters.push({ x: e.x, y: e.y, text: e.crit ? `${e.amount}!` : String(e.amount), color: e.side === 'hero' ? '#f87171' : e.crit ? '#fde047' : '#f8fafc', t: 0, big: e.crit });
          this.particles.emit(e.x, e.y + 6, e.crit ? 8 : 3, e.side === 'hero' ? ['#ef4444', '#b91c1c'] : ['#ffffff', '#fde68a'], { speed: 40, life: 0.35 });
          if (this.heavy.hit(e.amount) && !e.crit) {
            this.addTrauma(0.3);
            this.particles.emit(e.x, e.y + 8, 6, ['#fff7ed', '#fdba74'], { speed: 70, life: 0.3 });
          }
          if (e.crit) {
            this.addTrauma(0.35);
            this.slashes.add(e.x, e.y + 6, e.side === 'hero' ? -1 : 1, 22, e.side === 'hero' ? '#f87171' : '#fde047');
            this.flash(e.x, e.y + 8, 30, '#fde047', 0.22);
          }
          break;
        case 'heal':
          this.floaters.push({ x: e.x, y: e.y, text: `+${e.amount}`, color: '#4ade80', t: 0, big: false });
          this.particles.emit(e.x, e.y + 8, 10, ['#4ade80', '#bbf7d0'], { speed: 20, life: 0.8, angle: -Math.PI / 2, spread: 1 });
          break;
        case 'shield':
          this.floaters.push({ x: e.x, y: e.y, text: String(e.amount), icon: 'shield', color: '#93c5fd', t: 0, big: false });
          break;
        case 'aoe':
          this.rings.push({ x: e.x, y: e.y, r: e.radius, color: e.color, t: 0, element: elementOf(e.color) });
          this.flash(e.x, e.y - 6, e.radius * 1.5 + 14, e.color, 0.45);
          this.particles.emit(e.x, e.y, 30, [e.color, '#ffffff'], { speed: 90, life: 0.5 });
          this.addTrauma(0.25);
          break;
        case 'cast':
          this.casts.push({ unit: e.unit, name: e.skill.name, color: e.skill.color, t: 0 });
          this.flash(at.x, at.y - 12, 36, e.skill.color, 0.45);
          this.particles.emit(at.x, at.y - 10, 10, [e.skill.color, '#ffffff'], { speed: 30, life: 0.5 });
          break;
        case 'death':
          if (e.unit.side === 'hero') {
            this.redFlash = 1;
            this.addTrauma(0.6);
            this.banner = { text: e.unit.name.toUpperCase(), sub: 'caiu em combate', color: '#ef4444', t: 0 };
            this.particles.emit(at.x, at.y - 10, 40, ['#ffffff', '#e5e7eb', '#ef4444'], { speed: 70, life: 1 });
          } else {
            this.particles.emit(at.x, at.y - 8, e.unit.boss ? 70 : 16, [shade(this.accent, 0.3), '#ffffff', '#6b7280'], { speed: e.unit.boss ? 110 : 50, life: 0.7 });
            if (e.unit.boss) this.addTrauma(0.8);
          }
          break;
        case 'bossSkill':
          this.casts.push({ unit: e.unit, name: e.name, color: e.color, t: 0 });
          this.addTrauma(0.4);
          this.flash(at.x, at.y - 20, 60, e.color, 0.6);
          this.particles.emit(at.x, at.y - 20, 18, [e.color, '#ffffff'], { speed: 50, life: 0.6 });
          break;
        case 'hesitate':
          this.casts.push({ unit: e.unit, name: 'Não consigo!', color: '#c4b5fd', t: 0 });
          this.particles.emit(at.x, at.y - 30, 5, ['#c4b5fd', '#ffffff'], { speed: 18, life: 0.6 });
          break;
        case 'shatter':
          this.casts.push({ unit: e.unit, name: `${e.name} estilhaçou!`, color: '#fca5a5', t: 0 });
          this.addTrauma(0.3);
          this.flash(at.x, at.y - 16, 46, '#e2e8f0', 0.7);
          this.particles.emit(at.x, at.y - 18, 22, ['#e2e8f0', '#94a3b8', '#ffffff'], { speed: 85, life: 0.7 });
          break;
        case 'rearm':
          this.casts.push({ unit: e.unit, name: e.name, color: '#e2e8f0', t: 0 });
          break;
        case 'loot':
          this.casts.push({ unit: e.unit, name: `${e.unit.name} arrancou a arma de um ${e.from}!`, color: '#fde68a', t: 0 });
          this.particles.emit(at.x, at.y - 18, 12, ['#fde68a', '#ffffff'], { speed: 45, life: 0.6 });
          break;
        case 'aggression':
          this.banner = { text: 'TRAIÇÃO NO GRUPO', sub: `${e.unit.name} se voltou contra ${e.target.name}`, color: '#ef4444', t: 0 };
          this.redFlash = 0.6;
          this.addTrauma(0.4);
          break;
        case 'seize':
          this.casts.push({ unit: e.unit, name: `Tomou a arma de ${e.target.name}!`, color: '#fca5a5', t: 0 });
          break;
        case 'artifact':
          this.banner = { text: 'O ARTEFATO', sub: 'Alguém precisa carregá-lo até a saída', color: '#22d3ee', t: 0 };
          this.flash(e.x, e.y - 8, 70, '#22d3ee', 1);
          break;
        case 'collapse':
          this.banner = { text: 'O TETO ESTÁ CEDENDO', sub: 'Voltem à saída em 30 segundos!', color: '#f97316', t: 0 };
          this.addTrauma(1);
          break;
        case 'flank':
          this.banner = e.won
            ? { text: e.kind === 'flanco' ? 'FLANCO SEGURO' : 'SUPRIMENTOS ENTREGUES', sub: e.kind === 'flanco' ? 'O grupo ganha 10% de ATQ' : 'O grupo recupera 25% da vida', color: '#7dd3fc', t: 0 }
            : { text: 'O FLANCO CAIU', sub: 'Reforços inimigos chegando!', color: '#ef4444', t: 0 };
          if (!e.won) this.addTrauma(0.6);
          break;
        case 'rockfall':
          this.addTrauma(0.3);
          this.particles.emit(e.x, e.y - 60, 8, ['#a8a29e', '#78716c', '#57534e'], { speed: 26, life: 0.7, angle: Math.PI / 2, spread: 0.5, gravity: 220, size: 2 });
          this.particles.emit(e.x, e.y, 6, ['#d6d3d1', '#a8a29e'], { speed: 30, life: 0.5 });
          break;
        case 'limitBreak':
          this.goldFlash = 1;
          this.banner = { text: 'QUEBRA DE LIMITE', sub: e.skill ? `${e.unit.name} despertou ${e.skill.name}` : e.unit.name, color: '#fbbf24', t: 0 };
          this.addTrauma(0.7);
          this.flash(at.x, at.y - 14, 130, '#fde047', 1.1);
          this.rings.push({ x: at.x, y: at.y, r: 70, color: '#fde047', t: 0, element: elementOf('#fde047') });
          this.particles.emit(at.x, at.y - 12, 70, ['#fde047', '#fffbeb', '#f59e0b'], { speed: 120, life: 1.1 });
          break;
        case 'order':
          this.banner = { text: e.name.toUpperCase(), sub: 'Ordem do Mestre', color: '#fde047', t: 0 };
          for (const h of this.eng.heroes) if (!h.dead) this.particles.emit(this.pin(h.x, h.y).x, this.pin(h.x, h.y).y - 10, 8, ['#fde047', '#ffffff'], { speed: 40, life: 0.5 });
          break;
        case 'bet':
          this.betBanner();
          this.addTrauma(0.3);
          break;
        case 'phase':
          this.banner = { text: e.unit.monster === 'primeiro' ? 'O CONSELHO SE LEVANTA' : 'O SELO SE ROMPE', sub: e.unit.phase === 3 ? 'Última fase' : 'Segunda fase', color: '#ef4444', t: 0 };
          this.addTrauma(0.8);
          this.redFlash = 0.8;
          this.particles.emit(at.x, at.y - 20, 80, ['#ef4444', '#fbbf24', '#ffffff'], { speed: 120, life: 1 });
          break;
        case 'wave':
          if (e.elite) {
            this.banner = { text: 'ELITE À FRENTE', sub: 'Último guardião do andar', color: '#f59e0b', t: 0 };
            break;
          }
          this.banner = e.boss
            ? { text: `CHEFE: ${this.eng.boss?.name.toUpperCase() ?? ''}`, sub: 'Prepare-se', color: '#ef4444', t: 0 }
            : { text: `ONDA ${e.index + 1}/${e.total}`, sub: 'Inimigos à frente', color: this.accent, t: 0 };
          if (e.boss) this.addTrauma(0.6);
          break;
        case 'end':
          this.banner =
            e.phase === 'victory'
              ? { text: 'VITÓRIA', sub: this.trial ? 'Uma nova estrela se acende' : this.red ? 'O Portal Vermelho se apaga' : this.title ?? `Andar ${this.eng.cfg.floor} conquistado`, color: '#fbbf24', t: 0 }
              : e.phase === 'defeat'
                ? { text: 'DERROTA', sub: this.lossText(), color: '#ef4444', t: 0 }
                : { text: 'RECUAR', sub: 'O grupo volta à ilha', color: '#94a3b8', t: 0 };
          break;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    this.t += dt;
    this.consume(this.eng.drainEvents());
    this.particles.update(dt);
    this.shake.update(dt);
    this.slashes.update(dt);
    this.scenery.marching(this.eng.phase === 'advance', dt);
    this.footDust(dt);
    this.redFlash = Math.max(0, this.redFlash - dt * 1.2);
    this.goldFlash = Math.max(0, this.goldFlash - dt * 1.1);
    const cam = this.eng.camX;

    ctx.save();
    ctx.setTransform(this.spec.scale, 0, 0, this.spec.scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(...this.shake.offset(this.t));
    ctx.fillStyle = '#05060a';
    ctx.fillRect(-6, -6, ARENA_W + 12, ARENA_H + 12);

    this.scenery.updateAmbient(dt);
    this.scenery.drawBack(ctx, cam, this.t);

    // lápides de quem caiu
    for (const g of this.graves) this.drawGrave(ctx, this.spot(g).x, this.spot(g).y);

    // anéis de área
    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / 0.45;
      const rad = r.r * Math.min(1, k);
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = r.color;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const rx = Math.round(r.x - cam + Math.cos(a) * rad);
        const ry = Math.round(r.y + Math.sin(a) * rad * 0.35);
        ctx.fillRect(rx, ry, 2, 2);
        if (!r.element) continue;
        // anel do elemento: chamas e cristais em pé, poças escorrendo, brilhos soltos
        ctx.fillStyle = ELEMENT_FX[r.element].colors[i % 3];
        const h = 2 + ((i * 5) % 5);
        if (r.element === 'fogo') ctx.fillRect(rx, ry - h - Math.round(k * 4), 2, h);
        else if (r.element === 'gelo' && i % 2) ctx.fillRect(rx, ry - h - 1, 1, h + 1);
        else if (r.element === 'veneno') ctx.fillRect(rx, ry + 1, 2, 1 + (i % 3));
        else if (i % 3 === 0) ctx.fillRect(rx, ry - 2 - h, 1, 1);
        ctx.fillStyle = r.color;
      }
      ctx.globalAlpha = 1;
    }
    this.rings = this.rings.filter((r) => r.t < 0.45);

    // Extração: porta de saída ao fundo e o Artefato no chão
    const { artifact } = this.eng;
    if (artifact) {
      const door = exitSprite();
      ctx.drawImage(door, Math.round(project(EXTRACTION.exitX, 108, cam).x) - 13, 70, door.width / 2, door.height / 2);
      if (!artifact.carrier) this.drawArtifact(ctx, this.spot(artifact).x, this.spot(artifact).y);
    }

    // unidades ordenadas por y
    const units = [...this.eng.units].sort((a, b) => a.y - b.y);
    for (const u of units) this.drawUnit(ctx, u, dt);
    const holder = artifact?.carrier && units.find((u) => u.id === artifact.carrier && !u.dead);
    if (holder) this.drawArtifact(ctx, this.spot(holder).x, this.spot(holder).y - 35);

    // Ordens ativas: mira no alvo do foco e brilho azul na defesa
    if (this.eng.focusT > 0) {
      const f = this.eng.focusTarget();
      if (f) {
        const fx = Math.round(this.spot(f).x);
        const fy = Math.round(this.spot(f).y - tall(f) - 6);
        const pulse = Math.floor(this.t * 6) % 2;
        ctx.fillStyle = '#f97316';
        ctx.fillRect(fx - 4 - pulse, fy, 3, 1);
        ctx.fillRect(fx + 2 + pulse, fy, 3, 1);
        ctx.fillRect(fx, fy - 4 - pulse, 1, 3);
        ctx.fillRect(fx, fy + 2 + pulse, 1, 3);
      }
    }
    if (this.eng.defendT > 0) {
      ctx.fillStyle = `rgba(96,165,250,${0.12 + 0.06 * Math.sin(this.t * 8)})`;
      for (const h of this.eng.heroes) if (!h.dead) ctx.fillRect(Math.round(this.spot(h).x) - 12, Math.round(this.spot(h).y) - 36, 24, 37);
    }

    // projéteis
    for (const p of this.eng.projectiles) {
      const at = this.flight(p);
      const x = Math.round(at.x);
      const y = Math.round(at.y);
      ctx.fillStyle = p.color;
      if (p.magic) {
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
        // rastro elemental: uma partícula a cada ~14 px voados (6 a 10 por projétil)
        const flown = (this.trails.get(p) ?? 14) + p.speed * dt;
        this.trails.set(p, flown % 14);
        if (flown >= 14) {
          const el = elementOf(p.color);
          if (el) this.emitElement(el, at.x + cam, at.y, 1);
          else this.particles.emit(at.x + cam, at.y, 1, p.color, { speed: 8, life: 0.25 });
        }
      } else {
        ctx.fillRect(x - 4, y, 5, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 1, y, 1, 1);
      }
    }

    this.slashes.draw(ctx, cam);
    this.particles.draw(ctx, cam, 0);
    this.scenery.drawFront(ctx, cam, this.t);
    this.scenery.drawAmbient(ctx);
    this.composeLights(ctx, cam, dt);

    // Portal Vermelho: véu de sangue que respira devagar (parado com menos movimento)
    if (this.red) {
      ctx.fillStyle = `rgba(185,28,28,${0.2 + (this.calm ? 0 : Math.sin(this.t * 1.2) * 0.04)})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // vinheta, antes dos textos (mais leve quando há iluminação)
    ctx.drawImage(this.vignette, 0, 0, ARENA_W, ARENA_H);
    if (this.goldFlash > 0) {
      ctx.fillStyle = `rgba(253,224,71,${this.goldFlash * 0.5})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }
    if (this.redFlash > 0) {
      ctx.fillStyle = `rgba(220,38,38,${this.redFlash * 0.35})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // daqui em diante é HUD: nada escurece
    for (const u of units) this.drawUnitBar(ctx, u);

    // números flutuantes
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      f.t += dt;
      const y = f.y - f.t * 22;
      ctx.globalAlpha = Math.max(0, 1 - f.t / 0.9);
      ctx.font = f.big ? 'bold 9px monospace' : '7px monospace';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, Math.round(f.x - cam) + 1, Math.round(y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x - cam), Math.round(y));
      if (f.icon) drawIcon(ctx, f.icon, Math.round(f.x - cam - ctx.measureText(f.text).width / 2) - 10, Math.round(y) - 7, f.color);
    }
    ctx.globalAlpha = 1;
    this.floaters = this.floaters.filter((f) => f.t < 0.9);

    for (const c of this.casts) {
      c.t += dt;
      ctx.globalAlpha = Math.max(0, 1 - c.t / 0.9);
      ctx.font = '6px monospace';
      ctx.fillStyle = c.color;
      ctx.fillText(c.name, Math.round(this.spot(c.unit).x), Math.round(this.spot(c.unit).y - tall(c.unit) - 6 - c.t * 6));
    }
    ctx.globalAlpha = 1;
    this.casts = this.casts.filter((c) => c.t < 0.9);

    this.drawBossBar(ctx);
    this.drawCollapse(ctx);
    this.drawBanner(ctx, dt);
    ctx.restore();
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, dt: number) {
    const at = this.spot(u);
    const sx = Math.round(at.x);
    if (sx < -60 || sx > ARENA_W + 60) return;
    const sy = Math.round(at.y);
    const age = (this.seen.get(u.id) ?? 0) + dt;
    this.seen.set(u.id, age);

    if (u.dead) {
      if (u.side === 'enemy') {
        // com a luta encerrada o motor para: o corpo some em vez de congelar no clarão
        if (u.deathT > 0.5 || this.eng.done) return;
        ctx.globalAlpha = 1 - u.deathT / 0.5;
      } else if (u.deathT > 1.6 && !this.graves.some((g) => g.name === u.name)) {
        this.graves.push({ x: u.x, y: u.y, name: u.name });
      }
    }

    // profundidade: sombra menor e tom mais escuro ao fundo; o sprite fica em escala inteira para não borrar
    const scale = u.boss ? 1 : this.unitScale;
    const depth = depthScale(u.y);
    this.drawShadow(ctx, sx, sy, Math.round((u.boss ? 38 : 21) * snapScale(depth)));
    if (u.elite && !u.dead) this.drawEliteRing(ctx, sx, sy);

    let spr: HTMLCanvasElement;
    const walking = u.walkT !== (this.lastWalk.get(u.id) ?? 0);
    this.lastWalk.set(u.id, u.walkT);
    const { anim, frame } = this.animOf(u, walking);
    if (u.hero) {
      const blink = !u.dead && (this.t + u.formX) % 3.7 < 0.12;
      spr = heroSprite(u.hero.appearance, u.hero.heroClass, { size: 'heroic', anim, frame, blink, gray: u.dead && u.deathT > 0.15, gear: gearOf(u.hero, this.mood(u)) });
    } else if (u.ally) {
      const left = u.hp / u.maxHp;
      spr = this.eng.siege ? barricadeSprite(left > 0.66 ? 0 : left > 0.33 ? 1 : 2) : survivorSprite(walking ? Math.floor(u.walkT / 0.16) : 0);
    } else if (u.echo) {
      spr = heroSprite(u.echo.appearance, u.echo.heroClass, { size: 'heroic', anim, frame, gray: true });
    } else {
      const strike = !u.dead && (u.attackT > 0 || u.castT > 0);
      const beat = Math.floor((this.t + u.x * 0.01) / (walking ? 0.16 : 0.35));
      const hurt = u.hurtT > 0 || u.dead;
      const flash = u.hurtT > (u.boss ? 0.15 : 0.1) || (u.dead && u.deathT < 0.15);
      spr = monsterSprite(u.monster!, this.eng.cfg.chapter, flash, strike ? 'attack' : hurt ? 'hurt' : 'idle', strike ? monsterAttackFrame(u.castT > 0 ? u.castT / 2 : u.attackT) : hurt ? 0 : beat);
    }
    const w = spr.width;
    const h = spr.height;

    if (!u.dead) {
      const flip = (u.side === 'enemy') !== u.fleeing;
      for (const c of castsFor(sx, sy, this.scenery.lights, this.spec.shadows)) drawCast(ctx, spr, sx, sy, c, scale, flip, u.boss ? 1 : FOOT);
    }
    if (u.hero && !u.dead) drawAura(ctx, u.hero.rarity, sx, sy, this.t, 26);
    // aura de conjuração
    if (u.castT > 0 && !u.dead) {
      // círculo de runas girando no chão
      const r = (w * scale) / 2 + 2;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + this.t * 3;
        ctx.fillStyle = i % 4 ? 'rgba(192,132,252,0.75)' : '#f5d0fe';
        ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy - 1 + Math.sin(a) * r * 0.35), i % 4 ? 1 : 2, 1);
      }
    }
    // eco: brilho fantasmagórico; reflexo: espelho
    if (u.echo && !u.dead) {
      ctx.fillStyle = `rgba(167,139,250,${0.18 + 0.1 * Math.sin(this.t * 5 + u.x)})`;
      ctx.fillRect(sx - 11, sy - 32, 22, 33);
    }
    if (u.reflect > 0 && !u.dead) {
      ctx.strokeStyle = 'rgba(165,180,252,0.8)';
      ctx.strokeRect(sx - w * scale * 0.5 - 3, sy - h * scale - 3, w * scale + 6, h * scale + 5);
    }
    // escudo
    if (u.shield > 1 && !u.dead) {
      ctx.strokeStyle = 'rgba(147,197,253,0.55)';
      ctx.strokeRect(sx - w * scale * 0.5 - 2, sy - h * scale - 2, w * scale + 4, h * scale + 3);
    }

    ctx.save();
    if (u.side === 'enemy' && !u.dead && age < 0.35) ctx.globalAlpha = age / 0.35;
    const lunge = u.attackT > 0 ? (u.side === 'hero' ? 4 : -3) : 0;
    ctx.translate(sx + lunge, sy);
    if (u.dead && u.side === 'hero') {
      // queda dramática
      const k = Math.min(1, Math.max(0, (u.deathT - 0.15) / 0.5));
      ctx.rotate((-Math.PI / 2) * k);
      if (u.deathT < 0.15) ctx.globalAlpha = 0.4 + Math.sin(u.deathT * 80) * 0.4;
      if (u.deathT > 1.6) ctx.globalAlpha = Math.max(0, 1 - (u.deathT - 1.6));
    }
    if (u.side === 'enemy') ctx.scale(-1, 1);
    if (u.hero && u.hurtT > 0) ctx.globalAlpha = 0.75;
    if (u.fleeing) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    if (!u.dead) this.swing(u, sx, sy);
    if (u.attackT > 0 && !u.dead && (u.hero || u.echo)) this.drawTrail(ctx, u);
    const top = -h + (u.boss ? 1 : FOOT);
    ctx.drawImage(spr, -w / 2, top, w, h);
    if (depth < 1 && !u.boss) {
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * (1 - depth) * 1.6;
      ctx.drawImage(silhouette(spr), -w / 2, top, w, h);
      ctx.globalAlpha = a;
    }
    if (u.hero && !u.dead) drawWeaponQuality(ctx, spr, u.hero.equipment.weapon.quality, -w / 2, top, this.t + u.formX);
    ctx.restore();
    ctx.globalAlpha = 1;

    // alma subindo
    if (u.dead && u.side === 'hero' && u.deathT > 0.4 && u.deathT < 2.4) {
      const k = (u.deathT - 0.4) / 2;
      ctx.globalAlpha = 1 - k;
      const ay = sy - 24 - k * 50;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(sx - 2, ay, 5, 5);
      ctx.fillRect(sx - 1, ay + 5, 3, 2);
      ctx.fillRect(sx + (Math.floor(u.deathT * 6) % 2 ? -1 : 1), ay + 7, 1, 2);
      ctx.fillStyle = '#0b0b12';
      ctx.fillRect(sx - 1, ay + 1, 1, 1);
      ctx.fillRect(sx + 1, ay + 1, 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  /** Barra de vida, desenhada depois da iluminação. */
  private drawUnitBar(ctx: CanvasRenderingContext2D, u: Unit) {
    if (u.dead || u.boss) return;
    const at = this.spot(u);
    const sx = Math.round(at.x);
    if (sx < -60 || sx > ARENA_W + 60) return;
    const bw = u.hero || u.ally ? 18 : 16;
    const by = Math.round(at.y - tall(u) - 4);
    ctx.fillStyle = '#0b0b12';
    ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 4);
    ctx.fillStyle = '#3f1d1d';
    ctx.fillRect(sx - bw / 2, by, bw, 2);
    const pct = u.hp / u.maxHp;
    ctx.fillStyle = u.side === 'hero' ? (pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#facc15' : '#ef4444') : '#ef4444';
    ctx.fillRect(sx - bw / 2, by, Math.ceil(bw * pct), 2);
    if (u.shield > 1) {
      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(sx - bw / 2, by - 1, Math.min(bw, Math.ceil(bw * (u.shield / u.maxHp))), 1);
    }
    // em Pânico: gotas de suor e um tremor roxo acima da cabeça
    if (u.panic) {
      const k = Math.floor(this.t * 8) % 2;
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(sx - bw / 2 - 5 + k, by - 2, 2, 4);
      ctx.fillRect(sx - bw / 2 - 5 + k, by + 3, 2, 1);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(sx + bw / 2 + 2, by + 4 + k * 2, 1, 2);
    }
    // recuando em pânico: balão com três pontos
    if (u.hero && u.fleeing) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx - 6, by - 11, 12, 7);
      ctx.fillRect(sx - 1, by - 4, 2, 2);
      ctx.fillStyle = '#7c3aed';
      for (let i = 0; i < 3; i++) ctx.fillRect(sx - 4 + i * 3, by - 8 - (Math.floor(this.t * 5) % 3 === i ? 1 : 0), 2, 2);
    }
    if (u.poison) {
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(sx + bw / 2 + 2, by, 2, 2);
    }
  }

  private mood(u: Unit) {
    const resolve = (u.timers.limit ?? 0) > this.eng.time || (!!this.captainId && this.captainId === u.hero!.id && this.eng.phase === 'fight');
    return expressionOf(u.hero!, { hp: u.hp / u.maxHp, panic: !!u.panic, resolve });
  }

  /** Projétil na altura das mãos, na tela. */
  private flight(p: { x: number; y: number }) {
    const at = project(p.x, p.y + 6, this.eng.camX);
    return { x: at.x, y: at.y - 14 };
  }

  /** Poeira nos pés de quem anda e brasas das tochas. */
  private footDust(dt: number) {
    const cam = this.eng.camX;
    this.scenery.embers(dt, (x, y) => this.particles.emit(x + cam, y, 1, ['#fdba74', '#f97316'], { speed: 14, life: 1.1, angle: -Math.PI / 2, spread: 0.8 }));
    if ((this.stepT += dt) < 0.16) return;
    this.stepT = 0;
    for (const u of this.eng.units) {
      if (u.dead || u.walkT === (this.lastWalk.get(u.id) ?? 0)) continue;
      const at = this.spot(u);
      this.particles.emit(at.x + cam - (u.side === 'hero' ? 5 : -5), at.y, 2, ['#a8a29e', '#78716c'], { speed: 10, life: 0.5, angle: -Math.PI / 2, spread: 2 });
    }
  }

  /** O arco nasce uma vez, no quadro em que a arma chega no alvo. */
  private swing(u: Unit, sx: number, sy: number) {
    const before = this.swings.get(u.id) ?? 0;
    this.swings.set(u.id, u.attackT);
    const cls = u.hero?.heroClass ?? u.echo?.heroClass;
    if (!cls || cls === 'arqueiro' || cls === 'mago' || !(before > 0.19 || before === 0) || u.attackT <= 0 || u.attackT > 0.19) return;
    const color = trailColor(cls, u.hero && gearOf(u.hero));
    this.slashes.add(sx + this.eng.camX + (u.side === 'hero' ? 4 : -4), sy - 15, u.side === 'hero' ? 1 : -1, 20, color);
  }

  /** Sombra em elipse achatada, projetada para o lado oposto à luz de cenário mais próxima. */
  private drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
    let off = 0;
    let best = 130;
    for (const l of this.scenery.lights) {
      const d = Math.abs(l.x - x);
      // só luzes de parede projetam (as do chão iluminam por baixo)
      if (l.y > 100 || d >= best) continue;
      best = d;
      off = (x >= l.x ? 1 : -1) * Math.min(4, 2 + d / 30);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    const cx = Math.round(x + off);
    for (const [dy, k] of [[-2, 0.55], [-1, 0.85], [0, 1], [1, 0.8], [2, 0.45]]) {
      const rw = Math.round(w * k);
      ctx.fillRect(cx - Math.round(rw / 2), y + dy, rw, 1);
    }
  }

  /** Animação do herói (ou eco) conforme o estado da unidade no motor. */
  private animOf(u: Unit, walking: boolean): { anim: Anim; frame: number } {
    if (u.dead) return { anim: 'idle', frame: 0 };
    if (u.castT > 0) return { anim: 'cast', frame: castFrame(u.castT) };
    if (u.attackT > 0) return { anim: 'attack', frame: attackFrame(u.attackT) };
    if (u.hurtT > 0) return { anim: 'hit', frame: 0 };
    if (walking) return { anim: 'walk', frame: Math.floor(u.walkT / 0.1) };
    if (this.eng.phase === 'fight') return { anim: 'guard', frame: Math.floor((this.t + u.formX * 0.03) / 0.4) };
    return { anim: 'idle', frame: Math.floor((this.t + u.formX * 0.03) / 0.3) };
  }

  /** Rastro do golpe, já no espaço da unidade (x para a frente). Some conforme `attackT` acaba. */
  private drawTrail(ctx: CanvasRenderingContext2D, u: Unit) {
    const cls = u.hero?.heroClass ?? u.echo!.heroClass;
    if (cls !== 'arqueiro' && cls !== 'mago') return;
    const k = Math.min(1, 1 - u.attackT / 0.25);
    const base = ctx.globalAlpha;
    ctx.fillStyle = trailColor(cls, u.hero && gearOf(u.hero));
    // arco e cajado não cortam: risco do disparo saindo da ponta (o corte dos outros é dos `Slashes`)
    for (let i = 0; i < 12; i++) {
      ctx.globalAlpha = base * (1 - k) * (i / 12) * 0.8;
      ctx.fillRect(TIP[cls][0] + i * 1.5, TIP[cls][1], 1.5, 1.5);
    }
    ctx.globalAlpha = base;
  }

  /** Elites usam a mesma escala dos comuns: um anel âmbar no chão os destaca. */
  private drawEliteRing(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + this.t;
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(this.t * 5 + i);
      ctx.fillRect(Math.round(x + Math.cos(a) * 15), Math.round(y + Math.sin(a) * 5), 2, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawGrave(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(gx - 7, gy - 1, 14, 3);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(gx - 5, gy - 14, 10, 14);
    ctx.fillRect(gx - 4, gy - 15, 8, 1);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(gx - 5, gy - 14, 1, 14);
    ctx.fillStyle = '#374151';
    ctx.fillRect(gx - 1, gy - 12, 2, 8);
    ctx.fillRect(gx - 3, gy - 10, 6, 2);
  }

  private lossText() {
    if (this.eng.ally?.dead) return this.eng.siege ? 'A Barricada caiu' : 'O Sobrevivente Ferido não resistiu';
    if (this.eng.collapseT === 0) return 'A saída desabou';
    return this.trial ? 'A Torre cobrou o preço' : this.red ? 'O grupo volta gravemente ferido' : this.title ? 'O grupo volta exausto' : 'O grupo foi aniquilado';
  }

  private drawArtifact(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const bob = Math.round(Math.sin(this.t * 3) * 1.5);
    const g = ctx.createRadialGradient(x, y - 6, 1, x, y - 6, 20);
    g.addColorStop(0, 'rgba(34,211,238,0.5)');
    g.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 20, y - 26, 40, 40);
    ctx.drawImage(artifactSprite(), Math.round(x) - 5, Math.round(y) - 13 + bob, 11, 13);
  }

  /** Contagem do desabamento. */
  private drawCollapse(ctx: CanvasRenderingContext2D) {
    const left = this.eng.collapseT;
    if (left === null || this.eng.done) return;
    const w = 120;
    const x = (ARENA_W - w) / 2;
    ctx.fillStyle = 'rgba(7,9,15,0.8)';
    ctx.fillRect(x - 4, 6, w + 8, 16);
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = left < 10 ? '#f87171' : '#fdba74';
    ctx.fillText(`DESABAMENTO EM ${Math.ceil(left)} s`, ARENA_W / 2, 12);
    ctx.fillStyle = '#431407';
    ctx.fillRect(x, 15, w, 4);
    ctx.fillStyle = left < 10 ? '#ef4444' : '#f97316';
    ctx.fillRect(x, 15, Math.ceil(w * (left / EXTRACTION.time)), 4);
  }

  private drawBossBar(ctx: CanvasRenderingContext2D) {
    const b = this.eng.boss;
    if (!b || b.dead) return;
    const w = 180;
    const x = (ARENA_W - w) / 2;
    ctx.fillStyle = 'rgba(7,9,15,0.8)';
    ctx.fillRect(x - 4, 6, w + 8, 16);
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(b.name.toUpperCase(), ARENA_W / 2, 12);
    ctx.fillStyle = '#3f1d1d';
    ctx.fillRect(x, 15, w, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x, 15, Math.ceil(w * (b.hp / b.maxHp)), 4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(x, 15, Math.ceil(w * (b.hp / b.maxHp)), 1);
  }

  private drawBanner(ctx: CanvasRenderingContext2D, dt: number) {
    const b = this.banner;
    if (!b) return;
    b.t += dt;
    const final = this.eng.done;
    const dur = final ? 99 : 1.8;
    if (b.t > dur) {
      this.banner = null;
      return;
    }
    const a = Math.min(1, b.t * 4, (dur - b.t) * 3);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(7,9,15,0.75)';
    ctx.fillRect(0, 58, ARENA_W, 34);
    ctx.fillStyle = b.color;
    ctx.fillRect(0, 58, ARENA_W, 1);
    ctx.fillRect(0, 91, ARENA_W, 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(b.text, ARENA_W / 2, 77);
    ctx.font = '7px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(b.sub, ARENA_W / 2, 87);
    ctx.globalAlpha = 1;
  }
}
