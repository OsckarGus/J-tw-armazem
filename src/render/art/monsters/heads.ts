import { mix, rgba, shade } from '../../palette';
import { cel, flat, inkOf, inside, line, outline, oval, round, shape, type Ctx } from '../brush';

/** Cabeças de monstros e chefes, nas mesmas unidades da cabeça dos heróis (100 de altura, pescoço na origem). */
export type HeadDraw = (ctx: Ctx, color: string, glow: string) => void;

const glowEye = (ctx: Ctx, x: number, y: number, rx: number, ry: number, c: string) => {
  ctx.save();
  ctx.shadowColor = c;
  ctx.shadowBlur = 16;
  flat(ctx, oval(x, y, rx, ry), c);
  ctx.restore();
  flat(ctx, oval(x + 0.5, y, rx * 0.45, ry * 0.5), '#ffffff');
};
const slit = (ctx: Ctx, c: string, y = -44) => {
  flat(ctx, shape([-26, y - 7], [44, y - 9], [42, y + 7], [-24, y + 6]), '#120d1a');
  glowEye(ctx, 0, y, 7, 3.6, c);
  glowEye(ctx, 28, y - 1, 6, 3.6, c);
};
const cranium = () => shape([0, -98], [34, -98, 47, -74, 46, -46], [44, -20, 24, 0, 8, 0], [-14, 0, -42, -18, -46, -46], [-48, -74, -34, -98, 0, -98]);
const hood = (ctx: Ctx, c: string) => {
  const p = shape([-6, -116], [42, -116, 62, -70, 54, -30], [50, -6, 30, 8, 8, 10], [-26, 12, -54, -4, -56, -36], [-62, -84, -46, -112, -6, -116]);
  cel(ctx, p, c, { shade: 9, rim: 3 });
  const hole = shape([4, -92], [36, -90, 46, -60, 42, -36], [36, -12, 18, -2, 8, -2], [-12, -4, -30, -22, -30, -44], [-30, -74, -18, -92, 4, -92]);
  flat(ctx, hole, '#130e1d');
  outline(ctx, hole, shade(c, -0.5), 3);
};
const crown = (ctx: Ctx, c: string, y = -88) => {
  cel(ctx, shape([-38, y + 8], [-44, y - 24], [-24, y - 6], [-16, y - 34], [2, y - 8], [14, y - 38], [26, y - 8], [44, y - 26], [42, y + 6], [0, y + 18, -38, y + 8]), c, { shade: 5, rim: 3 });
  for (const x of [-20, 4, 28]) flat(ctx, oval(x, y + 3, 3.6), '#ef4444');
};
const horns = (ctx: Ctx, c: string, s = 1) => {
  cel(ctx, shape([-32, -84], [-62 * s, -98, -58 * s, -140], [-36, -124, -16, -94]), c, { shade: 5, rim: 2 });
  cel(ctx, shape([34, -84], [66 * s, -98, 62 * s, -140], [40, -124, 18, -94]), c, { shade: 5, rim: 2 });
};
const helm = (ctx: Ctx, c: string, glow: string) => {
  cel(ctx, shape([0, -106], [42, -106, 53, -78, 50, -44], [48, -16, 30, 4, 12, 8], [-14, 6, -46, -12, -50, -44], [-54, -80, -38, -106, 0, -106]), c, { shade: 9, rim: 3.4, depth: 0.34 });
  slit(ctx, glow);
  outline(ctx, line([10, -104], [13, -54]), shade(c, -0.45), 3);
  for (const y of [-24, -15, -6]) outline(ctx, line([0, y], [24, y - 1]), '#171020', 2.6);
};
const fangs = (ctx: Ctx, x: number, y: number, w: number, up = false) => {
  for (const d of [-1, 1]) flat(ctx, shape([x + d * w - 4, y], [x + d * w + 4, y], [x + d * w, y + (up ? -15 : 11)]), '#fbf3df');
};

