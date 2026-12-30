import { BRIDGES, HILL, ISLAND_W, RIVER } from './layout';
import { px, shadow } from './props';
import { mix } from '../palette';

type Ctx = CanvasRenderingContext2D;

/** Quanto é noite (0 = dia, 1 = noite fechada) numa hora do relógio, com aurora e crepúsculo. */
export function nightLevel(hour: number): number {
  if (hour >= 20 || hour < 5) return 1;
  if (hour >= 18) return (hour - 18) / 2;
  if (hour < 7) return (7 - hour) / 2;
  return 0;
}

export type DayPhase = 'aurora' | 'dia' | 'entardecer' | 'noite';

/** Quadros-chave da cor do céu sobre a ilha: [hora, tinta, opacidade, posição do sol]. */
const SKY_KEYS: [number, string, number, number][] = [
  [0, '#1b2a6b', 0.12, 0],
  [4.5, '#1b2a6b', 0.12, 0],
  [5.5, '#f9a8d4', 0.13, -1],
  [6.3, '#ffc4b0', 0.15, -0.9],
  [7.5, '#ffe9c7', 0, -0.6],
  [12, '#ffffff', 0, 0],
  [16.5, '#ffd9a0', 0, 0.6],
  [18, '#ff9a3c', 0.22, 0.9],
  [19.2, '#c2557a', 0.2, 1],
  [20.3, '#1b2a6b', 0.12, 0],
  [24, '#1b2a6b', 0.12, 0],
];

/**
 * Luz do dia numa hora do relógio, com transição contínua.
 * `sun` vai de -1 (nascendo a leste) a 1 (se pondo a oeste); 0 = a pino ou noite.
 */
export function dayPhase(hour: number): { phase: DayPhase; tint: string; tintAlpha: number; sun: number } {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.max(1, SKY_KEYS.findIndex((k) => k[0] > h));
  const [h0, c0, a0, s0] = SKY_KEYS[i - 1];
  const [h1, c1, a1, s1] = SKY_KEYS[i];
  const t = (h - h0) / (h1 - h0);
  return {
    phase: h >= 5 && h < 7 ? 'aurora' : h >= 7 && h < 17 ? 'dia' : h >= 17 && h < 19.5 ? 'entardecer' : 'noite',
    tint: mix(c0, c1, t),
    tintAlpha: a0 + (a1 - a0) * t,
    sun: s0 + (s1 - s0) * t,
  };
}

/** Hora local com fração. */
export const clockHour = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};

// ---------------------------------------------------------------- colina e cachoeira

const FALL_X = RIVER[0].x - 5;

/** Colina rochosa em três degraus. Vai para o canvas do terreno (não muda). */
export function paintHill(ctx: Ctx) {
  const { x, y, w, h } = HILL;
  const steps = [
    { x: 0, y: 14, w, h: h - 14 },
    { x: 7, y: 5, w: w - 16, h: 18 },
    { x: 15, y: -4, w: w - 30, h: 16 },
  ];
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 2, y + h - 1, w + 5, 3);
  steps.forEach((s, k) => {
    for (let i = 0; i < s.w; i++) {
      // borda irregular, sempre igual
      const j = Math.abs(Math.round(Math.sin(i * 1.9 + k * 3) * 1.6 + Math.sin(i * 0.6 + k) * 1.4));
      const edge = Math.min(i, s.w - 1 - i);
      const cut = edge < 4 ? 4 - edge : 0;
      px(ctx, x + s.x + i, y + s.y + j + cut, 1, s.h - j - cut, '#57606b');
      px(ctx, x + s.x + i, y + s.y + j + cut, 1, 3, i % 7 < 5 ? '#4ca345' : '#3a8434');
      if ((i * 7 + k * 5) % 11 < 3) px(ctx, x + s.x + i, y + s.y + j + cut + 5 + ((i * 5) % 6), 1, 3, '#454c56');
      if ((i * 5 + k) % 13 < 3) px(ctx, x + s.x + i, y + s.y + j + cut + 4 + ((i * 3) % 7), 1, 1, '#7d8793');
    }
    px(ctx, x + s.x + 3, y + s.y + s.h - 2, s.w - 6, 2, '#3b424b');
  });
  // nicho da cachoeira
  px(ctx, FALL_X - 1, y + 2, 12, h, '#2b3440');
}

