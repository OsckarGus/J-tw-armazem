// Motor de pixel art do protótipo: cada pixel guarda (rampa, índice). A luz desloca o índice dentro da rampa,
// então o resultado fica sempre dentro da paleta, como pixel art feita à mão.
export const RAMPS = {
  stone:   ['#15111f', '#221c2e', '#312a3f', '#433b52', '#585066', '#706780', '#8c839b', '#aaa2b6'],
  mortar:  ['#0f0c17', '#1a1524', '#262033', '#342d43', '#453d55', '#574f68', '#6b6380', '#827a96'],
  wood:    ['#1a0f0c', '#2e1a13', '#46281a', '#603721', '#7c4a2b', '#985f35', '#b47a45', '#cf9a5e'],
  woodL:   ['#24150e', '#3d2517', '#5a3820', '#7a4d2a', '#9a6534', '#b88043', '#d29f5c', '#e8c083'],
  skin:    ['#2a161c', '#5c3030', '#914f45', '#c27660', '#e09c7e', '#f2bea0', '#fbdcc4'],
  skinT:   ['#1d1013', '#3f2320', '#66392b', '#8c5139', '#ad6c49', '#c8895e', '#e0a87a'],
  skinD:   ['#120a0c', '#2a1715', '#44261d', '#5e3726', '#784832', '#925c40', '#ad7352'],
  hairRed: ['#2a0c10', '#551419', '#871f20', '#b3362a', '#d6553a', '#ee7f55', '#f9a97a'],
  hairBlo: ['#3a2410', '#6b451a', '#a06c27', '#c99238', '#e3b651', '#f3d576', '#fdeeaa'],
  hairBro: ['#160c0a', '#2e1a12', '#4a2b1a', '#643c22', '#7f502d', '#9a683c', '#b5844f'],
  hairBlk: ['#07070d', '#12121d', '#1f1f30', '#2e2e45', '#40405c', '#555576', '#6d6d91'],
  hairSil: ['#2a2a38', '#4a4a5c', '#6c6c80', '#9090a3', '#b3b3c2', '#d2d2dd', '#eeeef4'],
  red:     ['#1f0a12', '#420f1c', '#6b1624', '#951f2a', '#bb3333', '#dc5645', '#ef8464'],
  blue:    ['#0b0f24', '#141d40', '#1f2e61', '#2c4283', '#3d5aa3', '#5578c0', '#7899d8'],
  green:   ['#08150f', '#10291b', '#1a4029', '#275a37', '#377548', '#4d915c', '#6cad73'],
  purple:  ['#130a1f', '#24123a', '#381c55', '#4f2871', '#67378c', '#8250a6', '#a071c0'],
  cloth:   ['#2c2530', '#4b4250', '#6e6573', '#918897', '#b3abb8', '#d2ccd6', '#ece8ef'],
  leather: ['#150b08', '#2b170f', '#432416', '#5b331e', '#744428', '#8e5834', '#a86f44'],
  metal:   ['#0e121a', '#1e2531', '#333d4d', '#4d596b', '#6b788b', '#909cad', '#b8c2cf', '#e3e9ef'],
  iron:    ['#0a0a0e', '#16161c', '#24242c', '#35353f', '#4a4a56', '#61616f', '#7b7b8a'],
  fire:    ['#4a120c', '#8a2615', '#c8461b', '#ec7623', '#f9a63a', '#fdd365', '#fff4c0', '#ffffff'],
  night:   ['#04060f', '#080d1f', '#0f1733', '#182449', '#233463', '#31477e', '#445e9a'],
  moon:    ['#3b4670', '#5d6a94', '#8592b8', '#b0bad6', '#d9def0', '#f4f6fd'],
  green2:  ['#0d1a0c', '#1a3015', '#2b4a1f', '#3f652b', '#558039', '#6e9c49', '#8bb85e'],
  ceram:   ['#1b1420', '#3a2a35', '#5e4349', '#86615e', '#a9817a', '#c9a59a', '#e4c9bd'],
  gold:    ['#2a1604', '#55300a', '#86510f', '#b57b17', '#dba82a', '#f2d04f', '#fdf08e'],
  food:    ['#2b1306', '#55270b', '#864211', '#b5641c', '#d68a31', '#ecb158', '#f9d58a'],
  white:   ['#3a3644', '#5c5868', '#827e8e', '#a9a6b4', '#cfcdd8', '#eeedf3', '#ffffff'],
  ink:     ['#000000', '#0a0810', '#15121e'],
  glow:    ['#ffffff'],
};

