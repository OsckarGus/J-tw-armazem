import type { BuildingId, GameState, Hero } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { attackFrame, gearOf, heroSprite, type Anim } from '../heroSprite';
import { drawAura } from '../aura';
import { Particles } from '../particles';
import { AgentSystem, type Agent } from './agents';
import { ANVIL, BUILDINGS, CAULDRON, DUMMIES, ISLAND_H, ISLAND_W, PORTAL, getIslandMap, inRect } from './layout';
import { forgeUnlocked } from '../../game/forge';
import { DEFENSE_MAP, type DefenseEngine, type DUnit } from '../../game/invasion/defense';
import { monsterSprite } from '../monsterSprite';
import { chapterIndexOf } from '../../game/towerLore';
import { WaterLayer, getTerrainCanvas } from './terrain';
import { drawBonfire, drawBook, drawEmote, drawForge, drawKitchen, drawLibrary, drawPortal, drawTraining, drawTree, px, shadow } from './props';

export interface SceneHooks {
  onMarchDone: () => void;
}

/** Orquestra a ilha: terreno, mar, prédios, agentes e efeitos. */
export class IslandScene {
  readonly agents: AgentSystem;
  private water = new WaterLayer();
  private particles = new Particles();
  private dummyHits = DUMMIES.map(() => 0);
  private portalFlash = 0;
  t = 0;
  hoverId: string | null = null;
  dropTarget: BuildingId | null = null;
  heldPos: { x: number; y: number } | null = null;
  heldId: string | null = null;
  /** Forja só aceita heróis depois do Andar 5. */
  forgeOpen = false;
  /** Defesa do Portal em andamento (V3.0). */
  defense: DefenseEngine | null = null;
  private floats: { x: number; y: number; text: string; color: string; t: number }[] = [];

  constructor(hooks: SceneHooks) {
    this.agents = new AgentSystem({
      hit: (slot) => {
        const i = slot % DUMMIES.length;
        this.dummyHits[i] = 0.25;
        const d = DUMMIES[i];
        this.particles.emit(d.x - 2, d.y - 6, 3, ['#fde68a', '#ffffff', '#d4a64a'], { speed: 30, life: 0.3, angle: Math.PI, spread: 1.5 });
      },
      entered: () => {
        this.portalFlash = 1;
        this.particles.emit(PORTAL.x, PORTAL.y - 2, 26, ['#f0abfc', '#a855f7', '#ffffff'], { speed: 50, life: 0.7 });
      },
      marchDone: hooks.onMarchDone,
    });
    getIslandMap();
  }

