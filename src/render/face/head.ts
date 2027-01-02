import type { HeroClass } from '../../types';
import { set, type Grid } from '../pixel';
import type { Expression } from './expression';
import type { Face } from './traits';

/** Rosto próprio na cabeça 10×11 do boneco heroico (três quartos, olhando para a direita). */
const JAW: Record<Face['shape'], string[]> = {
  fino: ['ssSSSSSSS.', '.ssSSSSSS.', '..sSSSSS..'],
  angular: ['ssSSSSSSSS', '.sSSSSSSS.', '...sSSSs..'],
  quadrado: ['ssSSSSSSSS', 'ssSSSSSSSS', '.ssSSSSSs.'],
  jovem: ['.sSSSSSSSS', '.ssSSSSSS.', '..ssSSSs..'],
  marcado: ['ssSSSSSSSS', '.sssSSSSs.', '..ssSSSs..'],
};

export function spriteHead(f: Face, ex: Expression, blink: boolean): string[] {
  const g = ['.iSSSSSSS.', 'iiSSSSSSSS', 'iSSSSSSSSS', 'iSSSSSSSSS', 'sSSSSSSSSS', 'sSSSSSSSSS', 'sSSSSSSSSS', 'ssSSSSSiSS', ...JAW[f.shape]].map((r) => r.split(''));
  const put = (x: number, y: number, s: string) => [...s].forEach((c, i) => c !== '.' && set(g, x + i, y, c));
  const iris = [f.wear === 'tapa_olho' && f.side < 0 ? 'E' : 'I', f.iris2 === null ? 'I' : '1'];
  for (const [n, x] of [[0, 3], [1, 8]] as const) {
    const look = `e${iris[n]}`;
    if (ex === 'panico') { put(x, 2, 'jj'); put(x, 4, 'ee'); put(x, 5, 'eE'); put(x, 6, 'ee'); }
    else if (ex === 'determinado') { put(n ? 9 : 3, 3, 'j'); put(n ? 7 : 3, 4, n ? 'jjj' : 'jjj'); put(x, 5, 'EE'); put(x, 6, look); }
    else if (ex === 'ferido') { put(x, 4, 'jj'); put(x, 5, n ? look : 'ss'); put(x, 6, n ? 'QQ' : 'EE'); }
    else if (f.eyes === 'frio') { put(x, 4, 'jj'); put(x, 5, 'EE'); put(x, 6, look); }
    else if (f.eyes === 'cansado') { put(x, 4, 'jj'); put(x, 5, 'ss'); put(x, 6, look); put(x, 7, 'ss'); }
    else if (f.eyes === 'arregalado') { put(x, 3, 'jj'); put(x, 4, 'ee'); put(x, 5, look); put(x, 6, 'eE'); }
    else { put(x, 4, 'jj'); put(x, 5, 'eE'); put(x, 6, look); }
    if (blink) { put(x, 4, 'jj'); put(x, 5, 'SS'); put(x, 6, 'EE'); }
  }
  if (ex === 'panico') { put(6, 8, 'EE'); put(6, 9, 'EE'); put(1, 3, '3'); put(1, 4, '3'); }
  else if (ex === 'ferido') { put(5, 9, 'mem'); put(6, 2, '4'); put(6, 3, '4'); put(7, 4, '4'); put(7, 10, '4'); }
  else if (ex === 'determinado') put(5, 9, 'mmm');
  else put([6, 6, 5, 7][f.mouth], 9, 'mm');
  const hairy = (cells: number[][]) => cells.forEach(([x, y]) => 'Ss'.includes(g[y]?.[x] ?? '?') && set(g, x, y, (x + y) % 3 ? 'H' : 'j'));
  if (f.beard === 'barba') hairy([[1, 7], [2, 7], [1, 8], [2, 8], [3, 8], [2, 9], [3, 9], [4, 9], [5, 8], [8, 8], [8, 9], [3, 10], [4, 10], [5, 10], [6, 10], [7, 10]]);
  else if (f.beard === 'cavanhaque') hairy([[5, 10], [6, 10], [7, 10]]);
  else if (f.beard === 'bigode') hairy([[5, 8], [6, 8], [7, 8], [8, 8]]);
  if (f.freckles) for (const [x, y] of [[4, 8], [2, 7]]) if (g[y][x] === 'S') g[y][x] = 'Q';
  if (f.mark !== null) { const x = f.side > 0 ? 5 : 2; put(x, 7, '2'); if (f.mark !== 2) put(x, 8, '2'); if (f.mark > 1) put(x + 1, 7, '2'); }
  if (f.wear === 'tapa_olho') { const x = f.side > 0 ? 7 : 2; for (const y of [4, 5, 6]) put(x, y, 'qqq'); for (let i = 0; i < 10; i++) put(i, f.side > 0 ? 2 + (i >> 2) : 4 - (i >> 2), 'q'); }
  if (f.earring) put(0, 7, 'G');
  return g.map((r) => r.join(''));
}