export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = Object.fromEntries(Object.entries(RAMPS).map(([k, v]) => [k, v.map(hex)]));

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Camada de pixels: rampa + índice + emissivo (não escurece com a falta de luz). */
export class Layer {
  constructor(w, h) { this.w = w; this.h = h; this.r = new Array(w * h).fill(null); this.i = new Int8Array(w * h); this.e = new Uint8Array(w * h); }
  set(x, y, ramp, idx, emissive = 0) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const n = RAMPS[ramp].length; const k = y * this.w + x;
    this.r[k] = ramp; this.i[k] = Math.max(0, Math.min(n - 1, idx)); this.e[k] = emissive;
  }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const k = y * this.w + x; return this.r[k] ? { r: this.r[k], i: this.i[k], e: this.e[k] } : null; }
  rect(x, y, w, h, ramp, idx, em = 0) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ramp, idx, em); }
  /** Cola outra camada (sprite) em (ox, oy), espelhada se flip. */
  blit(sp, ox, oy, flip = false) {
    for (let y = 0; y < sp.h; y++) for (let x = 0; x < sp.w; x++) {
      const p = sp.get(flip ? sp.w - 1 - x : x, y); if (p) this.set(ox + x, oy + y, p.r, p.i, p.e);
    }
  }
}

/** Sprite com sombreamento por normal: as formas guardam material e "altura" de luz; `bake` quantiza e contorna. */
export class Sprite {
  constructor(w, h) { this.w = w; this.h = h; this.m = new Array(w * h).fill(null); this.l = new Float32Array(w * h); this.fx = new Int8Array(w * h); this.em = new Uint8Array(w * h); }
  put(x, y, mat, light, fx = 0, em = 0) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const k = y * this.w + x; this.m[k] = mat; this.l[k] = light; this.fx[k] = fx; this.em[k] = em; }
  at(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.m[y * this.w + x]; }
  /** Elipse iluminada como uma esfera (luz vinda de cima à esquerda). */
  ball(cx, cy, rx, ry, mat, opt = {}) {
    const { flat = 0.35, bias = 0, clip } = opt;
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
      if (d > 1) continue; if (clip && !clip(x, y)) continue;
      const nz = Math.sqrt(1 - d); const lit = (-0.55 * nx - 0.6 * ny + 0.58 * nz);
      this.put(x, y, mat, flat + (1 - flat) * lit + bias);
    }
  }
  /** Cápsula (membro) de (x1,y1) a (x2,y2), iluminada como cilindro. */
  limb(x1, y1, x2, y2, r, mat, opt = {}) {
    const { bias = 0 } = opt; const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
    const minx = Math.floor(Math.min(x1, x2) - r - 1), maxx = Math.ceil(Math.max(x1, x2) + r + 1), miny = Math.floor(Math.min(y1, y2) - r - 1), maxy = Math.ceil(Math.max(y1, y2) + r + 1);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5; let t = ((px - x1) * dx + (py - y1) * dy) / L2; t = Math.max(0, Math.min(1, t));
      const qx = x1 + dx * t, qy = y1 + dy * t; const ex = px - qx, ey = py - qy; const d = Math.sqrt(ex * ex + ey * ey);
      if (d > r) continue; const n = d / r; const nx = ex / (d || 1) * n, ny = ey / (d || 1) * n, nz = Math.sqrt(Math.max(0, 1 - n * n));
      this.put(x, y, mat, 0.3 + 0.7 * (-0.55 * nx - 0.6 * ny + 0.58 * nz) + bias);
    }
  }
  /** Retângulo arredondado com luz vertical (tronco, roupas). */
  box(x, y, w, h, mat, opt = {}) {
    const { round = 2, bias = 0, taper = 0 } = opt;
    for (let yy = 0; yy < h; yy++) {
      const inset = Math.round(taper * yy / Math.max(1, h - 1));
      for (let xx = inset; xx < w - inset; xx++) {
        const cx = Math.min(xx - inset, w - 1 - inset - xx), cy = Math.min(yy, h - 1 - yy);
        if (cx < round && cy < round && (round - cx) ** 2 + (round - cy) ** 2 > round * round + 1) continue;
        const nx = (xx - w / 2) / (w / 2), ny = (yy - h / 2) / (h / 2);
        this.put(x + xx, y + yy, mat, 0.55 - 0.35 * nx - 0.25 * ny + bias);
      }
    }
  }
  pix(x, y, mat, light = 0.5, fx = 0, em = 0) { this.put(x, y, mat, light, fx, em); }
  /** Quantiza a luz na rampa, acrescenta contorno colorido (selective outline) e linhas entre materiais. */
  bake(opt = {}) {
    const { outline = true, inner = true } = opt; const out = new Layer(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const k = y * this.w + x; const mat = this.m[k]; if (!mat) continue;
      const n = RAMPS[mat].length; let v = this.l[k]; if (this.fx[k]) { out.set(x, y, mat, this.fx[k] > 0 ? this.fx[k] : n + this.fx[k], this.em[k]); continue; }
      // 1 é o primeiro tom depois do contorno; dithering leve nas bordas de faixa
      let idx = 1 + v * (n - 2); const frac = idx - Math.floor(idx);
      idx = Math.floor(idx) + (frac > 0.55 || (frac > 0.47 && (x + y) % 2 === 0) ? 1 : 0);
      if (inner) { const below = this.at(x, y + 1); const right = this.at(x + 1, y); if ((below && below !== mat) || (right && right !== mat && RAMPS[right] && x % 1 === 0 && this.l[k] < this.l[k + 1])) idx -= 1; }
      out.set(x, y, mat, Math.max(1, Math.min(n - 1, idx)), this.em[k]);
    }
    if (outline) {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.m[y * this.w + x]) continue;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => this.at(x + dx, y + dy)).filter(Boolean);
        if (nb.length) add.push([x, y, nb[0]]);
      }
      for (const [x, y, mat] of add) out.set(x, y, mat, 0);
    }
    return out;
  }
}

