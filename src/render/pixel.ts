export type Grid = string[][];

export const gridFrom = (rows: string[]): Grid => rows.map((r) => r.split(''));

/** Sobrepõe linhas de caracteres (ponto = mantém) a partir da linha `y0`. */
export function overlay(g: Grid, rows: string[], y0 = 0, x0 = 0) {
  rows.forEach((row, dy) => {
    const y = y0 + dy;
    if (y < 0 || y >= g.length) return;
    for (let dx = 0; dx < row.length; dx++) {
      const x = x0 + dx;
      if (row[dx] !== '.' && x >= 0 && x < g[y].length) g[y][x] = row[dx];
    }
  });
}

export function set(g: Grid, x: number, y: number, c: string) {
  if (y >= 0 && y < g.length && x >= 0 && x < g[y].length) g[y][x] = c;
}

/** Contorno automático: pixels vazios vizinhos (4 direções) de pixels preenchidos viram 'O'. */
export function outline(g: Grid): Grid {
  const out = g.map((r) => r.slice());
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[y].length; x++) {
      if (g[y][x] !== '.') continue;
      const n = [g[y - 1]?.[x], g[y + 1]?.[x], g[y][x - 1], g[y][x + 1]];
      if (n.some((c) => c && c !== '.' && c !== 'O')) out[y][x] = 'O';
    }
  }
  return out;
}

export function paint(g: Grid, colors: Record<string, string>, scale = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = g[0].length * scale;
  c.height = g.length * scale;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[y].length; x++) {
      const col = colors[g[y][x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}
