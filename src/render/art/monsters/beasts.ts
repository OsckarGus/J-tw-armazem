import { mix, rgba, shade } from '../../palette';
import { cel, flat, inkOf, inside, line, outline, oval, pen, shape, type Ctx } from '../brush';
import type { Joint } from '../doll/skeleton';
import { byDepth, type Part } from '../puppet';
import type { Act, Foe } from './figures';

/** Monstros que não têm corpo de gente: cada um tem o próprio esqueleto. */
export type BeastId = 'slime' | 'bat' | 'spider' | 'ghost' | 'rei_slime' | 'dragao' | 'vigia' | 'raiz' | 'leviata';
type Solve = (act: Act, t: number, k: number) => Record<string, Joint>;
const O = { shade: 9, rim: 3, ink: 3.4 };
const J = (x: number, y: number, r = 0, sx?: number, sy?: number): Joint => ({ x, y, r, ...(sx === undefined ? {} : { sx, sy }) });
const wave = (t: number, per: number) => 0.5 - 0.5 * Math.cos((t / per) * Math.PI * 2);
/** Recua e avança: -1 no preparo, 1 no golpe. */
const lunge = (act: Act, k: number) => (act !== 'atacar' ? 0 : k < 0.3 ? -k / 0.3 : k < 0.5 ? -1 + ((k - 0.3) / 0.2) * 2 : 1 - (k - 0.5) / 0.5);
/** Cai de lado ao morrer. */
const fall = (act: Act, k: number) => (act === 'cair' ? Math.min(1, k * 1.3) : 0);

const eye = (ctx: Ctx, x: number, y: number, r: number, iris: string, angry = true) => {
  const white = oval(x, y, r, r * 1.08);
  flat(ctx, white, '#ffffff');
  inside(ctx, white, () => { flat(ctx, oval(x + r * 0.22, y + r * 0.1, r * 0.58, r * 0.68), iris); flat(ctx, oval(x + r * 0.26, y + r * 0.1, r * 0.28, r * 0.4), '#120c1c'); flat(ctx, oval(x, y - r * 0.3, r * 0.2), '#ffffff'); });
  outline(ctx, white, '#1b1324', 2.6);
  if (angry) outline(ctx, line([x - r * 1.1, y - r * 1.25], [x + r * 1.1, y - r * 0.75]), '#1b1324', 4.4);
};

function make(key: string, tall: number, list: [id: string, bone: string, z: number, box: Part['box'], draw: (ctx: Ctx) => void][], joints: Solve): Foe {
  const parts = list.map(([id, bone, z, box, draw]): Part => ({ id, bone, z, box, draw: (ctx) => { pen.k = 1.1; draw(ctx); pen.k = 1; } }));
  return { puppet: { key, parts: byDepth(parts), tall }, hidden: () => false, joints: (act, t, k = 0) => joints(act, t, k) };
}

