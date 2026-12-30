import { ANVIL, BONFIRE, BUILDINGS, CAULDRON, DUMMIES, PORTAL } from './layout';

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

const sunShadow = { len: 0, angle: 0 };

/** Comprimento e direção das sombras deste quadro, a partir de `dayPhase().sun` (-1 a 1). */
export function setSun(sun: number) {
  // sol a leste joga a sombra para oeste, e vice-versa; só estica perto do horizonte
  sunShadow.len = Math.round(Math.max(0, Math.abs(sun) - 0.45) * 26);
  sunShadow.angle = sun < 0 ? Math.PI - 0.12 : 0.12;
}

/** Sombra no chão. `len` a estica na direção `angle` (padrão: a do sol neste quadro). */
export function shadow(ctx: Ctx, x: number, y: number, w: number, len = sunShadow.len, angle = sunShadow.angle) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
  ctx.fillRect(Math.round(x - w / 2 + 1), Math.round(y - 1), w - 2, 1);
  if (len < 2) return;
  // colunas de 2 px que afinam, sem sobrepor a base
  const dir = Math.cos(angle) < 0 ? -1 : 1;
  const n = Math.ceil(len / 2);
  for (let i = 0; i < n; i++) {
    const sx = dir > 0 ? x + w / 2 + i * 2 : x - w / 2 - (i + 1) * 2;
    ctx.fillStyle = `rgba(0,0,0,${0.22 * (1 - i / n)})`;
    ctx.fillRect(Math.round(sx), Math.round(y + Math.sin(angle) * i), 2, i < n * 0.6 ? 2 : 1);
  }
}

// ---------------------------------------------------------------- árvores

export function drawTree(ctx: Ctx, x: number, y: number, kind: number, t: number) {
  const sway = Math.sin(t * 1.3 + x * 0.1) > 0.7 ? 1 : 0;
  shadow(ctx, x, y, 12);
  px(ctx, x - 1, y - 5, 3, 6, '#6b4423');
  px(ctx, x - 1, y - 5, 1, 6, '#523319');
  if (kind === 1) {
    // pinheiro
    const dark = '#1f5a32';
    const mid = '#2a7340';
    const light = '#3a8f52';
    for (let i = 0; i < 4; i++) {
      const w = 11 - i * 2.5;
      const yy = y - 7 - i * 4;
      px(ctx, x - w / 2 + sway * (i > 1 ? 1 : 0), yy, Math.round(w), 4, i % 2 ? mid : dark);
      px(ctx, x - w / 2 + 1 + sway * (i > 1 ? 1 : 0), yy, 2, 1, light);
    }
    px(ctx, x + sway, y - 23, 1, 2, dark);
    return;
  }
  const c1 = '#2e7d32';
  const c2 = '#388e3c';
  const c3 = '#4caf50';
  const ox = x + sway;
  px(ctx, ox - 6, y - 14, 13, 8, c1);
  px(ctx, ox - 5, y - 16, 11, 11, c1);
  px(ctx, ox - 4, y - 17, 8, 2, c2);
  px(ctx, ox - 5, y - 15, 9, 6, c2);
  px(ctx, ox - 3, y - 16, 4, 3, c3);
  px(ctx, ox - 6, y - 7, 13, 1, '#1b5e20');
  if (kind === 2) {
    px(ctx, ox - 3, y - 11, 1, 1, '#ef4444');
    px(ctx, ox + 2, y - 13, 1, 1, '#ef4444');
    px(ctx, ox + 3, y - 9, 1, 1, '#ef4444');
    px(ctx, ox - 1, y - 8, 1, 1, '#f59e0b');
  }
}

// ---------------------------------------------------------------- fogueira

