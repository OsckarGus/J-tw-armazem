import type { BiomeId } from '../../game/towerLore';
import { GROUND_TOP } from '../../game/battle/engine';
import { BiomeScenery } from '../biomes';
import type { GraphicsQuality, LightLayer } from '../lighting';
import { rgba } from '../palette';
import { FAR_W, FLOOR_TILE, ROOM_W, colonnadeStrip, deepStrip, floorTexture, fogOf, frontColumn, roomStrip } from './planes';
import { PLANE_SPEED, VANISH, VIEW_H, VIEW_W, WALL_SPEED, project, scaleAt, tiles } from './scene';
import { QUALITY } from './quality';

type Ctx = CanvasRenderingContext2D;
const hash = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
const FLOOR_H = VIEW_H - GROUND_TOP;

/** Salas da Torre em 2.5D: céu, planos com parallax, parede com arcos, chão em perspectiva e neblina. */
export class HdScenery extends BiomeScenery {
  private planes: number;
  private fog: string;
  /** Opacidade das colunas da frente: somem quando a luta começa, para nunca esconder ninguém. */
  private frontA = 1;
  private arches: number[] = [];
  private floorCache?: HTMLCanvasElement;
  private floorAt = NaN;

  constructor(id: BiomeId, quality: GraphicsQuality) {
    super(id, quality);
    this.planes = QUALITY[quality].planes;
    this.fog = fogOf(id);
  }

  /** Um corredor de arcos, com uma sala fechada de vez em quando. */
  private variant = (i: number): 0 | 1 | 2 => (hash(i * 3 + 1) < 0.58 ? 0 : hash(i * 7 + 2) < 0.6 ? 1 : 2);

  override drawBack(ctx: Ctx, cam: number, t: number) {
    const time = this.quality === 'baixo' ? 0 : t;
    const b = this.def;
    this.lights.length = 0;
    this.arches.length = 0;
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
    g.addColorStop(0, b.sky?.[0] ?? b.light.ambient);
    g.addColorStop(1, b.sky?.[1] ?? this.fog);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, GROUND_TOP);

    if (this.planes >= 3) for (const [x] of tiles(cam, PLANE_SPEED.deep, FAR_W)) ctx.drawImage(deepStrip(this.id), x, 0);
    if (this.planes >= 2) for (const [x] of tiles(cam, PLANE_SPEED.colonnade, FAR_W)) ctx.drawImage(colonnadeStrip(this.id), x, 0);
    for (const [x, i] of tiles(cam, WALL_SPEED, ROOM_W)) {
      const v = this.variant(i);
      ctx.drawImage(roomStrip(this.id, v), x, 0);
      if (v === 0) {
        this.arches.push(x + 96);
        this.lights.push({ x: x + 96, y: 66, r: 46, color: b.light.torch, intensity: 0.4 });
      }
    }
    for (const [x, i] of tiles(cam, WALL_SPEED, ROOM_W)) {
      this.decor(ctx, x + 20, time, i * 2);
      this.decor(ctx, x + 164, time, i * 2 + 1);
    }
    this.drawFloor(ctx, cam);
    if (this.base === 'catedral') this.water(ctx, cam, time);

    const f0 = Math.floor((cam - 60) / 74);
    for (let i = f0; i < f0 + 7; i++) {
      const k = hash(i);
      const p = project(i * 74 + k * 40, GROUND_TOP + 12 + Math.round(((k * 7) % 1) * 44), cam);
      this.floorDecor(ctx, Math.round(p.x), Math.round(p.y), time, i);
    }
    // neblina de profundidade: some conforme o chão chega perto
    const f = ctx.createLinearGradient(0, GROUND_TOP - 26, 0, GROUND_TOP + 34);
    f.addColorStop(0, rgba(this.fog, 0));
    f.addColorStop(0.42, rgba(this.fog, 0.42));
    f.addColorStop(1, rgba(this.fog, 0));
    ctx.fillStyle = f;
    ctx.fillRect(0, GROUND_TOP - 26, VIEW_W, 60);
  }

  /** Uma faixa por linha: a mesma textura, esticada conforme a profundidade. */
  private drawFloor(ctx: Ctx, cam: number) {
    if (this.quality !== 'baixo') return this.stretch(ctx, cam, GROUND_TOP);
    // no Baixo o chão fica pronto em 320×76 e só é refeito quando a câmera anda um pixel
    const at = Math.round(cam);
    if (!this.floorCache) {
      this.floorCache = document.createElement('canvas');
      this.floorCache.width = VIEW_W;
      this.floorCache.height = FLOOR_H;
    }
    if (at !== this.floorAt) {
      const c = this.floorCache.getContext('2d')!;
      c.imageSmoothingEnabled = false;
      this.stretch(c, at, 0);
      this.floorAt = at;
    }
    ctx.drawImage(this.floorCache, 0, GROUND_TOP);
  }

  private stretch(ctx: Ctx, cam: number, top: number) {
    const tex = floorTexture(this.id);
    for (let r = 0; r < FLOOR_H; r++) {
      const s = scaleAt(GROUND_TOP + r + 0.5);
      const left = cam + VANISH.x - VANISH.x / s;
      ctx.drawImage(tex, ((left % FLOOR_TILE) + FLOOR_TILE) % FLOOR_TILE, r, VIEW_W / s, 1, 0, top + r, VIEW_W, 1);
    }
  }

  /** Feixes que entram pelos arcos (só no Ultra). */
  beams(layer: LightLayer, t: number) {
    if (this.quality !== 'ultra') return;
    for (const x of this.arches) layer.addCone(x - 10, 22, Math.PI / 2 - 0.35, 0.5, 130, this.def.light.torch, 0.4, t);
  }

  /** Brasas que sobem das chamas. `emit` recebe a posição na tela. */
  embers(dt: number, emit: (x: number, y: number) => void) {
    for (const l of this.lights) if (l.flicker && l.flicker >= 0.1 && l.y < GROUND_TOP && Math.random() < dt * 5) emit(l.x, l.y - 4);
  }

  override drawFront(ctx: Ctx, cam: number, t: number) {
    super.drawFront(ctx, cam, this.quality === 'baixo' ? 0 : t);
    if (this.planes < 2 || this.frontA <= 0.01) return;
    ctx.globalAlpha = this.frontA;
    for (const [x, i] of tiles(cam, PLANE_SPEED.front, 340)) ctx.drawImage(frontColumn(this.id), x + 190 + Math.round(hash(i) * 70), -4);
    ctx.globalAlpha = 1;
  }

  marching(on: boolean, dt: number) {
    this.frontA = Math.max(0, Math.min(1, this.frontA + (on ? dt * 2 : -dt * 3)));
  }
}