function slime(key: string, c: string, king: boolean): Foe {
  const s = king ? 2.3 : 1;
  return make(key, 130 * s + (king ? 60 : 0), [
    ['corpo', 'corpo', 10, [-100 * s, -150 * s, 200 * s, 165 * s], (ctx) => {
      ctx.scale(s, s);
      const p = shape([0, -124], [46, -124, 84, -62, 84, -26], [86, 2, 50, 4, 0, 4], [-50, 4, -86, 2, -84, -26], [-84, -62, -46, -124, 0, -124]);
      cel(ctx, p, c, { shade: 15, rim: 5, ink: 3.4, depth: 0.22 });
      inside(ctx, p, () => { flat(ctx, oval(-30, -84, 20, 12, -0.6), 'rgba(255,255,255,0.6)'); flat(ctx, oval(-48, -62, 6, 8), 'rgba(255,255,255,0.5)'); flat(ctx, oval(0, -8, 62, 20), rgba(shade(c, 0.5), 0.4)); for (const [x, y, r] of [[-46, -26, 6], [54, -40, 8], [38, -84, 5]]) outline(ctx, oval(x, y, r), rgba('#ffffff', 0.5), 2); });
      eye(ctx, -6, -58, 15, '#14532d'); eye(ctx, 40, -60, 13, '#14532d');
      const m = shape([2, -32], [20, -24, 38, -34], [32, -12, 18, -12], [6, -14, 2, -32]);
      flat(ctx, m, '#4c0519'); outline(ctx, m, inkOf(c), 2.6);
      flat(ctx, shape([8, -29], [16, -26], [12, -19]), '#fff'); flat(ctx, shape([26, -27], [34, -31], [30, -21]), '#fff');
      if (king) { cel(ctx, shape([-38, -106], [-46, -150], [-22, -128], [-8, -162], [8, -128], [26, -160], [34, -128], [56, -146], [46, -102], [4, -92, -38, -106]), '#fbbf24', { shade: 6, rim: 3 }); for (const x of [-18, 6, 30]) flat(ctx, oval(x, -112, 5), '#ef4444'); }
    }],
  ], (act, t, k) => {
    const l = lunge(act, k);
    const hop = act === 'andar' ? Math.abs(Math.sin(t * 5)) : 0;
    const b = act === 'cair' ? -fall(act, k) * 0.72 : act === 'ferido' ? -0.16 : (wave(t, 1.3) - 0.5) * 0.12 + hop * 0.18 - 0.05 + l * 0.15;
    return { corpo: J(l * 26 * s, -hop * 22 * s, 0, 1 - b * 0.8, 1 + b) };
  });
}

function bat(key: string, c: string): Foe {
  const wing = (ctx: Ctx) => {
    const p = shape([0, -12], [-50, -66, -128, -58], [-110, -26, -116, 8], [-90, -10, -74, 20], [-54, 0, -38, 26], [-22, 10, 0, 16]);
    cel(ctx, p, shade(c, -0.2), O);
    for (const [x, y] of [[-116, 8], [-74, 20], [-38, 26]]) outline(ctx, line([-4, -8], [x * 0.6, -36, x, y]), shade(c, -0.6), 3);
  };
  return make(key, 150, [
    ['asaF', 'asaF', 1, [-20, -80, 160, 120], (ctx) => { ctx.scale(-1, 1); wing(ctx); }],
    ['asaN', 'asaN', 12, [-140, -80, 160, 120], wing],
    ['corpo', 'corpo', 10, [-60, -80, 120, 130], (ctx) => {
      for (const x of [-22, 20]) cel(ctx, shape([x - 12, -30], [x - 6, -74, x + (x < 0 ? -14 : 14), -76], [x + 14, -46, x + 14, -28]), c, O);
      const p = shape([0, -44], [36, -44, 42, -4], [38, 36, 0, 42], [-38, 36, -42, -4], [-36, -44, 0, -44]);
      cel(ctx, p, c, O);
      flat(ctx, oval(4, 18, 20, 16), rgba(shade(c, 0.4), 0.5));
      eye(ctx, -10, -10, 10, '#dc2626'); eye(ctx, 20, -11, 9, '#dc2626');
      flat(ctx, shape([-8, 8], [6, 13, 22, 7], [18, 20, 6, 20], [-4, 19, -8, 8]), '#3b0d17'); for (const x of [0, 13]) flat(ctx, shape([x - 3, 10], [x + 4, 10], [x, 22]), '#fff');
    }],
  ], (act, t, k) => {
    const f = fall(act, k);
    const l = lunge(act, k);
    const a = Math.sin(t * (act === 'ferido' ? 22 : 13)) * 0.6 * (1 - f) + f * 1.1;
    const y = -106 + Math.sin(t * 2.6) * 9 + l * 20 + f * 76;
    return { corpo: J(l * 34, y, l * 0.3 + f * 1.4), asaN: J(-26 + l * 34, y - 8, a), asaF: J(26 + l * 34, y - 8, -a) };
  });
}