export function drawBonfire(ctx: Ctx, t: number) {
  const { x, y } = BONFIRE;
  // brilho
  const g = ctx.createRadialGradient(x, y - 2, 2, x, y - 2, 34);
  g.addColorStop(0, 'rgba(255,170,60,0.32)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 36, y - 38, 72, 72);
  // troncos de sentar
  for (const [lx, ly] of [[-20, -4], [16, -4], [-12, 10], [8, 10]]) {
    px(ctx, x + lx, y + ly, 6, 3, '#7a4b25');
    px(ctx, x + lx, y + ly, 6, 1, '#9a6535');
    px(ctx, x + lx + 5, y + ly, 1, 3, '#c49a6c');
  }
  // pedras
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    px(ctx, x + Math.cos(a) * 7 - 1, y + Math.sin(a) * 3.5, 3, 2, i % 2 ? '#6b7280' : '#9ca3af');
  }
  px(ctx, x - 4, y - 1, 9, 2, '#5c3a1e');
  px(ctx, x - 3, y - 2, 7, 1, '#7a4b25');
  // chamas
  for (let i = -3; i <= 3; i++) {
    const h = 4 + Math.round((Math.sin(t * 9 + i * 1.7) + Math.sin(t * 13 + i)) * 1.5 + (3 - Math.abs(i)) * 1.6);
    px(ctx, x + i, y - 1 - h, 1, h, '#f97316');
    if (h > 3) px(ctx, x + i, y - h + 1, 1, h - 3, '#fbbf24');
    if (h > 6 && Math.abs(i) < 2) px(ctx, x + i, y - h + 3, 1, h - 6, '#fef3c7');
  }
}

// ---------------------------------------------------------------- portal

export function drawPortal(ctx: Ctx, t: number, floor: number, active: boolean) {
  const { x, y } = PORTAL;
  const glow = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, active ? 40 : 26);
  glow.addColorStop(0, active ? 'rgba(192,132,252,0.55)' : 'rgba(168,85,247,0.3)');
  glow.addColorStop(1, 'rgba(168,85,247,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 40, y - 44, 80, 80);
  // base
  px(ctx, x - 16, y + 10, 32, 4, '#4b5563');
  px(ctx, x - 16, y + 10, 32, 1, '#9ca3af');
  // vórtice
  px(ctx, x - 9, y - 16, 18, 26, '#2e1065');
  for (let i = 0; i < 40; i++) {
    const a = t * (active ? 4 : 2) + i * 0.6;
    const rr = (i % 10) * 0.9 + 1;
    const vx = x + Math.cos(a) * rr * 0.9;
    const vy = y - 3 + Math.sin(a) * rr * 1.3;
    px(ctx, vx, vy, 1, 1, i % 3 === 0 ? '#f0abfc' : i % 3 === 1 ? '#a855f7' : '#7c3aed');
  }
  // pilares
  for (const sx of [-14, 9]) {
    px(ctx, x + sx, y - 20, 5, 30, '#6b7280');
    px(ctx, x + sx, y - 20, 1, 30, '#9ca3af');
    px(ctx, x + sx + 4, y - 20, 1, 30, '#4b5563');
    const rune = Math.sin(t * 3 + sx) > 0 ? '#e879f9' : '#7e22ce';
    px(ctx, x + sx + 2, y - 12, 1, 2, rune);
    px(ctx, x + sx + 2, y - 4, 1, 2, rune);
  }
  // arco
  px(ctx, x - 15, y - 24, 30, 5, '#6b7280');
  px(ctx, x - 13, y - 26, 26, 2, '#9ca3af');
  px(ctx, x - 3, y - 27, 6, 6, '#a855f7');
  px(ctx, x - 2, y - 26, 2, 2, '#f0abfc');
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText(`ANDAR ${floor}`, x, y - 30);
}

// ---------------------------------------------------------------- prédios

const flag = (ctx: Ctx, x: number, y: number, c: string, t: number) => {
  px(ctx, x, y, 1, 12, '#5c3a1e');
  const w = Math.sin(t * 4 + x) > 0 ? 0 : 1;
  px(ctx, x + 1, y, 5, 3, c);
  px(ctx, x + 1 + w, y + 3, 4, 1, c);
};