/** Composição final com luz em faixas: cada fonte soma luz; o índice da rampa sobe ou desce por degraus. */
export function render(ctx, layer, lights, ambient, tint) {
  const img = ctx.createImageData(layer.w, layer.h); const d = img.data;
  for (let y = 0; y < layer.h; y++) for (let x = 0; x < layer.w; x++) {
    const k = y * layer.w + x; const ramp = layer.r[k]; if (!ramp) continue; const base = layer.i[k]; let idx = base;
    let L = ambient; let warm = 0, cool = 0;
    for (const s of lights) {
      const dx = (x - s.x) / s.sx, dy = (y - s.y) / s.sy; const f = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      const v = Math.pow(f, 1.4) * s.power; L += v; if (s.warm) warm += v; else cool += v;
    }
    // luz em degraus (pixel art); xadrez só na faixa estreita de transição
    const steps = L * 3.2; let step = Math.floor(steps); const fr = steps - step; if (fr > 0.42 && fr < 0.58 ? (x + y) % 2 === 0 : fr >= 0.58) step++;
    if (!layer.e[k]) idx = base + step - 3;
    const n = RAMPS[ramp].length; idx = Math.max(0, Math.min(n - 1, idx));
    let [r, g, b] = RGB[ramp][idx];
    if (!layer.e[k]) {
      const w = Math.min(0.28, warm * 0.22), c = Math.min(0.25, cool * 0.25);
      r = r + (255 - r) * w * 0.55 + tint[0] * c; g = g + (200 - g) * w * 0.35 + tint[1] * c; b = b * (1 - w * 0.45) + tint[2] * c;
    }
    const o = k * 4; d[o] = Math.min(255, r); d[o + 1] = Math.min(255, g); d[o + 2] = Math.min(255, b); d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
