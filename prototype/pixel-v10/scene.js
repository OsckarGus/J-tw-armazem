import { Layer, Sprite, render, rng } from './engine.js';
import { chibi, sleeper } from './chibi.js';

export const W = 320, H = 180;
const FLOOR = 138; // linha onde a parede encontra o chão

function wall(L, R) {
  // pedra: blocos 18×9 com variação, rachaduras e musgo perto do chão
  for (let y = 12; y < FLOOR; y++) for (let x = 0; x < W; x++) L.set(x, y, 'mortar', 2);
  for (let row = 0; row * 9 + 12 < FLOOR; row++) {
    const y0 = 12 + row * 9; const off = row % 2 ? 9 : 0;
    for (let bx = -1; bx * 18 < W; bx++) {
      const x0 = bx * 18 + off; const w = 17 - (R() < 0.15 ? 2 : 0); const tone = 3 + Math.floor(R() * 2.4);
      for (let y = y0 + 1; y < Math.min(FLOOR, y0 + 9); y++) for (let x = x0 + 1; x < x0 + w; x++) {
        let t = tone; if (y === y0 + 1 || x === x0 + 1) t += 1; if (y === y0 + 8 || x === x0 + w - 1) t -= 1;
        if (R() < 0.07) t += R() < 0.5 ? -1 : 1;
        L.set(x, y, 'stone', t);
      }
      if (R() < 0.18) { let cx = x0 + 3 + Math.floor(R() * 10), cy = y0 + 2; for (let i = 0; i < 5; i++) { L.set(cx, cy, 'stone', 1); cx += R() < 0.5 ? 1 : 0; cy++; } }
    }
  }
  for (let x = 0; x < W; x++) for (let y = FLOOR - 7; y < FLOOR; y++) if (R() < 0.12 * (y - FLOOR + 8) / 7) L.set(x, y, 'green2', 1 + Math.floor(R() * 2));
  // rodapé de pedra
  for (let x = 0; x < W; x++) { L.set(x, FLOOR - 1, 'stone', 2); L.set(x, FLOOR - 2, 'stone', 5); }
}

function ceiling(L, R) {
  for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) L.set(x, y, 'wood', 1 + (y > 8 ? 2 : y > 3 ? 1 : 0) + ((x + y) % 7 === 0 ? 1 : 0));
  for (let y = 9; y < 12; y++) for (let x = 0; x < W; x++) L.set(x, y, 'woodL', y === 9 ? 5 : y === 10 ? 4 : 2);
  // vigas
  for (const bx of [6, 104, 206, 300]) { for (let y = 0; y < 12; y++) for (let x = bx; x < bx + 10; x++) L.set(x, y, 'woodL', x === bx ? 2 : x === bx + 1 ? 5 : 4 - (x > bx + 7 ? 1 : 0)); for (let y = 12; y < 16; y++) for (let x = bx + 1; x < bx + 9; x++) L.set(x, y, 'wood', 4 - (y - 12)); }
}

function floor(L, R) {
  // tábuas com profundidade: mais escuras no fundo, frestas, pregos e nós
  for (let y = FLOOR; y < H; y++) {
    const depth = (y - FLOOR) / (H - FLOOR); const band = Math.floor((y - FLOOR) / 7);
    for (let x = 0; x < W; x++) {
      const plankEnd = (x + band * 37) % 64 === 0; let t = 3 + Math.round(depth * 2);
      if ((y - FLOOR) % 7 === 0) t = 1; else if ((y - FLOOR) % 7 === 1) t += 1;
      if (plankEnd) t = 1; if (R() < 0.05) t -= 1; if (((x * 13 + band * 7) % 97) === 0 && (y - FLOOR) % 7 === 3) t = 2;
      L.set(x, y, 'wood', t);
    }
  }
  for (let x = 0; x < W; x++) L.set(x, FLOOR, 'wood', 0);
}