function spider(key: string, c: string): Foe {
  const leg = (ctx: Ctx) => {
    outline(ctx, line([0, 0], [-34, -66, -62, -48], [-82, -30, -92, 52]), inkOf(c), 15);
    outline(ctx, line([0, 0], [-34, -66, -62, -48], [-82, -30, -92, 52]), shade(c, -0.1), 9);
    outline(ctx, line([-4, -6], [-34, -66, -60, -50]), shade(c, 0.35), 2.4);
  };
  const legs = [0, 1, 2, 3].flatMap((i): Parameters<typeof make>[2] => [
    [`pataN${i}`, `pN${i}`, 14, [-110, -80, 130, 145], leg], [`pataF${i}`, `pF${i}`, 2, [-20, -80, 130, 145], (ctx) => { ctx.scale(-1, 1); leg(ctx); }],
  ]);
  return make(key, 120, [
    ...legs,
    ['abdome', 'abdome', 8, [-90, -70, 130, 120], (ctx) => {
      const p = oval(-28, -8, 54, 46); cel(ctx, p, c, { ...O, shade: 13 });
      inside(ctx, p, () => { flat(ctx, shape([-44, -44], [-24, -18], [-44, 8], [-60, -18]), '#dc2626'); flat(ctx, shape([-30, 2], [-18, 16], [-30, 30], [-42, 16]), '#dc2626'); });
    }],
    ['cabeca', 'cabeca', 12, [-40, -44, 90, 90], (ctx) => {
      cel(ctx, oval(2, 0, 34, 30), shade(c, 0.1), O);
      for (const [x, y, r] of [[2, -8, 8], [22, -9, 7], [-8, -20, 4], [10, -23, 4.4], [26, -21, 3.6]]) { ctx.save(); ctx.shadowColor = '#f87171'; ctx.shadowBlur = 9; flat(ctx, oval(x, y, r), '#ef4444'); ctx.restore(); flat(ctx, oval(x - 1, y - r * 0.3, r * 0.3), '#fff'); }
      for (const x of [4, 22]) cel(ctx, shape([x - 6, 14], [x + 7, 14], [x + 4, 40, x - 4, 40]), '#f5ead0', { shade: 2, rim: 1, ink: 2.4 });
    }],
  ], (act, t, k) => {
    const f = fall(act, k);
    const l = lunge(act, k);
    const y = -62 + wave(t, 1.6) * 4 - Math.max(0, -l) * 14 + f * 32;
    const go = act === 'andar' ? 0.26 : 0.05;
    const out: Record<string, Joint> = { abdome: J(-22 + l * 22, y - 6, -l * 0.25), cabeca: J(28 + l * 34, y + 4, l * 0.2) };
    for (let i = 0; i < 4; i++) {
      const step = Math.sin(t * 10 + i * 1.7) * go;
      out[`pN${i}`] = J(-14 + i * 11 + l * 24, y + 8, 0.36 - i * 0.24 + step + f * 0.9);
      out[`pF${i}`] = J(2 + i * 11 + l * 24, y + 2, 0.3 - i * 0.24 - step - f * 0.9);
    }
    return out;
  });
}