/** Quatro colunas claras caindo, com espuma e névoa na base. */
export function drawWaterfall(ctx: Ctx, t: number) {
  const top = HILL.y + 2;
  const base = HILL.y + HILL.h + 2;
  px(ctx, FALL_X, top, 10, base - top, '#3b82c4');
  for (let c = 0; c < 4; c++) {
    const cx = FALL_X + 1 + c * 2 + (c > 1 ? 1 : 0);
    px(ctx, cx, top, 1, base - top, '#7cc4ee');
    const len = 7 + (c % 2) * 3;
    for (let k = -1; k < 4; k++) {
      const yy = top + ((t * (34 + c * 6) + c * 9) % 14) + k * 14;
      const a = Math.max(top, yy);
      const b = Math.min(base, yy + len);
      if (b > a) px(ctx, cx, a, 1, b - a, '#f0f9ff');
    }
  }
  for (let i = 0; i < 9; i++) {
    const on = Math.sin(t * 9 + i * 2.1) > -0.2 ? 1 : 0;
    px(ctx, FALL_X - 2 + i * 1.6, base - 1 - on - (i % 3), 2, 2, i % 2 ? '#ffffff' : '#dbeefe');
  }
}

// ---------------------------------------------------------------- pontes

/** Tábuas e corrimãos (canvas do terreno). */
export function paintBridges(ctx: Ctx) {
  for (const b of BRIDGES) {
    px(ctx, b.x, b.y + b.h, b.w, 2, 'rgba(0,0,0,0.35)');
    px(ctx, b.x, b.y, b.w, b.h, '#8b5a2b');
    for (let i = 0; i < b.w; i += 4) {
      px(ctx, b.x + i, b.y, 3, b.h, (i / 4) % 2 ? '#a9753d' : '#b98549');
      px(ctx, b.x + i + 1, b.y + 2 + ((i * 3) % 7), 1, 1, '#6b4423');
    }
    for (const yy of [b.y - 2, b.y + b.h - 1]) {
      px(ctx, b.x - 1, yy, b.w + 2, 2, '#6b4423');
      px(ctx, b.x - 1, yy, b.w + 2, 1, '#d1a066');
      for (const xx of [b.x - 2, b.x + b.w / 2 - 1, b.x + b.w]) px(ctx, xx, yy - 2, 2, 5, '#523319');
    }
  }
}

// ---------------------------------------------------------------- detalhes do chão

export function paintDetail(ctx: Ctx, d: { x: number; y: number; kind: 'boulder' | 'bush' | 'mushroom' | 'stump' }) {
  const { x, y, kind } = d;
  if (kind === 'boulder') {
    shadow(ctx, x, y, 13, 0);
    px(ctx, x - 5, y - 5, 11, 6, '#6b7280');
    px(ctx, x - 4, y - 7, 8, 3, '#7f8895');
    px(ctx, x - 3, y - 7, 4, 2, '#a3abb6');
    px(ctx, x + 3, y - 4, 3, 5, '#4b5563');
    // musgo
    px(ctx, x - 5, y - 5, 4, 2, '#4d7c3a');
    px(ctx, x - 2, y - 7, 5, 1, '#65a34a');
    px(ctx, x - 4, y - 3, 2, 1, '#65a34a');
  } else if (kind === 'bush') {
    shadow(ctx, x, y, 11, 0);
    px(ctx, x - 5, y - 4, 11, 5, '#27692c');
    px(ctx, x - 4, y - 6, 4, 3, '#2f7d34');
    px(ctx, x + 1, y - 7, 4, 4, '#2f7d34');
    px(ctx, x - 3, y - 6, 2, 1, '#57b257');
    px(ctx, x + 2, y - 7, 2, 1, '#57b257');
    if ((x + y) % 2) for (const [dx, dy] of [[-3, -3], [0, -2], [3, -4]]) px(ctx, x + dx, y + dy, 1, 1, '#ef4444');
  } else if (kind === 'mushroom') {
    for (const [dx, dy, c] of [[0, 0, '#dc2626'], [4, 1, '#b45309'], [-3, 2, '#dc2626']] as const) {
      px(ctx, x + dx, y + dy - 2, 1, 3, '#f5f0dc');
      px(ctx, x + dx - 1, y + dy - 3, 3, 2, c);
      px(ctx, x + dx, y + dy - 3, 1, 1, '#ffffff');
    }
  } else {
    shadow(ctx, x, y, 9, 0);
    px(ctx, x - 3, y - 5, 7, 6, '#6b4423');
    px(ctx, x - 4, y, 9, 1, '#523319');
    px(ctx, x - 3, y - 6, 7, 3, '#c49a6c');
    px(ctx, x - 1, y - 5, 3, 1, '#8b5a2b');
  }
}

