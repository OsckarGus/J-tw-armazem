/** Arruma retângulos em prateleiras dentro de uma folha. Puro: devolve onde cada um fica. */
export function shelfPack(sizes: readonly { w: number; h: number }[], width: number, gap = 2): { at: { x: number; y: number }[]; w: number; h: number } {
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].h - sizes[a].h);
  const at = sizes.map(() => ({ x: 0, y: 0 }));
  const wide = Math.max(width, ...sizes.map((s) => s.w + gap));
  let x = 0;
  let y = 0;
  let row = 0;
  let used = 0;
  for (const i of order) {
    const { w, h } = sizes[i];
    if (x + w > wide) { x = 0; y += row + gap; row = 0; }
    at[i] = { x, y };
    x += w + gap;
    used = Math.max(used, x);
    row = Math.max(row, h);
  }
  return { at, w: Math.ceil(used), h: Math.ceil(y + row + gap) };
}