function ghost(key: string, c: string): Foe {
  const arm = (ctx: Ctx) => { cel(ctx, shape([-14, -8], [10, -18, 16, 4], [14, 54, 4, 86], [-4, 96, -10, 84], [-24, 50, -14, -8]), shade(c, 0.1), O); for (const x of [-10, 0, 9]) cel(ctx, shape([x - 4, 80], [x + 4, 80], [x + 1, 106]), '#eef2ff', { shade: 2, rim: 0, ink: 2 }); };
  return make(key, 210, [
    ['bracoF', 'bracoF', 2, [-30, -30, 60, 145], arm],
    ['corpo', 'corpo', 8, [-80, -110, 160, 240], (ctx) => {
      const p = shape([0, -98], [52, -98, 60, -44, 54, 10], [60, 60, 44, 110], [30, 84], [14, 120], [0, 90], [-18, 122], [-30, 86], [-50, 112], [-60, 60, -54, 10], [-62, -44, -52, -98, 0, -98]);
      cel(ctx, p, c, { shade: 14, rim: 5, ink: 3.2 });
      const hole = shape([8, -80], [42, -78, 44, -46], [40, -14, 8, -10], [-28, -14, -32, -48], [-30, -78, 8, -80]);
      flat(ctx, hole, '#1a1430');
      for (const x of [-8, 24]) { ctx.save(); ctx.shadowColor = '#a5f3fc'; ctx.shadowBlur = 16; flat(ctx, shape([x - 9, -56], [x + 9, -50], [x + 4, -40], [x - 7, -42]), '#cffafe'); ctx.restore(); }
      flat(ctx, shape([-2, -28], [8, -34, 20, -28], [8, -16, -2, -28]), '#7dd3fc');
    }],
    ['bracoN', 'bracoN', 12, [-30, -30, 60, 145], arm],
  ], (act, t, k) => {
    const f = fall(act, k);
    const l = lunge(act, k);
    const cast = act === 'conjurar' ? 1 : 0;
    const y = -136 + Math.sin(t * 2) * 9 + f * 60;
    const sx = 1 + f * 0.5;
    return { corpo: J(l * 28, y, Math.sin(t * 1.6) * 0.06 + l * 0.16, sx, 1 - f * 0.8), bracoN: J(-38 + l * 34, y - 14, -0.35 - Math.max(0, l) * 1.2 - cast * 1.7 + Math.sin(t * 2.3) * 0.12 + f), bracoF: J(40 + l * 30, y - 14, -0.7 - Math.max(0, l) - cast * 1.4 - Math.sin(t * 2.3) * 0.12 - f) };
  });
}

function dragon(key: string, c: string): Foe {
  const belly = mix(c, '#fde68a', 0.6);
  const wing = (ctx: Ctx) => { const p = shape([0, 0], [-60, -150, -190, -176], [-168, -110, -190, -50], [-140, -74, -118, -18], [-88, -50, -58, 18], [-30, 0, 0, 30]); cel(ctx, p, shade(c, -0.25), { ...O, shade: 16 }); for (const [x, y] of [[-190, -50], [-118, -18], [-58, 18]]) outline(ctx, line([-4, 4], [x * 0.6, -96, x, y]), shade(c, -0.6), 4); };
  const leg = (ctx: Ctx) => { cel(ctx, shape([-28, -10], [0, -30, 28, -6], [30, 50, 16, 78], [44, 96], [-22, 96], [-10, 60, -28, -10]), c, O); for (const x of [0, 16, 32]) flat(ctx, shape([x - 6, 88], [x + 6, 88], [x + 5, 100]), '#fef3c7'); };
  return make(key, 360, [
    ['asaF', 'asaF', 1, [-20, -200, 230, 250], (ctx) => { ctx.scale(-1, 1); wing(ctx); }],
    ['rabo', 'rabo', 2, [-230, -60, 260, 150], (ctx) => cel(ctx, shape([10, -34], [-90, -30, -150, 20], [-190, 46, -224, 18], [-196, 78, -140, 64], [-70, 60, 10, 50]), c, O)],
    ['pernaF', 'pernaF', 3, [-50, -40, 110, 150], leg],
    ['corpo', 'corpo', 8, [-110, -130, 240, 230], (ctx) => { const p = shape([-90, -10], [-70, -84, 10, -92], [84, -110, 90, -40], [96, 50, 30, 70], [-80, 84, -90, -10]); cel(ctx, p, c, { ...O, shade: 16 }); inside(ctx, p, () => { flat(ctx, shape([30, -90], [110, -60], [100, 80], [10, 84], [60, 10, 30, -90]), belly); for (let i = 0; i < 6; i++) outline(ctx, line([38, -60 + i * 24], [100, -66 + i * 24]), rgba(shade(belly, -0.4), 0.6), 3); }); for (let i = 0; i < 4; i++) cel(ctx, shape([-76 + i * 32, -56 - i * 11], [-70 + i * 32, -96 - i * 11], [-46 + i * 32, -66 - i * 9]), '#fde68a', { shade: 4, rim: 1 }); }],
    ['pernaN', 'pernaN', 9, [-50, -40, 110, 150], leg],
    ['pescoco', 'cabeca', 7, [-130, -40, 180, 200], (ctx) => cel(ctx, shape([-34, 2], [-84, 50, -112, 116], [-26, 146], [4, 76, 20, 22]), c, O)],
    ['cabeca', 'cabeca', 12, [-90, -120, 230, 190], (ctx) => {
      for (const s of [0, 1]) cel(ctx, shape([-28 + s * 22, -42], [-56 + s * 12, -76, -84 + s * 18, -104], [-34 + s * 18, -92, -4 + s * 18, -46]), '#fde68a', O);
      cel(ctx, shape([0, 18], [60, 24, 108, 10], [100, 42, 50, 44], [10, 44, -10, 20]), shade(c, -0.15), O);
      cel(ctx, shape([-44, -8], [-34, -56, 16, -54], [64, -44, 116, -26], [132, -6, 116, 14], [60, 24, 10, 24], [-34, 26, -44, -8]), c, { ...O, shade: 12 });
      for (const x of [56, 76, 96]) flat(ctx, shape([x - 6, 15], [x + 6, 13], [x, 30]), '#fff'); flat(ctx, oval(110, -14, 5, 4), '#2a0d0d'); eye(ctx, 26, -24, 12, '#f59e0b');
    }],
    ['asaN', 'asaN', 14, [-210, -200, 230, 250], wing],
  ], (act, t, k) => {
    const f = fall(act, k); const l = lunge(act, k); const b = wave(t, 2.4); const y = -150 - b * 5 + f * 70; const a = Math.sin(t * 2.6) * 0.16 - Math.max(0, -l) * 0.5 + f * 0.8;
    return { corpo: J(l * 24, y, f * 0.2), rabo: J(-66 + l * 24, y + 14, Math.sin(t * 1.8) * 0.12), pernaN: J(-20 + l * 12, y + 54 - f * 40), pernaF: J(44 + l * 12, y + 50 - f * 40), cabeca: J(84 + l * 62, y - 120 + b * 4 + Math.max(0, l) * 46 + f * 130, l * 0.22 + (act === 'conjurar' ? -0.35 : 0)), asaN: J(-10 + l * 24, y - 62, a), asaF: J(28 + l * 24, y - 66, -a) };
  });
}