function fireplace(L, R, f) {
  const x0 = 14, w = 76, top = 52;
  // chaminé e arco de pedra grande
  for (let y = 12; y < top; y++) { const ins = Math.max(0, Math.round((top - y) * 0.22)); for (let x = x0 + 8 + ins; x < x0 + w - 8 - ins; x++) {
    const by = Math.floor((y - 12) / 6), bx = Math.floor((x - x0 + (by % 2) * 5) / 10); let t = 4 + ((bx * 3 + by) % 4 === 0 ? 1 : 0);
    if ((y - 12) % 6 === 0 || (x - x0 + (by % 2) * 5) % 10 === 0) t = 2; if (x === x0 + 8 + ins) t = 1; if (x === x0 + w - 9 - ins) t -= 1;
    L.set(x, y, 'stone', t); } }
  for (let y = top; y < FLOOR; y++) for (let x = x0; x < x0 + w; x++) {
    const inArch = x > x0 + 10 && x < x0 + w - 10 && y > top + 18 && (y > top + 26 || Math.abs(x - (x0 + w / 2)) < 28 - (top + 26 - y) * 2);
    if (inArch) continue;
    const bx = Math.floor((x - x0 + (Math.floor((y - top) / 6) % 2) * 5) / 10), by = Math.floor((y - top) / 6);
    let t = 4 + ((bx + by) % 3 === 0 ? 1 : 0); if ((y - top) % 6 === 0 || (x - x0 + (by % 2) * 5) % 10 === 0) t = 2;
    L.set(x, y, 'stone', t);
  }
  // cornija (prateleira da lareira)
  for (let x = x0 - 3; x < x0 + w + 3; x++) { L.set(x, top - 1, 'stone', 6); L.set(x, top, 'stone', 5); L.set(x, top + 1, 'stone', 3); L.set(x, top + 2, 'stone', 1); }
  // interior escuro
  for (let y = top + 19; y < FLOOR; y++) for (let x = x0 + 11; x < x0 + w - 11; x++) {
    const inArch = y > top + 26 || Math.abs(x - (x0 + w / 2)) < 28 - (top + 26 - y) * 2; if (inArch) L.set(x, y, 'stone', 0);
  }
  // lenha
  for (const [lx, ly] of [[x0 + 24, FLOOR - 5], [x0 + 34, FLOOR - 4], [x0 + 42, FLOOR - 6]]) for (let x = lx; x < lx + 14; x++) for (let y = ly; y < ly + 4; y++) L.set(x, y, 'wood', y === ly ? 4 : y === ly + 3 ? 1 : 2);
  // fogo animado (emissivo)
  const cx = x0 + w / 2, fr = rng(f * 977 + 3);
  for (let y = FLOOR - 26; y < FLOOR - 3; y++) for (let x = cx - 16; x < cx + 16; x++) {
    const h = (FLOOR - 3 - y) / 23; const wob = Math.sin((y * 0.55) + f * 1.7 + x * 0.3) * 3; const half = (1 - h) * 15 + wob * (1 - h);
    if (Math.abs(x - cx) > half) continue; const n = fr();
    const heat = 1 - h * 0.9 - Math.abs(x - cx) / 20 + (n - 0.5) * 0.3; if (heat < 0.15 || (h > 0.75 && n < 0.5)) continue;
    L.set(x, y, 'fire', Math.min(7, Math.floor(heat * 7)), 1);
  }
  for (let i = 0; i < 6; i++) { const ex = cx - 12 + Math.floor(fr() * 24), ey = FLOOR - 28 - ((f * 3 + i * 7) % 18); L.set(ex, ey, 'fire', 5, 1); }
  // panela de ferro pendurada
  const px = cx - 2, py = FLOOR - 30;
  for (let y = top + 20; y < py - 7; y++) L.set(px, y, 'iron', 3);
  const pot = new Sprite(26, 18); pot.ball(13, 9, 11, 8, 'iron', { clip: (x, y) => y > 3 }); pot.box(2, 2, 22, 3, 'iron', { round: 1, bias: 0.2 });
  for (let x = 4; x < 22; x++) { pot.pix(x, 3, 'food', 0, 4); if (x % 3 === (f % 3)) pot.pix(x, 3, 'food', 0, 6); }
  L.blit(pot.bake(), px - 13, py - 8);
  // vapor da panela
  const vr = rng(f * 31 + 7);
  for (let i = 0; i < 9; i++) { const t = (f * 0.9 + i * 1.7) % 12; const vx = px - 6 + Math.round(Math.sin(t * 0.8 + i) * 3) + (i % 3) * 5, vy = py - 10 - t * 2.2; if (t < 10) L.set(vx, Math.round(vy), 'white', 4 - Math.floor(t / 4), 1); if (vr() < 0.5 && t < 7) L.set(vx + 1, Math.round(vy), 'white', 3, 1); }
  // utensílios na cornija
  const mug = new Sprite(8, 8); mug.box(1, 2, 5, 6, 'ceram', { round: 1 }); mug.pix(6, 4, 'ceram', 0, 2); mug.pix(6, 5, 'ceram', 0, 2);
  L.blit(mug.bake(), x0 + 4, top - 9); L.blit(mug.bake(), x0 + 62, top - 9);
  const jar = new Sprite(8, 11); jar.ball(4, 6.5, 3.5, 4, 'ceram'); jar.box(2, 0, 4, 3, 'ceram', { round: 0, bias: 0.1 });
  L.blit(jar.bake(), x0 + 12, top - 12);
}

