import { statueOf, decorKind } from '../../game/islandLayout';
import type { DecorId, GameState, IslandTheme } from '../../types';
import { heroSprite } from '../heroSprite';
import { px } from '../island/props';
import { drawFlag } from './isoBuildings';
import { drawLamp, leafRamp, swayAt, windForce } from './isoNature';
import { Model, blocks, flat, planks } from './model';
import { Pix, blit, rgb, type IsoSprite } from './pix';
import { isoShadow } from './shadow';
import { SKINS, inTheme } from './themes';

/** Enfeites da Ilha (V9.0): cada um é um sprite pronto em cache; só chama, água, pano e runas se movem. */
type Ctx = CanvasRenderingContext2D;

const GREY = ['#7d828c', '#8b909a', '#9a9fa8', '#aaaeb6'];
const DARK = ['#4a4644', '#57534e', '#656059', '#746e66'];
const OAK = ['#7d5229', '#8f6032', '#a0703c'];

const cache = new Map<string, IsoSprite>();
const keep = (key: string, make: () => IsoSprite) => {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make()));
  return s;
};
/** Leva a âncora do modelo para o centro da base de `w` × `d`. */
const centred = (m: Model, w: number, d: number): IsoSprite => {
  const s = m.sprite('#1a1822');
  const [ax, ay] = m.p(w / 2, d / 2, 0);
  return { canvas: s.canvas, ax, ay };
};

const ART: Partial<Record<ReturnType<typeof decorKind>, () => IsoSprite>> = {
  estandarte: () => {
    const m = new Model(16, 12, 32, 26);
    m.box(0, 0, 0, 6, 6, 2, blocks(GREY, '#5f646e', 5, 3));
    return centred(m, 6, 6);
  },
  canteiro: () => {
    const m = new Model(26, 26, 60, 56);
    m.box(0, 0, 0, 16, 11, 2.5, planks(OAK, '#5c3a1e', 4), flat('#5b3a20'));
    ['#f472b6', '#fde047', '#ffffff', '#a78bfa', '#fb7185', '#7dd3fc', '#f472b6', '#fde047', '#ffffff'].forEach((c, i) => {
      const [x, y] = m.p(3 + (i % 3) * 5, 2.5 + Math.floor(i / 3) * 3, 2.5).map(Math.round);
      const h = 4 + ((i * 5) % 4);
      m.pix.rect(x, y - h, 1, h, '#3f8f3a');
      m.pix.rect(x - 1, y - 2, 3, 1, '#4aa548');
      m.pix.rect(x - 1, y - h - 2, 3, 3, c);
      m.pix.rect(x, y - h - 1, 1, 1, '#b45309');
    });
    return centred(m, 16, 11);
  },
  caixotes: () => {
    const m = new Model(28, 30, 60, 60);
    const wood = planks(OAK, '#4a2f1b', 4);
    const crate = (x: number, y: number, z: number, n: number) => {
      m.box(x, y, z, n, n, n * 0.8, wood, flat('#b57d43'));
      for (const f of [m.left(x, y + n, z, n, n * 0.8), m.right(x + n, y, z, n, n * 0.8)]) {
        m.on(f, 0, 0, f.nu, 1, flat('#5c3a1e'));
        m.on(f, 0, f.nv - 1, f.nu, 1, flat('#5c3a1e'));
      }
    };
    crate(0, 0, 0, 8);
    crate(9, 2, 0, 7);
    crate(1, 9, 0, 6);
    crate(2, 1, 6.4, 7);
    return centred(m, 15, 14);
  },
  braseiro: () => {
    const m = new Model(18, 24, 38, 44);
    for (const [x, y] of [[1, 1], [6, 1], [1, 6], [6, 6]]) m.box(x, y, 0, 1.4, 1.4, 6, flat('#3b3f4a'));
    m.box(0, 0, 6, 9, 9, 3, flat('#4b5160'), flat('#1c1310'));
    m.box(0, 0, 8, 9, 9, 1, flat('#6b7280'), flat('#2b1c14'));
    return centred(m, 9, 9);
  },
  fonte: () => {
    const m = new Model(44, 46, 90, 84);
    const stone = blocks(GREY, '#5f646e', 8, 4, 4);
    m.box(0, 0, 0, 22, 22, 4, stone, flat('#b9bec7'));
    m.fill(m.top(2, 2, 4.2, 18, 18), Object.assign((u: number, v: number) => rgb((u * 3 + v * 5) % 17 < 3 ? '#8fd0f3' : '#3f8fc4'), { raw: true }));
    m.box(9, 9, 4, 4, 4, 7, stone);
    m.box(6.5, 6.5, 11, 9, 9, 2, stone, flat('#b9bec7'));
    m.fill(m.top(7.5, 7.5, 13.2, 7, 7), Object.assign(() => rgb('#6db9e4'), { raw: true }));
    m.box(10, 10, 13, 2, 2, 4, flat('#aaaeb6'));
    return centred(m, 22, 22);
  },
  runa: () => {
    const m = new Model(22, 52, 48, 78);
    m.box(0, 0, 0, 12, 12, 2, blocks(DARK, '#33302d', 7, 4));
    m.box(3, 3, 2, 7, 6, 17, blocks(DARK, '#3a3633', 20, 9, 6));
    m.spire(3, 3, 19, 7, 6, 4, 0, flat('#746e66'));
    return centred(m, 12, 12);
  },
};