export function drawTraining(ctx: Ctx, level: number, t: number, hits: number[]) {
  const { rect } = BUILDINGS.training;
  const { x, y, w, h } = rect;
  px(ctx, x, y, w, h, level >= 4 ? '#8d8a80' : '#a9875a');
  px(ctx, x + 2, y + 2, w - 4, h - 4, level >= 4 ? '#a39f93' : '#b8956a');
  // cerca
  for (let i = 0; i <= w; i += 6) {
    px(ctx, x + i - 1, y - 3, 2, 5, '#6b4423');
    if (!(i >= w - 2)) px(ctx, x + i - 1, y + h - 3, 2, 5, '#6b4423');
  }
  for (let j = 0; j <= h; j += 6) {
    px(ctx, x - 1, y + j - 3, 2, 5, '#6b4423');
    if (j < 18 || j > 30) px(ctx, x + w - 1, y + j - 3, 2, 5, '#6b4423');
  }
  px(ctx, x, y - 2, w, 1, '#8b5a2b');
  px(ctx, x, y + h - 2, w, 1, '#8b5a2b');
  px(ctx, x, y, 1, h, '#8b5a2b');
  px(ctx, x + w - 1, y, 1, 18, '#8b5a2b');
  px(ctx, x + w - 1, y + 31, 1, h - 31, '#8b5a2b');
  // bonecos de madeira
  const count = Math.min(DUMMIES.length, 2 + level);
  for (let i = 0; i < count; i++) {
    const d = DUMMIES[i];
    const wob = hits[i] > 0 ? Math.round(Math.sin(hits[i] * 40) * 1) : 0;
    shadow(ctx, d.x, d.y + 1, 7);
    px(ctx, d.x, d.y - 9, 1, 10, '#6b4423');
    px(ctx, d.x - 2 + wob, d.y - 8, 5, 6, '#d4a64a');
    px(ctx, d.x - 2 + wob, d.y - 8, 5, 1, '#e8c26a');
    px(ctx, d.x - 4 + wob, d.y - 6, 9, 1, '#8b5a2b');
    px(ctx, d.x - 1 + wob, d.y - 11, 3, 3, '#e0b45a');
    px(ctx, d.x + wob, d.y - 5, 1, 1, '#8b2c2c');
  }
  if (level >= 2) {
    // suporte de armas
    px(ctx, x + 4, y + 3, 12, 2, '#6b4423');
    for (let i = 0; i < 4; i++) px(ctx, x + 5 + i * 3, y - 2, 1, 6, i % 2 ? '#d6dbe3' : '#9ca3af');
  }
  if (level >= 3) {
    // alvo de arco
    px(ctx, x + w - 12, y + 3, 7, 7, '#f5f5f4');
    px(ctx, x + w - 11, y + 4, 5, 5, '#ef4444');
    px(ctx, x + w - 10, y + 5, 3, 3, '#f5f5f4');
    px(ctx, x + w - 9, y + 6, 1, 1, '#ef4444');
  }
  flag(ctx, x + 2, y - 14, level >= 5 ? '#fbbf24' : '#ef4444', t);
  if (level >= 5) flag(ctx, x + w - 4, y - 14, '#fbbf24', t);
  levelPips(ctx, x + w / 2, y - 6, level);
}

