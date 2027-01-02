import { block, dice } from './props';
import { Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';
import { YARD, type Place } from '../../../data/lobbyHall';
import { dayKey } from '../../../game/missions';
import { boatIsIn } from '../../../game/merchant';
import { PLAN, floorName, floorY, hallOf, hallPlan, roomAt, roomClosed, roomFloor, type Box, type HallPlan } from '../../../game/lobbyHall';
import { decorKind, statueOf, styleOf } from '../../../game/islandLayout';
import { balloonOf, livesOf, mudTrail, placeFloor, type Life } from '../../../game/lobbyLife';
import { awayReason, expeditionIds } from '../../../game/availability';
import { buildingLevel } from '../../../game/simulation';
import { BANNER_TODAY } from '../../../data/decor';
import { RARITY_INFO } from '../../../data/heroData';
import { ROOMS, SPOTS } from '../../../data/lobbyHall';
import type { GameState, Hero, RoomId } from '../../../types';
import { clockHour, nightLevel } from '../../island/nature';
import { techniqueStep } from '../../../game/technique';
import { weatherFor, type Weather } from '../../weather';
import { cel, oval, flat, line, outline, shape, type Ctx } from '../brush';
import { Bubble } from '../moods';
import { dollOf, drawDoll } from '../doll/doll';
import { poseOf, type PoseId } from '../doll/poses';
import type { Mood } from '../doll/head';
import { lookKey, lookOf, lookOfFallen } from '../look';
import type { Scene, Stage } from '../pixiApp';
import { HeroView, SheetBook } from '../puppetView';
import { Fx } from './fx';
import { paintFairy, paintHorizon, paintRoof, paintSlab, paintStairs, paintYard, skyAt } from './outside';
import { emittersOf, frontOf, lightsOf, paintDecor, paintRoom, type Emitter, type RoomLook } from './rooms';
import { HALL_THEMES } from './theme';

export type YardSpot = 'fada' | 'barco' | 'portao';
export type Hit = { kind: 'hero'; id: string } | { kind: 'room'; room: RoomId } | { kind: 'yard'; spot: YardSpot } | null;
export interface LobbyHooks {
  state: () => GameState;
  onMarchDone: () => void;
}

/** Tamanho do boneco: unidades da planta por unidade do corpo (o mini tem uns 236 de altura). */
const SIZE = 0.262;
const STAIRS_X = 48;
const SITTING: PoseId[] = ['sentar_banco', 'sentar_chao', 'comer', 'beber', 'estudar', 'dormir_sentado', 'ajoelhar'];
const techSum = techniqueStep;
/** Um chefe a cada cinco andares. */
const BOSSES_EVERY = 5;
const num = (hex: string) => parseInt(hex.slice(1), 16);

interface Walker {
  id: string;
  hero: Hero;
  key: string;
  view: HeroView;
  aura: Sprite | null;
  x: number;
  y: number;
  path: { x: number; y: number }[];
  life: Life | null;
  /** Ordem que passa por cima da rotina: marcha e duelo. */
  order: 'marcha' | 'duelo' | null;
  face: 1 | -1;
  speed: number;
  bubble: Bubble;
  shadow: Sprite | null;
  /** Acabou de subir de nível ou de técnica: segundos de estrela que faltam. */
  star: number;
}

interface RoomView { room: RoomId; box: Box; look: RoomLook; emitters: Emitter[]; dark: Graphics }

/**
 * O prédio do Lobby em corte. Tudo mora em `world`, nas medidas de `hallPlan`; a câmera só move e amplia esse recipiente.
 * As janelas são vãos na textura das salas: o céu, a chuva e a Torre ficam atrás do prédio.
 */
export class LobbyScene implements Scene {
  private world = new Container();
  private sky = new Container();
  private skySprite = new Sprite();
  private rainFar: TilingSprite | null = null;
  private rainNear: TilingSprite | null = null;
  private back = new Container();
  private people = new Container();
  private front = new Container();
  private glow = new Container();
  private marks = new Graphics();
  private labels = new Container();
  private plates: { text: Text; x: number; y: number; floor: number }[] = [];
  private tags = new Map<string, Text>();
  private portal = new Container();
  private fairy = new Container();
  private wings: Sprite[] = [];
  private lamps: { s: Sprite; base: number; fire: boolean; n: number }[] = [];
  private rooms: RoomView[] = [];
  private walkers = new Map<string, Walker>();
  private book: SheetBook;
  private fx: Fx;
  private plan!: HallPlan;
  private built = '';
  private skyKey = '';
  private night = 0;
  private weather: Weather = 'limpo';
  private t = 0;
  private think = 0;
  private dummies: { s: Sprite; at: number; swing: number; hit: boolean }[] = [];
  private mud = new Graphics();
  private duelAt: number | null = null;
  private duel: { a: string; b: string; winner: string; t: number } | null = null;
  private march = '';
  private marchT = 0;
  private marchSent = false;
  private shower = 0;
  /** Noite na escada e no pátio. */
  private gloom = new Graphics();
  private fire: Container | null = null;
  view = { x: 0, y: 0, z: 1 };
  private goal: { x: number; y: number; z: number } | null = null;
  held: { id: string; x: number; y: number } | null = null;
  hover: string | null = null;
  target: RoomId | null = null;
  /** Modo Personalizar: salas ou enfeites realçados. */
  edit: { tab: 'tema' | 'salas' | 'enfeites'; room: RoomId | null; spot: string | null } | null = null;

  constructor(private stage: Stage, private hooks: LobbyHooks) {
    this.book = new SheetBook(SIZE * 2 * Math.min(2, stage.quality.resolution));
    this.people.sortableChildren = true;
    this.glow.blendMode = 'add';
    this.fx = new Fx(stage);
    this.world.addChild(this.back, this.people, this.front, this.fx.view, this.glow, this.marks);
    stage.root.addChild(this.sky, this.world, this.labels);
    this.sync(hooks.state(), true);
    this.home();
  }

  // ---------------------------------------------------------------- câmera

  private zooms() {
    const { world } = this.plan;
    const fit = Math.min(this.stage.width / world.w, this.stage.height / world.h);
    return { min: Math.min(fit, 1), max: 3.2 };
  }
  private clampView(v: { x: number; y: number; z: number }) {
    const { world } = this.plan;
    const { min, max } = this.zooms();
    v.z = Math.max(min, Math.min(max, v.z));
    const hw = this.stage.width / 2 / v.z;
    const hh = this.stage.height / 2 / v.z;
    const mid = (a: number, len: number, half: number, at: number) => (half * 2 >= len ? a + len / 2 : Math.max(a + half, Math.min(a + len - half, at)));
    v.x = mid(world.x, world.w, hw, v.x);
    v.y = mid(world.y, world.h, hh, v.y);
    return v;
  }
  /** Abertura: no computador, o prédio quase todo; no celular, o térreo perto o bastante para ver os rostos. */
  home() {
    const { world, building } = this.plan;
    const wide = this.stage.width > 640;
    const z = wide ? this.stage.width / (world.w * 0.66) : Math.max(1, this.stage.height / 400);
    this.view = this.clampView(wide ? { x: building.x + building.w * 0.33, y: floorY(1) - PLAN.roomH * 0.4, z } : { x: 215, y: floorY(0) - PLAN.roomH * 0.9, z });
    this.goal = null;
  }
  resize() {
    if (this.view.z === 1 && !this.view.x) this.home();
    this.clampView(this.view);
    this.skyKey = '';
  }
  pan(dx: number, dy: number) {
    this.goal = null;
    this.view.x -= dx / this.view.z;
    this.view.y -= dy / this.view.z;
    this.clampView(this.view);
  }
  /** Amplia mantendo parado o ponto (sx, sy) da tela. */
  zoom(k: number, sx: number, sy: number) {
    this.goal = null;
    const a = this.toWorld(sx, sy);
    const { min, max } = this.zooms();
    this.view.z = Math.max(min, Math.min(max, this.view.z * k));
    const b = this.toWorld(sx, sy);
    this.view.x += a.x - b.x;
    this.view.y += a.y - b.y;
    this.clampView(this.view);
  }
  lookAt(p: { x: number; y: number }, z = this.view.z) { this.goal = this.clampView({ ...p, z }); if (this.stage.calm) { this.view = this.goal; this.goal = null; } }
  lookAtFloor(floor: number | 'patio') {
    const z = Math.max(this.view.z, this.stage.height / (PLAN.roomH * 2.6));
    if (floor === 'patio') return this.lookAt({ x: this.plan.yard.x + this.plan.yard.w * 0.45, y: -PLAN.roomH * 0.95 }, z);
    this.lookAt({ x: Math.max(this.view.x, this.stage.width / 2 / z), y: floorY(floor) - PLAN.roomH / 2 }, z);
  }
  lookAtAll() { const { world } = this.plan; this.lookAt({ x: world.x + world.w / 2, y: world.y + world.h / 2 }, this.zooms().min); }
  get canvas() { return this.stage.app.canvas; }
  toWorld(sx: number, sy: number) { return { x: (sx - this.stage.width / 2) / this.view.z + this.view.x, y: (sy - this.stage.height / 2) / this.view.z + this.view.y }; }
  toScreen(x: number, y: number) { return { x: (x - this.view.x) * this.view.z + this.stage.width / 2, y: (y - this.view.y) * this.view.z + this.stage.height / 2 }; }

  // ---------------------------------------------------------------- toques

  heroAt(sx: number, sy: number): string | null {
    const p = this.toWorld(sx, sy);
    // no dedo, o alvo nunca fica menor que 40 px
    const pad = Math.max(0, 20 / this.view.z - 15);
    let best: { id: string; d: number } | null = null;
    for (const w of this.walkers.values()) {
      if (!w.view.visible) continue;
      const lying = w.life?.pose === 'deitar_cama' || w.life?.pose === 'deitar_chao';
      const hw = (lying ? 32 : 15) + pad;
      const dy = w.y - p.y;
      const dx = Math.abs(p.x - w.x);
      if (dx > hw || dy < -6 - pad || dy > (lying ? 24 : 62) + pad) continue;
      if (!best || dx < best.d) best = { id: w.id, d: dx };
    }
    return best?.id ?? null;
  }
  roomAt(sx: number, sy: number) { const p = this.toWorld(sx, sy); return roomAt(this.plan, p.x, p.y); }
  hit(sx: number, sy: number): Hit {
    const p = this.toWorld(sx, sy);
    const yard = this.plan.yard;
    if (p.x < 0 && p.y < 8 && p.y > -PLAN.roomH - 14) {
      const near = (k: number, r: number) => Math.abs(p.x - (yard.x + k * yard.w)) < r;
      if (near(YARD.fairy, 26) && p.y > -100 && p.y < -20) return { kind: 'yard', spot: 'fada' };
      const id = this.heroAt(sx, sy);
      if (id) return { kind: 'hero', id };
      if (near(YARD.gate, 62)) return { kind: 'yard', spot: 'portao' };
      if (near(YARD.cart, 58)) return { kind: 'yard', spot: 'barco' };
      return null;
    }
    const id = this.heroAt(sx, sy);
    if (id) return { kind: 'hero', id };
    const room = roomAt(this.plan, p.x, p.y);
    return room ? { kind: 'room', room } : null;
  }
  /** Ponto de enfeite mais perto do toque. */
  decorAt(sx: number, sy: number): string | null {
    const p = this.toWorld(sx, sy);
    let best: string | null = null;
    let d = Math.max(26, 24 / this.view.z);
    for (const [id, q] of this.decorPoints()) { const e = Math.hypot(q.x - p.x, q.y - 16 - p.y); if (e < d) { d = e; best = id; } }
    return best;
  }
  private decorPoints(): [string, { x: number; y: number }][] {
    const y = this.plan.yard;
    return [
      ...this.plan.rooms.flatMap((r): [string, { x: number; y: number }][] => [[`${r.room}:1`, { x: r.x + r.w * 0.5 - Math.min(64, r.w * 0.29), y: r.y + r.h - 3 }], [`${r.room}:2`, { x: r.x + r.w - 20, y: r.y + r.h - 3 }]]),
      ...[0.3, 0.44, 0.77].map((k, i): [string, { x: number; y: number }] => [`patio:${i + 1}`, { x: y.x + y.w * k, y: -12 }]),
    ];
  }

  // ---------------------------------------------------------------- construção

  private sync(s: GameState, first = false) {
    const style = styleOf(s);
    const day = dayKey();
    const hall = hallOf(s);
    this.plan = hallPlan(s);
    this.weather = weatherFor(day);
    const built = this.plan.rooms.map((r) => (ROOMS[r.room].building ? buildingLevel(s, ROOMS[r.room].building!) : 1)).join('');
    const wins = Math.floor(s.tower.bestCleared / BOSSES_EVERY);
    const key = [this.plan.key, built, style.theme, style.banner, JSON.stringify(hall.decor), boatIsIn(day), wins, s.memorial.length, this.weather, s.island.mealsServed > 0].join('|');
    if (key !== this.built) {
      this.built = key;
      this.build(s, boatIsIn(day), wins);
      if (!first) this.clampView(this.view);
    }
    this.syncPeople(s, first);
  }

  private tex(name: string, w: number, h: number, res: number, paint: (c: Ctx) => void): Texture {
    return this.stage.textures.draw({ kind: `predio:${name}` }, w, h, res, paint);
  }

  private build(s: GameState, boat: boolean, wins: number) {
    const { plan } = this;
    const style = styleOf(s);
    const t = HALL_THEMES[style.theme];
    const own = style.theme === 'livre' && style.banner !== BANNER_TODAY;
    const flagOf = (n: number) => (own ? style.banner : style.theme === 'livre' ? ['#b33a3a', '#2f5f9e', '#3f7d4f', '#8a5a2b', '#6b4a8f', '#b0892f'][n % 6] : t.cloth);
    for (const c of [this.back, this.front, this.glow, this.labels]) c.removeChildren().forEach((x) => x.destroy({ children: true }));
    this.stage.textures.forget('predio:');
    this.plates = [];
    this.tags.clear();
    this.lamps = [];
    this.rooms = [];
    this.dummies = [];
    const res = Math.min(2, this.stage.quality.resolution + 0.5);
    const add = (to: Container, tex: Texture, x: number, y: number) => { const q = new Sprite(tex); q.position.set(x, y); to.addChild(q); return q; };

    // terra sob o prédio, com o subsolo por dentro
    const earth = new Graphics().rect(plan.world.x - 2000, 0, plan.world.w + 4000, 1200).fill(num('#3a2f2c')).rect(plan.world.x - 2000, 0, plan.world.w + 4000, 7).fill(num(t.grass));
    for (let i = 0; i < 60; i++) { const x = plan.world.x + ((i * 97) % plan.world.w); earth.ellipse(x, 24 + ((i * 53) % 190), 7 + (i % 5) * 2, 4 + (i % 3)).fill({ color: num('#554640'), alpha: 0.8 }); }
    this.back.addChild(earth);

    const rowH = PLAN.roomH + PLAN.slab;
    add(this.back, this.tex('telhado', PLAN.width, 110, res, (c) => paintRoof(c, PLAN.width, 110, t, flagOf(0))), 0, plan.building.y - 110);
    add(this.back, this.tex('escada', PLAN.stairs, rowH * (plan.floors + 2), res, (c) => paintStairs(c, PLAN.stairs, rowH, PLAN.roomH, plan.floors + 2, t)), 0, plan.building.y);
    const slab = this.tex('laje', PLAN.width, PLAN.slab, res, (c) => paintSlab(c, PLAN.width, PLAN.slab, t));
    for (let f = -1; f <= plan.floors; f++) add(f > 0 ? this.front : this.back, slab, 0, floorY(f));
    add(this.back, this.tex('patio', plan.yard.w, 140, res, (c) => paintYard(c, plan.yard.w, 140, t, flagOf(0), boat, wins)), plan.yard.x, -140);
    this.buildPortal(plan);

    plan.rooms.forEach((r, i) => {
      const look: RoomLook = {
        room: r.room, w: r.w, h: r.h, level: ROOMS[r.room].building ? buildingLevel(s, ROOMS[r.room].building!) : 1, closed: roomClosed(s, r.room), theme: t, banner: flagOf(i),
        trophies: wins, candles: s.memorial.length, messy: s.island.mealsServed > 0,
      };
      add(this.back, this.tex(`sala:${r.room}`, r.w, r.h, res, (c) => paintRoom(c, look)), r.x, r.y);
      if (r.room === 'training' && !look.closed) this.buildDummies(r);
      const f = frontOf(look);
      if (f) add(this.front, this.tex(`frente:${r.room}`, r.w, r.h, res, f), r.x, r.y);
      const dark = new Graphics().rect(r.x, r.y, r.w, r.h).fill(0x0b0f2e);
      this.front.addChild(dark);
      for (const g of lightsOf(look)) this.lamp(r.x + g.x, r.y + r.h + g.y, g.r, g.color, !!g.fire);
      this.rooms.push({ room: r.room, box: r, look, emitters: emittersOf(look).map((e) => ({ ...e, x: e.x + r.x, y: e.y + r.y + r.h })), dark });
      const text = new Text({ text: ROOMS[r.room].name + (look.closed ? ' (em obra)' : ''), style: { fontFamily: 'system-ui, sans-serif', fontSize: 11, fontWeight: '600', fill: '#f8f1de', stroke: { color: '#1a1326', width: 3.5, join: 'round' } }, resolution: 2 });
      this.labels.addChild(text);
      this.plates.push({ text, x: r.x + 10, y: r.y + 12, floor: r.floor });
    });
    this.gloom = new Graphics().rect(0, plan.building.y, PLAN.stairs, plan.building.h).rect(plan.yard.x, -46, plan.yard.w, 46).fill(0x0b0f2e);
    this.front.addChild(this.gloom);
    for (let f = -1; f <= plan.floors; f++) this.lamp(PLAN.stairs - 16, floorY(f) - 88, 46, t.flame, true);

    for (const [spot, q] of this.decorPoints()) {
      const id = hallOf(s).decor[spot];
      if (!id) continue;
      const kind = decorKind(id);
      const tex = this.tex(`enfeite:${id}:${kind === 'estandarte' ? flagOf(0) : ''}`, 64, 92, res, (c) => {
        c.translate(32, 88);
        paintDecor(c, kind, t, flagOf(0));
        const who = statueOf(id);
        if (who) this.statue(c, s, who);
      });
      const d = add(this.back, tex, q.x - 32, q.y - 88);
      d.label = spot;
      if (kind === 'lanterna' || kind === 'braseiro') this.lamp(q.x, q.y - (kind === 'lanterna' ? 40 : 32), 52, t.flame, kind === 'braseiro');
      if (kind === 'runa') this.lamp(q.x, q.y - 22, 34, '#7dd3fc', false);
    }

    this.mud = new Graphics();
    this.back.addChild(this.mud);

    // fogueira e portão iluminam o pátio
    const y = plan.yard;
    this.lamp(y.x + YARD.fire * y.w, -16, 96, t.flame, true);
    for (const k of [-46, 46]) this.lamp(y.x + YARD.gate * y.w + k, -88, 50, t.flame, true);
    this.lamp(y.x + YARD.gate * y.w, -60, 84, '#a855f7', false);
    this.lamp(y.x + YARD.fairy * y.w, -62, 44, '#6ee7b7', false);
    this.buildFire(y.x + YARD.fire * y.w, t.flame);
    this.buildFairy();
    this.buildRain();
    this.skyKey = '';
  }

  private glowTex() {
    return this.stage.textures.draw({ kind: 'lobby:luz' }, 128, 128, 1, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,.85)');
      g.addColorStop(0.3, 'rgba(255,255,255,.34)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
  }
  private lamp(x: number, y: number, r: number, color: string, fire: boolean) {
    const s = new Sprite(this.glowTex());
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.scale.set(r / 64);
    s.tint = num(color);
    s.blendMode = 'add';
    this.glow.addChild(s);
    this.lamps.push({ s, base: r / 64, fire, n: this.lamps.length * 1.7 });
  }

  private statue(c: Ctx, s: GameState, who: string) {
    const h = s.heroes.find((x) => x.id === who && x.alive);
    const m = s.memorial.find((x) => x.heroId === who);
    if (!h && !m) return;
    const doll = dollOf(h ? lookOf(h) : lookOfFallen(m!, s.heroes.find((x) => x.id === who)), 'mini');
    const off = document.createElement('canvas');
    off.width = 220;
    off.height = 260;
    const o = off.getContext('2d')!;
    o.translate(110, 250);
    drawDoll(o, doll, poseOf('guarda', { t: 0, cls: doll.look.cls }), 'determinado');
    // vira pedra: some a cor, fica o volume
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalCompositeOperation = 'source-atop';
    const img = o.getImageData(0, 0, 220, 260);
    for (let i = 0; i < img.data.length; i += 4) { const g = img.data[i] * 0.3 + img.data[i + 1] * 0.55 + img.data[i + 2] * 0.15; img.data[i] = 62 + g * 0.58; img.data[i + 1] = 62 + g * 0.58; img.data[i + 2] = 74 + g * 0.58; }
    o.putImageData(img, 0, 0);
    c.drawImage(off, -110 * 0.27, -11 - 250 * 0.27, 220 * 0.27, 260 * 0.27);
  }

  /** Um boneco de treino na frente de cada posto: balança ao apanhar. */
  private buildDummies(r: Box) {
    const tex = this.tex('boneco', 44, 74, 2, (c) => {
      c.translate(22, 72);
      block(c, -10, -4, 20, 4, '#5f3f28');
      block(c, -2, -30, 4, 27, '#6b4a33');
      block(c, -17, -47, 34, 5, '#6b4a33');
      cel(c, shape([-9, -52], [-12, -38, -8, -26], [8, -26], [12, -38, 9, -52]), '#c9a468', { ink: 1.4, shade: 3, rim: 1 });
      cel(c, oval(0, -60, 8.4, 8.8), '#d8b87c', { ink: 1.4, shade: 2.6, rim: 1 });
      for (const y of [-46, -38, -31]) outline(c, line([-9, y], [0, y + 2, 9, y]), '#8a6a3c', 1.3);
      for (const x of [-3, 3]) { outline(c, line([x - 1.6, -62], [x + 1.6, -59]), '#5f3f28', 1.3); outline(c, line([x + 1.6, -62], [x - 1.6, -59]), '#5f3f28', 1.3); }
    });
    for (const s of SPOTS.training.filter((q) => q.kind === 'work')) {
      const d = new Sprite(tex);
      d.anchor.set(0.5, 72 / 74);
      d.position.set(r.x + s.at * r.w + 31, r.y + r.h - 5);
      this.back.addChild(d);
      this.dummies.push({ s: d, at: s.at, swing: 0, hit: false });
    }
  }

  private buildPortal(plan: HallPlan) {
    this.portal = new Container();
    this.portal.position.set(plan.yard.x + YARD.gate * plan.yard.w, -58);
    const tex = this.stage.textures.draw({ kind: 'lobby:vortice' }, 120, 120, 2, (c) => {
      c.translate(60, 60);
      for (let i = 0; i < 5; i++) { c.rotate((Math.PI * 2) / 5); c.strokeStyle = i % 2 ? 'rgba(216,180,254,.85)' : 'rgba(139,92,246,.95)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 24; k++) { const r = 4 + k * 2.3; c.lineTo(Math.cos(k * 0.17) * r, Math.sin(k * 0.17) * r); } c.stroke(); }
      flat(c, oval(0, 0, 9), 'rgba(250,240,255,.9)');
    });
    const fill = new Graphics().ellipse(0, 0, 31, 44).fill(0x2b0f52);
    const mask = new Graphics().moveTo(-31, 44).lineTo(-31, -8).bezierCurveTo(-28, -42, 28, -42, 31, -8).lineTo(31, 44).closePath().fill(0xffffff);
    for (const k of [1, 0.66]) { const q = new Sprite(tex); q.anchor.set(0.5); q.scale.set(k); q.alpha = k === 1 ? 0.8 : 1; this.portal.addChild(q); }
    this.portal.addChildAt(fill, 0);
    this.portal.addChild(mask);
    this.portal.mask = mask;
    this.back.addChild(this.portal);
  }
  private buildFire(x: number, color: string) {
    this.fire = new Container();
    this.fire.position.set(x, -8);
    for (const [c, k] of [[num(color), 1], [0xffe08a, 0.66], [0xfff6d8, 0.34]] as const) this.fire.addChild(new Graphics().moveTo(-11 * k, 0).bezierCurveTo(-15 * k, -14 * k, -3 * k, -18 * k, -2 * k, -34 * k).bezierCurveTo(4 * k, -24 * k, 16 * k, -16 * k, 11 * k, 0).closePath().fill({ color: c, alpha: 0.92 }));
    this.back.addChild(this.fire);
  }
  private buildFairy() {
    this.fairy = new Container();
    this.wings = [1, 0.55].map((w, i) => {
      const s = new Sprite(this.stage.textures.draw({ id: `lobby:isel${i}` } as never, 64, 56, 3, (c) => { c.translate(32, 44); paintFairy(c, w); }));
      s.anchor.set(0.5, 0.78);
      this.fairy.addChild(s);
      return s;
    });
    this.back.addChild(this.fairy);
  }
  private rainTex() {
    return this.stage.textures.draw({ kind: 'lobby:chuva' }, 128, 128, 1, (c) => {
      c.strokeStyle = 'rgba(205,228,255,.6)';
      c.lineWidth = 1.2;
      for (let i = 0; i < 20; i++) { const x = (i * 47) % 128; const y = (i * 83) % 128; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 13); c.stroke(); }
    });
  }
  private buildRain() {
    this.rainNear = new TilingSprite({ texture: this.rainTex(), width: this.plan.yard.w, height: this.plan.world.h });
    this.rainNear.position.set(this.plan.yard.x, this.plan.world.y);
    this.rainNear.height = -this.plan.world.y;
    this.front.addChild(this.rainNear);
  }

  private buildSky(hour: number, state: GameState) {
    const { width, height } = this.stage;
    const rough = Math.round(hour * 6) / 6;
    const key = `${rough}:${width}x${height}:${this.weather}:${styleOf(state).theme}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    this.sky.removeChildren().forEach((x) => x.destroy());
    const [top, mid, low] = skyAt(rough % 24, this.weather === 'chuva' || this.weather === 'neblina');
    const tex = this.stage.textures.draw({ id: `lobby:ceu:${key}` } as never, 4, 256, 1, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, top);
      g.addColorStop(0.55, mid);
      g.addColorStop(1, low);
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 256);
    });
    this.skySprite = new Sprite(tex);
    this.skySprite.setSize(width, height);
    this.sky.addChild(this.skySprite);
    if (this.night > 0.3) {
      const stars = new Graphics();
      for (let i = 0; i < 90; i++) stars.circle(dice(i) * width, dice(i + 300) * height * 0.7, i % 7 ? 0.8 : 1.4).fill({ color: 0xffffff, alpha: (0.25 + (i % 5) * 0.14) * this.night });
      if (this.weather === 'limpo' || this.weather === 'vento') stars.circle(width * 0.78, height * 0.16, 18).fill({ color: 0xf5f0d8, alpha: 0.95 * this.night }).circle(width * 0.78 + 7, height * 0.16 - 4, 15).fill({ color: num(top), alpha: this.night });
      this.sky.addChild(stars);
    }
    const hz = new Sprite(this.stage.textures.draw({ id: `lobby:horizonte:${styleOf(state).theme}` } as never, 900, 420, 1, (c) => paintHorizon(c, 900, 420, styleOf(state).theme)));
    hz.anchor.set(0.5, 1);
    hz.tint = this.night > 0.5 ? 0x6b74a8 : 0xffffff;
    hz.label = 'horizonte';
    this.sky.addChild(hz);
    this.rainFar = new TilingSprite({ texture: this.rainTex(), width, height });
    this.sky.addChild(this.rainFar);
  }

  // ---------------------------------------------------------------- moradores

  private pointOf(s: GameState, life: Life): { x: number; y: number } {
    if (life.place === 'patio') return { x: this.plan.yard.x + life.at * this.plan.yard.w + life.dx, y: -4 };
    const r = this.plan.rooms.find((q) => q.room === life.place);
    if (!r) return { x: this.plan.yard.x + this.plan.yard.w * 0.5, y: -4 };
    const bed = life.pose === 'deitar_cama' ? 13 : 0;
    const lift = bed ? -17 : life.pose === 'deitar_chao' ? -9 : life.doing === 'banho' ? -7 : life.place === 'mansion' ? -2 : -4;
    return { x: r.x + Math.max(16, Math.min(r.w - 16, life.at * r.w + life.dx + bed)), y: floorY(placeFloor(s, life.place)) + lift };
  }

  private syncPeople(s: GameState, first: boolean) {
    const lives = livesOf(s, Date.now());
    const exp = s.expedition;
    const party = exp?.phase === 'marching' ? expeditionIds(s) : [];
    const key = party.length ? `${exp!.startedAt}` : '';
    if (key !== this.march) { this.march = key; this.marchT = 0; this.marchSent = false; }
    const shown = s.heroes.filter((h) => h.alive && (lives.has(h.id) || (party.includes(h.id) && awayReason(s, h.id) === 'torre')));
    const ids = new Set(shown.map((h) => h.id));
    for (const [id, w] of this.walkers) if (!ids.has(id)) { w.view.destroy({ children: true }); w.aura?.destroy(); w.shadow?.destroy(); w.bubble.destroy({ children: true }); this.walkers.delete(id); }
    for (const h of shown) {
      let w = this.walkers.get(h.id);
      if (!w) { w = this.arrive(h); this.walkers.set(h.id, w); } else if (w.hero !== h) this.refresh(w, h);
      if (party.includes(h.id)) {
        if (w.order !== 'marcha') {
          if (!w.life) Object.assign(w, { x: this.plan.yard.x + this.plan.yard.w * 0.8 + party.indexOf(h.id) * 14, y: -4 });
          w.order = 'marcha';
          this.send(w, this.plan.yard.x + YARD.gate * this.plan.yard.w, -8);
          const len = w.path.reduce((a, p, i) => a + Math.hypot(p.x - (i ? w!.path[i - 1].x : w!.x), p.y - (i ? w!.path[i - 1].y : w!.y)), 0);
          w.speed = Math.max(120, len / (3 + party.indexOf(h.id) * 0.35));
        }
        continue;
      }
      if (w.order === 'marcha') w.order = null;
      const life = lives.get(h.id)!;
      const moved = !w.life || life.place !== w.life.place || life.at !== w.life.at || life.dx !== w.life.dx || (life.pose === 'deitar_cama') !== (w.life.pose === 'deitar_cama');
      const fresh = !w.life;
      w.life = life;
      if (w.order) continue;
      if (fresh && first) { Object.assign(w, this.pointOf(s, life)); w.path = []; w.face = life.face; } else if (fresh) { Object.assign(w, { x: this.plan.yard.x + YARD.gate * this.plan.yard.w, y: -4 }); this.go(w, s); } else if (moved) this.go(w, s);
    }
  }
  private go(w: Walker, s: GameState) { const p = this.pointOf(s, w.life!); w.speed = 64; this.send(w, p.x, p.y); }
  /** Caminho pelo prédio: até a escada, pelos lances e até o lugar. */
  private send(w: Walker, x: number, y: number) {
    const rowH = PLAN.roomH + PLAN.slab;
    const level = (v: number) => Math.round(-(v + 4) / rowH);
    const [a, b] = [level(w.y), level(y)];
    w.path = a === b ? [{ x, y }] : [{ x: STAIRS_X, y: floorY(a) - 4 }, { x: STAIRS_X, y: floorY(b) - 4 }, { x, y }];
  }
  private arrive(h: Hero): Walker {
    const look = lookOf(h);
    const view = new HeroView(this.book, dollOf(look, 'mini'), this.stage.quality, this.stage.calm);
    view.scale.set(SIZE);
    this.people.addChild(view);
    const bubble = new Bubble(this.stage.textures, look.blink * 9, this.stage.calm);
    this.front.parent!.addChildAt(bubble, this.front.parent!.getChildIndex(this.fx.view));
    const w: Walker = { id: h.id, hero: h, key: lookKey(look), view, aura: null, x: 0, y: 0, path: [], life: null, order: null, face: 1, speed: 64, bubble, shadow: this.shade(), star: 0 };
    this.addAura(w);
    return w;
  }
  /** Sombra macia sob os pés. */
  private shade(): Sprite | null {
    if (!this.stage.quality.shadows) return null;
    const s = new Sprite(this.glowTex());
    s.anchor.set(0.5);
    s.scale.set(0.42, 0.1);
    s.tint = 0x0a0714;
    this.people.addChild(s);
    return s;
  }
  /** Brilho no chão de quem tem 5★ ou mais. */
  private addAura(w: Walker) {
    w.aura?.destroy();
    w.aura = null;
    if (w.hero.rarity < 5 || !this.stage.quality.shadows) return;
    const s = new Sprite(this.glowTex());
    s.anchor.set(0.5);
    s.scale.set(0.56, 0.17);
    s.tint = num(RARITY_INFO[w.hero.rarity].color);
    s.blendMode = 'add';
    this.people.addChild(s);
    w.aura = s;
  }
  private refresh(w: Walker, h: Hero) {
    const had = w.hero;
    w.hero = h;
    if (h.level > had.level || techSum(h) > techSum(had)) w.star = 7;
    if (had.equipment === h.equipment && had.scars === h.scars && had.rarity === h.rarity && had.heroClass === h.heroClass && had.marks === h.marks) return;
    const look = lookOf(h);
    const key = lookKey(look);
    if (key === w.key) return;
    w.key = key;
    w.view.destroy({ children: true });
    w.view = new HeroView(this.book, dollOf(look, 'mini'), this.stage.quality, this.stage.calm);
    this.people.addChild(w.view);
    this.addAura(w);
  }

  /** Solto na mão do Mestre: volta a pé, do chão mais perto de onde caiu. */
  released(id: string) {
    const w = this.walkers.get(id);
    if (!w) return;
    const f = Math.max(w.x < 0 ? 0 : -1, Math.min(w.x < 0 ? 0 : this.plan.floors, Math.round(-w.y / (PLAN.roomH + PLAN.slab) - 0.2)));
    w.x = Math.max(this.plan.yard.x + 20, Math.min(PLAN.width - 20, w.x));
    w.y = floorY(f) - 4;
    if (w.life) this.go(w, this.hooks.state());
  }

  // ---------------------------------------------------------------- acontecimentos

  bless(id: string) { const w = this.walkers.get(id); if (w) this.fx.burst(w.x, w.y - 40, 0xfde68a, 26); }
  rain() { this.shower = 5; for (const w of this.walkers.values()) this.fx.burst(w.x, w.y - 50, 0x7dd3fc, 6); }
  private startDuel(s: GameState, a: string, b: string, winner: string) {
    const pair = [a, b].map((id) => this.walkers.get(id));
    if (pair.some((w) => !w || w.order === 'marcha')) return;
    const r = this.plan.rooms.find((q) => q.room === 'praca')!;
    this.duel = { a, b, winner, t: 0 };
    pair.forEach((w, i) => { w!.order = 'duelo'; w!.speed = 320; this.send(w!, r.x + r.w / 2 + (i ? 26 : -26), floorY(roomFloor(s, 'praca')) - 4); });
    this.lookAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, Math.max(this.view.z, 1.2));
  }

  // ---------------------------------------------------------------- quadro

  update(dt: number) {
    const s = this.hooks.state();
    this.t += dt;
    this.think -= dt;
    const hour = clockHour();
    if (this.think <= 0) {
      this.think = 0.4;
      this.night = nightLevel(hour);
      this.sync(s);
      this.buildSky(hour, s);
      const bout = s.lobby.duelsToday.last;
      if (bout && bout.at !== this.duelAt && (this.duelAt !== null || Date.now() - bout.at < 3000)) this.startDuel(s, bout.a, bout.b, bout.winner);
      this.duelAt = bout?.at ?? 0;
      this.drawMud(mudTrail(s, Date.now()));
      for (const r of this.rooms) r.dark.alpha = this.night * 0.5 + 0.06;
      this.gloom.alpha = this.night * 0.42;
    }
    if (this.goal) {
      const k = Math.min(1, dt * 7);
      for (const f of ['x', 'y', 'z'] as const) this.view[f] += (this.goal[f] - this.view[f]) * k;
      if (Math.abs(this.goal.x - this.view.x) + Math.abs(this.goal.y - this.view.y) < 0.5 && Math.abs(this.goal.z - this.view.z) < 0.004) this.goal = null;
    }
    const v = this.view;
    this.world.scale.set(v.z);
    this.world.position.set(Math.round(this.stage.width / 2 - v.x * v.z), Math.round(this.stage.height / 2 - v.y * v.z));
    const hz = this.sky.getChildByLabel('horizonte');
    if (hz) {
      const k = Math.max(this.stage.width / 820, v.z * 0.75);
      hz.scale.set(k);
      hz.position.set(this.stage.width / 2 - (v.x - 100) * v.z * 0.14, Math.min(this.stage.height + 60, this.toScreen(0, 10).y));
    }
    this.moveAmbient(dt, s);
    this.movePeople(dt, s);
    this.drawMarks(s);
  }

  private moveAmbient(dt: number, s: GameState) {
    const live = this.stage.quality.liveLight && !this.stage.calm;
    const day = 0.34 + this.night * 0.62;
    for (const l of this.lamps) {
      const f = live && l.fire ? 0.9 + Math.sin(this.t * 9 + l.n) * 0.06 + Math.sin(this.t * 23 + l.n * 3) * 0.04 : 1;
      l.s.alpha = day * f;
      if (live && l.fire) l.s.scale.set(l.base * (0.96 + f * 0.05));
    }
    const red = s.expedition?.phase === 'marching' && s.expedition.redPortal;
    this.portal.children.forEach((c, i) => { if (c instanceof Sprite) { if (!this.stage.calm) c.rotation += dt * (i % 2 ? 0.7 : -1.1) * (this.march ? 2.4 : 1); c.tint = red ? 0xff5a5a : 0xffffff; } });
    this.fire?.children.forEach((c, i) => { if (live) { c.scale.set(1 + Math.sin(this.t * 7 + i * 2) * 0.09, 1 + Math.sin(this.t * 11 + i) * 0.13); c.skew.x = Math.sin(this.t * 5 + i) * 0.12; } });
    const y = this.plan.yard;
    this.fairy.position.set(y.x + YARD.fairy * y.w + (this.stage.calm ? 0 : Math.sin(this.t * 0.9) * 7), -52 + (this.stage.calm ? 0 : Math.sin(this.t * 2.1) * 5));
    const beat = this.stage.calm ? 0 : Math.floor(this.t * 11) % 2;
    this.wings.forEach((w, i) => (w.visible = i === beat));
    // o golpe do treino cai a cada 1,1 s: o boneco da vez leva o tranco
    for (const d of this.dummies) {
      const hitter = [...this.walkers.values()].some((w) => w.life?.place === 'training' && w.life.doing === 'tarefa' && w.life.at === d.at && !w.path.length);
      const beat = (this.t % 1.1) / 1.1 > 0.5;
      if (hitter && beat && !d.hit && !this.stage.calm) d.swing = 1;
      d.hit = beat;
      d.swing = Math.max(0, d.swing - dt * 1.5);
      d.s.rotation = Math.sin(d.swing * 15) * d.swing * 0.16;
    }
    this.shower = Math.max(0, this.shower - dt);
    const wet = this.weather === 'chuva' || this.shower > 0;
    for (const r of [this.rainFar, this.rainNear]) {
      if (!r) continue;
      r.visible = wet;
      r.tint = this.shower > 0 ? 0xa5f3fc : 0xffffff;
      if (wet && !this.stage.calm) { r.tilePosition.y += dt * 620; r.tilePosition.x -= dt * 150; }
    }
    if (this.rainFar) this.rainFar.tileScale.set(this.view.z);
    if (this.onScreen({ x: 0, y: this.plan.building.y - 120, w: PLAN.width, h: 100 })) this.fx.update(0, [{ kind: 'fumaca', x: PLAN.width * 0.5 + 40, y: this.plan.building.y - 60, busy: false }], dt);
    const busy = new Set([...this.walkers.values()].filter((w) => w.life?.doing === 'tarefa' && !w.path.length).map((w) => w.life!.place));
    this.fx.update(dt, this.rooms.filter((r) => this.onScreen(r.box)).flatMap((r) => r.emitters.filter((e) => !e.busy || busy.has(r.room))));
  }
  private onScreen(b: Box) {
    const hw = this.stage.width / 2 / this.view.z;
    const hh = this.stage.height / 2 / this.view.z;
    return b.x < this.view.x + hw && b.x + b.w > this.view.x - hw && b.y < this.view.y + hh && b.y + b.h > this.view.y - hh;
  }

  private movePeople(dt: number, s: GameState) {
    const now = Date.now();
    let waiting = false;
    const duel = this.duel;
    if (duel && [duel.a, duel.b].every((id) => !this.walkers.get(id)?.path.length)) duel.t += dt;
    for (const w of this.walkers.values()) {
      let pose: PoseId = w.life?.pose ?? 'parado';
      let mood: Mood = w.life?.mood ?? 'normal';
      let k: number | undefined;
      let alpha = 1;
      if (this.held?.id === w.id) {
        w.x = this.held.x;
        w.y = this.held.y;
        pose = 'cair';
        k = 0.16 + Math.sin(this.t * 9) * 0.05;
        mood = 'panico';
      } else if (w.path.length) {
        let left = w.speed * dt;
        while (left > 0 && w.path.length) {
          const p = w.path[0];
          const d = Math.hypot(p.x - w.x, p.y - w.y);
          if (Math.abs(p.x - w.x) > 1) w.face = p.x > w.x ? 1 : -1;
          if (d <= left) { w.x = p.x; w.y = p.y; w.path.shift(); left -= d; } else { w.x += ((p.x - w.x) / d) * left; w.y += ((p.y - w.y) / d) * left; left = 0; }
        }
        pose = w.speed > 100 ? 'correr' : 'andar';
        if (mood === 'determinado' || w.order === 'marcha') mood = 'determinado';
        if (w.order === 'marcha') waiting = true;
      } else if (w.order === 'marcha') alpha = 0;
      else if (w.order === 'duelo' && duel) {
        const first = w.id === duel.a;
        w.face = first ? 1 : -1;
        if (duel.t < 3) { const beat = (duel.t * 1.5 + (first ? 0 : 0.5)) % 1; pose = beat < 0.5 ? 'atacar' : 'defender'; k = beat < 0.5 ? beat * 2 : undefined; mood = 'bravo'; }
        else { pose = w.id === duel.winner ? 'comemorar' : 'ajoelhar'; mood = w.id === duel.winner ? 'feliz' : 'cansado'; }
      } else if (w.life) {
        w.face = w.life.face;
        // no Labirinto ninguém fica parado: vai e volta no corredor
        if (w.life.place === 'maze' && w.life.doing === 'tarefa' && !this.stage.calm) { const r = Math.sin(this.t * 0.9 + w.life.at * 20); w.view.x = w.x + r * 46; w.face = Math.cos(this.t * 0.9 + w.life.at * 20) > 0 ? 1 : -1; }
      }
      const patrol = w.life?.place === 'maze' && w.life.doing === 'tarefa' && !w.path.length && !w.order && this.held?.id !== w.id && !this.stage.calm;
      const x = patrol ? w.x + Math.sin(this.t * 0.9 + w.life!.at * 20) * 46 : w.x;
      w.view.visible = alpha > 0 && this.onScreen({ x: x - 40, y: w.y - 70, w: 80, h: 80 });
      if (w.aura) { w.aura.visible = w.view.visible; w.aura.position.set(x, w.y); w.aura.zIndex = w.y * 10 - 1; w.aura.alpha = 0.75; }
      if (w.shadow) { w.shadow.visible = w.view.visible && pose !== 'deitar_cama' && w.life?.doing !== 'banho' && this.held?.id !== w.id; w.shadow.position.set(x, w.y); w.shadow.zIndex = w.y * 10 - 2; }
      w.star = Math.max(0, w.star - dt);
      if (!w.view.visible) { w.bubble.visible = false; continue; }
      w.bubble.show(w.order || w.path.length || this.held?.id === w.id || !w.life ? (w.star ? 'estrela' : null) : balloonOf(w.hero, w.life, s, now, w.star > 0));
      w.bubble.position.set(x + (pose === 'deitar_cama' || pose === 'deitar_chao' ? -20 * w.face : 12 * w.face), w.y - (pose === 'deitar_cama' || pose === 'deitar_chao' ? 20 : SITTING.includes(pose) ? 56 : 66));
      w.bubble.scale.set(Math.max(0.8, Math.min(1.5, 0.95 / this.view.z)));
      w.bubble.update(dt);
      w.view.position.set(x, w.y);
      w.view.zIndex = this.held?.id === w.id ? 1e6 : w.y * 10 + (w.life?.dx ?? 0) * 0.01;
      w.view.scale.set(SIZE * w.face, SIZE);
      w.view.update(dt, { pose, mood, k });
    }
    if (duel && duel.t > 5.2) {
      for (const id of [duel.a, duel.b]) { const w = this.walkers.get(id); if (w?.order === 'duelo') { w.order = null; if (w.life) this.go(w, s); } }
      this.duel = null;
    }
    if (this.march) {
      this.marchT += dt;
      if (!this.marchSent && ((!waiting && this.marchT > 0.6) || this.marchT > 8)) { this.marchSent = true; this.hooks.onMarchDone(); }
    }
  }

  /** Pegadas do Portão até a escada, que secam em 40 minutos. */
  private drawMud(k: number) {
    this.mud.clear();
    if (k <= 0) return;
    const from = this.plan.yard.x + YARD.gate * this.plan.yard.w + 20;
    for (let i = 0; from + i * 13 < STAIRS_X; i++) this.mud.ellipse(from + i * 13, i % 2 ? -4 : -8, 3.4, 1.5).fill({ color: 0x3a281c, alpha: 0.55 * k * (0.5 + (i % 3) * 0.25) });
  }

  private drawMarks(s: GameState) {
    const g = this.marks.clear();
    const box = (r: Box, color: number, a: number) => g.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 6).fill({ color, alpha: a * 0.28 }).stroke({ color, width: 3, alpha: a });
    const e = this.edit;
    if (this.target) { const r = this.plan.rooms.find((q) => q.room === this.target); if (r) box(r, 0xfbbf24, 0.95); }
    if (e?.tab === 'salas') for (const r of this.plan.rooms) { const on = e.room === r.room; if (on || !e.room || roomFloor(s, e.room) === r.floor) box(r, on ? 0xfbbf24 : 0x38bdf8, on ? 1 : 0.5); }
    if (e?.tab === 'enfeites') for (const [id, p] of this.decorPoints()) {
      const on = e.spot === id;
      const full = !!hallOf(s).decor[id];
      g.circle(p.x, p.y - 12, on ? 15 : 11).fill({ color: full ? 0x34d399 : 0x38bdf8, alpha: on ? 0.75 : 0.45 }).stroke({ color: on ? 0xfbbf24 : 0xffffff, width: 2 });
    }
    // placas: tamanho de leitura em qualquer zoom; de muito longe só os andares interessam
    const show = this.view.z > 0.5;
    for (const p of this.plates) {
      const q = this.toScreen(p.x, p.y);
      p.text.visible = show && q.y > -20 && q.y < this.stage.height && q.x > -200 && q.x < this.stage.width;
      if (p.text.visible) p.text.position.set(Math.round(q.x), Math.round(q.y));
    }
    for (const w of this.walkers.values()) {
      const on = w.view.visible && (this.hover === w.id || this.held?.id === w.id || this.view.z > 1.9);
      let tag = this.tags.get(w.id);
      if (!on) { if (tag) tag.visible = false; continue; }
      if (!tag) {
        tag = new Text({ text: w.hero.name, style: { fontFamily: 'system-ui, sans-serif', fontSize: 11, fontWeight: '600', fill: RARITY_INFO[w.hero.rarity].color, stroke: { color: '#140f20', width: 3.5, join: 'round' } }, resolution: 2 });
        tag.anchor.set(0.5, 1);
        this.labels.addChild(tag);
        this.tags.set(w.id, tag);
      }
      const q = this.toScreen(w.view.x, w.y - 66);
      tag.visible = true;
      tag.position.set(Math.round(q.x), Math.round(q.y));
    }
  }
  /** Andares para os botões, de cima para baixo. */
  floors(): { id: number; name: string }[] { return Array.from({ length: this.plan.floors + 2 }, (_, i) => ({ id: this.plan.floors - i, name: floorName(this.plan.floors - i) })); }
  /** Onde está um herói na tela (para avisos). */
  where(id: string) { const w = this.walkers.get(id); return w ? this.toScreen(w.x, w.y - 60) : null; }
  placeOf(id: string): Place | null { return this.walkers.get(id)?.life?.place ?? null; }

  destroy() { this.book.destroy(); }
}
