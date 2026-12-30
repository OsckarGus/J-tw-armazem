import type { BuildingId, GameState, Hero } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { gearOf, heroSprite, type Pose } from '../heroSprite';
import { Particles } from '../particles';
import { AgentSystem, type Agent } from './agents';
import { ANVIL, BUILDINGS, CAULDRON, DUMMIES, ISLAND_H, ISLAND_W, PORTAL, getIslandMap, inRect } from './layout';
import { forgeUnlocked } from '../../game/forge';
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
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone') continue;
      list.push({ y: a.mode === 'held' ? a.y + 20 : a.y, draw: () => this.drawAgent(ctx, a, h) });
    }
    list.sort((p, q) => p.y - q.y).forEach((d) => d.draw());

    this.particles.draw(ctx);

    // emotes por cima de tudo
    for (const a of this.agents.agents.values()) {
      if (a.mode === 'gone') continue;
      const lift = a.mode === 'held' ? 6 : 0;
      if (a.work === 'library' && a.mode === 'work') drawBook(ctx, a.x, a.y - 11 - lift, this.t + a.actT);
      else if (a.emote) drawEmote(ctx, a.x, a.y - 12 - lift, a.emote.kind, a.emote.t);
    }

    if (this.hoverId) {
      const a = this.agents.agents.get(this.hoverId);
      const h = heroes.get(this.hoverId);
      if (a && h && a.mode !== 'gone') this.label(ctx, a.x, a.y - 24, h.name, RARITY_INFO[h.rarity].color);
    }

    if (this.portalFlash > 0) {
      ctx.fillStyle = `rgba(240,171,252,${this.portalFlash * 0.25})`;
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
    }
  }

  private drawAgent(ctx: CanvasRenderingContext2D, a: Agent, h: Hero) {
    let pose: Pose = 'stand';
    let dy = 0;
    if (a.mode === 'walk' || a.mode === 'enter') pose = Math.floor(a.walkT / 0.16) % 2 ? 'walk' : 'stand';
    else if (a.mode === 'rest' || (a.mode === 'work' && a.work === 'library')) {
      pose = 'sit';
      dy = 1;
    } else if (a.mode === 'work' && a.work === 'training') pose = Math.floor(a.actT / 0.32) % 2 ? 'attack' : 'stand';
    else if (a.mode === 'work' && a.work === 'forge') pose = Math.floor(a.actT / 0.4) % 2 ? 'attack' : 'stand';
    else if (a.mode === 'work' && a.work === 'kitchen') {
      pose = Math.floor(a.actT / 0.45) % 2 ? 'attack' : 'stand';
    }

    const held = a.mode === 'held';
    const blink = (a.actT + a.x * 0.1) % 4 < 0.12;
    const spr = heroSprite(h.appearance, h.heroClass, { size: 12, pose, blink, gear: gearOf(h) });
    const lift = held ? 6 + Math.round(Math.sin(this.t * 14)) : 0;
    shadow(ctx, a.x, a.y, held ? 6 : 8);
    ctx.save();
    if (a.mode === 'enter') {
      const d = Math.hypot(a.x - PORTAL.x, a.y - (PORTAL.y + 4));
      ctx.globalAlpha = Math.min(1, d / 14);
    }
    ctx.translate(Math.round(a.x), Math.round(a.y - 11 + dy - lift));
    if (a.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, -6, 0);
    ctx.restore();
    // marcador de raridade alta
    if (h.rarity >= 4 && !held) px(ctx, a.x, a.y - 14 + dy, 1, 1, RARITY_INFO[h.rarity].color);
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