function shelves(L, R) {
  const x0 = 102;
  for (const sy of [46, 72, 98]) {
    for (let x = x0; x < x0 + 56; x++) { L.set(x, sy, 'woodL', 5); L.set(x, sy + 1, 'woodL', 3); L.set(x, sy + 2, 'wood', 1); }
    for (const bx of [x0 + 4, x0 + 50]) for (let y = sy + 3; y < sy + 7; y++) L.set(bx, y, 'wood', 2);
    let x = x0 + 2; const kinds = ['jar', 'bottle', 'sack', 'jar', 'bowl', 'bottle', 'jar'];
    while (x < x0 + 50) {
      const k = kinds[Math.floor(R() * kinds.length)]; const cols = ['ceram', 'green', 'blue', 'red', 'gold', 'purple'];
      const c = cols[Math.floor(R() * cols.length)]; const sp = new Sprite(12, 16); let w = 8;
      if (k === 'jar') { sp.ball(5, 10, 4, 5, c === 'gold' ? 'ceram' : c); sp.box(3, 3, 5, 2, 'leather'); w = 10; }
      if (k === 'bottle') { sp.ball(4, 11, 3, 4, c, { bias: 0.1 }); sp.box(3, 3, 3, 5, c); sp.box(3, 2, 3, 1, 'leather'); sp.pix(3, 10, 'glow', 0, 1, 1); w = 7; }
      if (k === 'sack') { sp.ball(5.5, 11, 5, 4.6, 'cloth', { bias: -0.2 }); sp.box(4, 5, 4, 2, 'cloth'); w = 11; }
      if (k === 'bowl') { sp.ball(5, 13, 5, 3, 'ceram', { clip: (xx, yy) => yy > 11 }); for (let i = 1; i < 9; i++) sp.pix(i, 11, R() < 0.5 ? 'food' : 'green2', 0.6); w = 10; }
      L.blit(sp.bake(), x, sy - 16); x += w + 1;
    }
  }
  // ervas e alhos pendurados na viga
  for (let i = 0; i < 8; i++) {
    const hx = 92 + i * 9 + (i % 2) * 3; const len = 10 + (i * 5) % 9;
    for (let y = 16; y < 16 + len; y++) L.set(hx, y, 'leather', 3);
    const sp = new Sprite(10, 12);
    if (i % 3 === 0) { sp.ball(5, 6, 3.5, 4, 'white', { bias: -0.1 }); sp.ball(3, 8, 2.5, 3, 'white'); }
    else for (let k = 0; k < 7; k++) sp.limb(5, 1, 2 + k, 9 + (k % 2), 0.8, 'green2', { bias: (k % 3) * 0.1 });
    L.blit(sp.bake(), hx - 5, 16 + len - 2);
  }
}

function windowArch(L, R, f) {
  const x0 = 176, y0 = 34, w = 28, h = 48;
  for (let y = y0 - 3; y < y0 + h + 4; y++) for (let x = x0 - 4; x < x0 + w + 4; x++) {
    const arch = y < y0 + 14 ? Math.abs(x - (x0 + w / 2)) <= Math.sqrt(Math.max(0, 196 - (y0 + 14 - y) ** 2)) * (w / 28) + 4 : true; if (!arch) continue;
    L.set(x, y, 'stone', 6 - (x > x0 + w ? 2 : 0) - (y > y0 + h ? 2 : 0));
  }
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const inside = y >= y0 + 14 || Math.abs(x - (x0 + w / 2)) <= Math.sqrt(Math.max(0, 196 - (y0 + 14 - y) ** 2)) * (w / 28); if (!inside) continue;
    const t = Math.floor(1 + (y - y0) / h * 4); L.set(x, y, 'night', t, 1);
  }
  // lua e estrelas
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 25) L.set(x0 + 19 + x, y0 + 12 + y, 'moon', x * x + y * y > 16 ? 2 : (x + 2) ** 2 + (y + 1) ** 2 < 6 ? 5 : 4, 1);
  for (const [sx, sy, p] of [[x0 + 5, y0 + 8, 0], [x0 + 9, y0 + 20, 1], [x0 + 24, y0 + 30, 2], [x0 + 4, y0 + 34, 3], [x0 + 14, y0 + 4, 1]]) if ((f + p) % 4 !== 0) L.set(sx, sy, 'moon', 5, 1);
  // montanhas ao longe
  for (let x = x0; x < x0 + w; x++) { const mh = 6 + Math.round(Math.sin(x * 0.4) * 2 + Math.sin(x * 0.13) * 3); for (let y = y0 + h - mh; y < y0 + h; y++) L.set(x, y, 'night', 0, 1); }
  // caixilho em cruz
  for (let y = y0; y < y0 + h; y++) { L.set(x0 + w / 2, y, 'iron', 2); }
  for (let x = x0; x < x0 + w; x++) { L.set(x, y0 + 26, 'iron', 2); }
  for (let x = x0 - 5; x < x0 + w + 5; x++) { L.set(x, y0 + h + 2, 'stone', 7); L.set(x, y0 + h + 3, 'stone', 4); L.set(x, y0 + h + 4, 'stone', 1); }
}