function watcher(key: string, c: string): Foe {
  return make(key, 430, [
    ...[0, 1, 2, 3, 4, 5].map((i): Parameters<typeof make>[2][number] => [`tentaculo${i}`, `t${i}`, i % 2 ? 2 : 12, [-50, -20, 100, 190], (ctx) => {
      cel(ctx, shape([-17, 0], [-26, 60, 0, 104], [18, 136, -4, 164], [34, 150, 24, 104], [12, 56, 17, 0]), i % 2 ? shade(c, -0.25) : c, O);
      eye(ctx, 8, 138, 12, '#fbbf24', false);
    }]),
    ['corpo', 'corpo', 8, [-150, -150, 300, 300], (ctx) => {
      cel(ctx, oval(0, 0, 128, 124), c, { ...O, shade: 24 });
      for (const [x, y, r] of [[-92, -50, 11], [-84, 48, 9], [86, 64, 10], [64, -92, 9]]) eye(ctx, x, y, r, '#fbbf24', false);
      const w = oval(18, 0, 84, 78); flat(ctx, w, '#fffaf5');
      inside(ctx, w, () => {
        for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; outline(ctx, line([18 + Math.cos(a) * 84, Math.sin(a) * 78], [18 + Math.cos(a + 0.2) * 62, Math.sin(a + 0.2) * 58]), '#ef4444', 2.4); }
        const g = ctx.createRadialGradient(32, 0, 6, 32, 0, 50); g.addColorStop(0, '#fde047'); g.addColorStop(0.6, '#c026d3'); g.addColorStop(1, '#4c1d95'); ctx.fillStyle = g; ctx.fill(oval(32, 0, 48, 50)); flat(ctx, oval(34, 0, 13, 40), '#0f0716'); flat(ctx, oval(14, -24, 14, 11), '#ffffff');
      });
      outline(ctx, w, '#1b1324', 5);
    }],
  ], (act, t, k) => {
    const f = fall(act, k); const l = lunge(act, k); const y = -250 + Math.sin(t * 1.7) * 12 + f * 130; const pump = act === 'conjurar' ? 1 + Math.sin(t * 20) * 0.03 : 1;
    const out: Record<string, Joint> = { corpo: J(l * 30, y, Math.sin(t) * 0.05 + f * 0.5, pump, pump * (1 - f * 0.25)) };
    for (let i = 0; i < 6; i++) { const a = -1.1 + i * 0.44; out[`t${i}`] = J(Math.sin(a) * 96 + l * 30, y + Math.cos(a) * 92, -a * 0.8 + Math.sin(t * 2 + i) * 0.18 - l * 0.3); }
    return out;
  });
}

