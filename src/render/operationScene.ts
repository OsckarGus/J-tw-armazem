import { QUALITY } from './hd2d/quality';
import type { GiftItem, Hero, Operation } from '../types';
import { CHAPTER_MONSTERS } from '../data/monsters';
import { HOME_WORLDS } from '../data/memories';
import { operationById, type OperationBiome } from '../data/operations';
import { ACTION_MS, BLOCK_MS, SCROLL_BLOCKS, WOUNDED_AT, actionMs, type OpEvent, type OpEventKind } from '../game/operations/operations';
import { mulberry32 } from '../game/rng';
import { LightLayer, type GraphicsQuality } from './lighting';
import { FOOT, HEROIC_SCALE, attackFrame, drawWeaponQuality, gearOf, heroSprite, type Anim } from './heroSprite';
import { clockHour, dayPhase, nightLevel } from './island/nature';
import { monsterSprite } from './monsterSprite';
import { mix, rgba, shade } from './palette';
import { Particles } from './particles';

export const SCENE_W = 320;
export const SCENE_H = 180;
export const SCENE_SCALE = 3;

type Ctx = CanvasRenderingContext2D;
export type SceneKind = Exclude<OpEventKind, 'suprimento' | 'ferido'>;

/** O que está acontecendo agora: o último evento manda; luta e achado duram 6 min (o duelo de elite, 12) e a marcha segue. */
export function sceneNow(events: OpEvent[], now: number): { kind: SceneKind; hp: Record<string, number>; fallen?: string } {
  const last = events[events.length - 1];
  if (!last) return { kind: 'viagem', hp: {} };
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === 'suprimento') continue;
    if (e.kind === 'ferido') break;
    if (e.kind === 'queda') return Object.values(last.hp).some((v) => v > 0) && now - e.at > ACTION_MS ? { kind: 'viagem', hp: last.hp } : { kind: 'queda', hp: last.hp, fallen: e.heroId };
    if ((e.kind === 'combate' || e.kind === 'elite' || e.kind === 'descoberta') && now - e.at > actionMs(e.kind)) break;
    return { kind: e.kind, hp: last.hp };
  }
  return { kind: 'viagem', hp: last.hp };
}

const GROUND = 132;
const px = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

const LOOK: Record<Exclude<OperationBiome, 'mundo_natal'>, { sky: [string, string]; far: string; mid: string; ground: string; fleck: string }> = {
  floresta: { sky: ['#5aa9d6', '#cfeccb'], far: '#3f7d4f', mid: '#24552f', ground: '#4b7a38', fleck: '#6aa24a' },
  ruinas: { sky: ['#7d8fb3', '#e6d3a8'], far: '#8c8064', mid: '#6b6250', ground: '#7d7050', fleck: '#978a63' },
  neve: { sky: ['#7fa6c9', '#e8f1f8'], far: '#a9bfd3', mid: '#5b7b8d', ground: '#dfe9f2', fleck: '#b8cbdc' },
  fenda: { sky: ['#0a0614', '#4a1230'], far: '#2b1230', mid: '#1a0d22', ground: '#33172f', fleck: '#8f2740' },
  costa: { sky: ['#4fb0e0', '#fbe8c0'], far: '#2f7fb5', mid: '#8a7a5c', ground: '#dcc48a', fleck: '#c3a868' },
};

/** Cores do lugar. O mundo natal nasce da cor de cada mundo: céu em crepúsculo e chão queimado. */
const lookOf = (b: OperationBiome, color: string) =>
  b !== 'mundo_natal' ? LOOK[b] : { sky: [mix(color, '#12101f', 0.78), mix(color, '#2a2038', 0.3)] as [string, string], far: mix(color, '#1b1730', 0.55), mid: mix(color, '#14121f', 0.72), ground: mix(color, '#2a2430', 0.68), fleck: mix(color, '#2a2430', 0.35) };