  update(dt: number, state: GameState) {
    this.t += dt;
    this.water.update(dt, this.t);
    this.forgeOpen = forgeUnlocked(state);
    this.agents.sync(state.heroes, state.expedition);
    const byId = new Map<string, Hero>(state.heroes.map((h) => [h.id, h]));
    this.agents.update(dt, byId);
    if (this.heldId && this.heldPos) {
      const a = this.agents.agents.get(this.heldId);
      if (a) {
        a.x = this.heldPos.x;
        a.y = this.heldPos.y;
      }
    }
    for (let i = 0; i < this.dummyHits.length; i++) this.dummyHits[i] = Math.max(0, this.dummyHits[i] - dt);
    this.portalFlash = Math.max(0, this.portalFlash - dt * 1.5);

    const working = (b: BuildingId) => [...this.agents.agents.values()].some((a) => a.work === b && a.mode === 'work');
    if (working('kitchen') && Math.random() < dt * 8) {
      this.particles.emit(CAULDRON.x + (Math.random() - 0.5) * 4, CAULDRON.y - 7, 1, ['#e5e7eb', '#d1d5db', '#9ca3af'], { speed: 10, life: 1.6, angle: -Math.PI / 2, spread: 0.6, size: 2 });
    }
    if (working('forge') && Math.random() < dt * 5) {
      this.particles.emit(ANVIL.x, ANVIL.y - 6, 4, ['#fde047', '#f97316', '#ffffff'], { speed: 45, life: 0.35, angle: -Math.PI / 2, spread: 2.2, gravity: 120 });
    }
    if (working('forge') && Math.random() < dt * 4) {
      const r = BUILDINGS.forge.rect;
      this.particles.emit(r.x + r.w - 7, r.y - 7, 1, ['#78716c', '#a8a29e'], { speed: 9, life: 1.8, angle: -Math.PI / 2, spread: 0.5, size: 2 });
    }
    if (working('library') && Math.random() < dt * 3) {
      const r = BUILDINGS.library.rect;
      this.particles.emit(r.x + 6 + Math.random() * (r.w - 12), r.y + 50, 1, ['#c4b5fd', '#a78bfa'], { speed: 8, life: 1.2, angle: -Math.PI / 2, spread: 0.4 });
    }
    // Prédios danificados soltam fumaça
    for (const b of Object.keys(state.invasion.damaged) as BuildingId[]) {
      if (Math.random() < dt * 4) {
        const r = BUILDINGS[b].rect;
        this.particles.emit(r.x + Math.random() * r.w, r.y + 4, 1, ['#57534e', '#78716c', '#292524'], { speed: 10, life: 2, angle: -Math.PI / 2, spread: 0.5, size: 2 });
      }
    }
    if (this.defense) {
      for (const e of this.defense.drainEvents()) {
        if (e.type === 'hit') this.floats.push({ x: e.x, y: e.y, text: String(e.amount), color: e.side === 'hero' ? '#f87171' : e.side === 'building' ? '#fb923c' : '#f8fafc', t: 0 });
        else if (e.type === 'down') this.particles.emit(e.unit.x, e.unit.y - 6, 10, e.unit.side === 'enemy' ? ['#a855f7', '#ffffff'] : ['#ef4444', '#fca5a5'], { speed: 40, life: 0.5 });
        else if (e.type === 'destroyed') {
          const p = DEFENSE_MAP.buildings[e.building];
          this.particles.emit(p.x, p.y, 40, ['#f97316', '#fde047', '#57534e'], { speed: 70, life: 0.9 });
        } else if (e.type === 'wave') this.portalFlash = 1;
      }
    }
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < 0.8);
    this.particles.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, state: GameState) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1e5296';
    ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
    ctx.drawImage(this.water.canvas, 0, 0, ISLAND_W, ISLAND_H);
    ctx.drawImage(getTerrainCanvas(), 0, 0);

    const busy = (b: BuildingId) => state.heroes.some((h) => h.alive && h.task?.building === b);
    const lv = state.island.buildings;

    // Destaque do prédio alvo durante arraste
    if (this.dropTarget) {
      const r = BUILDINGS[this.dropTarget].rect;
      ctx.fillStyle = `rgba(34,211,238,${0.18 + Math.sin(this.t * 8) * 0.08})`;
      ctx.fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
    }

    drawTraining(ctx, lv.training, this.t, this.dummyHits);

    // Objetos ordenados por Y (profundidade)
    type D = { y: number; draw: () => void };
    const list: D[] = [];
    const m = getIslandMap();
    for (const tr of m.trees) list.push({ y: tr.y, draw: () => drawTree(ctx, tr.x, tr.y, tr.kind, this.t) });
    list.push({ y: BUILDINGS.library.rect.y + 36, draw: () => drawLibrary(ctx, lv.library, this.t, busy('library')) });
    list.push({ y: BUILDINGS.kitchen.rect.y + 26, draw: () => drawKitchen(ctx, lv.kitchen, this.t, busy('kitchen')) });
    list.push({ y: BUILDINGS.forge.rect.y + BUILDINGS.forge.rect.h, draw: () => drawForge(ctx, this.forgeOpen, this.t, busy('forge')) });
    list.push({ y: 131, draw: () => drawBonfire(ctx, this.t) });
    list.push({ y: PORTAL.y + 12, draw: () => drawPortal(ctx, this.t, state.tower.unlocked, !!state.expedition || this.portalFlash > 0) });

    const heroes = new Map(state.heroes.map((h) => [h.id, h]));
    if (this.defense) for (const u of this.defense.units) list.push({ y: u.y, draw: () => this.drawDefenseUnit(ctx, u, heroes) });
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone' || this.defense) continue;
      list.push({ y: a.mode === 'held' ? a.y + 20 : a.y, draw: () => this.drawAgent(ctx, a, h) });
    }
    list.sort((p, q) => p.y - q.y).forEach((d) => d.draw());

    // escombros nos prédios danificados
    for (const b of Object.keys(state.invasion.damaged) as BuildingId[]) {
      const r = BUILDINGS[b].rect;
      ctx.fillStyle = 'rgba(28,25,23,0.45)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      for (let i = 0; i < 6; i++) px(ctx, r.x + 3 + ((i * 13) % (r.w - 6)), r.y + r.h - 4 - ((i * 7) % 8), 4, 3, i % 2 ? '#57534e' : '#78716c');
      const repairing = state.invasion.damaged[b]?.repairEndsAt;
      ctx.font = '6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = repairing ? '#fde68a' : '#f87171';
      ctx.fillText(repairing ? 'REPARANDO' : 'DANIFICADO', r.x + r.w / 2, r.y - 2);
    }

    this.particles.draw(ctx);
    if (this.defense) this.drawDefenseHud(ctx);

    // emotes por cima de tudo
    for (const a of this.agents.agents.values()) {
      if (this.defense) break;
      if (a.mode === 'gone') continue;
      const lift = a.mode === 'held' ? 6 : 0;
      if (a.work === 'library' && a.mode === 'work') drawBook(ctx, a.x, a.y - 15 - lift, this.t + a.actT);
      else if (a.emote) drawEmote(ctx, a.x, a.y - 16 - lift, a.emote.kind, a.emote.t);
    }

    if (this.hoverId) {
      const a = this.agents.agents.get(this.hoverId);
      const h = heroes.get(this.hoverId);
      if (a && h && a.mode !== 'gone') this.label(ctx, a.x, a.y - 28, h.name, RARITY_INFO[h.rarity].color);
    }

    if (this.portalFlash > 0) {
      ctx.fillStyle = `rgba(240,171,252,${this.portalFlash * 0.25})`;
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
    }
  }

  private drawAgent(ctx: CanvasRenderingContext2D, a: Agent, h: Hero) {
    let anim: Anim = 'idle';
    let frame = Math.floor(a.actT / 0.35);
    if (a.mode === 'walk' || a.mode === 'enter' || a.mode === 'held') {
      anim = 'walk';
      frame = Math.floor((a.mode === 'held' ? this.t : a.walkT) / 0.13);
    } else if (a.mode === 'rest' || (a.mode === 'work' && a.work === 'library')) anim = 'sit';
    else if (a.mode === 'work') {
      // golpe em três tempos; no Treino o frame 1 coincide com a batida no boneco (AgentSystem.hit)
      const beat = a.work === 'training' ? 0.32 : a.work === 'forge' ? 0.4 : 0.45;
      const k = (a.actT / beat) % 2;
      if (k < 0.5) [anim, frame] = ['attack', 1];
      else if (k < 1) [anim, frame] = ['attack', 2];
      else if (k > 1.6) [anim, frame] = ['attack', 0];
    }

    const held = a.mode === 'held';
    const blink = (a.actT + a.x * 0.1) % 4 < 0.12;
    const spr = heroSprite(h.appearance, h.heroClass, { size: 16, anim, frame, blink, gear: gearOf(h) });
    const lift = held ? 6 + Math.round(Math.sin(this.t * 14)) : 0;
    shadow(ctx, a.x, a.y, held ? 6 : 10);
    drawAura(ctx, h.rarity, a.x, a.y - lift, this.t);
    ctx.save();
    if (a.mode === 'enter') {
      const d = Math.hypot(a.x - PORTAL.x, a.y - (PORTAL.y + 4));
      ctx.globalAlpha = Math.min(1, d / 14);
    }
    ctx.translate(Math.round(a.x), Math.round(a.y - 15 - lift));
    if (a.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, -8, 0);
    ctx.restore();
    // marcador de raridade alta
    if (h.rarity >= 4 && !held) px(ctx, a.x, a.y - 18, 1, 1, RARITY_INFO[h.rarity].color);
  }

  private drawDefenseUnit(ctx: CanvasRenderingContext2D, u: DUnit, heroes: Map<string, Hero>) {
    const hero = u.heroId ? heroes.get(u.heroId) : undefined;
    const spr = hero
      ? heroSprite(hero.appearance, hero.heroClass, { size: 16, anim: u.attackT > 0 ? 'attack' : 'idle', frame: u.attackT > 0 ? attackFrame(u.attackT) : Math.floor(this.t * 3 + u.x), gray: u.down, gear: gearOf(hero) })
      : monsterSprite(u.kind!, chapterIndexOf(Math.max(1, this.defense!.opts.level)), u.hurtT > 0, u.attackT > 0 ? 'attack' : 'idle', Math.floor(this.t * 3 + u.x));
    if (u.down && u.side === 'enemy') return;
    shadow(ctx, u.x, u.y, hero ? 10 : 14);
    ctx.save();
    ctx.globalAlpha = u.down ? 0.5 : 1;
    ctx.translate(Math.round(u.x), Math.round(u.y - spr.height + 1));
    if ((u.side === 'enemy' ? -u.facing : u.facing) < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, Math.round(-spr.width / 2), 0);
    ctx.restore();
    if (!u.down) {
      const w = 10;
      px(ctx, u.x - w / 2, u.y - spr.height - 2, w, 1, '#3f1d1d');
      px(ctx, u.x - w / 2, u.y - spr.height - 2, Math.ceil(w * (u.hp / u.maxHp)), 1, u.side === 'hero' ? '#22c55e' : '#ef4444');
    } else if (u.side === 'hero') {
      ctx.font = '5px monospace';
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'center';
      ctx.fillText('KO', u.x, u.y - 14);
    }
  }

  private drawDefenseHud(ctx: CanvasRenderingContext2D) {
    const d = this.defense!;
    // portal vermelho
    ctx.fillStyle = `rgba(220,38,38,${0.15 + 0.1 * Math.sin(this.t * 6)})`;
    ctx.fillRect(PORTAL.x - 18, PORTAL.y - 26, 36, 40);
    for (const b of d.buildings) {
      const w = 26;
      px(ctx, b.x - w / 2 - 1, b.y - 25, w + 2, 4, '#0b0b12');
      px(ctx, b.x - w / 2, b.y - 24, w, 2, '#3f1d1d');
      px(ctx, b.x - w / 2, b.y - 24, Math.ceil(w * (b.hp / b.maxHp)), 2, b.hp / b.maxHp > 0.5 ? '#facc15' : '#ef4444');
    }
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      ctx.globalAlpha = 1 - f.t / 0.8;
      ctx.font = '6px monospace';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y - f.t * 16) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y - f.t * 16));
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(d.done ? (d.victory ? 'FENDA SELADA' : 'A HORDA PASSOU') : `DEFESA DO PORTAL · ONDA ${d.wave}/3`, ISLAND_W / 2, 12);
  }

  private label(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
    ctx.font = '6px monospace';
    const w = Math.ceil(ctx.measureText(text).width) + 6;
    const lx = Math.round(Math.max(2, Math.min(ISLAND_W - w - 2, x - w / 2)));
    px(ctx, lx, y - 6, w, 9, 'rgba(7,9,15,0.85)');
    px(ctx, lx, y + 2, w, 1, color);
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(text, lx + 3, y + 1);
  }

  buildingAt(x: number, y: number): BuildingId | null {
    for (const [id, b] of Object.entries(BUILDINGS) as [BuildingId, (typeof BUILDINGS)[BuildingId]][]) {
      if (id === 'forge' && !this.forgeOpen) continue;
      const pad = id === 'library' ? 0 : 4;
      const r = id === 'library' ? { ...b.rect, h: b.rect.h + 26 } : id === 'kitchen' ? { ...b.rect, y: b.rect.y - 14, h: b.rect.h + 14 } : b.rect;
      if (inRect(r, x, y, pad)) return id;
    }
    return null;
  }
}