function torch(L, x, y, f) {
  for (let yy = y; yy < y + 12; yy++) L.set(x, yy, 'wood', 3), L.set(x + 1, yy, 'wood', 2);
  for (let xx = x - 2; xx < x + 4; xx++) L.set(xx, y + 12, 'iron', 3), L.set(xx, y + 2, 'iron', 4);
  const fr = rng(f * 131 + x);
  for (let yy = y - 9; yy < y + 2; yy++) for (let xx = x - 3; xx < x + 5; xx++) {
    const h = (y + 1 - yy) / 10; const half = (1 - h) * 3.6 + Math.sin(yy + f * 2) * 0.8; if (Math.abs(xx - x - 0.5) > half) continue;
    L.set(xx, yy, 'fire', Math.min(7, Math.floor((1.05 - h) * 7 - fr() * 1.2)), 1);
  }
}

function table(L, R) {
  const x0 = 214, y = 122, w = 80;
  // tampo e pernas
  for (let x = x0; x < x0 + w; x++) { L.set(x, y, 'woodL', 6); L.set(x, y + 1, 'woodL', 5); L.set(x, y + 2, 'woodL', 4); L.set(x, y + 3, 'wood', 2); L.set(x, y + 4, 'wood', 0); }
  for (const lx of [x0 + 4, x0 + w - 7]) for (let yy = y + 5; yy < FLOOR + 10; yy++) { L.set(lx, yy, 'wood', 3); L.set(lx + 1, yy, 'wood', 4); L.set(lx + 2, yy, 'wood', 2); }
  // pratos, pão, canecas, vela
  const plate = new Sprite(12, 5); plate.ball(6, 3, 5.5, 1.8, 'ceram', { bias: 0.15 }); const P = plate.bake();
  L.blit(P, x0 + 12, y - 4); L.blit(P, x0 + 48, y - 4);
  const stew = new Sprite(8, 4); stew.ball(4, 2, 3, 1.3, 'food'); L.blit(stew.bake(), x0 + 14, y - 5); L.blit(stew.bake(), x0 + 50, y - 5);
  const bread = new Sprite(14, 8); bread.ball(7, 5, 6, 3.2, 'food', { bias: 0.1 }); for (const bx of [4, 7, 10]) bread.pix(bx, 3, 'food', 0, 6); L.blit(bread.bake(), x0 + 30, y - 7);
  const mug = new Sprite(8, 9); mug.box(1, 1, 5, 7, 'woodL', { round: 1 }); mug.pix(6, 3, 'woodL', 0, 3); mug.pix(6, 4, 'woodL', 0, 3); mug.pix(6, 5, 'woodL', 0, 3); for (let x = 2; x < 5; x++) mug.pix(x, 1, 'white', 0, 5);
  L.blit(mug.bake(), x0 + 26, y - 8); L.blit(mug.bake(), x0 + 64, y - 8);
  const candle = new Sprite(6, 12); candle.box(1, 4, 4, 8, 'white', { round: 0 }); for (let yy = 5; yy < 10; yy += 2) candle.pix(4, yy, 'white', 0, 6);
  L.blit(candle.bake(), x0 + 41, y - 12);
  return { cx: x0 + 43, cy: y - 14 };
}

