import type { BuildingId, GameState, Hero } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { attackFrame, drawWeaponQuality, gearOf, heroSprite, type Anim } from '../heroSprite';
import { drawAura } from '../aura';
import { Particles } from '../particles';
import { AgentSystem, type Agent } from './agents';
import { ANVIL, BONFIRE, BUILDINGS, CAULDRON, DUMMIES, ISLAND_H, ISLAND_W, PORTAL, RIVER, HILL, Ground, getIslandMap, groundAt, inRect, type Point } from './layout';
import { forgeUnlocked } from '../../game/forge';
import { DEFENSE_MAP, type DefenseEngine, type DUnit } from '../../game/invasion/defense';
import { monsterSprite } from '../monsterSprite';
import { chapterIndexOf } from '../../game/towerLore';
import { WaterLayer, getTerrainCanvas } from './terrain';
import { drawBonfire, drawBook, drawEmote, drawForge, drawKitchen, drawLibrary, drawPortal, drawTraining, drawTree, px, setSun, shadow } from './props';

import { LightLayer } from '../lighting';
import { clockHour, dayPhase, drawBlessing, drawHand, drawLamp, drawRainbow, drawWaterfall, nightLevel } from './nature';
import { bankDistance, drawReflections, REFLECT_DIST, type Mirror } from './reflections';
import { WeatherFx, weatherFor, type Weather } from '../weather';
import { dayKey } from '../../game/missions';
import { rgba } from '../palette';
import type { PowerId } from '../../types';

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
  /** Ponteiro em coordenadas da ilha (null = fora do canvas ou toque solto). */
  pointer: { x: number; y: number; down: boolean } | null = null;
  tool: 'mao' | PowerId = 'mao';
  /** Hora do dia (0 a 24). */
  hour = clockHour;
  /** Clima do dia (trocável na demonstração e nos testes visuais). */
  weather: Weather = weatherFor(dayKey());
  private fx = new WeatherFx();
  private weatherT = 0;
  private lights = new LightLayer(ISLAND_W, ISLAND_H);
  /** Árvores e lampiões perto do rio: não se movem, então a lista é feita uma vez. */
  private banks: (Mirror & { lamp: boolean })[] | null = null;
  /** Contorno aceso do prédio que acabou de receber alguém. */
  private accepted: { id: BuildingId; t: number } | null = null;
  private blessings: { heroId: string; t: number }[] = [];
  private rainT = Infinity;
  private balloon: { x: number; y: number; text: string; t: number } | null = null;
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
      settled: (a) => this.particles.emit(a.x, a.y - 8, 14, ['#fde68a', '#ffffff', '#67e8f9'], { speed: 35, life: 0.5 }),
      marchDone: hooks.onMarchDone,
    });
    getIslandMap();
  }

  /** Porta desenhada de cada prédio (onde o herói solto entra). */
  private doorOf(b: BuildingId): Point {
    const { rect, door } = BUILDINGS[b];
    if (b === 'library' || b === 'kitchen') return { x: rect.x + rect.w / 2, y: rect.y + rect.h };
    return b === 'forge' ? { x: rect.x + 10, y: rect.y + rect.h } : door;
  }

  /** Prédio aceitou o herói solto pela Mão. */
  accept(heroId: string, b: BuildingId) {
    const d = this.doorOf(b);
    this.accepted = { id: b, t: 0 };
    this.agents.dropInside(heroId, d);
    this.particles.emit(d.x, d.y - 8, 18, ['#fde68a', '#ffffff', '#67e8f9'], { speed: 40, life: 0.6 });
  }

  /** Balão de aviso (recusas). */
  say(x: number, y: number, text: string) {
    this.balloon = { x, y, text, t: 0 };
  }

  bless(heroId: string) {
    this.blessings.push({ heroId, t: 0 });
  }

  rain() {
    this.rainT = 0;
  }

  update(dt: number, state: GameState) {
    this.t += dt;
    this.particles.density = state.settings.graphics === 'alto' ? 1 : 0.5;
    this.rainT += dt;
    // virou o dia com a ilha aberta: o clima acompanha
    if ((this.weatherT += dt) > 60) {
      this.weatherT = 0;
      this.weather = weatherFor(dayKey());
    }
    this.fx.low = state.settings.graphics !== 'alto';
    this.fx.update(dt, this.weather, nightLevel(this.hour()));
    for (const b of this.blessings) b.t += dt;
    this.blessings = this.blessings.filter((b) => b.t < 1.4);
    if (this.accepted && (this.accepted.t += dt) > 0.8) this.accepted = null;
    if (this.balloon && (this.balloon.t += dt) > 1.8) this.balloon = null;
    this.water.update(dt, this.t);
    this.forgeOpen = forgeUnlocked(state);
    this.agents.sync(state);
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
    const night = nightLevel(this.hour());
    const lit = night > 0.25;
    const sky = dayPhase(this.hour());
    setSun(0);
    if (state.settings.graphics === 'alto') drawReflections(ctx, this.mirrors(state, lit), this.t);
    setSun(sky.sun);
    drawWaterfall(ctx, this.t);

    drawTraining(ctx, lv.training, this.t, this.dummyHits);

    // Objetos ordenados por Y (profundidade)
    type D = { y: number; draw: () => void };
    const list: D[] = [];
    const m = getIslandMap();
    for (const tr of m.trees) list.push({ y: tr.y, draw: () => drawTree(ctx, tr.x, tr.y, tr.kind, this.t) });
    list.push({ y: BUILDINGS.library.rect.y + 36, draw: () => drawLibrary(ctx, lv.library, this.t, busy('library'), lit) });
    list.push({ y: BUILDINGS.kitchen.rect.y + 26, draw: () => drawKitchen(ctx, lv.kitchen, this.t, busy('kitchen'), lit) });
    list.push({ y: BUILDINGS.forge.rect.y + BUILDINGS.forge.rect.h, draw: () => drawForge(ctx, this.forgeOpen, this.t, busy('forge')) });
    for (const l of m.lamps) list.push({ y: l.y, draw: () => drawLamp(ctx, l.x, l.y, lit, this.t) });
    list.push({ y: BONFIRE.y + 1, draw: () => drawBonfire(ctx, this.t) });
    list.push({ y: PORTAL.y + 12, draw: () => drawPortal(ctx, this.t, state.tower.unlocked, !!state.expedition || this.portalFlash > 0) });

    const heroes = new Map(state.heroes.map((h) => [h.id, h]));
    if (this.defense) for (const u of this.defense.units) list.push({ y: u.y, draw: () => this.drawDefenseUnit(ctx, u, heroes) });
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone' || a.mode === 'door' || this.defense) continue;
      list.push({ y: a.mode === 'held' ? ISLAND_H : a.y, draw: () => this.drawAgent(ctx, a, h) });
    }
    list.sort((p, q) => p.y - q.y).forEach((d) => d.draw());

    if (this.dropTarget) this.outline(ctx, this.dropTarget, state.invasion.damaged[this.dropTarget] ? '#f87171' : '#22d3ee', 0.65 + 0.35 * Math.sin(this.t * 8));
    if (this.accepted) this.outline(ctx, this.accepted.id, '#fde047', 1 - this.accepted.t / 0.8);

    // escombros nos prédios danificados
    for (const b of Object.keys(state.invasion.damaged) as BuildingId[]) {
      const r = BUILDINGS[b].rect;
      ctx.fillStyle = 'rgba(28,25,23,0.45)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      for (let i = 0; i < 6; i++) px(ctx, r.x + 3 + ((i * 13) % (r.w - 6)), r.y + r.h - 4 - ((i * 7) % 8), 4, 3, i % 2 ? '#57534e' : '#78716c');
    }

    this.particles.draw(ctx);
    if (sky.tintAlpha > 0.005) {
      ctx.fillStyle = rgba(sky.tint, sky.tintAlpha);
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
    }
    if (night > 0) this.drawNight(ctx, state, night, busy);
    this.fx.draw(ctx, ISLAND_W, ISLAND_H);
    for (const b of this.blessings) {
      const a = this.agents.agents.get(b.heroId);
      if (a) drawBlessing(ctx, a.x, a.y, b.t / 1.4, this.t);
    }
    if (this.rainT < 6) this.drawRain(ctx, state.settings.graphics === 'alto' ? 280 : 110);

    // daqui em diante são textos e avisos: a noite não escurece
    for (const b of Object.keys(state.invasion.damaged) as BuildingId[]) {
      const r = BUILDINGS[b].rect;
      const repairing = state.invasion.damaged[b]?.repairEndsAt;
      ctx.font = '6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = repairing ? '#fde68a' : '#f87171';
      ctx.fillText(repairing ? 'REPARANDO' : 'DANIFICADO', r.x + r.w / 2, r.y - 2);
    }
    if (this.defense) this.drawDefenseHud(ctx);

    // emotes por cima de tudo
    for (const a of this.agents.agents.values()) {
      if (this.defense) break;
      if (a.mode === 'gone' || a.mode === 'door') continue;
      const lift = a.mode === 'held' ? 6 : 0;
      if (a.work === 'library' && a.mode === 'work') drawBook(ctx, a.x, a.y - 15 - lift, this.t + a.actT);
      else if (a.emote) drawEmote(ctx, a.x, a.y - 16 - lift, a.emote.kind, a.emote.t);
    }

    if (this.hoverId) {
      const a = this.agents.agents.get(this.hoverId);
      const h = heroes.get(this.hoverId);
      if (a && h && a.mode !== 'gone' && a.mode !== 'door') this.label(ctx, a.x, a.y - 28, h.name, RARITY_INFO[h.rarity].color);
    }

    if (this.portalFlash > 0) {
      ctx.fillStyle = `rgba(240,171,252,${this.portalFlash * 0.25})`;
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
    }
    if (this.balloon) this.label(ctx, this.balloon.x, this.balloon.y - 4, this.balloon.text, '#f87171');
    if (this.pointer && !this.defense) {
      const shut = !!this.heldId || (this.pointer.down && this.tool === 'mao');
      drawHand(ctx, this.pointer.x, this.heldId ? this.pointer.y - 18 : this.pointer.y, shut, this.tool, this.t);
    }
  }

  /** Sprites que podem aparecer no rio: árvores, lampiões e heróis perto da margem. */
  private mirrors(state: GameState, lit: boolean): Mirror[] {
    if (!this.banks) {
      const m = getIslandMap();
      const bake = (draw: (c: CanvasRenderingContext2D) => void) => {
        const sprite = document.createElement('canvas');
        sprite.width = 20;
        sprite.height = 28;
        draw(sprite.getContext('2d')!);
        return sprite;
      };
      const near = (p: Point) => bankDistance(p.x, p.y) <= REFLECT_DIST;
      this.banks = [
        ...m.trees.filter(near).map((tr) => ({ x: tr.x, y: tr.y, foot: 26, lamp: false, sprite: bake((c) => drawTree(c, 10, 25, tr.kind, 0)) })),
        ...m.lamps.filter(near).flatMap((l) => [true, false].map((on) => ({ x: l.x, y: l.y, foot: 26, lamp: on, sprite: bake((c) => drawLamp(c, 10, 25, on, 0)) }))),
      ];
    }
    const lamps = new Set(getIslandMap().lamps.map((l) => `${l.x},${l.y}`));
    const list: Mirror[] = this.banks.filter((b) => b.lamp === lit || !lamps.has(`${b.x},${b.y}`));
    if (this.defense) return list;
    const heroes = new Map(state.heroes.map((h) => [h.id, h]));
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone' || a.mode === 'door' || a.mode === 'held' || bankDistance(a.x, a.y) > REFLECT_DIST) continue;
      const walk = a.mode === 'walk';
      const sprite = heroSprite(h.appearance, h.heroClass, { size: 16, anim: walk ? 'walk' : 'idle', frame: Math.floor(walk ? a.walkT / 0.13 : a.actT / 0.35), gear: gearOf(h) });
      list.push({ x: a.x, y: a.y, foot: 16, sprite, flip: a.facing < 0 });
    }
    return list;
  }

  /** Noite: escurece a ilha e acende lampiões, janelas, fogueira, portal e fornalha. */
  private drawNight(ctx: CanvasRenderingContext2D, state: GameState, night: number, busy: (b: BuildingId) => boolean) {
    if (state.settings.graphics !== 'alto') {
      ctx.fillStyle = `rgba(10,14,46,${night * 0.38})`;
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
      return;
    }
    const L = this.lights;
    const add = (x: number, y: number, r: number, color: string, intensity: number, flicker = 0) => L.add({ x, y, r, color, intensity: intensity * night, flicker }, this.t);
    L.begin('#0a0e2e', night * 0.56);
    add(BONFIRE.x, BONFIRE.y - 3, 74, '#f97316', 1, 0.07);
    add(PORTAL.x, PORTAL.y - 3, 46, '#a855f7', 0.85);
    // colunas de luz com poeira: fogueira para cima, lampiões para baixo
    L.addCone(BONFIRE.x, BONFIRE.y - 2, -Math.PI / 2, 0.55, 78, '#fb923c', 0.5 * night, this.t);
    for (const l of getIslandMap().lamps) {
      add(l.x, l.y - 13, 30, '#fbbf24', 0.75, 0.04);
      L.addCone(l.x + 0.5, l.y - 14, Math.PI / 2, 1.25, 26, '#fbbf24', 0.85 * night, this.t);
    }
    const lib = BUILDINGS.library.rect;
    for (const wx of [lib.x + 8, lib.x + lib.w - 8]) add(wx, lib.y + 22, 20, '#fcd34d', 0.85);
    const kit = BUILDINGS.kitchen.rect;
    for (const wx of [kit.x + 8, kit.x + kit.w - 8]) add(wx, kit.y + 19, 16, '#fcd34d', 0.8);
    const forge = BUILDINGS.forge.rect;
    if (this.forgeOpen) add(forge.x + forge.w - 10, forge.y + 17, busy('forge') ? 38 : 22, '#f97316', busy('forge') ? 1 : 0.7, 0.1);
    add(RIVER[0].x, HILL.y + HILL.h - 8, 24, '#7dd3fc', 0.35);
    // os heróis nunca somem no escuro
    for (const a of this.agents.agents.values()) if (a.mode !== 'gone' && a.mode !== 'door' && !this.defense) add(a.x, a.y - 8, 15, '#000000', 0.55);
    if (this.defense) for (const u of this.defense.units) if (!u.down) add(u.x, u.y - 8, 18, u.side === 'enemy' ? '#7f1d1d' : '#000000', 0.7);
    if (this.pointer) add(this.pointer.x, this.pointer.y, 30, '#fde68a', 0.5);
    L.composite(ctx);
  }

  /** Chuva Revigorante: 4 s de gotas e um arco-íris rápido. */
  private drawRain(ctx: CanvasRenderingContext2D, n: number) {
    const t = this.rainT;
    const k = Math.min(1, t * 3) * Math.min(1, Math.max(0, 4 - t) * 2);
    if (k > 0) {
      ctx.fillStyle = `rgba(56,130,200,${0.12 * k})`;
      ctx.fillRect(0, 0, ISLAND_W, ISLAND_H);
      for (let i = 0; i < n * k; i++) {
        const cycle = t * 1.9 + i * 0.137;
        const f = cycle % 1;
        const gx = (i * 97 + Math.floor(cycle) * 53) % ISLAND_W;
        const gy = 20 + ((i * 61 + Math.floor(cycle) * 131) % (ISLAND_H - 20));
        if (f < 0.8) px(ctx, gx + (0.8 - f) * 12, gy - (0.8 - f) * 90, 1, 5, 'rgba(186,230,253,0.85)');
        else px(ctx, gx - 1, gy, 3, 1, 'rgba(224,242,254,0.8)');
      }
    }
    drawRainbow(ctx, Math.min(1, Math.max(0, t - 2.4)) * Math.min(1, Math.max(0, 6 - t)));
  }

  private outline(ctx: CanvasRenderingContext2D, b: BuildingId, color: string, a: number) {
    const r = this.hitRect(b);
    ctx.globalAlpha = Math.max(0, a);
    for (const [d, al] of [[3, 0.35], [2, 1]]) {
      ctx.globalAlpha = Math.max(0, a * al);
      px(ctx, r.x - d, r.y - d, r.w + d * 2, 1, color);
      px(ctx, r.x - d, r.y + r.h + d - 1, r.w + d * 2, 1, color);
      px(ctx, r.x - d, r.y - d, 1, r.h + d * 2, color);
      px(ctx, r.x + r.w + d - 1, r.y - d, 1, r.h + d * 2, color);
    }
    ctx.globalAlpha = Math.max(0, a * 0.14);
    px(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, color);
    ctx.globalAlpha = 1;
  }

  private drawAgent(ctx: CanvasRenderingContext2D, a: Agent, h: Hero) {
    let anim: Anim = 'idle';
    let frame = Math.floor(a.actT / 0.35);
    if (a.mode === 'walk' || a.mode === 'enter' || a.mode === 'held') {
      anim = 'walk';
      frame = Math.floor((a.mode === 'held' ? this.t * 0.7 : a.walkT) / 0.13);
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
    const lift = held ? 6 : 0;
    shadow(ctx, a.x, a.y, held ? 6 : 10);
    drawAura(ctx, h.rarity, a.x, a.y - lift, this.t);
    ctx.save();
    if (a.mode === 'enter') {
      const d = Math.hypot(a.x - PORTAL.x, a.y - (PORTAL.y + 4));
      ctx.globalAlpha = Math.min(1, d / 14);
    }
    ctx.translate(Math.round(a.x), Math.round(a.y - 15 - lift));
    // pendurado pela gola: balança em torno do topo
    if (held) ctx.rotate(Math.sin(this.t * 5) * 0.22);
    if (a.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, -8, 0);
    drawWeaponQuality(ctx, spr, h.equipment.weapon.quality, -8, 0, this.t + a.slot);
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
    // a horda corre em linha reta: dentro do rio, a água cobre as pernas
    const wading = groundAt(u.x, u.y) === Ground.River;
    ctx.translate(Math.round(u.x), Math.round(u.y - spr.height + 1));
    if ((u.side === 'enemy' ? -u.facing : u.facing) < 0) ctx.scale(-1, 1);
    const h = spr.height - (wading ? 4 : 0);
    ctx.drawImage(spr, 0, 0, spr.width, h, Math.round(-spr.width / 2), wading ? 3 : 0, spr.width, h);
    if (hero && !u.down) drawWeaponQuality(ctx, spr, hero.equipment.weapon.quality, -8, wading ? 3 : 0, this.t);
    ctx.restore();
    if (wading) px(ctx, u.x - 6 - (Math.sin(this.t * 8) > 0 ? 1 : 0), u.y, 13, 1, '#dbeefe');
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

  /** Área clicável do prédio (inclui telhado da Cozinha e tapete da Biblioteca). */
  private hitRect(id: BuildingId) {
    const r = BUILDINGS[id].rect;
    return id === 'library' ? { ...r, h: r.h + 26 } : id === 'kitchen' ? { ...r, y: r.y - 14, h: r.h + 14 } : r;
  }

  buildingAt(x: number, y: number): BuildingId | null {
    for (const id of Object.keys(BUILDINGS) as BuildingId[]) {
      if (id === 'forge' && !this.forgeOpen) continue;
      if (inRect(this.hitRect(id), x, y, id === 'library' ? 0 : 4)) return id;
    }
    return null;
  }
}
