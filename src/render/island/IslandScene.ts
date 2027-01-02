import { QUALITY } from '../hd2d/quality';
import type { BuildingId, GameState, Hero, PowerId } from '../../types';
import { RARITY_INFO } from '../../data/heroData';
import { FOOT, HEROIC_SCALE, drawWeaponQuality, gearOf, heroSprite, type Anim } from '../heroSprite';
import { drawAura } from '../aura';
import { Particles } from '../particles';
import { AgentSystem, type Agent } from './agents';
import { buildingLevel } from '../../game/simulation';
import { ALEMBICS } from '../../game/islandMap';
import { ANVIL, BOAT, BONFIRE, BRIDGES, BUILDINGS, CAULDRON, DOCK, DUMMIES, HILL, MONUMENT_SLOTS, PLAZA, PORTAL, RIVER, SECTORS, getIslandMap, type Point } from './layout';
import { forgeUnlocked } from '../../game/forge';
import { WaterLayer } from './terrain';
import { drawBook, drawEmote, levelPips, px } from './props';
import { LightLayer } from '../lighting';
import { clockHour, dayPhase, drawBlessing, drawHand, drawRainbow, nightLevel } from './nature';
import { bankDistance, drawReflections, REFLECT_DIST, type Mirror } from './reflections';
import { WeatherFx, weatherFor, type Weather } from '../weather';
import { dayKey } from '../../game/missions';
import { rgba } from '../palette';
import { ISO_CANVAS, boxDepth, depthAmong, isoDepth, worldToIso } from '../iso/projection';
import { VOLUMES, heightAt, wallHop, wallPieces } from '../iso/isoGrid';
import { drawWaterfall, getIsoTerrain, railSprite } from '../iso/isoTerrain';
import { LAMP_H, drawLamp, drawTree, lampSprite, treeSprite } from '../iso/isoNature';
import { boxShadow, isoShadow, setSun } from '../iso/shadow';
import { PORTAL_BASE, PORTAL_H, drawAlembic, drawAnvil, drawBonfire, drawCauldron, drawDummy, drawFlag, drawPortal, drawWall, inHull, rack, target, trainingFloor, volumeHull } from '../iso/isoBuildings';
import { RES, blit } from '../iso/pix';
import { buildingArt, stageOf } from '../iso/architecture';
import { MONUMENT_H, drawBoat, drawDock, drawMonument, drawPlazaFloor } from '../iso/isoPlaza';
import { drawFairy, fairyPos } from '../iso/fairy';
import { monumentSlots } from '../../game/lobby';
import { boatIsIn } from '../../game/merchant';

const { w: W, h: H } = ISO_CANVAS;
/** Pontos da ilha que abrem um diálogo ao toque (V7.0). */
export type IslandSpot = 'fada' | 'barco' | 'praca';
type Volume = keyof typeof VOLUMES;
/** Bases que escondem quem passa atrás. */
const clampGate = (v: number) => Math.max(0, Math.min(1, v));
const SOLIDS = [...Object.values(VOLUMES), PORTAL_BASE];

/** Objeto na fila de desenho; `d` é a profundidade isométrica. */
interface Item {
  d: number;
  draw: () => void;
}

export interface SceneHooks {
  onMarchDone: () => void;
}

/**
 * Orquestra a ilha: terreno, mar, prédios, agentes e efeitos. Os agentes vivem em coordenadas de mundo;
 * tudo que vai para a tela (ponteiro, balões, partículas, luzes) já passa por `worldToIso`.
 */
export class IslandScene {
  readonly agents: AgentSystem;
  private water = new WaterLayer();
  private particles = new Particles();
  private dummyHits = DUMMIES.map(() => 0);
  private portalFlash = 0;
  /** 0 a 1: o Portal vai ficando vermelho durante a marcha. */
  private redGate = 0;
  t = 0;
  hoverId: string | null = null;
  dropTarget: BuildingId | null = null;
  /** Ponto do mundo sob o herói erguido pela Mão. */
  heldPos: { x: number; y: number } | null = null;
  heldId: string | null = null;
  /** Forja só aceita heróis depois do Andar 5. */
  forgeOpen = false;
  /** Ponteiro em coordenadas da tela isométrica (null = fora do canvas ou toque solto). */
  pointer: { x: number; y: number; down: boolean } | null = null;
  tool: 'mao' | PowerId = 'mao';
  /** Hora do dia (0 a 24). */
  hour = clockHour;
  /** Clima do dia (trocável na demonstração e nos testes visuais). */
  weather: Weather = weatherFor(dayKey());
  private fx = new WeatherFx();
  private weatherT = 0;
  private lights = new LightLayer(W, H);
  /** Árvores e lampiões perto do rio: não se movem, então a lista é feita uma vez. */
  private banks: (Mirror & { lamp: boolean })[] | null = null;
  /** Árvores, lampiões, cercas e corrimãos: não se movem, então a fila deles é feita uma vez. */
  private fixed: Item[] | null = null;
  /** Altura suavizada de cada agente: subir um degrau não é um salto seco. */
  private heights = new Map<string, number>();
  private lit = false;
  private base: HTMLCanvasElement | null = null;
  private baseKey = '';
  private levels: GameState['island']['buildings'] = { training: 1, library: 1, kitchen: 1, forge: 1 };
  private slots = 1;
  /** Contorno aceso do prédio que acabou de receber alguém. */
  private accepted: { id: BuildingId; t: number } | null = null;
  private blessings: { heroId: string; t: number }[] = [];
  private rainT = Infinity;
  /** Barco Mercador no cais hoje. */
  private boat = boatIsIn(dayKey());
  /** Último duelo já mostrado (os antigos não se repetem ao abrir a aba). */
  private duelAt: number | null = null;
  private balloon: { x: number; y: number; text: string; t: number } | null = null;