/** Copa larga, tronco retorcido e raízes à mostra. */
const ancient = (sway: number, theme: IslandTheme) => keep(`arvore|${theme}|${sway}`, () => {
  const p = new Pix(76, 92);
  for (let j = 0; j < 40; j++) {
    const w = j < 4 ? 9 - j : 5 - j * 0.05;
    const bend = Math.sin(j * 0.16) * 2.4;
    for (let i = -Math.ceil(w); i <= w; i++) p.set(Math.round(38 + i + bend), 87 - j, rgb(i < -2 ? '#8a5a30' : i > 2 ? '#4a2f1b' : (i + j) % 5 ? '#6b4423' : '#5c3a1e'));
  }
  for (const [x, d] of [[-12, 1], [11, -1], [-6, 1]]) for (let i = 0; i < 8; i++) p.rect(38 + x + i * d, 87 - (i >> 1), 2, 2, '#5c3a1e');
  p.rect(36, 64, 4, 6, '#2b1c14');
  const ramp = leafRamp(['#173f2a', '#1f5635', '#2b7040', '#3f8c4a', '#62ab58', '#93cb6c'], theme);
  [[-18, 42, 15, 11], [18, 44, 15, 11], [0, 40, 18, 11], [-14, 56, 15, 12], [14, 58, 15, 12], [0, 62, 17, 13], [-6, 74, 13, 10], [8, 74, 12, 9]].forEach(([dx, dy, rx, ry], i) =>
    p.ball(38 + dx + (dy > 50 ? sway : 0), 87 - dy, rx, ry, ramp, 60 + i));
  // cipós
  for (const [x, n] of [[22, 12], [54, 9], [30, 7]]) p.rect(x + sway, 52, 1, n, '#4f8f3f');
  return { canvas: p.outline('#10261a').canvas(), ax: 38, ay: 86 };
});

/** O boneco do herói em pedra, sobre um pedestal. Serve aos vivos e aos do Memorial: é só pedra. */
function statue(state: GameState, heroId: string, theme: IslandTheme): IsoSprite {
  const who = state.heroes.find((h) => h.id === heroId) ?? state.memorial.find((m) => m.heroId === heroId);
  return keep(`estatua|${theme}|${who ? heroId : ''}`, () => {
    const m = new Model(32, 72, 64, 104);
    m.box(0, 0, 0, 14, 14, 3, blocks(GREY, '#5f646e', 8, 4));
    m.box(2, 2, 3, 10, 10, 5, blocks(GREY, '#6b6f78', 8, 5, 3), flat('#b9bec7'));
    m.on(m.left(2, 12, 3, 10, 5), 4, 3, 8, 4, flat('#fbbf24'));
    const [cx, cy] = m.p(7, 7, 8).map(Math.round);
    if (who) {
      const spr = heroSprite(who.appearance, who.heroClass, { size: 'heroic', anim: 'idle', frame: 0, gray: true, gear: { id: heroId } });
      const d = new Uint32Array(spr.getContext('2d')!.getImageData(0, 0, spr.width, spr.height).data.buffer);
      const stone = theme === 'niflheim' ? ['#1f2430', '#333a49', '#4b5466', '#6b768c', '#94a1b8'] : theme === 'eldorado' ? ['#7a4f12', '#b7791f', '#d9a53a', '#f0cf6a', '#fdf0b8'] : ['#4b525d', '#6b727d', '#8b909a', '#a9aeb7', '#ccd0d6'];
      for (let y = 0; y < spr.height; y++) for (let x = 0; x < spr.width; x++) {
        const c = d[y * spr.width + x];
        if (c >>> 24 < 128) continue;
        const l = ((c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255)) / 765;
        m.pix.set(cx - (spr.width >> 1) + x, cy - 46 + y, rgb(stone[Math.min(4, Math.floor(l * 5.4))]));
      }
    } else {
      m.pix.ball(cx, cy - 12, 8, 13, GREY, 2);
      m.pix.ball(cx, cy - 29, 6, 6, GREY, 5);
    }
    return centred(m, 14, 14);
  });
}