export function drawLamp(ctx: Ctx, x: number, y: number, lit: boolean, t: number) {
  shadow(ctx, x, y, 5);
  px(ctx, x, y - 13, 1, 14, '#292524');
  px(ctx, x - 1, y, 3, 1, '#292524');
  px(ctx, x - 2, y - 18, 5, 1, '#292524');
  px(ctx, x - 1, y - 19, 3, 1, '#44403c');
  px(ctx, x - 2, y - 17, 5, 4, '#44403c');
  px(ctx, x - 1, y - 17, 3, 4, lit ? '#fbbf24' : '#94a3b8');
  if (lit) px(ctx, x, y - 16 + (Math.sin(t * 9 + x) > 0.3 ? 1 : 0), 1, 2, '#fffbeb');
}

// ---------------------------------------------------------------- Mão do Mestre

const HAND_OPEN = [
  '....XX.....',
  '...XooX....',
  '...XooXXX..',
  '...XooXooXX',
  'XX.XooXooXo',
  'XooXooooooo',
  '.XooooooooX',
  '.XooooooooX',
  '..XoooooosX',
  '...XooossX.',
  '...XXXXXX..',
];
const HAND_SHUT = [
  '...........',
  '...XXXXXX..',
  '..XooXooXXX',
  '..XooXooXoX',
  '.XXooXooXoX',
  'XooXXXXXXoX',
  'XoooooooooX',
  '.XooooooosX',
  '..XooooossX',
  '...XoossX..',
  '...XXXXXX..',
];

/** Luva dourada do Mestre. (x, y) é a ponta do dedo (aberta) ou o punho que segura (fechada). */
export function drawHand(ctx: Ctx, x: number, y: number, shut: boolean, tool: 'mao' | 'bencao' | 'chuva', t: number) {
  const rows = shut ? HAND_SHUT : HAND_OPEN;
  const ox = Math.round(x) - (shut ? 5 : 4);
  const oy = Math.round(y) - (shut ? 8 : 0);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c !== '.') px(ctx, ox + i, oy + j, 1, 1, c === 'X' ? '#3b2410' : c === 's' ? '#d9a441' : '#fff1c9');
    }
  });
  if (tool === 'bencao') {
    for (let i = 0; i < 4; i++) {
      const a = t * 4 + (i * Math.PI) / 2;
      px(ctx, x + Math.cos(a) * 8, y + 4 + Math.sin(a) * 7, 2, 2, i % 2 ? '#fde047' : '#ffffff');
    }
  } else if (tool === 'chuva') {
    for (let i = 0; i < 3; i++) px(ctx, x - 4 + i * 4, y + 12 + ((t * 14 + i * 3) % 8), 1, 2, '#7dd3fc');
  }
}

/** Coluna de luz dourada da Bênção (k de 0 a 1). */
export function drawBlessing(ctx: Ctx, x: number, y: number, k: number, t: number) {
  const a = Math.sin(Math.min(1, k) * Math.PI);
  for (const [w, al] of [[20, 0.18], [12, 0.3], [5, 0.5]]) px(ctx, x - w / 2, 0, w, Math.round(y), `rgba(253,224,71,${a * al})`);
  for (let i = 0; i < 10; i++) px(ctx, x - 9 + ((i * 7) % 18), y - ((t * 40 + i * 13) % 60), 1, 2, `rgba(255,251,235,${a})`);
  for (let i = 0; i < 20; i++) {
    const an = (i / 20) * Math.PI * 2 + t * 3;
    px(ctx, x + Math.cos(an) * 11, y + Math.sin(an) * 4, 1, 1, `rgba(253,224,71,${a})`);
  }
}

const BOW = ['#ef4444', '#f97316', '#fde047', '#22c55e', '#38bdf8', '#8b5cf6'];

/** Arco-íris em faixas de pixel (a = opacidade). */
export function drawRainbow(ctx: Ctx, a: number) {
  if (a <= 0) return;
  ctx.globalAlpha = a * 0.5;
  BOW.forEach((c, i) => {
    const r = 190 - i * 4;
    ctx.fillStyle = c;
    for (let k = 0; k <= 150; k++) {
      const an = Math.PI + (k / 150) * Math.PI;
      ctx.fillRect(Math.round((ISLAND_W / 2 + Math.cos(an) * r) / 2) * 2, Math.round((230 + Math.sin(an) * r * 0.95) / 2) * 2, 4, 4);
    }
  });
  ctx.globalAlpha = 1;
}