  constructor(hooks: SceneHooks) {
    this.agents = new AgentSystem({
      hit: (slot) => {
        const i = slot % DUMMIES.length;
        this.dummyHits[i] = 0.25;
        const d = DUMMIES[i];
        const p = this.at(d.x, d.y, 9);
        this.particles.emit(p.x, p.y, 3, ['#fde68a', '#ffffff', '#d4a64a'], { speed: 30, life: 0.3, angle: Math.PI, spread: 1.5 });
      },
      clash: (x, y) => {
        const p = this.at(x, y, 10);
        this.particles.emit(p.x, p.y, 6, ['#ffffff', '#fde68a', '#f97316'], { speed: 45, life: 0.3 });
      },
      entered: () => {
        this.portalFlash = 1;
        const p = this.at(PORTAL.x, PORTAL.y, 17);
        this.particles.emit(p.x, p.y, 26, ['#f0abfc', '#a855f7', '#ffffff'], { speed: 50, life: 0.7 });
      },
      settled: (a) => {
        const p = this.at(a.x, a.y, 10);
        this.particles.emit(p.x, p.y, 14, ['#fde68a', '#ffffff', '#67e8f9'], { speed: 35, life: 0.5 });
      },
      marchDone: hooks.onMarchDone,
    });
    getIslandMap();
  }

  /** Ponto do mundo na tela, `up` px acima do chão. */
  private at(x: number, y: number, up = 0) {
    const p = worldToIso(x, y, heightAt(x, y));
    return { x: p.sx, y: p.sy - up };
  }

  /** Pé do agente na tela, com o pulinho sobre as muretas. */
  private feet(a: Agent) {
    const p = worldToIso(a.x, a.y, this.heights.get(a.id) ?? heightAt(a.x, a.y));
    const hop = a.mode === 'walk' ? wallHop(a.x, a.y) : 0;
    return { x: p.sx, y: p.sy, hop: a.mode === 'held' ? 8 : hop };
  }

  /** Porta desenhada de cada prédio (onde o herói solto entra). */
  private doorOf(b: BuildingId): Point {
    const { rect, door } = BUILDINGS[b];
    if (b === 'library') return { x: rect.x + 19, y: rect.y + rect.h + 1 };
    return b === 'forge' ? { x: rect.x + 9, y: rect.y + rect.h + 1 } : door;
  }

  /** Prédio aceitou o herói solto pela Mão. */
  accept(heroId: string, b: BuildingId) {
    const d = this.doorOf(b);
    this.accepted = { id: b, t: 0 };
    this.agents.dropInside(heroId, d);
    const p = this.at(d.x, d.y, 10);
    this.particles.emit(p.x, p.y, 18, ['#fde68a', '#ffffff', '#67e8f9'], { speed: 40, life: 0.6 });
  }

  /** Balão de aviso (recusas), em coordenadas da tela isométrica. */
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
    this.particles.density = QUALITY[state.settings.graphics].particles;
    this.rainT += dt;
    // virou o dia com a ilha aberta: o clima acompanha
    if ((this.weatherT += dt) > 60) {
      this.weatherT = 0;
      this.weather = weatherFor(dayKey());
      this.boat = boatIsIn(dayKey());
    }
    this.fx.low = state.settings.graphics === 'baixo';
    this.fx.update(dt, this.weather, nightLevel(this.hour()));
    for (const b of this.blessings) b.t += dt;
    this.blessings = this.blessings.filter((b) => b.t < 1.4);
    if (this.accepted && (this.accepted.t += dt) > 0.8) this.accepted = null;
    if (this.balloon && (this.balloon.t += dt) > 1.8) this.balloon = null;
    this.water.update(dt, this.t);
    this.forgeOpen = forgeUnlocked(state);
    this.levels = state.island.buildings;
    this.slots = monumentSlots(state);
    this.agents.sync(state);
    const bout = state.lobby.duelsToday.last;
    if (bout && bout.at !== this.duelAt && (this.duelAt !== null || Date.now() - bout.at < 3000)) this.agents.duel(bout.a, bout.b, bout.winner);
    this.duelAt = bout?.at ?? 0;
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
    this.redGate = clampGate(this.redGate + (state.expedition?.redPortal ? dt * 0.5 : -dt * 2));