const RISE: Record<string, number> = { estandarte: 20, lanterna: 16, canteiro: 5, caixotes: 11, braseiro: 11, arvore: 40, fonte: 15, estatua: 30, runa: 22 };
export const decorHeight = (id: DecorId) => RISE[decorKind(id)];

/** Luz própria do enfeite: altura, raio e cor. */
export function decorLight(id: DecorId, theme: IslandTheme): { up: number; r: number; color: string } | null {
  const torch = SKINS[theme].torch[2];
  const kind = decorKind(id);
  if (kind === 'braseiro') return { up: 14, r: 42, color: theme === 'livre' ? '#f97316' : torch };
  if (kind === 'lanterna') return { up: 17, r: 30, color: torch };
  if (kind === 'runa') return { up: 10, r: 24, color: '#22d3ee' };
  return null;
}

export function drawDecor(ctx: Ctx, state: GameState, id: DecorId, sx: number, sy: number, x: number, t: number, lit: boolean, rich: boolean) {
  const { theme, banner } = state.islandStyle;
  const kind = decorKind(id);
  if (kind === 'lanterna') return drawLamp(ctx, sx, sy, lit, t, theme);
  isoShadow(ctx, sx, sy, kind === 'fonte' ? 34 : kind === 'arvore' ? 26 : 15, decorHeight(id));
  if (kind === 'arvore') return blit(ctx, ancient(swayAt(t, x), theme), sx, sy);
  const who = statueOf(id);
  if (who !== null) return blit(ctx, statue(state, who, theme), sx, sy);
  if (kind === 'estandarte') {
    drawFlag(ctx, sx - 0.5, sy - 1, SKINS[theme].flag ?? banner, t, 21, theme === 'eldorado');
    return blit(ctx, keep(`${theme}|${kind}`, () => inTheme(theme, ART.estandarte!)), sx, sy);
  }
  blit(ctx, keep(`${theme}|${kind}`, () => inTheme(theme, ART[kind]!)), sx, sy);
  if (kind === 'braseiro') {
    const [core, body, halo] = theme === 'livre' ? ['#fef3c7', '#fbbf24', '#f97316'] : SKINS[theme].torch;
    for (let i = -6; i <= 6; i++) {
      const k = 1 - Math.abs(i) / 7;
      const h = k * 9 + Math.sin(t * 9 + i * 1.1 + x) * 1.8 * k + 0.5;
      for (const [f, c] of [[1, halo], [0.65, body], [0.32, core]] as const) {
        ctx.fillStyle = c;
        ctx.fillRect(sx + i / 2 + windForce() * f * Math.sin(t * 5), sy - 9.5 - h * f, 0.5, h * f);
      }
    }
  } else if (kind === 'fonte') {
    for (let i = 0; i < (rich ? 14 : 5); i++) {
      const k = (t * 0.9 + i / 14) % 1;
      const a = i * 2.4;
      const r = k * 6.5;
      px(ctx, sx + Math.cos(a) * r, sy - 17 - Math.sin(k * Math.PI) * 6 + k * k * 15 + Math.sin(a) * r * 0.5, 1, 1, k > 0.8 ? '#ffffff' : '#bfe6fb');
    }
  } else if (kind === 'runa') {
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.4 + i * 1.3));
      const y = sy - 6 - i * 3.5;
      px(ctx, sx - 3, y, i % 2 ? 2 : 1, 1, '#67e8f9');
      px(ctx, sx - 2, y + 1, i % 2 ? 1 : 2, 1, '#22d3ee');
      px(ctx, sx + 2, y - 0.5, 1, 2, '#22d3ee');
    }
    ctx.globalAlpha = 1;
  }
}
