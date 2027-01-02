import { CanvasSource, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Joint, Pose } from './doll/skeleton';
import { blend, solve } from './doll/skeleton';
import { hiddenIn, type Doll } from './doll/doll';
import { ESSENTIAL, blinking, poseOf, type PoseId } from './doll/poses';
import type { Mood } from './doll/head';
import type { Act, Foe } from './monsters/figures';
import type { Part, Puppet } from './puppet';
import type { ArtQuality } from './quality';
import { shelfPack } from './sheet';
import { makeCanvas } from './textures';

type Cut = { texture: Texture; ax: number; ay: number };

/** Folhas de peças de uma cena: cada corpo é pintado uma vez, e quem repete o corpo usa a mesma folha. */
export class SheetBook {
  private sheets = new Map<string, Map<string, Cut>>();
  /** `res`: pixels por unidade do boneco. */
  constructor(private res: number) {}

  private cut(source: CanvasSource, p: Part, x: number, y: number): Cut {
    const [bx, by, w, h] = p.box;
    return { texture: new Texture({ source, frame: new Rectangle(x, y, w, h) }), ax: -bx / w, ay: -by / h };
  }

  private paint(parts: Part[]): Map<string, Cut> {
    const sizes = parts.map((p) => ({ w: p.box[2], h: p.box[3] }));
    const { at, w, h } = shelfPack(sizes, 1000 / this.res, 3);
    const [canvas, ctx] = makeCanvas(w * this.res, h * this.res);
    const source = new CanvasSource({ resource: canvas, resolution: this.res, scaleMode: 'linear' });
    const cuts = new Map<string, Cut>();
    parts.forEach((p, i) => {
      const { x, y } = at[i];
      ctx.save();
      ctx.scale(this.res, this.res);
      ctx.translate(x - p.box[0], y - p.box[1]);
      p.draw(ctx);
      ctx.restore();
      cuts.set(p.id, this.cut(source, p, x, y));
    });
    return cuts;
  }

  of(puppet: Puppet): Map<string, Cut> {
    let s = this.sheets.get(puppet.key);
    if (!s) this.sheets.set(puppet.key, (s = this.paint(puppet.parts)));
    return s;
  }
  /** Peça avulsa que troca durante a cena: rosto e objeto na mão. */
  single(key: string, part: Part): Cut {
    let s = this.sheets.get(key);
    if (!s) this.sheets.set(key, (s = this.paint([part])));
    return s.get(part.id)!;
  }

  destroy() {
    for (const s of this.sheets.values()) for (const c of s.values()) c.texture.destroy(true);
    this.sheets.clear();
  }
}

/** Um corpo na cena: um sprite por peça, mexidos pelo esqueleto. A origem é o chão. */
export class PuppetView extends Container {
  protected sprites = new Map<string, { s: Sprite; bone: string }>();
  constructor(protected book: SheetBook, puppet: Puppet) {
    super();
    this.sortableChildren = true;
    const cuts = book.of(puppet);
    for (const p of puppet.parts) this.add(p, cuts.get(p.id)!);
  }

  protected add(p: Part, cut: Cut) {
    const s = new Sprite(cut.texture);
    s.anchor.set(cut.ax, cut.ay);
    s.zIndex = p.z;
    this.addChild(s);
    this.sprites.set(p.id, { s, bone: p.bone });
    return s;
  }

  protected place(joints: Record<string, Joint>, hidden: (id: string) => boolean) {
    for (const [id, { s, bone }] of this.sprites) {
      const j = joints[bone];
      s.visible = !!j && !hidden(id);
      if (!s.visible) continue;
      s.position.set(j.x, j.y);
      s.rotation = j.r;
      if (j.sx !== undefined) s.scale.set(j.sx, j.sy);
    }
  }
}

export interface HeroState { pose: PoseId; mood: Mood; /** Andamento de golpes e quedas (0 a 1). */ k?: number }

/** Herói vivo na cena: troca de pose sem estalo, pisca e muda de expressão. */
export class HeroView extends PuppetView {
  private clock: number;
  private now: Pose;
  private from: Pose;
  private mixT = 1;
  private id: PoseId | null = null;
  private faceKey = '';
  private propKey: string | null = null;
  private since = 0;

  constructor(book: SheetBook, readonly doll: Doll, private q: ArtQuality, private calm = false) {
    super(book, doll);
    // cada um respira e pisca no próprio ritmo
    this.clock = doll.look.blink * 7.3;
    this.now = this.from = poseOf('parado', { t: 0 });
    this.update(0, { pose: 'parado', mood: 'normal' });
  }

  update(dt: number, st: HeroState) {
    this.clock += dt;
    this.since += dt;
    if (st.pose !== this.id) {
      this.from = this.now;
      this.mixT = this.id ? 0 : 1;
      this.id = st.pose;
    } else if (this.since < 1 / this.q.poseFps - 0.002 && this.mixT >= 1) return;
    this.mixT = Math.min(1, this.mixT + this.since / (st.k === undefined ? 0.22 : 0.07));
    this.since = 0;
    const still = st.k === undefined && (this.calm || (this.q.idle === 'essenciais' && !ESSENTIAL.includes(st.pose)));
    this.now = blend(this.from, poseOf(st.pose, { t: still ? 0.4 : this.clock, k: st.k, cls: this.doll.look.cls }), this.mixT);
    const pose = this.now;
    const eyes = pose.eyes === 'abertos' && blinking(this.clock, this.doll.look.blink) ? 'fechados' : pose.eyes;
    const key = `${this.doll.key}:rosto:${st.mood}:${eyes}`;
    if (key !== this.faceKey) this.swap('rosto', this.doll.face(st.mood, eyes), (this.faceKey = key));
    const prop = pose.hold && pose.hold !== 'arma' ? pose.hold : null;
    if (prop !== this.propKey) {
      this.propKey = prop;
      if (prop) this.swap('objeto', this.doll.prop(prop), `objeto:${prop}:${this.doll.size}:${Math.round(this.doll.dims.hand)}`);
    }
    this.place(solve(this.doll.dims, pose), (id) => hiddenIn(pose, id) || (id === 'objeto' && !prop));
  }

  private swap(id: string, part: Part, key: string) {
    const cut = this.book.single(key, part);
    const had = this.sprites.get(id);
    if (!had) return void this.add(part, cut);
    had.s.texture = cut.texture;
    had.s.anchor.set(cut.ax, cut.ay);
  }
}

/** Monstro, elite ou chefe na cena. */
export class FoeView extends PuppetView {
  private clock: number;
  constructor(book: SheetBook, readonly foe: Foe, seed = 0) {
    super(book, foe.puppet);
    this.clock = seed;
    this.update(0, 'parado');
  }
  update(dt: number, act: Act, k?: number) {
    this.clock += dt;
    this.place(this.foe.joints(act, this.clock, k), this.foe.hidden);
  }
}