    const working = (b: BuildingId) => [...this.agents.agents.values()].some((a) => a.work === b && a.mode === 'work');
    if (working('kitchen') && Math.random() < dt * 8) {
      const p = this.at(CAULDRON.x, CAULDRON.y, 11);
      this.particles.emit(p.x + (Math.random() - 0.5) * 5, p.y, 1, ['#e5e7eb', '#d1d5db', '#9ca3af'], { speed: 10, life: 1.6, angle: -Math.PI / 2, spread: 0.6, size: 2 });
    }
    if (working('forge') && Math.random() < dt * 5) {
      const p = this.at(ANVIL.x, ANVIL.y, 8);
      this.particles.emit(p.x, p.y, 4, ['#fde047', '#f97316', '#ffffff'], { speed: 45, life: 0.35, angle: -Math.PI / 2, spread: 2.2, gravity: 120 });
    }
    // fumaça das chaminés
    const smoke = (id: Volume, colors = ['#78716c', '#a8a29e', '#d6d3d1']) => {
      const c = buildingArt(id, buildingLevel(state, id), this.lit, this.forgeOpen).chimney;
      if (!c || Math.random() > dt * 4) return;
      const r = VOLUMES[id];
      const p = this.at(r.x + c.x, r.y + c.y, c.z);
      this.particles.emit(p.x, p.y, 1, colors, { speed: 9, life: 1.9, angle: -Math.PI / 2 + 0.2, spread: 0.5, size: 2 });
    };
    if (working('forge')) smoke('forge');
    if (working('kitchen')) smoke('kitchen');
    if (working('alchemy')) {
      smoke('alchemy', ['#7c3aed', '#a78bfa', '#d8b4fe']);
      if (Math.random() < dt * 6) {
        const i = Math.random() < 0.5 ? 0 : 1;
        const p = this.at(ALEMBICS[i].x, ALEMBICS[i].y, 11);
        this.particles.emit(p.x, p.y, 1, i ? ['#e879f9', '#f5d0fe'] : ['#a3e635', '#d9f99d'], { speed: 12, life: 1.1, angle: -Math.PI / 2, spread: 0.7 });
      }
    }
    if (working('carpentry') && Math.random() < dt * 5) {
      const r = BUILDINGS.carpentry.rect;
      const p = this.at(r.x + r.w - 6, r.y + r.h + 5, 7);
      this.particles.emit(p.x, p.y, 2, ['#f0d0a0', '#dcb88a', '#c89058'], { speed: 22, life: 0.6, angle: -Math.PI / 2, spread: 2, gravity: 70 });
    }
    if (working('library') && Math.random() < dt * 3) {
      const r = BUILDINGS.library.rect;
      const p = this.at(r.x + 4 + Math.random() * (r.w - 8), r.y + 54);
      this.particles.emit(p.x, p.y, 1, ['#c4b5fd', '#a78bfa'], { speed: 8, life: 1.2, angle: -Math.PI / 2, spread: 0.4 });
    }
    for (const a of this.agents.agents.values()) {
      const z = heightAt(a.x, a.y);
      const cur = this.heights.get(a.id) ?? z;
      this.heights.set(a.id, Math.abs(z - cur) < 0.02 ? z : cur + (z - cur) * Math.min(1, dt * 12));
    }
    this.particles.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, state: GameState) {
    const rich = state.settings.graphics !== 'baixo';
    const lv = state.island.buildings;
    const busy = (b: BuildingId) => state.heroes.some((h) => h.alive && h.task?.building === b);
    const night = nightLevel(this.hour());
    const lit = (this.lit = night > 0.25);
    const sky = dayPhase(this.hour());
    const portalOn = !!state.expedition || this.portalFlash > 0;
    setSun(sky.sun, rich);

    ctx.imageSmoothingEnabled = false;
    this.lay(ctx);
    ctx.drawImage(this.ground(state.settings.graphics), 0, 0, W, H);
    if (rich) drawReflections(ctx, this.mirrors(state, lit), this.t);
    drawWaterfall(ctx, this.t);

    // rente ao chão: piso do Treino, tapete da Biblioteca e sombras dos prédios
    const field = BUILDINGS.training.rect;
    const corner = this.at(field.x, field.y);
    blit(ctx, trainingFloor(lv.training), corner.x, corner.y);
    this.rug(ctx);
    drawPlazaFloor(ctx);
    drawDock(ctx);
    const arts = (Object.keys(VOLUMES) as Volume[]).map((id) => ({ id, art: buildingArt(id, buildingLevel(state, id), lit || busy(id), this.forgeOpen) }));
    for (const { id, art } of arts) boxShadow(ctx, VOLUMES[id], 1, art.height);

    const list: Item[] = [...this.statics(ctx)];
    for (const { id, art } of arts) {
      const r = VOLUMES[id];
      list.push({
        d: boxDepth(r),
        draw: () => {
          const o = this.at(r.x, r.y);
          // estandartes ficam presos atrás da cumeeira
          for (const f of art.flags) {
            const p = this.at(r.x + f.x, r.y + f.y, f.z);
            drawFlag(ctx, p.x, p.y, f.color, this.t);
          }
          blit(ctx, art.sprite, o.x, o.y);
          const front = this.at(r.x + r.w, r.y + r.h);
          if (buildingLevel(state, id) && (id !== 'forge' || this.forgeOpen)) levelPips(ctx, front.x, front.y + 3, buildingLevel(state, id));
        },
      });
    }
    this.yard(ctx, list, lv.training);
    list.push({ d: isoDepth(CAULDRON.x, CAULDRON.y), draw: () => drawCauldron(ctx, this.t, busy('kitchen')) });
    list.push({ d: isoDepth(ANVIL.x, ANVIL.y), draw: () => drawAnvil(ctx, this.forgeOpen) });
    ALEMBICS.forEach((o, i) => list.push({ d: isoDepth(o.x, o.y), draw: () => drawAlembic(ctx, o, i, this.t, busy('alchemy')) }));
    list.push({ d: isoDepth(BONFIRE.x, BONFIRE.y), draw: () => drawBonfire(ctx, this.t) });
    list.push({ d: boxDepth(PORTAL_BASE), draw: () => drawPortal(ctx, this.t, portalOn, this.redGate) });

    for (let i = 0; i < monumentSlots(state); i++) {
      const o = MONUMENT_SLOTS[i];
      list.push({ d: isoDepth(o.x, o.y), draw: () => drawMonument(ctx, i, state.lobby.monuments[i] ?? null, this.t) });
    }
    if (this.boat) list.push({ d: isoDepth(BOAT.x, BOAT.y), draw: () => drawBoat(ctx, this.t) });

    const heroes = new Map(state.heroes.map((h) => [h.id, h]));
    const seen: { a: Agent; h: Hero }[] = [];
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone' || a.mode === 'door') continue;
      seen.push({ a, h });
      list.push({ d: a.mode === 'held' ? Infinity : depthAmong(a.x, a.y, SOLIDS), draw: () => this.drawAgent(ctx, a, h) });
    }
    list.sort((p, q) => p.d - q.d).forEach((d) => d.draw());
    // quem passa atrás de um prédio continua visível, meio apagado
    for (const { a, h } of seen) {
      if (a.mode === 'held') continue;
      const f = this.feet(a);
      const behind = arts.some(({ id, art }) => depthAmong(a.x, a.y, [VOLUMES[id]]) < boxDepth(VOLUMES[id]) && inHull(volumeHull(id, art.height), f.x, f.y - 8));
      if (!behind) continue;
      ctx.globalAlpha = 0.38;
      this.drawAgent(ctx, a, h, true);
      ctx.globalAlpha = 1;
    }

    if (this.dropTarget) this.outline(ctx, this.dropTarget, state, '#22d3ee', 0.65 + 0.35 * Math.sin(this.t * 8));
    if (this.accepted) this.outline(ctx, this.accepted.id, state, '#fde047', 1 - this.accepted.t / 0.8);

    this.particles.draw(ctx);
    if (sky.tintAlpha > 0.005) {
      ctx.fillStyle = rgba(sky.tint, sky.tintAlpha);
      ctx.fillRect(0, 0, W, H);
    }
    if (night > 0) this.drawNight(ctx, state, night, busy);
    this.fx.draw(ctx, W, H);
    for (const b of this.blessings) {
      const a = this.agents.agents.get(b.heroId);
      if (!a) continue;
      const f = this.feet(a);
      drawBlessing(ctx, f.x, f.y, b.t / 1.4, this.t);
    }
    if (this.rainT < 6) this.drawRain(ctx, rich ? 280 : 110);

    drawFairy(ctx, this.t, rich);

    // daqui em diante são textos e avisos: a noite não escurece
    const asking = new Set(state.lobby.requests.filter((r) => !r.done).map((r) => r.heroId));
    // emotes por cima de tudo
    for (const { a } of seen) {
      const f = this.feet(a);
      const y = f.y - 20 - f.hop;
      if (a.work === 'library' && a.mode === 'work') drawBook(ctx, f.x, y, this.t + a.actT);
      else if (a.emote) drawEmote(ctx, f.x, y - 1, a.emote.kind, a.emote.t);
      else if (asking.has(a.id)) drawEmote(ctx, f.x, y - 1 + Math.sin(this.t * 3), 'excl', 1);
    }
    const gate = this.at(PORTAL.x, PORTAL.y, PORTAL_H);
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7,9,15,0.8)';
    ctx.fillText(`ANDAR ${state.tower.unlocked}`, gate.x + 0.5, gate.y + 0.5);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillText(`ANDAR ${state.tower.unlocked}`, gate.x, gate.y);

    if (this.hoverId) {
      const s = seen.find(({ a }) => a.id === this.hoverId);
      if (s) {
        const f = this.feet(s.a);
        this.label(ctx, f.x, f.y - 32 - f.hop, s.h.name, RARITY_INFO[s.h.rarity].color);
      }
    }

    if (this.portalFlash > 0) {
      ctx.fillStyle = `rgba(240,171,252,${this.portalFlash * 0.25})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.balloon) this.label(ctx, this.balloon.x, this.balloon.y - 4, this.balloon.text, '#f87171');
    if (this.pointer) {
      const shut = !!this.heldId || (this.pointer.down && this.tool === 'mao');
      drawHand(ctx, this.pointer.x, this.heldId ? this.pointer.y - 22 : this.pointer.y, shut, this.tool, this.t);
    }
  }

  /** Mar, rio e terreno já somados: só refaz quando a água muda de quadro (12 por segundo). */
  private ground(quality: GameState['settings']['graphics']): HTMLCanvasElement {
    if (!this.base) {
      this.base = document.createElement('canvas');
      this.base.width = W * RES;
      this.base.height = H * RES;
    }
    if (this.baseKey !== `${this.water.version}|${quality}`) {
      this.baseKey = `${this.water.version}|${quality}`;
      const c = this.base.getContext('2d', { alpha: false })!;
      c.imageSmoothingEnabled = false;
      this.lay(c);
      c.fillStyle = '#1e5296';
      c.fillRect(0, 0, W, H);
      this.plane(c, this.water.canvas, 0);
      this.plane(c, this.water.river, 0.5);
      c.drawImage(getIsoTerrain(quality), 0, 0, W, H);
    }
    return this.base;
  }

  /** Volta ao sistema de px lógicos da tela isométrica. */
  private lay(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
  }

  /** Deita uma camada do mundo (água) no plano isométrico, na altura `z`. */
  private plane(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, z: number) {
    const o = worldToIso(0, 0, z);
    const u = worldToIso(1, 0, z);
    const v = worldToIso(0, 1, z);
    ctx.setTransform(RES * (u.sx - o.sx), RES * (u.sy - o.sy), RES * (v.sx - o.sx), RES * (v.sy - o.sy), RES * o.sx, RES * o.sy);
    ctx.drawImage(layer, 0, 0, layer.width * 2, layer.height * 2);
    this.lay(ctx);
  }

  /** Tapete de leitura na frente da Biblioteca. */
  private rug(ctx: CanvasRenderingContext2D) {
    const r = BUILDINGS.library.rect;
    for (const [k, c] of [[0, '#5f2110'], [2, '#9a3412'], [4, '#b4532a'], [6, '#9a3412']] as const) {
      ctx.fillStyle = c;
      ctx.beginPath();
      [[r.x + k, r.y + 42 + k], [r.x + r.w - k, r.y + 42 + k], [r.x + r.w - k, r.y + 64 - k], [r.x + k, r.y + 64 - k]].forEach(([x, y], i) => {
        const p = this.at(x, y);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      });
      ctx.fill();
    }
  }

  private statics(ctx: CanvasRenderingContext2D): Item[] {
    if (this.fixed) return this.fixed;
    const m = getIslandMap();
    const list: Item[] = [];
    for (const tr of m.trees) {
      const p = this.at(tr.x, tr.y);
      list.push({ d: isoDepth(tr.x, tr.y), draw: () => drawTree(ctx, p.x, p.y, tr.x, tr.y, tr.kind, this.t) });
    }
    for (const l of m.lamps) {
      const p = this.at(l.x, l.y);
      list.push({ d: isoDepth(l.x, l.y), draw: () => drawLamp(ctx, p.x, p.y, this.lit, this.t) });
    }
    for (const w of wallPieces()) list.push({ d: isoDepth(w.x, w.y) + w.len / 2, draw: () => drawWall(ctx, w) });
    // corrimão da frente das pontes, por cima de quem atravessa
    for (const b of BRIDGES) {
      const p = this.at(b.x, b.y + b.h);
      list.push({ d: isoDepth(b.x + b.w, b.y + b.h), draw: () => blit(ctx, railSprite(b.w), p.x, p.y) });
    }
    this.fixed = list;
    return list;
  }

  /** Bonecos, armas, alvo e estandartes do Campo de Treino, conforme o nível. */
  private yard(ctx: CanvasRenderingContext2D, list: Item[], level: number) {
    const s = SECTORS.training;
    const put = (x: number, y: number, draw: (p: { x: number; y: number }) => void) => list.push({ d: isoDepth(x, y), draw: () => draw(this.at(x, y)) });
    DUMMIES.slice(0, 2 + level).forEach((d, i) => put(d.x, d.y, () => drawDummy(ctx, d.x, d.y, this.dummyHits[i])));
    const hut = buildingArt('training', level, this.lit);
    const o = { x: s.x0 + 2, y: s.y0 + 2 };
    list.push({ d: isoDepth(o.x + 6, o.y + 4), draw: () => {
      for (const f of hut.flags) {
        const p = this.at(o.x + f.x, o.y + f.y, f.z);
        drawFlag(ctx, p.x, p.y, f.color, this.t);
      }
      const p = this.at(o.x, o.y);
      blit(ctx, hut.sprite, p.x, p.y);
    } });
    if (level >= 2) put(s.x0 + 30, s.y0 + 4, (p) => blit(ctx, rack(), p.x, p.y));
    if (level >= 3) put(s.x1 - 20, s.y0 + 3, (p) => blit(ctx, target(), p.x, p.y));
    if (stageOf(level) === 3) put(s.x1, s.y0 + 1, (p) => drawFlag(ctx, p.x, p.y, '#fbbf24', this.t, 20));
    put(s.x1, s.y1 + 1, (p) => levelPips(ctx, p.x, p.y + 3, level));
  }

  /** Sprites que podem aparecer no rio: árvores, lampiões e heróis perto da margem. */
  private mirrors(state: GameState, lit: boolean): Mirror[] {
    if (!this.banks) {
      const m = getIslandMap();
      const near = (p: Point) => bankDistance(p.x, p.y) <= REFLECT_DIST;
      const mirror = (p: Point, s: ReturnType<typeof lampSprite>, lamp: boolean) => ({ x: p.x, y: p.y, sprite: s.canvas, foot: s.ay, ax: s.ax, lamp });
      this.banks = [
        ...m.trees.filter(near).map((tr) => mirror(tr, treeSprite(tr.x, tr.y, tr.kind), false)),
        ...m.lamps.filter(near).flatMap((l) => [true, false].map((on) => mirror(l, lampSprite(on), on))),
      ];
    }
    const lamps = new Set(getIslandMap().lamps.map((l) => `${l.x},${l.y}`));
    const list: Mirror[] = this.banks.filter((b) => b.lamp === lit || !lamps.has(`${b.x},${b.y}`));
    const heroes = new Map(state.heroes.map((h) => [h.id, h]));
    for (const a of this.agents.agents.values()) {
      const h = heroes.get(a.id);
      if (!h || a.mode === 'gone' || a.mode === 'door' || a.mode === 'held' || bankDistance(a.x, a.y) > REFLECT_DIST) continue;
      const walk = a.mode === 'walk';
      const sprite = heroSprite(h.appearance, h.heroClass, { size: 'heroic', anim: walk ? 'walk' : 'idle', frame: Math.floor(walk ? a.walkT / 0.1 : a.actT / 0.35), gear: gearOf(h) });
      list.push({ x: a.x, y: a.y, foot: 46, ax: 16, sprite, flip: a.facing < 0 });
    }
    return list;
  }

  /** Noite: escurece a ilha e acende lampiões, janelas, fogueira, portal e fornalha. */
  private drawNight(ctx: CanvasRenderingContext2D, state: GameState, night: number, busy: (b: BuildingId) => boolean) {
    if (state.settings.graphics === 'baixo') {
      ctx.fillStyle = `rgba(10,14,46,${night * 0.38})`;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const L = this.lights;
    const add = (p: Point, r: number, color: string, intensity: number, flicker = 0) => L.add({ x: p.x, y: p.y, r, color, intensity: intensity * night, flicker }, this.t);
    L.begin('#0a0e2e', night * 0.56);
    const fire = this.at(BONFIRE.x, BONFIRE.y, 5);
    add(fire, 78, '#f97316', 1, 0.07);
    add(this.at(PORTAL.x, PORTAL.y, 16), 50, this.redGate > 0.5 ? '#ef4444' : '#a855f7', 0.85);
    // colunas de luz com poeira: fogueira para cima, lampiões para baixo
    L.addCone(fire.x, fire.y, -Math.PI / 2, 0.55, 78, '#fb923c', 0.5 * night, this.t);
    for (const l of getIslandMap().lamps) {
      const p = this.at(l.x, l.y, LAMP_H);
      add(p, 30, '#fbbf24', 0.75, 0.04);
      L.addCone(p.x, p.y, Math.PI / 2, 1.25, 28, '#fbbf24', 0.85 * night, this.t);
    }
    for (const id of Object.keys(VOLUMES) as Volume[]) {
      if ((id === 'forge' && !this.forgeOpen) || !buildingLevel(state, id)) continue;
      const r = VOLUMES[id];
      for (const s of buildingArt(id, buildingLevel(state, id), true, this.forgeOpen).windows) add(this.at(r.x + s.x, r.y + s.y, s.z), 17, '#fcd34d', 0.8);
    }
    const forge = VOLUMES.forge;
    if (this.forgeOpen) add(this.at(forge.x + forge.w - 10, forge.y + forge.h, 7), busy('forge') ? 38 : 22, '#f97316', busy('forge') ? 1 : 0.7, 0.1);
    if (busy('alchemy')) ALEMBICS.forEach((o, i) => add(this.at(o.x, o.y, 5), 26, i ? '#e879f9' : '#a3e635', 0.9, 0.1));
    if (busy('kitchen')) add(this.at(CAULDRON.x, CAULDRON.y, 3), 24, '#f97316', 0.8, 0.1);
    const flame = state.lobby.monuments.indexOf('chama');
    if (flame >= 0) add(this.at(MONUMENT_SLOTS[flame].x, MONUMENT_SLOTS[flame].y, 18), 32, '#60a5fa', 0.9, 0.06);
    if (this.boat) add(this.at(BOAT.x, BOAT.y, 12), 28, '#fbbf24', 0.8, 0.04);
    add(this.at(RIVER[0].x, HILL.y + HILL.h - 4, 4), 26, '#7dd3fc', 0.4);
    // os heróis nunca somem no escuro
    for (const a of this.agents.agents.values()) if (a.mode !== 'gone' && a.mode !== 'door') {
      const f = this.feet(a);
      add({ x: f.x, y: f.y - 11 }, 17, '#000000', 0.55);
    }
    if (this.pointer) add(this.pointer, 30, '#fde68a', 0.5);
    L.composite(ctx);
  }

  /** Chuva Revigorante: 4 s de gotas e um arco-íris rápido. */
  private drawRain(ctx: CanvasRenderingContext2D, n: number) {
    const t = this.rainT;
    const k = Math.min(1, t * 3) * Math.min(1, Math.max(0, 4 - t) * 2);
    if (k > 0) {
      ctx.fillStyle = `rgba(56,130,200,${0.12 * k})`;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < n * k; i++) {
        const cycle = t * 1.9 + i * 0.137;
        const f = cycle % 1;
        const gx = (i * 97 + Math.floor(cycle) * 53) % W;
        const gy = 20 + ((i * 61 + Math.floor(cycle) * 131) % (H - 20));
        if (f < 0.8) px(ctx, gx + (0.8 - f) * 12, gy - (0.8 - f) * 90, 1, 5, 'rgba(186,230,253,0.85)');
        else px(ctx, gx - 1, gy, 3, 1, 'rgba(224,242,254,0.8)');
      }
    }
    drawRainbow(ctx, Math.min(1, Math.max(0, t - 2.4)) * Math.min(1, Math.max(0, 6 - t)));
  }

  /** Volume clicável do prédio na tela. */
  private volume(b: BuildingId, state: GameState | null) {
    if (b === 'training') return volumeHull(b, 10);
    return volumeHull(b, buildingArt(b, buildingLevel(state ?? { island: { buildings: this.levels } as GameState['island'] }, b), this.lit, this.forgeOpen).height);
  }

  private outline(ctx: CanvasRenderingContext2D, b: BuildingId, state: GameState, color: string, a: number) {
    const poly = this.volume(b, state);
    ctx.beginPath();
    poly.forEach((p, i) => (i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy)));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = color;
    for (const [w, al] of [[5, 0.3], [2, 1]]) {
      ctx.globalAlpha = Math.max(0, a * al);
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, a * 0.16);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** `ghost` repete só o boneco, para quem está atrás de um prédio. */
  private drawAgent(ctx: CanvasRenderingContext2D, a: Agent, h: Hero, ghost = false) {
    let anim: Anim = 'idle';
    let frame = Math.floor(a.actT / 0.35);
    if (a.mode === 'walk' || a.mode === 'enter' || a.mode === 'held') {
      anim = 'walk';
      frame = Math.floor((a.mode === 'held' ? this.t * 0.7 : a.walkT) / 0.1);
    } else if (a.mode === 'rest' || (a.mode === 'work' && (a.work === 'library' || a.work === 'mansion'))) anim = 'sit';
    else if (a.mode === 'work' && a.work === 'maze') {
      // treino de esquiva: corre no lugar e se abaixa
      if (a.actT % 2.4 > 1.9) anim = 'guard';
      else [anim, frame] = ['walk', Math.floor(a.actT / 0.09)];
    }
    else if (a.mode === 'work' || (a.mode === 'duel' && a.partner && this.agents.agents.get(a.partner)?.mode === 'duel')) {
      // golpe em três tempos; no Treino o frame 1 coincide com a batida no boneco (AgentSystem.hit)
      const beat = a.work === 'training' ? 0.32 : a.work === 'forge' ? 0.4 : 0.45;
      const k = (a.actT / beat) % 2;
      if (k < 0.5) [anim, frame] = ['attack', 1];
      else if (k < 1) [anim, frame] = ['attack', 2];
      else if (k > 1.6) [anim, frame] = ['attack', 0];
    }

    const held = a.mode === 'held';
    const blink = (a.actT + a.x * 0.1) % 4 < 0.12;
    const spr = heroSprite(h.appearance, h.heroClass, { size: 'heroic', anim, frame, blink, gear: gearOf(h) });
    const f = this.feet(a);
    if (!ghost) {
      isoShadow(ctx, f.x, f.y, held ? 7 : 11, held ? 0 : 14);
      drawAura(ctx, h.rarity, f.x, f.y - f.hop, this.t, 20);
    }
    ctx.save();
    if (a.mode === 'enter') {
      const d = Math.hypot(a.x - PORTAL.x, a.y - (PORTAL.y + 4));
      ctx.globalAlpha = Math.min(1, d / 14);
    }
    // sprite 32×48 na resolução cheia do canvas
    ctx.translate(Math.round(f.x * RES) / RES, Math.round((f.y - f.hop) * RES) / RES - 48 / RES + FOOT * HEROIC_SCALE);
    // pendurado pela gola: balança em torno do topo
    if (held) ctx.rotate(Math.sin(this.t * 5) * 0.22);
    ctx.scale(a.facing < 0 ? -1 / RES : 1 / RES, 1 / RES);
    ctx.drawImage(spr, -16, 0);
    if (!ghost) drawWeaponQuality(ctx, spr, h.equipment.weapon.quality, -16, 0, this.t + a.slot);
    ctx.restore();
    // marcador de raridade alta
    if (h.rarity >= 4 && !held && !ghost) px(ctx, f.x, f.y - 28 - f.hop, 1, 1, RARITY_INFO[h.rarity].color);
  }

  private label(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
    ctx.font = '6px monospace';
    const w = Math.ceil(ctx.measureText(text).width) + 6;
    const lx = Math.round(Math.max(2, Math.min(W - w - 2, x - w / 2)));
    px(ctx, lx, y - 6, w, 9, 'rgba(7,9,15,0.85)');
    px(ctx, lx, y + 2, w, 1, color);
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(text, lx + 3, y + 1);
  }

  /** Fada, barco, arena ou Monumento sob o ponto da tela isométrica. */
  spotAt(sx: number, sy: number): IslandSpot | null {
    const f = fairyPos(this.t);
    if (Math.hypot(sx - f.x, sy - f.y) < 13) return 'fada';
    const b = this.at(this.boat ? BOAT.x : DOCK.x + DOCK.w / 2, this.boat ? BOAT.y : DOCK.y + DOCK.h / 2);
    if (this.boat ? Math.abs(sx - b.x) < 20 && sy > b.y - 34 && sy < b.y + 4 : Math.hypot(sx - b.x, sy - b.y) < 12) return 'barco';
    const ring = this.at(PLAZA.x, PLAZA.y);
    if (Math.hypot((sx - ring.x) / 26, (sy - ring.y) / 13) < 1) return 'praca';
    return MONUMENT_SLOTS.slice(0, this.slots).some((p) => {
      const q = this.at(p.x, p.y);
      return Math.abs(sx - q.x) < 9 && sy > q.y - MONUMENT_H && sy < q.y + 4;
    }) ? 'praca' : null;
  }

  /** Prédio sob o ponto (sx, sy) da tela isométrica; o mais à frente ganha. */
  buildingAt(sx: number, sy: number): BuildingId | null {
    let best: BuildingId | null = null;
    for (const id of Object.keys(BUILDINGS) as BuildingId[]) {
      if (id === 'forge' && !this.forgeOpen) continue;
      if (!inHull(this.volume(id, null), sx, sy, 3)) continue;
      if (!best || boxDepth(BUILDINGS[id].rect) > boxDepth(BUILDINGS[best].rect)) best = id;
    }
    return best;
  }
}