function bench(L, x0, w, y) {
  for (let x = x0; x < x0 + w; x++) { L.set(x, y, 'woodL', 5); L.set(x, y + 1, 'woodL', 4); L.set(x, y + 2, 'wood', 2); L.set(x, y + 3, 'wood', 0); }
  for (const lx of [x0 + 3, x0 + w - 5]) for (let yy = y + 4; yy < y + 12; yy++) { L.set(lx, yy, 'wood', 3); L.set(lx + 1, yy, 'wood', 2); }
}

function props(L, R) {
  // barris e sacos no canto direito
  const barrel = new Sprite(20, 26); barrel.ball(10, 13, 9, 12.5, 'wood', { bias: 0.05 });
  for (const by of [5, 20]) for (let x = 1; x < 20; x++) if (barrel.at(x, by)) { barrel.pix(x, by, 'iron', 0.5); barrel.pix(x, by + 1, 'iron', 0.3); }
  for (let y = 1; y < 25; y++) for (const sx of [5, 10, 15]) if (barrel.at(sx, y) === 'wood') barrel.pix(sx, y, 'wood', 0, 2);
  const B = barrel.bake(); L.blit(B, 296, FLOOR - 16); L.blit(B, 286, FLOOR - 8);
  const sack = new Sprite(18, 16); sack.ball(9, 9.5, 8, 6.5, 'cloth', { bias: -0.15 }); sack.box(7, 1, 4, 4, 'cloth'); for (let x = 6; x < 12; x++) sack.pix(x, 4, 'leather', 0.5);
  L.blit(sack.bake(), 160, FLOOR - 4);
  // balde e vassoura
  const bucket = new Sprite(12, 12); bucket.box(1, 2, 10, 9, 'wood', { round: 1, taper: 1 }); for (let x = 1; x < 11; x++) { bucket.pix(x, 4, 'iron', 0.5); bucket.pix(x, 9, 'iron', 0.4); }
  L.blit(bucket.bake(), 96, FLOOR + 2);
  // tapete de palha sob a mesa
  for (let y = FLOOR + 14; y < FLOOR + 19; y++) for (let x = 206; x < 302; x++) L.set(x, y, 'gold', (x + y) % 3 === 0 ? 2 : 3 - (y === FLOOR + 18 ? 2 : 0));
}

/** Balões de humor desenhados em pixel (não são emojis do aparelho). */
function bubbleZ(L, x, y, f) {
  const Z = ['####', '..#.', '.#..', '####'];
  for (let i = 0; i < 3; i++) {
    const t = ((f + i * 4) % 12) / 12; const s = i === 0 ? 1 : 0; const zx = x + i * 4 + Math.round(Math.sin(t * 6) * 1), zy = y - i * 6 - Math.round(t * 4);
    if (t > 0.92) continue;
    Z.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === '#') { L.set(zx + rx, zy + ry, 'blue', 6 - s, 1); L.set(zx + rx + 1, zy + ry + 1, 'ink', 1, 1); } }));
  }
}
function bubbleDrop(L, x, y, f) { if (f % 6 > 3) return; const dy = (f % 6); for (const [dx, yy, c] of [[1, 0, 6], [0, 1, 5], [1, 1, 6], [2, 1, 5], [0, 2, 4], [1, 2, 5], [2, 2, 4], [1, 3, 3]]) L.set(x + dx, y + yy + dy, 'blue', c, 1); }
function bubbleNote(L, x, y, f) { const o = Math.round(Math.sin(f * 0.8) * 1.5); for (const [dx, dy] of [[2, 0], [3, 0], [2, 1], [2, 2], [2, 3], [2, 4], [0, 4], [1, 4], [0, 5], [1, 5]]) L.set(x + dx + o, y + dy - (f % 8 > 3 ? 1 : 0), 'gold', 5, 1); }
function bubbleHeart(L, x, y, f) { if (f % 8 > 5) return; const H = ['.#.#.', '#####', '#####', '.###.', '..#..']; H.forEach((r, ry) => [...r].forEach((c, rx) => { if (c === '#') L.set(x + rx, y + ry - (f % 8 > 2 ? 1 : 0), 'red', ry === 0 || rx === 0 ? 6 : 5, 1); })); }

