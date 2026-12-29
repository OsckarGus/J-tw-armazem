export const SKINS = ['#f6d5b8', '#e8b48a', '#c98d5f', '#8d5a3b', '#5c3a24'];
export const HAIRS = ['#2b1d14', '#5b3a1e', '#a0522d', '#e6c15a', '#ececec', '#c0392b', '#3b82f6', '#9b59b6'];
export const OUTFITS = ['#3b5bdb', '#c92a2a', '#2f9e44', '#e67700', '#7048e8', '#5c636a', '#0c8599', '#a61e4d'];

function parse(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

export function shade(hex: string, f: number): string {
  const [r, g, b] = parse(hex);
  return f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : toHex(r * (1 + f), g * (1 + f), b * (1 + f));
}

export function gray(hex: string): string {
  const [r, g, b] = parse(hex);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return toHex(l * 0.8, l * 0.8, l * 0.85);
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = parse(hex);
  return `rgba(${r},${g},${b},${a})`;
}