function root(key: string, c: string): Foe {
  const leaf = '#4d7c0f';
  const branch = (ctx: Ctx) => { cel(ctx, shape([-26, -10], [14, -30, 24, 10], [34, 80, 16, 130], [40, 176], [14, 158], [8, 196], [-8, 158], [-34, 180], [-18, 126], [-40, 60, -26, -10]), c, O); for (const [x, y] of [[20, 40], [-26, 70], [22, 96]]) cel(ctx, oval(x, y, 17, 11, 0.5), leaf, { shade: 4, rim: 2, ink: 2.4 }); };
  return make(key, 430, [
    ['galhoF', 'galhoF', 2, [-60, -50, 120, 260], branch],
    ['corpo', 'corpo', 8, [-180, -270, 360, 290], (ctx) => {
      for (const s of [-1, 1]) cel(ctx, shape([s * 40, -50], [s * 110, -40, s * 168, 6], [s * 90, 4, s * 30, 4]), shade(c, -0.15), O);
      const p = shape([-62, 4], [-50, -90, -84, -190], [-50, -240, 0, -244], [60, -240, 84, -186], [52, -90, 70, 4], [0, 12, -62, 4]);
      cel(ctx, p, c, { ...O, shade: 20 });
      inside(ctx, p, () => { for (const x of [-44, -18, 22, 50]) outline(ctx, line([x * 1.3, -240], [x * 0.8, -120, x * 1.2, 6]), shade(c, -0.45), 4); });
      for (const x of [-22, 36]) { flat(ctx, shape([x - 22, -178], [x, -196, x + 20, -172], [x, -150, x - 22, -178]), '#130d08'); ctx.save(); ctx.shadowColor = '#a3e635'; ctx.shadowBlur = 18; flat(ctx, oval(x, -174, 8, 9), '#d9f99d'); ctx.restore(); }
      flat(ctx, shape([-34, -122], [-10, -106], [8, -124], [26, -106], [48, -124], [34, -78, 6, -76], [-22, -78, -34, -122]), '#130d08');
    }],
    ['copa', 'copa', 10, [-170, -160, 340, 220], (ctx) => { for (const [x, y, r] of [[-86, 6, 52], [88, 4, 54], [-36, -48, 62], [44, -50, 64], [4, -10, 58]]) cel(ctx, oval(x, y, r, r * 0.82), leaf, { ...O, shade: 16 }); for (const [x, y] of [[-70, -20], [30, -70], [84, -16], [-10, -30]]) cel(ctx, oval(x, y, 9), '#dc2626', { shade: 3, rim: 2, ink: 2 }); }],
    ['galhoN', 'galhoN', 12, [-60, -50, 120, 260], branch],
  ], (act, t, k) => {
    const f = fall(act, k); const l = lunge(act, k); const s = Math.sin(t * 1.3) * 0.03 + l * 0.08 + f * 1.3;
    const top = (x: number, y: number) => ({ x: x * Math.cos(s) - y * Math.sin(s), y: x * Math.sin(s) + y * Math.cos(s) });
    const a = top(-70, -170); const b = top(74, -166); const h = top(0, -258);
    return { corpo: J(0, 0, s), copa: J(h.x, h.y, s + Math.sin(t * 1.9) * 0.03), galhoN: J(a.x, a.y, 0.4 - Math.max(0, l) * 1.9 + Math.sin(t * 1.5) * 0.08 + s), galhoF: J(b.x, b.y, -0.8 - Math.max(0, l) * 1.1 - Math.sin(t * 1.5) * 0.08 + s) };
  });
}

