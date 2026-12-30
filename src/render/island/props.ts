type Ctx = CanvasRenderingContext2D;

export function px(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function bitmap(ctx: Ctx, rows: string[], x: number, y: number, colors: Record<string, string>) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = colors[row[i]];
      if (c) px(ctx, x + i, y + j, 1, 1, c);
    }
  });
}

export function levelPips(ctx: Ctx, cx: number, y: number, level: number) {
  for (let i = 0; i < 5; i++) px(ctx, cx - 7 + i * 3, y, 2, 2, i < level ? '#fbbf24' : 'rgba(0,0,0,0.35)');
}

// ---------------------------------------------------------------- emotes

export type EmoteKind = 'heart' | 'note' | 'excl' | 'quest' | 'dots' | 'zzz' | 'food' | 'laugh' | 'sweat' | 'star' | 'anger';

const EMOTES: Record<EmoteKind, [string[], string]> = {
  heart: [['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'], '#ef4444'],
  note: [['..XX.', '..X.X', '..X..', 'XXX..', 'XX...'], '#3b82f6'],
  excl: [['..X..', '..X..', '..X..', '.....', '..X..'], '#f59e0b'],
  quest: [['.XXX.', '...X.', '..X..', '.....', '..X..'], '#8b5cf6'],
  dots: [['.....', '.....', 'X.X.X', '.....', '.....'], '#374151'],
  zzz: [['XXX..', '..X..', '.X...', 'XXXXX', '...X.'], '#60a5fa'],
  food: [['...X.', '.XXX.', 'XXXXX', 'XXXXX', '.XXX.'], '#f97316'],
  laugh: [['X...X', '.....', 'XXXXX', '.XXX.', '.....'], '#16a34a'],
  sweat: [['...X.', '..XX.', '.XXX.', '.XXX.', '..X..'], '#38bdf8'],
  star: [['..X..', '.XXX.', 'XXXXX', '.XXX.', '.X.X.'], '#eab308'],
  anger: [['X.X..', '.X...', 'X.X.X', '...X.', '..X.X'], '#dc2626'],
};

export function drawEmote(ctx: Ctx, x: number, y: number, kind: EmoteKind, age: number) {
  const pop = age < 0.12 ? 1 : 0;
  const bx = Math.round(x - 4);
  const by = Math.round(y - 10 + pop);
  px(ctx, bx - 1, by, 9, 7, '#0b0b12');
  px(ctx, bx, by - 1, 7, 9, '#0b0b12');
  px(ctx, bx, by, 7, 7, '#ffffff');
  px(ctx, bx + 2, by + 7, 2, 1, '#ffffff');
  px(ctx, bx + 2, by + 8, 1, 1, '#0b0b12');
  const [rows, c] = EMOTES[kind];
  bitmap(ctx, rows, bx + 1, by + 1, { X: c });
}

export function drawBook(ctx: Ctx, x: number, y: number, t: number) {
  const bx = Math.round(x - 4);
  const by = Math.round(y - 9 + (Math.sin(t * 3) > 0 ? 0 : 1));
  px(ctx, bx, by + 1, 9, 4, '#7c3aed');
  px(ctx, bx + 1, by, 3, 4, '#f5f5f4');
  px(ctx, bx + 5, by, 3, 4, '#f5f5f4');
  px(ctx, bx + 4, by, 1, 5, '#4c1d95');
  const flip = Math.floor(t * 4) % 4;
  px(ctx, bx + (flip < 2 ? 2 : 6), by + 1, 1, 1, '#94a3b8');
  // brilho mágico
  if (Math.sin(t * 5) > 0.5) px(ctx, bx + 4, by - 2, 1, 1, '#c4b5fd');
}