function canvas(w: number, h: number, draw: (c: Ctx) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

/** Fundo distante (parallax 0,2), em faixa que se repete a cada 320 px. */
function makeFar(b: OperationBiome, color: string) {
  const L = lookOf(b, color);
  const rng = mulberry32(b.length * 97);
  return canvas(SCENE_W, GROUND, (c) => {
    if (b === 'costa') {
      px(c, 0, 84, SCENE_W, GROUND - 84, L.far);
      px(c, 0, 84, SCENE_W, 1, '#bfe6f5');
      for (let i = 0; i < 60; i++) px(c, rng() * 312, 87 + rng() * 40, 5 + rng() * 8, 1, i % 3 ? shade(L.far, 0.18) : shade(L.far, 0.45));
      // ilha de casa, ao longe
      for (let i = 0; i < 46; i++) px(c, 210 + i, 84 - Math.round(Math.sin((i / 45) * Math.PI) * 9), 1, 10, '#4d7f63');
      return;
    }
    if (b === 'mundo_natal') {
      // lua partida e pedaços do mundo suspensos no ar
      for (let y = -17; y <= 17; y++) {
        const w = Math.round(Math.sqrt(17 * 17 - y * y));
        px(c, 232 - w + (y > 2 ? 5 : 0), 34 + y + (y > 2 ? 3 : 0), w * 2, 1, mix(color, '#ffffff', 0.45 - y * 0.012));
      }
      for (const [x, y, w] of [[34, 46, 34], [112, 30, 22], [168, 58, 28], [284, 66, 24]]) {
        for (let k = 0; k < 9; k++) px(c, x + k * (w / 20), y + k, w - k * (w / 10), 1, k < 2 ? mix(color, L.far, 0.35) : shade(L.far, -0.05 * k));
        px(c, x + w * 0.3, y - 9, 4, 9, L.far);
        px(c, x + w * 0.55, y - 5, 6, 5, L.far);
      }
    }
    if (b === 'fenda') {
      // rasgos de luz no vazio e lajes soltas
      for (const [x, top, len] of [[48, 6, 92], [150, 20, 70], [262, 2, 104]]) {
        for (let k = 0; k < len; k++) {
          const w = 1 + Math.round(Math.sin((k / len) * Math.PI) * 6);
          const at = x + Math.round(Math.sin(k * 0.35) * 3 + Math.sin(k * 0.11) * 5);
          px(c, at - w - 2, top + k, w * 2 + 4, 1, rgba('#ff2d4d', 0.28));
          px(c, at - w, top + k, w * 2, 1, '#e11d48');
          px(c, at - Math.ceil(w / 2), top + k, Math.ceil(w), 1, '#ffd5dc');
        }
      }
      for (const [x, y, w] of [[92, 40, 26], [196, 62, 32], [300, 34, 18], [14, 74, 24]]) {
        px(c, x, y, w, 4, shade(L.far, 0.3));
        px(c, x + 2, y + 4, w - 5, 4, L.far);
        px(c, x + 6, y + 8, w - 14, 4, shade(L.far, -0.3));
      }
    }
    // cordilheiras: soma de senos com período de 320 px para emendar sem costura
    for (const [k, base, amp] of [[0, 70, 20], [1, 92, 12]] as const) {
      const col = mix(L.far, L.sky[1], 0.45 - k * 0.35);
      for (let x = 0; x < SCENE_W; x++) {
        const a = (x / SCENE_W) * Math.PI * 2;
        const y = Math.round(base - Math.abs(Math.sin(a * (2 + k) + k)) * amp - Math.sin(a * (5 + k * 2)) * amp * 0.35);
        px(c, x, y, 1, GROUND - y, col);
        if (b === 'neve') px(c, x, y, 1, 3 + ((x * 7) % 4), '#f8fbff');
        if (b === 'floresta' && x % 6 < 3) px(c, x, y - 2 - ((x * 5) % 3), 1, 4, col);
      }
    }
    if (b === 'ruinas') {
      for (const x of [40, 150, 250]) {
        const col = mix(L.far, L.sky[1], 0.2);
        px(c, x, 62, 7, 60, col);
        px(c, x + 26, 70, 7, 52, col);
        px(c, x - 2, 58, 22 + (x % 13), 6, col);
        px(c, x, 62, 1, 60, shade(col, 0.2));
      }
    }
  });
}

/** Meio (parallax 0,6): árvores, colunas, pinheiros ou palmeiras. */
function makeMid(b: OperationBiome, color: string) {
  const L = lookOf(b, color);
  return canvas(SCENE_W, GROUND + 4, (c) => {
    const base = GROUND + 2;
    const spots = [14, 62, 118, 167, 224, 279];
    spots.forEach((x, i) => {
      const h = 40 + ((i * 17) % 26);
      if (b === 'floresta') {
        px(c, x, base - h - 20, 8, h + 20, '#4a3322');
        px(c, x, base - h - 20, 2, h + 20, '#6b4a30');
        px(c, x - 3, base - 4, 14, 4, '#3b2819');
        for (const [dx, dy, w, hh] of [[-20, -26, 48, 22], [-14, -38, 36, 16], [-26, -14, 58, 10]]) {
          px(c, x + dx, base - h + dy, w, hh, L.mid);
          px(c, x + dx + 4, base - h + dy, w - 16, 3, shade(L.mid, 0.2));
          for (let k = 0; k < w; k += 7) px(c, x + dx + k, base - h + dy + hh, 4, 2 + (k % 3), L.mid);
        }
      } else if (b === 'neve') {
        px(c, x + 2, base - 10, 4, 10, '#4a3a30');
        for (let k = 0; k < 6; k++) {
          const w = 34 - k * 5;
          px(c, x + 4 - w / 2, base - 14 - k * 9, w, 9, k % 2 ? L.mid : shade(L.mid, -0.18));
          px(c, x + 4 - w / 2, base - 14 - k * 9, w, 3, '#f1f6fb');
        }
      } else if (b === 'ruinas') {
        const broken = i % 2 === 1;
        const top = base - h - (broken ? 0 : 26);
        px(c, x, top, 14, base - top, L.mid);
        px(c, x, top, 3, base - top, shade(L.mid, 0.2));
        px(c, x + 11, top, 3, base - top, shade(L.mid, -0.3));
        for (let y = top + 8; y < base; y += 12) px(c, x, y, 14, 1, shade(L.mid, -0.35));
        px(c, x - 3, base - 6, 20, 6, shade(L.mid, -0.2));
        if (broken) px(c, x + 8, top, 6, 7, 'rgba(0,0,0,0)');
        else px(c, x - 3, top - 5, 20, 5, shade(L.mid, 0.12));
        px(c, x + 2, top + 12, 5, 9, '#5f7d45');
      } else if (b === 'fenda') {
        // monólitos do Sistema, com a linha vermelha do contador
        const top = base - h - 18;
        for (let y = top; y < base; y++) px(c, x + Math.round((y - top) * (i % 2 ? 0.12 : -0.08)), y, 13, 1, L.mid);
        for (let y = top; y < base; y++) px(c, x + Math.round((y - top) * (i % 2 ? 0.12 : -0.08)), y, 2, 1, shade(L.mid, 0.3));
        for (let k = 0; k < 4; k++) px(c, x + 4, top + 9 + k * 6, 3 + ((i * 7 + k * 5) % 5), 1, '#fb7185');
      } else if (b === 'mundo_natal') {
        if (i % 2) {
          // casa queimada, com a luz acesa por dentro
          px(c, x - 10, base - 30, 34, 30, L.mid);
          for (let k = 0; k < 12; k++) if (k < 6 || k > 8) px(c, x - 13 + k * 1.6, base - 31 - k, 40 - k * 3.2, 1, shade(L.mid, -0.2));
          px(c, x - 10, base - 30, 2, 30, shade(L.mid, 0.2));
          px(c, x - 2, base - 21, 6, 7, color);
          px(c, x + 11, base - 15, 7, 15, shade(L.mid, -0.45));
        } else {
          // arco partido com estandarte do mundo
          const top = base - h - 14;
          px(c, x, top, 9, base - top, L.mid);
          px(c, x, top, 2, base - top, shade(L.mid, 0.25));
          px(c, x + 9, top, 20, 7, L.mid);
          px(c, x + 29, top + 2, 4, 3, L.mid);
          px(c, x + 12, top + 7, 11, 22, mix(color, '#14121f', 0.25));
          px(c, x + 15, top + 12, 5, 5, mix(color, '#ffffff', 0.5));
          for (let k = 0; k < 11; k += 3) px(c, x + 12 + k, top + 29, 2, 2 + (k % 2) * 3, mix(color, '#14121f', 0.25));
        }
      } else if (i % 2) {
        // rochas da praia
        px(c, x - 6, base - 12, 30, 12, L.mid);
        px(c, x, base - 18, 16, 7, L.mid);
        px(c, x, base - 18, 12, 2, shade(L.mid, 0.3));
        px(c, x + 14, base - 9, 10, 9, shade(L.mid, -0.25));
      } else {
        for (let k = 0; k < h; k += 3) px(c, x + Math.sin(k * 0.04) * 8, base - k - 3, 4, 3, k % 6 ? '#8b6a42' : '#75562f');
        const tx = x + Math.sin(h * 0.04) * 8 + 2;
        for (const [dx, dy] of [[-1, -0.3], [1, -0.3], [-0.8, 0.3], [0.8, 0.3], [-0.3, -0.7], [0.4, -0.7]]) {
          for (let k = 0; k < 18; k++) px(c, tx + dx * k, base - h + dy * k + k * k * 0.022, 3, 2, k % 5 ? '#3f8f4a' : '#2f7038');
        }
      }
    });
  });
}

function makeGround(b: OperationBiome, color: string) {
  const L = lookOf(b, color);
  const rng = mulberry32(b.length * 11 + 3);
  return canvas(SCENE_W, SCENE_H - GROUND, (c) => {
    const h = SCENE_H - GROUND;
    for (let y = 0; y < h; y++) px(c, 0, y, SCENE_W, 1, shade(L.ground, -0.28 * (1 - y / h)));
    for (let i = 0; i < 150; i++) {
      const y = rng() * h;
      px(c, rng() * 318, y, 1 + Math.round((y / h) * 3), 1, rng() < 0.5 ? L.fleck : shade(L.ground, -0.3));
    }
    // trilha batida
    for (let x = 0; x < SCENE_W; x += 2) px(c, x, 14 + Math.round(Math.sin((x / SCENE_W) * Math.PI * 4) * 2), 2, 15, rgba(b === 'neve' ? '#a8bccd' : '#4a3a24', 0.25));
    px(c, 0, 0, SCENE_W, 1, shade(L.ground, -0.45));
  });
}

interface Layers {
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  ground: HTMLCanvasElement;
}
const cache = new Map<string, Layers>();
const layersOf = (b: OperationBiome, color: string) => {
  const key = `${b}${color}`;
  let l = cache.get(key);
  if (!l) cache.set(key, (l = { far: makeFar(b, color), mid: makeMid(b, color), ground: makeGround(b, color) }));
  return l;
};

/** Encena a operação: nenhuma regra acontece aqui, só o desenho do que a linha do tempo já decidiu. */
export class OperationScene {
  private t = 0;
  private cam = 0;
  private particles = new Particles();
  private lights: LightLayer | null;
  private biome: OperationBiome;
  /** Cor do mundo natal (vazia nos outros lugares). */
  private color: string;
  private layers: Layers;
  private dropT = Infinity;
  private gift: GiftItem = 'racao';
  private target: string | null = null;
  private guarded = false;
  /** Onde cada herói foi desenhado neste quadro (os presentes caem em cima deles). */
  private pos = new Map<string, { x: number; y: number }>();
  private kind: SceneKind = 'viagem';
  hour = clockHour;

  constructor(private op: Operation, private heroes: Hero[], quality: GraphicsQuality) {
    const t = operationById(op.templateId)!;
    this.biome = t.biome;
    this.color = t.home ? HOME_WORLDS[t.home].color : '';
    this.layers = layersOf(this.biome, this.color);
    this.lights = quality !== 'baixo' ? new LightLayer(SCENE_W, SCENE_H) : null;
    this.particles.density = QUALITY[quality].particles;
  }

  /** Presente do Mestre chegando: caixote de paraquedas, frasco no alvo ou pergaminho que se abre. */
  drop(item: GiftItem, targetId: string | null) {
    this.gift = item;
    this.target = targetId;
    this.dropT = 0;
  }

  private strip(ctx: Ctx, img: HTMLCanvasElement, y: number, k: number) {
    const off = -Math.floor((this.cam * k) % SCENE_W);
    ctx.drawImage(img, off, y);
    ctx.drawImage(img, off + SCENE_W, y);
  }

  draw(ctx: Ctx, dt: number, events: OpEvent[], now: number) {
    this.t += dt;
    const beat = sceneNow(events, now);
    if (beat.kind !== this.kind) {
      this.kind = beat.kind;
      this.particles.list = [];
    }
    this.pos.clear();
    this.guarded = events.some((e) => e.item === 'pergaminho' && now - e.at <= SCROLL_BLOCKS * BLOCK_MS);
    const moving = beat.kind === 'viagem' || beat.kind === 'retorno';
    if (moving) this.cam += dt * 22;
    this.ambient(dt);
    this.particles.update(dt);
    const sky = dayPhase(this.hour());
    const night = nightLevel(this.hour());
    const L = lookOf(this.biome, this.color);

    ctx.save();
    ctx.setTransform(SCENE_SCALE, 0, 0, SCENE_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, mix(L.sky[0], '#0b1030', night * 0.85));
    g.addColorStop(1, mix(L.sky[1], '#1c2a55', night * 0.8));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCENE_W, GROUND);
    if (night > 0.5) for (let i = 0; i < 40; i++) if (Math.sin(this.t * 1.5 + i * 3) > -0.6) px(ctx, (i * 83) % SCENE_W, (i * 37) % 66, 1, 1, '#e0e7ff');
    // sol ou lua
    const hr = this.hour();
    const arc = night > 0.5 ? (((hr + 24 - 19) % 24) / 11) * SCENE_W : ((hr - 5) / 15) * SCENE_W;
    px(ctx, arc - 6, 26 + Math.pow((arc - 160) / 160, 2) * 40, 12, 12, night > 0.5 ? '#e2e8f0' : '#fff3c4');
    this.strip(ctx, this.layers.far, 0, 0.2);
    this.strip(ctx, this.layers.mid, 0, 0.6);
    this.strip(ctx, this.layers.ground, GROUND, 1);
    if (this.biome === 'costa') for (let i = 0; i < 8; i++) px(ctx, ((i * 47 + this.t * 6) % 340) - 10, GROUND - 6 + Math.sin(this.t * 1.4 + i) * 2, 26, 2, 'rgba(255,255,255,0.55)');

    const alive = this.heroes.filter((h) => (beat.hp[h.id] ?? 1) > 0);
    const glow: { x: number; y: number; r: number; color: string; a: number }[] = [];
    if (beat.kind === 'acampamento') this.camp(ctx, alive, beat.hp, glow);
    else if (beat.kind === 'combate' || beat.kind === 'elite') this.fight(ctx, alive, beat.hp, dt, beat.kind === 'elite', glow);
    else if (beat.kind === 'queda') this.fallen(ctx, alive, beat.hp, beat.fallen, glow);
    else {
      if (beat.kind === 'descoberta') this.chest(ctx, glow);
      alive.forEach((h, i) => this.hero(ctx, h, 150 - i * 25 + (moving ? 20 : -22), GROUND + 24 + (i % 2) * 8, moving ? 'walk' : 'idle', beat.hp[h.id] ?? 1, i));
    }
    this.present(ctx, dt, glow);
    this.particles.draw(ctx);

    if (sky.tintAlpha > 0.005) {
      ctx.fillStyle = rgba(sky.tint, sky.tintAlpha);
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    }
    if (night > 0) this.night(ctx, night, glow, alive.length);
    ctx.restore();
  }

  private night(ctx: Ctx, night: number, glow: { x: number; y: number; r: number; color: string; a: number }[], n: number) {
    if (!this.lights) {
      ctx.fillStyle = `rgba(10,14,46,${night * 0.35})`;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      return;
    }
    this.lights.begin('#0a0e2e', night * 0.6);
    if (n) this.lights.add({ x: 135, y: GROUND + 14, r: 78, color: '#fde68a', intensity: 0.55 * night, flicker: 0.04 }, this.t);
    for (const l of glow) this.lights.add({ x: l.x, y: l.y, r: l.r, color: l.color, intensity: l.a * night, flicker: 0.08 }, this.t);
    this.lights.composite(ctx);
  }

  private hero(ctx: Ctx, h: Hero, x: number, y: number, anim: Anim, hp: number, i: number, face = 1, frame?: number) {
    const hurt = hp < WOUNDED_AT;
    // mancando: passo mais lento e corpo que afunda num dos pés
    const limp = hurt && anim === 'walk' ? Math.max(0, Math.sin(this.t * 5 + i)) * 2 : 0;
    const f = frame ?? Math.floor((this.t + i * 0.13) / (anim === 'walk' ? (hurt ? 0.17 : 0.11) : 0.35));
    const spr = heroSprite(h.appearance, h.heroClass, { size: 'heroic', anim, frame: f, blink: (this.t + i) % 3.7 < 0.12, gear: gearOf(h) });
    const X = Math.round(x);
    const Y = Math.round(y + limp);
    this.pos.set(h.id, { x: X, y: Y });
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(X - 9, Math.round(y) - 1, 18, 3);
    ctx.save();
    ctx.translate(X, Y);
    ctx.scale(face * HEROIC_SCALE, HEROIC_SCALE);
    ctx.drawImage(spr, -16, FOOT - 48);
    drawWeaponQuality(ctx, spr, h.equipment.weapon.quality, -16, FOOT - 48, this.t + i);
    if (hurt) {
      // bandagem na testa e no braço, com mancha
      const down = anim === 'sit' ? 9 : 0;
      px(ctx, -6, down - 37, 11, 2, '#f5f0e1');
      px(ctx, 1, down - 37, 2, 1, '#dc2626');
      px(ctx, -10, down - 24, 4, 3, '#f5f0e1');
    }
    ctx.restore();
    if (this.guarded) this.shield(ctx, X, Y - 15, i);
    px(ctx, X - 10, Y - 37, 20, 4, '#0b0b12');
    px(ctx, X - 9, Y - 36, 18, 2, '#3f1d1d');
    px(ctx, X - 9, Y - 36, Math.ceil(18 * hp), 2, hp > 0.5 ? '#22c55e' : hp > WOUNDED_AT ? '#facc15' : '#ef4444');
  }

  private camp(ctx: Ctx, alive: Hero[], hp: Record<string, number>, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    const fx = 160;
    const fy = GROUND + 28;
    glow.push({ x: fx, y: fy - 6, r: 90, color: '#f97316', a: 1 });
    // barraca
    for (let k = 0; k < 26; k++) px(ctx, 232 - k, GROUND - 18 + k, k * 2, 1, k % 5 ? '#8a5a3a' : '#a06c48');
    px(ctx, 228, GROUND - 4, 8, 12, '#3b2417');
    const seats = [[-34, 0], [34, 0], [-58, 8], [58, 8], [0, -10]];
    alive.forEach((h, i) => this.hero(ctx, h, fx + seats[i % 5][0], fy + seats[i % 5][1], 'sit', hp[h.id] ?? 1, i, seats[i % 5][0] > 0 ? -1 : 1));
    px(ctx, fx - 9, fy - 2, 18, 3, '#4b5563');
    px(ctx, fx - 7, fy - 4, 14, 3, '#6b4423');
    for (let i = 0; i < 5; i++) {
      const h = 6 + Math.round(Math.abs(Math.sin(this.t * 9 + i * 1.7)) * 8) - Math.abs(i - 2) * 2;
      px(ctx, fx - 6 + i * 2.6, fy - 4 - h, 3, h, i % 2 ? '#f97316' : '#fbbf24');
      if (h > 7) px(ctx, fx - 5 + i * 2.6, fy - 6, 1, 3, '#fffbeb');
    }
    if (Math.random() < 0.15) this.particles.emit(fx, fy - 12, 1, ['#fbbf24', '#f97316'], { speed: 16, life: 1.2, angle: -Math.PI / 2, spread: 0.8 });
  }

  private fight(ctx: Ctx, alive: Hero[], hp: Record<string, number>, dt: number, elite: boolean, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    const kinds = CHAPTER_MONSTERS[this.op.chapter] ?? CHAPTER_MONSTERS[0];
    // duelo: dois guardiões iguais, em espelho, com aura dourada
    const n = elite ? 2 : 1 + (this.op.seed % 3);
    const beat = 0.9;
    for (let i = 0; i < n; i++) {
      // investe, bate e recua; de vez em quando pisca ao levar o golpe
      const k = ((this.t + i * 0.3) % beat) / beat;
      const hit = k > 0.55 && k < 0.68;
      const lunge = k < 0.25 ? Math.sin((k / 0.25) * Math.PI) * 12 : 0;
      const spr = monsterSprite(kinds[(this.op.seed + (elite ? 0 : i)) % kinds.length], this.op.chapter, hit, k < 0.25 ? 'attack' : hit ? 'hurt' : 'idle', k < 0.25 ? Number(k > 0.06) : Math.floor(this.t * 4 + i));
      const x = 192 + i * 28 - lunge + (hit ? 3 : 0);
      const y = GROUND + 26 + (i % 2) * 9;
      if (elite) {
        ctx.strokeStyle = `rgba(251,191,36,${0.45 + 0.3 * Math.sin(this.t * 5 + i * Math.PI)})`;
        ctx.beginPath();
        ctx.ellipse(Math.round(x), y, 16, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        glow.push({ x, y: y - 12, r: 34, color: '#fbbf24', a: 0.9 });
        if (Math.random() < dt * 8) this.particles.emit(x + (Math.random() - 0.5) * 20, y - 4, 1, ['#fbbf24', '#fde68a'], { speed: 22, life: 0.9, angle: -Math.PI / 2, spread: 0.4 });
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(Math.round(x) - 9, y - 1, 18, 3);
      ctx.save();
      ctx.translate(Math.round(x), y);
      ctx.scale(-HEROIC_SCALE, HEROIC_SCALE);
      ctx.drawImage(spr, -16, FOOT - 32);
      ctx.restore();
      if (hit && Math.random() < dt * 30) this.particles.emit(x - 8, y - 12, 5, ['#ffffff', '#fde68a', '#f97316'], { speed: 55, life: 0.35 });
    }
    alive.forEach((h, i) => {
      const k = (this.t + i * 0.22 + 0.45) % beat;
      const left = 0.25 - k;
      const swing = left > 0;
      this.hero(ctx, h, 152 - i * 26 + (swing ? 7 : 0), GROUND + 24 + (i % 2) * 9, swing ? 'attack' : 'guard', hp[h.id] ?? 1, i, 1, swing ? attackFrame(left) : undefined);
    });
  }

  private fallen(ctx: Ctx, alive: Hero[], hp: Record<string, number>, id: string | undefined, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    const x = 160;
    const y = GROUND + 26;
    px(ctx, x - 13, y - 2, 26, 4, 'rgba(0,0,0,0.35)');
    px(ctx, x - 9, y - 24, 18, 24, '#6b7280');
    px(ctx, x - 7, y - 27, 14, 3, '#6b7280');
    px(ctx, x - 9, y - 24, 2, 24, '#9ca3af');
    px(ctx, x - 1, y - 21, 3, 13, '#374151');
    px(ctx, x - 5, y - 17, 11, 3, '#374151');
    const name = this.op.snapshot.find((h) => h.heroId === id)?.name;
    glow.push({ x, y: y - 14, r: 46, color: '#bfdbfe', a: 0.8 });
    if (name) {
      ctx.font = '7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0b0b12';
      ctx.fillText(name, x + 1, y - 31);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillText(name, x, y - 32);
    }
    if (Math.random() < 0.12) this.particles.emit(x, y - 20, 1, ['#e0f2fe', '#bfdbfe'], { speed: 10, life: 2, angle: -Math.PI / 2, spread: 0.5 });
    alive.forEach((h, i) => this.hero(ctx, h, x - 34 - i * 26, y + (i % 2) * 7, 'sit', hp[h.id] ?? 1, i));
  }

  private chest(ctx: Ctx, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    const x = 176;
    const y = GROUND + 28;
    const p = 0.5 + 0.5 * Math.sin(this.t * 3);
    ctx.fillStyle = `rgba(253,224,71,${0.12 + 0.1 * p})`;
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 3 - i * 5, y - 50 + i * 3, 6 + i * 10, 38 - i * 3);
    px(ctx, x - 12, y - 1, 24, 3, 'rgba(0,0,0,0.35)');
    px(ctx, x - 11, y - 10, 22, 10, '#7c4a21');
    px(ctx, x - 11, y - 20, 22, 7, '#935b2b');
    px(ctx, x - 9, y - 13, 18, 3, '#fde047');
    px(ctx, x - 11, y - 10, 22, 1, '#fbbf24');
    for (const dx of [-11, -2, 8]) px(ctx, x + dx, y - 20, 3, 20, '#fbbf24');
    glow.push({ x, y: y - 14, r: 54, color: '#fde047', a: 1 });
    if (Math.random() < 0.2) this.particles.emit(x, y - 14, 1, ['#fde047', '#ffffff'], { speed: 22, life: 1, angle: -Math.PI / 2, spread: 1.4 });
  }

  /** Escudo azul do Pergaminho em volta do herói. */
  private shield(ctx: Ctx, x: number, y: number, i: number) {
    const a = 0.4 + 0.2 * Math.sin(this.t * 3 + i);
    ctx.fillStyle = `rgba(96,165,250,${a * 0.3})`;
    ctx.strokeStyle = `rgba(147,197,253,${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 14, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private present(ctx: Ctx, dt: number, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    if (this.gift === 'racao') return this.crate(ctx, dt, glow);
    if (this.dropT > 3.5) return;
    const before = this.dropT;
    this.dropT += dt;
    const bless = this.gift === 'bencao_mestre';
    if (bless || this.gift === 'pocao' || this.gift === 'elixir_sanidade') {
      const [main, light, line] = bless ? ['#fbbf24', '#fef3c7', '251,191,36'] : this.gift === 'pocao' ? ['#f87171', '#fecaca', '248,113,113'] : ['#a78bfa', '#ddd6fe', '167,139,250'];
      const p = (this.target && this.pos.get(this.target)) || { x: 140, y: GROUND + 24 };
      const y = p.y - 42 - (1 - Math.min(1, this.dropT / 1.4)) * 120;
      if (bless && this.dropT < 2.6) {
        // coluna de luz dourada sobre o herói
        const w = Math.round(Math.min(1, this.dropT / 0.5) * 9);
        ctx.fillStyle = `rgba(253,230,138,${0.45 * Math.min(1, (2.6 - this.dropT) / 0.8)})`;
        ctx.fillRect(p.x - w, 0, w * 2, p.y);
      }
      if (this.dropT < 1.4) {
        if (!bless) {
        px(ctx, p.x - 2, y - 9, 4, 3, '#d6b48a');
        px(ctx, p.x - 2, y - 6, 4, 3, '#e2e8f0');
        px(ctx, p.x - 4, y - 3, 8, 8, '#e2e8f0');
        px(ctx, p.x - 3, y - 1, 6, 5, this.gift === 'pocao' ? '#ef4444' : '#8b5cf6');
        px(ctx, p.x - 2, y, 1, 2, light);
        }
      } else {
        if (before < 1.4) this.particles.emit(p.x, p.y - 22, 30, [main, light, '#ffffff'], { speed: 45, life: 1.1 });
        const k = (this.dropT - 1.4) / 2.1;
        ctx.strokeStyle = `rgba(${line},${1 - k})`;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(p.x, p.y - 3 - ((k * 60 + i * 9) % 27), 12, 4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      glow.push({ x: p.x, y: y - 2, r: 34, color: main, a: 0.9 });
      return;
    }
    // pergaminho: abre no ar e solta runas azuis sobre o grupo
    const w = Math.round(Math.min(1, this.dropT / 0.8) * 60);
    const y = 66 + Math.sin(this.t * 2) * 2;
    ctx.globalAlpha = Math.min(1, 3.5 - this.dropT);
    px(ctx, 120 - w / 2, y, w, 18, '#f1e2b8');
    px(ctx, 120 - w / 2, y + 16, w, 2, '#c9b27a');
    for (let i = 0; i < Math.floor(w / 9); i++) px(ctx, 122 - w / 2 + i * 9, y + 5 + (i % 2) * 4, 5, 2, '#2563eb');
    for (const x of [120 - w / 2 - 3, 120 + w / 2 - 1]) px(ctx, x, y - 2, 4, 22, '#8a5a2b');
    ctx.globalAlpha = 1;
    glow.push({ x: 120, y: y + 9, r: 60, color: '#60a5fa', a: 0.9 });
    if (this.dropT > 0.8 && this.dropT < 2.4 && Math.random() < dt * 40) this.particles.emit(90 + Math.random() * 60, y + 18, 1, ['#60a5fa', '#bfdbfe'], { speed: 45, life: 1.2, angle: Math.PI / 2, spread: 0.5 });
  }

  private crate(ctx: Ctx, dt: number, glow: { x: number; y: number; r: number; color: string; a: number }[]) {
    if (this.dropT > 5) return;
    this.dropT += dt;
    const k = Math.min(1, this.dropT / 2.6);
    const land = GROUND + 36;
    const x = 96 + (k < 1 ? Math.sin(this.dropT * 3) * 7 : 0);
    const y = -30 + (land + 30) * k;
    ctx.globalAlpha = Math.min(1, 5 - this.dropT);
    if (k < 1) {
      for (let i = 0; i < 9; i++) px(ctx, x - 14 + i, y - 34 - i, 28 - i * 2, 1, i % 3 ? '#f8fafc' : '#ef4444');
      px(ctx, x - 14, y - 34, 28, 3, '#ef4444');
      for (let i = 0; i < 20; i++) {
        px(ctx, x - 13 + i * 0.5, y - 31 + i, 1, 1, '#d6d3d1');
        px(ctx, x + 12 - i * 0.5, y - 31 + i, 1, 1, '#d6d3d1');
      }
    } else if (this.dropT - dt < 2.6) this.particles.emit(x, land - 6, 36, ['#4ade80', '#bbf7d0', '#ffffff'], { speed: 60, life: 1 });
    px(ctx, x - 7, y - 12, 14, 12, '#a16207');
    px(ctx, x - 7, y - 12, 14, 2, '#ca8a04');
    px(ctx, x - 1, y - 10, 3, 8, '#f8fafc');
    px(ctx, x - 4, y - 7, 9, 3, '#f8fafc');
    ctx.globalAlpha = 1;
    glow.push({ x, y: y - 6, r: 36, color: '#4ade80', a: 0.9 });
  }

  private ambient(dt: number) {
    const r = Math.random;
    const p = this.particles;
    if (this.biome === 'neve' && r() < dt * 26) p.emit(r() * 340, -2, 1, ['#ffffff', '#e2ecf5'], { speed: 26, life: 7, angle: Math.PI / 2 + 0.35, spread: 0.4 });
    if (this.biome === 'floresta' && r() < dt * 2) p.emit(r() * 340, 40, 1, ['#65a30d', '#ca8a04'], { speed: 16, life: 6, angle: Math.PI / 2 + 0.6, spread: 0.5 });
    if (this.biome === 'ruinas' && r() < dt * 4) p.emit(r() * SCENE_W, 60 + r() * 80, 1, ['#e7d9b0', '#c8b88a'], { speed: 5, life: 4 });
    if (this.biome === 'costa' && r() < dt * 5) p.emit(r() * SCENE_W, GROUND - 4, 1, ['#ffffff', '#dbeafe'], { speed: 16, life: 1, angle: -Math.PI / 2, spread: 1, gravity: 30 });
  }
}