function leviathan(key: string, c: string): Foe {
  const coil = (ctx: Ctx) => { const p = shape([-62, 10], [-60, -92, 0, -94], [60, -92, 62, 10], [34, 10], [32, -44, 0, -46], [-32, -44, -34, 10]); cel(ctx, p, c, { ...O, shade: 12 }); for (const a of [-0.9, -0.3, 0.3, 0.9]) cel(ctx, shape([Math.sin(a - 0.16) * 60, -36 - Math.cos(a - 0.16) * 56], [Math.sin(a) * 92, -36 - Math.cos(a) * 88], [Math.sin(a + 0.16) * 60, -36 - Math.cos(a + 0.16) * 56]), '#67e8f9', { shade: 3, rim: 2, ink: 2.4 }); };
  return make(key, 400, [
    ['volta2', 'volta2', 2, [-100, -140, 200, 160], coil], ['volta1', 'volta1', 4, [-100, -140, 200, 160], coil],
    ['pescoco', 'pescoco', 6, [-80, -260, 180, 280], (ctx) => { const p = shape([-48, 10], [-70, -120, 0, -236], [66, -226], [22, -120, 44, 10]); cel(ctx, p, c, { ...O, shade: 14 }); inside(ctx, p, () => { flat(ctx, shape([20, 10], [-6, -120, 44, -236], [90, -230], [60, 10]), '#a5f3fc'); for (let i = 0; i < 9; i++) outline(ctx, line([0, -i * 26], [60, -i * 26 - 8]), 'rgba(14,116,144,0.55)', 3); }); }],
    ['cabeca', 'cabeca', 10, [-120, -110, 290, 200], (ctx) => {
      for (const s of [0, 1]) cel(ctx, shape([-30, -20 + s * 34], [-70, -64 + s * 50, -108, -48 + s * 74], [-80, -10 + s * 46, -26, 14 + s * 28]), '#22d3ee', O);
      cel(ctx, shape([-10, 20], [70, 32, 138, 16], [120, 62, 50, 58], [0, 54, -10, 20]), shade(c, -0.2), O);
      cel(ctx, shape([-46, -4], [-36, -66, 30, -62], [96, -54, 150, -18], [160, 6, 140, 20], [70, 32, 10, 30], [-40, 30, -46, -4]), c, { ...O, shade: 13 });
      for (const x of [56, 80, 104, 126]) flat(ctx, shape([x - 8, 20], [x + 8, 17], [x, 42]), '#ffffff');
      cel(ctx, shape([-8, -58], [10, -106], [36, -60]), '#67e8f9', { shade: 4, rim: 2 }); eye(ctx, 36, -24, 15, '#f59e0b');
    }],
  ], (act, t, k) => {
    const f = fall(act, k); const l = lunge(act, k); const s = Math.sin(t * 1.5);
    return { volta2: J(-168, 6 + s * 8 + f * 60), volta1: J(-78, 2 - s * 9 + f * 60), pescoco: J(10 + l * 16, 6, s * 0.05 + l * 0.2 + f * 0.9), cabeca: J(42 + s * 11 + l * 92 + f * 150, -248 + s * 6 + Math.max(0, l) * 74 + f * 190, l * 0.25 + s * 0.04 + (act === 'conjurar' ? -0.3 : 0) + f * 0.5) };
  });
}

export const BEASTS: Record<BeastId, (key: string, color: string) => Foe> = {
  slime: (k, c) => slime(k, c, false), rei_slime: (k, c) => slime(k, c, true), bat, spider, ghost, dragao: dragon, vigia: watcher, raiz: root, leviata: leviathan,
};