/** Cabelo que cai por trás da cabeça. (x, y) é o canto da cabeça. */
export function spriteHairBack(g: Grid, f: Face, x: number, y: number, sway: number) {
  const dab = (px: number, py: number, k: number) => set(g, Math.round(px), Math.round(py), k < 0 ? 'h' : k > 1 ? 'j' : 'H');
  if (f.hair === 'longo') for (let i = 0; i < 18; i++) for (let k = -1; k < 4; k++) dab(x - 2 + k - i * 0.16 - (i > 8 ? sway * 0.4 : 0), y + 2 + i, k + (i % 4 === 3 ? 1 : 0));
  else if (f.hair === 'rabo') for (let i = 0; i < 17; i++) { const w = 1 + Math.sin((i / 16) * Math.PI) * 2; for (let k = -w; k <= w; k++) dab(x - 3 - Math.sin(i * 0.16) * (2.5 + sway * 0.6) + k, y + 1 + i, k); }
  else if (f.hair === 'coque') for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 9) dab(x - 2 + i, y + j, (i + j) / 2);
}

/** Camadas da frente do cabelo. */
export function spriteHairFront(g: Grid, f: Face, x: number, y: number) {
  const put = (cells: string[], dx: number, dy: number) => cells.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && set(g, x + dx + i, y + dy + j, c)));
  for (let i = 0; i < 4; i++) if ((f.grain >> i) & 1) set(g, x + 1 + i * 2, y + 3, i % 2 ? 'H' : 'j');
  if (f.hair === 'franja') put(f.side > 0 ? ['hHHHj', '.hHHj', '..hHj', '...Hj', '...Hj'] : ['hHHHj', 'hHHj.', 'hHj..', 'hH...', 'Hj...', 'H....'], f.side > 0 ? 4 : 0, 1);
  else if (f.hair === 'espetado') put(['h....h...H..', 'hh..hh..HH.H', '.hh.hHH.HHHH'], -1, -5);
  else if (f.hair === 'raspado') for (let j = 1; j < 7; j++) for (let i = -2; i < 3; i++) if ('Hhj'.includes(g[y + j]?.[x + i] ?? '?')) set(g, x + i, y + j, (i + j) % 2 ? 's' : 'j');
}

/** Trança por cima do ombro e bandana: vêm por último. */
export function spriteHairOver(g: Grid, f: Face, x: number, y: number, cls: HeroClass) {
  if (f.hair === 'tranca') for (let i = 0; i < 15; i++) for (let k = 0; k < (i % 4 === 3 || i > 12 ? 2 : 3); k++) set(g, x - 1 + k - (i >> 3), y + 7 + i, i === 12 ? 'A' : k === 0 ? 'h' : (i + k) % 4 ? 'H' : 'j');
  if (f.wear === 'bandana' && cls === 'guerreiro') {
    for (let i = -1; i < 10; i++) { set(g, x + i, y + 1, i < 3 ? 'a' : 'A'); set(g, x + i, y + 2, 'u'); }
    for (const [i, j, c] of [[-2, 2, 'A'], [-3, 3, 'A'], [-4, 3, 'u'], [-3, 5, 'A'], [-2, 4, 'u']] as const) set(g, x + i, y + j, c);
  }
}