export function drawLibrary(ctx: Ctx, level: number, t: number, busy: boolean, night = false) {
  const { x, y, w } = BUILDINGS.library.rect;
  const wallTop = y + 12;
  // tapete de leitura
  px(ctx, x + 4, y + 42, w - 8, 18, '#7c2d12');
  px(ctx, x + 6, y + 44, w - 12, 14, '#9a3412');
  px(ctx, x + 6, y + 44, w - 12, 1, '#c2410c');
  shadow(ctx, x + w / 2, y + 37, w);
  // paredes
  px(ctx, x, wallTop, w, 24, '#8a8f98');
  for (let j = 0; j < 24; j += 4) for (let i = (j / 4) % 2 ? 0 : 3; i < w; i += 7) px(ctx, x + i, wallTop + j, 1, 4, '#737882');
  for (let j = 4; j < 24; j += 4) px(ctx, x, wallTop + j, w, 1, '#7b8089');
  px(ctx, x, wallTop, w, 1, '#a1a6ae');
  // janelas
  const glow = busy || night ? (Math.sin(t * 3) > 0 ? '#fde68a' : '#fcd34d') : '#334155';
  for (const wx of [x + 5, x + w - 12]) {
    px(ctx, wx - 1, wallTop + 5, 9, 9, '#4b5563');
    px(ctx, wx, wallTop + 6, 7, 7, glow);
    px(ctx, wx + 3, wallTop + 6, 1, 7, '#4b5563');
    px(ctx, wx, wallTop + 9, 7, 1, '#4b5563');
  }
  // porta
  px(ctx, x + w / 2 - 5, wallTop + 10, 10, 14, '#4a2f1b');
  px(ctx, x + w / 2 - 4, wallTop + 11, 8, 13, '#6b4423');
  px(ctx, x + w / 2 + 2, wallTop + 17, 1, 1, '#fbbf24');
  // telhado
  const roof = level >= 4 ? '#1e40af' : '#7a2e2e';
  const roofL = level >= 4 ? '#3b82f6' : '#a33a3a';
  for (let i = 0; i < 14; i++) px(ctx, x - 3 + i, y + 12 - i * 0.9, w + 6 - i * 2, 2, i % 2 ? roof : roofL);
  if (level >= 5) px(ctx, x - 3, y + 12, w + 6, 1, '#fbbf24');
  // placa com livro
  px(ctx, x + w / 2 - 4, y + 2, 8, 5, '#f5f5f4');
  px(ctx, x + w / 2, y + 2, 1, 5, '#7c3aed');
  if (level >= 2) {
    px(ctx, x + 3, wallTop + 14, 10, 2, '#6b4423');
    px(ctx, x + 4, wallTop + 13, 1, 1, '#f472b6');
    px(ctx, x + 7, wallTop + 13, 1, 1, '#fde047');
    px(ctx, x + 10, wallTop + 13, 1, 1, '#f472b6');
  }
  if (level >= 3) {
    // torre
    px(ctx, x + w - 2, y - 2, 10, 38, '#8a8f98');
    px(ctx, x + w - 2, y - 2, 1, 38, '#a1a6ae');
    px(ctx, x + w + 1, y + 6, 4, 5, glow);
    for (let i = 0; i < 7; i++) px(ctx, x + w - 3 + i, y - 2 - i * 1.4, 12 - i * 2, 2, roof);
    if (level >= 5) px(ctx, x + w + 2, y - 14, 2, 2, '#fbbf24');
  }
  levelPips(ctx, x + w / 2, y + 40, level);
}

export function drawKitchen(ctx: Ctx, level: number, t: number, busy: boolean, night = false) {
  const { x, y, w } = BUILDINGS.kitchen.rect;
  shadow(ctx, x + w / 2, y + 27, w);
  px(ctx, x + 2, y + 12, w - 4, 15, '#a0703c');
  for (let i = 0; i < w - 4; i += 4) px(ctx, x + 2 + i, y + 12, 1, 15, '#8b5e30');
  px(ctx, x + w / 2 - 4, y + 16, 8, 11, '#4a2f1b');
  for (const wx of [x + 6, x + w - 11]) {
    px(ctx, wx, y + 16, 5, 5, '#6b4423');
    px(ctx, wx + 1, y + 17, 3, 3, busy || night ? '#fcd34d' : '#334155');
  }
  // telhado de palha
  for (let i = 0; i < 8; i++) px(ctx, x - 2 + i, y + 12 - i * 1.6, w + 4 - i * 2, 2, i % 2 ? '#c8a24a' : '#dab55a');
  px(ctx, x - 2, y + 12, w + 4, 1, '#9c7a2e');
  if (level >= 3) {
    // chaminé de tijolos
    px(ctx, x + w - 10, y - 4, 5, 10, '#9a3412');
    px(ctx, x + w - 10, y - 4, 5, 1, '#c2410c');
    if (Math.sin(t * 2) > -0.5) px(ctx, x + w - 9 + Math.round(Math.sin(t * 3)), y - 8, 3, 3, 'rgba(220,220,220,0.6)');
  }
  if (level >= 2) {
    // mesa com comida
    px(ctx, x - 12, y + 16, 10, 5, '#8b5a2b');
    px(ctx, x - 12, y + 16, 10, 1, '#f5f5f4');
    px(ctx, x - 10, y + 15, 2, 1, '#ef4444');
    px(ctx, x - 6, y + 15, 2, 1, '#fbbf24');
  }
  if (level >= 4) {
    // horta
    for (let i = 0; i < 3; i++) {
      px(ctx, x + w + 3, y + 8 + i * 6, 10, 4, '#5c3a1e');
      for (let k = 0; k < 4; k++) px(ctx, x + w + 4 + k * 2, y + 7 + i * 6, 1, 2, i === 1 ? '#f97316' : '#22c55e');
    }
  }
  if (level >= 5) flag(ctx, x - 4, y - 6, '#fbbf24', t);
  drawCauldron(ctx, t, busy);
  levelPips(ctx, x + w / 2, y + 31, level);
}