function shadow(L, cx, cy, rx, ry, k = 2) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d > 1) continue; const p = L.get(x, y); if (!p || p.e) continue;
    const kk = d > 0.55 ? (x + y) % 2 ? k - 1 : k : k; L.set(x, y, p.r, p.i - kk);
  }
}
export function buildScene(f) {
  const R = rng(1234); const L = new Layer(W, H);
  wall(L, R); ceiling(L, R); floor(L, R); fireplace(L, R, f); shelves(L, R); windowArch(L, R, f);
  torch(L, 222, 66, f); torch(L, 306, 66, f);
  const candle = table(L, R); props(L, R);
  // estandarte do Lobby
  for (let y = 18; y < 52; y++) for (let x = 262; x < 280; x++) { const tail = y > 44 && Math.abs(x - 271) < (y - 44) ; if (tail) continue; L.set(x, y, 'red', x === 262 ? 2 : x > 277 ? 3 : 4 + ((x + y) % 9 === 0 ? 1 : 0)); }
  for (let y = 24; y < 38; y++) for (let x = 266; x < 276; x++) if (Math.abs(x - 270.5) + Math.abs(y - 31) < 6) L.set(x, y, 'gold', 5 - (x > 271 ? 1 : 0));
  for (let x = 260; x < 282; x++) L.set(x, 17, 'iron', 4);

  // chama da vela
  for (const [dx, dy, c] of [[0, 0, 6], [0, -1, 5], [0, -2, 4], [-1, 0, 4], [1, 0, 4]]) L.set(candle.cx + dx, candle.cy + dy - (f % 3 === 0 ? 1 : 0), 'fire', c, 1);

  // ---------- heróis ----------
  // cozinheira mexendo a panela
  shadow(L, 75, FLOOR + 17, 11, 2.5); shadow(L, 137 + (f % 16), FLOOR + 13, 9, 2.2); shadow(L, 254, FLOOR + 12, 44, 3); shadow(L, 190, FLOOR + 6, 24, 2); shadow(L, 300, FLOOR + 10, 18, 3);
  const cook = chibi({ sex: 'f', skin: 'skin', hair: 'hairRed', style: 'bun', top: 'green', legs: 'leather', apron: true, pose: 'stir', frame: f, eye: 'green' });
  L.blit(cook, 60, FLOOR - 20);
  // guerreiro comendo (barba cheia), sentado no banco
  bench(L, 216, 76, FLOOR + 1);
  const warrior = chibi({ sex: 'm', skin: 'skinT', hair: 'hairBro', style: 'short', top: 'red', legs: 'leather', armor: true, pose: 'eat', frame: f, beard: 'full', eye: 'iron' });
  L.blit(warrior, 222, FLOOR - 29);
  // maga loira comendo, feliz
  const mage = chibi({ sex: 'f', skin: 'skin', hair: 'hairBlo', style: 'long', top: 'purple', top2: 'purple', legs: 'purple', pose: 'eat', frame: f + 2, eye: 'blue', belt: false });
  L.blit(mage, 252, FLOOR - 29);
  // arqueiro dormindo no banco do fundo (sob a janela)
  bench(L, 168, 44, FLOOR - 6);
  const sleepy = sleeper({ sex: 'm', skin: 'skinD', hair: 'hairBlk', style: 'short', top: 'blue', legs: 'leather', frame: Math.floor(f / 3), beard: 'stubble' });
  L.blit(sleepy, 168, FLOOR - 25);
  // escudeiro novato chegando com lenha (andando)
  const novice = chibi({ sex: 'm', skin: 'skin', hair: 'hairSil', style: 'spiky', top: 'cloth', legs: 'leather', pose: 'walk', frame: f, eye: 'red' });
  L.blit(novice, 124 + (f % 16), FLOOR - 24);

  // balões
  bubbleZ(L, 176, FLOOR - 32, f);
  bubbleDrop(L, 83, FLOOR - 26, f);
  bubbleNote(L, 278, FLOOR - 40, f);
  bubbleHeart(L, 246, FLOOR - 42, f + 3);

  const lights = [
    { x: 52, y: FLOOR - 14, sx: 150, sy: 120, power: 1.55 + Math.sin(f * 1.3) * 0.08, warm: 1 },
    { x: 223, y: 60, sx: 70, sy: 70, power: 0.9, warm: 1 },
    { x: 307, y: 60, sx: 64, sy: 64, power: 0.85, warm: 1 },
    { x: candle.cx, y: candle.cy, sx: 44, sy: 36, power: 0.6, warm: 1 },
    { x: 190, y: 110, sx: 40, sy: 80, power: 0.5, warm: 0 },
  ];
  return { L, lights };
}

export function paint(ctx, f) { const { L, lights } = buildScene(f); render(ctx, L, lights, 0.12, [60, 90, 160]); }