export const HEADS = {
  goblin(ctx, c, glow) {
    for (const s of [-1, 1]) cel(ctx, shape([s * 34, -62], [s * 70, -84, s * 92, -74], [s * 74, -52, s * 36, -38]), s < 0 ? c : shade(c, -0.15), { shade: 5, rim: 2 });
    const p = shape([0, -88], [34, -90, 46, -66, 44, -44], [40, -18, 26, 0, 12, 2], [-12, 2, -38, -14, -42, -44], [-44, -74, -28, -88, 0, -88]);
    cel(ctx, p, c, { shade: 8, rim: 2.4 });
    glowEye(ctx, -6, -46, 9, 6.4, glow);
    glowEye(ctx, 27, -47, 8, 6, glow);
    outline(ctx, line([-20, -60], [6, -50]), inkOf(c), 4.5);
    outline(ctx, line([42, -61], [17, -50]), inkOf(c), 4.5);
    cel(ctx, shape([8, -44], [28, -30, 20, -22], [8, -18, 4, -26]), shade(c, 0.1), { shade: 3, rim: 1, ink: 2 });
    const m = shape([-16, -18], [10, -8, 36, -20], [26, -2, 10, -2], [-8, -4, -16, -18]);
    flat(ctx, m, '#3b0d17');
    fangs(ctx, 11, -14, 12, true);
    outline(ctx, m, inkOf(c), 2);
  },
  caveira(ctx, c, glow) {
    const p = shape([0, -96], [38, -96, 48, -72, 45, -50], [44, -36, 32, -32, 30, -24], [30, -4], [-8, -4], [-10, -22], [-40, -26, -46, -52], [-48, -80, -32, -96, 0, -96]);
    cel(ctx, p, c, { shade: 8, rim: 3 });
    for (const [x, w] of [[-10, 13], [25, 11]]) { flat(ctx, oval(x, -47, w, 13), '#1a1020'); glowEye(ctx, x + 1, -46, 4.6, 5, glow); }
    flat(ctx, shape([9, -32], [14, -22], [4, -22]), '#1a1020');
    for (let i = 0; i < 5; i++) outline(ctx, line([-4 + i * 7, -17], [-4 + i * 7, -5]), shade(c, -0.6), 2);
    outline(ctx, line([-8, -17], [30, -17]), shade(c, -0.6), 2);
  },
  lich(ctx, c, glow) { hood(ctx, c); HEADS.caveira(ctx, '#ece7dc', glow); crown(ctx, '#fbbf24', -92); },
  ogro(ctx, c, glow) {
    const p = shape([0, -84], [36, -86, 52, -58, 50, -36], [54, -10, 32, 8, 12, 10], [-20, 10, -48, -6, -46, -36], [-50, -66, -30, -84, 0, -84]);
    for (const s of [-1, 1]) cel(ctx, oval(s * 46, -44, 11, 14), c, { shade: 3, rim: 1 });
    cel(ctx, p, c, { shade: 9, rim: 3 });
    glowEye(ctx, -6, -48, 6.5, 5, glow);
    glowEye(ctx, 26, -48, 6, 5, glow);
    outline(ctx, line([-24, -62], [12, -55], [44, -63]), inkOf(c), 7);
    cel(ctx, oval(13, -33, 11, 8), shade(c, 0.12), { shade: 3, rim: 1, ink: 2.2 });
    outline(ctx, line([-20, -12], [12, -20, 42, -12]), '#3b0d17', 5);
    fangs(ctx, 12, -11, 20, true);
    cel(ctx, shape([-10, -82], [4, -112], [18, -84]), '#2a1a14', { shade: 3, rim: 1 });
  },
  sentinela(ctx, c, glow) {
    cel(ctx, round(-44, -92, 90, 88, 14), c, { shade: 10, rim: 4, depth: 0.34 });
    flat(ctx, round(-30, -62, 72, 26, 8), '#1a120c');
    glowEye(ctx, 14, -49, 11, 9, glow);
    for (const [x, y] of [[-36, -84], [38, -84], [-36, -14], [38, -14]]) flat(ctx, oval(x, y, 3.6), shade(c, -0.5));
    flat(ctx, shape([-44, -24], [-16, -30, -8, -6], [-44, -4]), rgba('#b4532a', 0.55));
    cel(ctx, round(-8, -112, 18, 24, 4), shade(c, -0.15), { shade: 3, rim: 2 });
  },
  capataz(ctx, c, glow) {
    helm(ctx, c, glow);
    for (const [x, y, h, a] of [[-34, -84, 44, -0.5], [-10, -98, 58, -0.12], [16, -98, 50, 0.16], [38, -84, 36, 0.5]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      cel(ctx, shape([-9, 6], [-11, -h * 0.6], [0, -h], [11, -h * 0.6], [9, 6]), '#8cecff', { shade: 5, rim: 4 });
      ctx.restore();
    }
  },
  vane(ctx, c, glow) {
    cel(ctx, shape([4, -100], [-30, -156, -78, -118], [-88, -60, -66, -22], [-56, -70, -20, -92]), '#c0262d', { shade: 8, rim: 3 });
    helm(ctx, c, glow);
    outline(ctx, line([-48, -62], [2, -76, 50, -64]), '#fbbf24', 5);
  },
  arcebispo(ctx, _c, glow) {
    HEADS.sem_rosto(ctx, '#3b3740', glow);
    cel(ctx, shape([-40, -66], [-52, -104, 2, -166], [58, -104, 46, -66], [2, -54, -40, -66]), '#e9dfcb', { shade: 9, rim: 3 });
    outline(ctx, line([3, -152], [3, -66]), '#d97706', 6);
    outline(ctx, line([-18, -104], [24, -104]), '#d97706', 6);
    flat(ctx, shape([-40, -66], [2, -54, 46, -66], [45, -56], [2, -43, -40, -55]), '#fbbf24');
  },
  soberano(ctx, c, glow) { horns(ctx, '#2a2238', 1.1); helm(ctx, c, glow); crown(ctx, '#8b6f2d', -92); },
  sem_rosto(ctx, c, glow) {
    hood(ctx, c);
    glowEye(ctx, -6, -46, 6, 4.4, glow);
    glowEye(ctx, 24, -47, 5.4, 4.4, glow);
  },
  arquivista(ctx, c) {
    hood(ctx, c);
    const face = shape([4, -84], [30, -84, 38, -60, 34, -38], [28, -14, 12, -6, 8, -6], [-10, -10, -22, -26, -22, -46], [-22, -70, -14, -84, 4, -84]);
    cel(ctx, face, '#d8c9b2', { shade: 7, rim: 2 });
    cel(ctx, shape([-26, -62], [6, -68, 42, -64], [41, -42], [6, -46, -25, -40]), '#f5eeda', { shade: 3, rim: 1 });
    for (const x of [-6, 24]) flat(ctx, shape([x - 3, -44], [x + 3, -44], [x + 1, -26], [x - 1, -26]), 'rgba(127,29,29,0.75)');
    outline(ctx, line([4, -19], [18, -20]), '#5b3a2a', 2.4);
  },
  reflexo(ctx, c, glow) {
    const p = cranium();
    cel(ctx, p, mix(c, '#e0e7ff', 0.62), { shade: 12, rim: 5 });
    inside(ctx, p, () => {
      for (const [a, b, d, e] of [[-46, -80, 20, -20], [-20, -100, 46, -50], [-48, -30, 10, 0]]) outline(ctx, line([a, b], [d, e]), 'rgba(255,255,255,0.75)', 3);
      outline(ctx, line([8, -100], [-4, -62], [14, -44], [2, 0]), '#312e81', 3);
    });
    glowEye(ctx, -12, -48, 8, 4, glow);
    glowEye(ctx, 26, -42, 5, 9, '#f472b6');
  },
  comandante(ctx, c, glow) {
    helm(ctx, c, glow);
    cel(ctx, shape([-50, -70], [0, -96, 54, -72], [60, -60], [4, -78, -56, -58]), '#1f2937', { shade: 4, rim: 2 });
    cel(ctx, shape([-6, -102], [10, -138], [22, -100]), '#fbbf24', { shade: 3, rim: 2 });
    outline(ctx, line([26, -84], [44, -20]), '#171020', 3.4);
  },
  valquiria(ctx, c, glow) {
    const gold = '#f1c75b';
    cel(ctx, shape([-44, -60], [-66, 10, -38, 50], [-20, 30, -18, -10]), '#f4e3a8', { shade: 7, rim: 2 });
    cel(ctx, cranium(), '#f0d5bd', { shade: 8, rim: 2 });
    glowEye(ctx, -8, -40, 7, 5.5, glow);
    glowEye(ctx, 26, -41, 6, 5.5, glow);
    outline(ctx, line([6, -14], [20, -15]), '#8a3b45', 3);
    cel(ctx, shape([0, -106], [44, -106, 52, -76, 48, -54], [18, -66, 12, -36], [6, -66, -48, -50], [-54, -84, -36, -106, 0, -106]), c, { shade: 8, rim: 3 });
    outline(ctx, line([-48, -56], [4, -72, 47, -58]), gold, 5);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cel(ctx, shape([s * 42, -74 + i * 9], [s * (78 - i * 9), -104 + i * 14, s * (92 - i * 14), -142 + i * 26], [s * (56 - i * 5), -108 + i * 12, s * 38, -90 + i * 9]), '#ffffff', { shade: 4, rim: 1 });
  },
  arquiteto(ctx, c, glow) {
    const p = shape([2, -116], [52, -70], [40, -16], [6, 4], [-34, -16], [-48, -70]);
    cel(ctx, p, c, { shade: 10, rim: 4 });
    inside(ctx, p, () => {
      for (const l of [[[2, -116], [6, 4]], [[-48, -70], [52, -70]], [[-48, -70], [6, -40]], [[52, -70], [6, -40]]] as const) outline(ctx, line([...l[0]], [...l[1]]), rgba(glow, 0.8), 2.4);
    });
    glowEye(ctx, 6, -56, 13, 13, glow);
  },
  crupie(ctx, c, glow) {
    cel(ctx, cranium(), '#f5f0e6', { shade: 8, rim: 2 });
    for (const [x, k] of [[-10, '#dc2626'], [26, '#111827']] as const) { flat(ctx, shape([x, -62], [x + 9, -46], [x, -30], [x - 9, -46]), k); flat(ctx, oval(x, -46, 2.6), '#ffffff'); }
    outline(ctx, line([-18, -22], [10, -2, 40, -24]), '#7f1d1d', 5);
    for (const x of [-6, 4, 14, 24]) outline(ctx, line([x, -18], [x, -9]), '#7f1d1d', 2);
    cel(ctx, shape([-66, -74], [4, -58, 72, -76], [66, -88], [4, -76, -62, -86]), c, { shade: 4, rim: 2 });
    cel(ctx, shape([-36, -82], [-42, -148], [4, -138, 50, -150], [42, -84], [4, -72, -36, -82]), c, { shade: 9, rim: 3 });
    flat(ctx, shape([-37, -84], [4, -74, 43, -86], [44, -100], [4, -88, -38, -98]), glow);
  },
  tecela(ctx, c, glow) {
    cel(ctx, shape([-44, -80], [-84, -10, -58, 60], [-34, 30, -24, -10]), '#1f1226', { shade: 6, rim: 2 });
    cel(ctx, cranium(), '#f3e6ea', { shade: 8, rim: 2 });
    for (const [x, y, r] of [[-10, -44, 7], [26, -45, 6.4], [-16, -62, 4], [30, -62, 4], [8, -70, 4.4]]) glowEye(ctx, x, y, r, r * 0.8, glow);
    for (let i = 0; i < 4; i++) outline(ctx, line([-2 + i * 7, -20], [1 + i * 7, -10]), c, 2.4);
    outline(ctx, line([-6, -15], [26, -15]), '#5b1230', 2.6);
    cel(ctx, shape([-48, -50], [-56, -104, 2, -108], [60, -104, 48, -52], [30, -82, 6, -84], [-28, -82, -48, -50]), '#1f1226', { shade: 8, rim: 3 });
    for (const s of [-1, 1]) outline(ctx, line([s * 20, -106], [s * 46, -146]), '#f9a8d4', 4);
  },
  juiz(ctx, c) {
    cel(ctx, cranium(), '#cfc6b8', { shade: 9, rim: 3 });
    cel(ctx, shape([-46, -62], [4, -70, 48, -64], [47, -42], [4, -48, -46, -40]), '#1f2937', { shade: 3, rim: 1 });
    outline(ctx, line([-6, -18], [12, -23, 30, -17]), '#4b3a2a', 4);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) cel(ctx, oval(s * 48 + 2, -70 + i * 22, 13, 12), '#f4f1ea', { shade: 4, rim: 1 });
    cel(ctx, shape([-50, -66], [-54, -112, 2, -112], [58, -112, 52, -66], [28, -86, 2, -84], [-26, -86, -50, -66]), '#f4f1ea', { shade: 8, rim: 2 });
    flat(ctx, oval(3, -98, 7), c);
  },
  escriba(ctx, c, glow) {
    hood(ctx, c);
    cel(ctx, shape([4, -86], [32, -86, 40, -60, 34, -36], [28, -14, 12, -6, 8, -6], [-10, -10, -22, -26, -22, -46], [-22, -72, -12, -86, 4, -86]), '#efe3cd', { shade: 6, rim: 2 });
    for (const x of [-6, 25]) { flat(ctx, oval(x, -46, 11), '#20140e'); glowEye(ctx, x, -46, 7, 7, glow); outline(ctx, oval(x, -46, 12), '#fbbf24', 4); }
    for (const y of [-26, -19, -12]) outline(ctx, line([-4, y], [24 - (y + 26), y]), '#7c2d12', 2);
  },
  gemeos(ctx, c, glow) {
    const p = cranium();
    cel(ctx, p, '#f1f5f9', { shade: 9, rim: 3 });
    inside(ctx, p, () => flat(ctx, shape([9, -110], [60, -110], [60, 10], [9, 10]), c));
    glowEye(ctx, -12, -46, 8, 4, c);
    glowEye(ctx, 28, -46, 7, 4, glow);
    outline(ctx, line([9, -98], [9, 0]), '#0f172a', 3);
    horns(ctx, c, 0.8);
  },
  primeiro(ctx, c, glow) {
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 26;
    outline(ctx, oval(2, -56, 78), glow, 5); ctx.restore();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; outline(ctx, line([2 + Math.cos(a) * 82, -56 + Math.sin(a) * 82], [2 + Math.cos(a) * (i % 2 ? 94 : 106), -56 + Math.sin(a) * (i % 2 ? 94 : 106)]), glow, 4); }
    const p = cranium();
    cel(ctx, p, c, { shade: 9, rim: 4 });
    outline(ctx, line([8, -96], [8, -58]), glow, 4);
    flat(ctx, oval(8, -46, 5), glow);
    outline(ctx, line([-28, -40], [-10, -32, 2, -40]), '#57534e', 3);
    outline(ctx, line([16, -40], [26, -32, 38, -40]), '#57534e', 3);
  },
  mestre_caido(ctx, c, glow) { HEADS.sem_rosto(ctx, c, glow); cel(ctx, shape([4, -88], [40, -88, 44, -52, 38, -34], [30, -10, 10, -4], [10, -46]), '#e2e8f0', { shade: 6, rim: 2 }); glowEye(ctx, 25, -47, 5, 4, glow); outline(ctx, line([30, -84], [20, -62], [32, -40]), '#1e293b', 2.4); },
  cavaleiro(ctx, c, glow) { horns(ctx, '#111827', 0.9); helm(ctx, c, glow); },
} satisfies Record<string, HeadDraw>;
export type HeadId = keyof typeof HEADS;