function drawCauldron(ctx: Ctx, t: number, busy: boolean) {
  const { x, y } = CAULDRON;
  shadow(ctx, x, y + 1, 10);
  if (busy) {
    for (let i = -2; i <= 2; i++) {
      const h = 2 + Math.round(Math.abs(Math.sin(t * 10 + i)) * 2);
      px(ctx, x + i, y - h + 1, 1, h, i % 2 ? '#f97316' : '#fbbf24');
    }
  }
  px(ctx, x - 4, y - 6, 9, 6, '#27272a');
  px(ctx, x - 5, y - 6, 11, 1, '#52525b');
  px(ctx, x - 3, y - 6, 7, 1, busy ? '#84cc16' : '#3f3f46');
  if (busy && Math.sin(t * 6) > 0) px(ctx, x - 1, y - 7, 1, 1, '#bef264');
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

// ---------------------------------------------------------------- forja (V2.2)

export function drawForge(ctx: Ctx, unlocked: boolean, t: number, busy: boolean) {
  const { x, y, w, h } = BUILDINGS.forge.rect;
  if (!unlocked) {
    // fundação em ruínas com placa
    px(ctx, x + 2, y + 8, w - 4, h - 8, '#7c6f5f');
    for (let i = 0; i < 7; i++) px(ctx, x + 3 + i * 5, y + 8 + ((i * 7) % 11), 4, 3, i % 2 ? '#6b7280' : '#9ca3af');
    px(ctx, ANVIL.x - 1, ANVIL.y - 12, 1, 12, '#6b4423');
    px(ctx, ANVIL.x - 6, ANVIL.y - 14, 11, 6, '#8b5a2b');
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('A5', ANVIL.x, ANVIL.y - 9);
    return;
  }
  shadow(ctx, x + w / 2, y + h + 1, w);
  // paredes de pedra
  px(ctx, x, y + 8, w, h - 8, '#57534e');
  for (let j = 0; j < h - 8; j += 4) for (let i = (j / 4) % 2 ? 0 : 3; i < w; i += 6) px(ctx, x + i, y + 8 + j, 1, 4, '#44403c');
  px(ctx, x, y + 8, w, 1, '#78716c');
  // fornalha brilhando
  const glow = busy ? 0.55 + 0.25 * Math.sin(t * 7) : 0.15;
  px(ctx, x + w - 16, y + 12, 12, 10, '#1c1917');
  px(ctx, x + w - 14, y + 14, 8, 6, `rgba(249,115,22,${glow + 0.3})`);
  if (busy) px(ctx, x + w - 12, y + 16, 4, 3, '#fde047');
  const g = ctx.createRadialGradient(x + w - 10, y + 17, 1, x + w - 10, y + 17, 22);
  g.addColorStop(0, `rgba(251,146,60,${glow * 0.6})`);
  g.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x + w - 32, y - 5, 44, 44);
  // telhado de telhas escuras e chaminé
  for (let i = 0; i < 6; i++) px(ctx, x - 2 + i, y + 8 - i * 1.3, w + 4 - i * 2, 2, i % 2 ? '#3f3f46' : '#52525b');
  px(ctx, x + w - 10, y - 6, 6, 10, '#44403c');
  px(ctx, x + w - 10, y - 6, 6, 1, '#78716c');
  // porta e placa com martelo
  px(ctx, x + 6, y + 12, 8, h - 12, '#3f2a1d');
  px(ctx, x + 7, y + 13, 6, h - 13, '#5c3a1e');
  px(ctx, x + 17, y + 11, 6, 2, '#9ca3af');
  px(ctx, x + 19, y + 13, 2, 4, '#8b5a2b');
  // bigorna
  px(ctx, ANVIL.x - 4, ANVIL.y - 5, 9, 2, '#6b7280');
  px(ctx, ANVIL.x - 5, ANVIL.y - 5, 2, 1, '#9ca3af');
  px(ctx, ANVIL.x - 2, ANVIL.y - 3, 5, 3, '#4b5563');
  px(ctx, ANVIL.x - 3, ANVIL.y, 7, 1, '#374151');
  // pilha de minério
  px(ctx, x + w - 4, y + h - 4, 6, 4, '#78716c');
  px(ctx, x + w - 3, y + h - 5, 2, 1, '#a5f3fc');
}
