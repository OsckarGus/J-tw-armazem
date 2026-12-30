import { px } from './props';
import { ISO_CANVAS } from '../iso/projection';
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
      ctx.fillRect(Math.round((ISO_CANVAS.w / 2 + Math.cos(an) * r) / 2) * 2, Math.round((215 + Math.sin(an) * r * 0.95) / 2) * 2, 4, 4);
    }
  });
  ctx.globalAlpha = 1;
}
