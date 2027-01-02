import { Sprite, RAMPS } from './engine.js';

// Retrato 64×64 (busto). Luz vindo de cima à esquerda.
// o: { sex, skin, hair, style, jaw, eyes, brow, nose, iris, beard, top, armor, scar, age }
// jaw masculino: 'quadrado' | 'largo' | 'angular' | 'marcado'   feminino: 'oval' | 'coracao' | 'fino' | 'redondo'

const hash = (x, y, s = 7) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Meia largura do rosto na linha y (relativa ao centro), conforme o tipo de queixo. */
function faceHalf(jaw, t, rx) {
  // t: -1 (topo da cabeça) … 1 (ponta do queixo)
  if (t < 0.1) return rx * Math.sqrt(Math.max(0, 1 - ((t - 0.1) / 1.1) ** 2));
  const u = (t - 0.1) / 0.9; // 0 = maçã do rosto, 1 = queixo
  switch (jaw) {
    case 'quadrado': return rx * (u < 0.72 ? 1 - u * 0.1 : 0.93 - (u - 0.72) * 1.6);
    case 'largo': return rx * (u < 0.6 ? 1.02 - u * 0.05 : 0.99 - (u - 0.6) * 1.5);
    case 'angular': return rx * (u < 0.45 ? 1 - u * 0.2 : 0.91 - (u - 0.45) * 1.05);
    case 'marcado': return rx * (u < 0.55 ? 0.97 - u * 0.12 : 0.9 - (u - 0.55) * 1.25);
    case 'oval': return rx * 0.94 * Math.sqrt(Math.max(0, 1 - u * u * 0.78));
    case 'coracao': return rx * (1 - u * 0.62) ** 1.05;
    case 'fino': return rx * 0.9 * (1 - u * 0.58);
    case 'redondo': return rx * Math.sqrt(Math.max(0, 1 - u * u * 0.62));
    default: return rx;
  }
}

export function portrait(o) {
  const s = new Sprite(64, 64); const fem = o.sex === 'f';
  const cx = 31, cy = fem ? 27 : 26; const rx = fem ? 11.2 : 12.4, ry = fem ? 15.5 : 16.5;
  const jaw = o.jaw ?? (fem ? 'oval' : 'quadrado');

  // ---------- cabelo de trás ----------
  if (o.style === 'long') { s.ball(cx - 1, cy + 2, rx + 5, ry + 3, o.hair, { bias: -0.25 }); s.box(cx - rx - 5, cy + 4, 2 * rx + 9, 30, o.hair, { round: 4, bias: -0.3 }); }
  if (o.style === 'pony') { s.limb(cx - rx - 2, cy - 8, cx - rx - 6, cy + 16, 4, o.hair, { bias: -0.2 }); }
  if (o.style === 'bob') s.ball(cx, cy + 1, rx + 4, ry + 1, o.hair, { bias: -0.25 });

  // ---------- ombros e roupa ----------
  const shW = fem ? 17 : 23, neckW = fem ? 6 : 9;
  for (let y = 46; y < 64; y++) { const half = Math.min(shW + (y - 46) * 0.6, 31); for (let x = Math.floor(cx - half); x <= cx + half; x++) { const nx = (x - cx) / half; s.put(x, y, o.top, 0.55 - 0.45 * nx - (y - 46) * 0.012); } }
  if (fem) { for (let y = 50; y < 64; y++) for (let x = cx - 8; x <= cx + 8; x++) { const d = ((x - cx) / 9) ** 2 + ((y - 57) / 7) ** 2; if (d < 1 && y > 52) s.put(x, y, o.top, 0.5 - (x - cx) * 0.04 + (y < 56 ? 0.1 : -0.1)); } }
  if (o.armor) {
    s.ball(cx - shW + 4, 52, 8, 6, 'metal', { bias: 0.1 }); s.ball(cx + shW - 4, 52, 8, 6, 'metal', { bias: -0.05 });
    for (let x = cx - 10; x <= cx + 10; x++) for (let y = 54; y < 64; y++) s.put(x, y, 'metal', 0.6 - (x - cx) * 0.03 - (y - 54) * 0.02);
    for (let x = cx - 10; x <= cx + 10; x++) { s.put(x, 54, 'metal', 0, 2); s.put(x, 59, 'metal', 0, 2); }
    for (const rx2 of [cx - 7, cx + 7]) s.put(rx2, 56, 'gold', 0, 5);
  }
  for (let y = 46; y < 56; y++) { const d = y - 46; for (const x of [cx - 3 - Math.floor(d / 3), cx + 3 + Math.floor(d / 3)]) if (s.at(x, y) === o.top) s.put(x, y, o.top, 0, 1); }
  for (let y = 56; y < 64; y++) if (s.at(cx, y) === o.top) s.put(cx, y, o.top, 0, 2);
  // gola
  for (let x = cx - neckW - 2; x <= cx + neckW + 2; x++) s.put(x, 46, o.top, 0, 1);
  // pescoço (masculino largo, com sombra sob o queixo)
  for (let y = cy + ry - 5; y < 47; y++) for (let x = cx - neckW; x <= cx + neckW; x++) s.put(x, y, o.skin, 0.45 - (x - cx) / neckW * 0.35 - (y < cy + ry ? 0.35 : 0));
  if (!fem) for (let y = cy + ry + 2; y < cy + ry + 6; y++) s.put(cx + 1, y, o.skin, 0, 2); // pomo de adão

  // ---------- rosto ----------
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    const t = (y - cy) / ry; const half = faceHalf(jaw, t, rx); if (half <= 0.3) continue;
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      const nx = (x + 0.5 - cx) / half; if (Math.abs(nx) > 1) continue; const ny = t;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.9 - Math.max(0, ny) ** 2 * 0.3));
      let lit = 0.35 + 0.65 * (-0.55 * nx - 0.35 * ny + 0.6 * nz);
      s.put(x, y, o.skin, lit);
    }
  }
  // maçãs do rosto, têmpora e mandíbula (estrutura)
  const eyeY = cy - 1;
  for (let y = eyeY + 4; y < eyeY + 9; y++) { const h = faceHalf(jaw, (y - cy) / ry, rx); s.put(Math.round(cx + h - 2), y, o.skin, 0, 2); }
  if (!fem) { // sombra forte na mandíbula e depressão da bochecha
    for (let y = cy + 6; y < cy + ry - 1; y++) { const h = faceHalf(jaw, (y - cy) / ry, rx); s.put(Math.round(cx + h - 1), y, o.skin, 0, 1); s.put(Math.round(cx + h - 2), y, o.skin, 0, 2); }
    for (let y = eyeY + 7; y < eyeY + 11; y++) s.put(cx + 7, y, o.skin, 0, 2);
  }
  // orelha
  s.ball(cx - rx + 0.5, eyeY + 3, 2.4, 4, o.skin, { bias: -0.15 }); s.put(cx - rx + 1, eyeY + 3, o.skin, 0, 2);

  // ---------- olhos ----------
  const gap = fem ? 5 : 5; const eL = cx - gap - 2, eR = cx + gap; const iris = o.iris ?? 'blue';
  const eyeType = o.eyes ?? (fem ? 'grande' : 'normal');
  for (const [ex, side] of [[eL, -1], [eR, 1]]) {
    const w = eyeType === 'estreito' ? 5 : 5; const h = eyeType === 'grande' ? 4 : eyeType === 'estreito' ? 2 : 3;
    const top = eyeY - (h > 3 ? 1 : 0);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) s.put(ex + xx, top + yy, 'white', 0, yy === 0 ? 3 : 5);
    // íris e pupila
    const ix = ex + (side < 0 ? 2 : 1);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < 2; xx++) s.put(ix + xx, top + yy, iris, 0, yy === 0 ? 2 : yy === h - 1 ? 5 : 3 + xx);
    s.put(ix + 1, top + Math.floor(h / 2), 'ink', 0, 1); s.put(ix, top + (h > 2 ? 1 : 0), 'glow', 0, 1, 1);
    // pálpebra superior (masculino mais pesada, feminino com cílios)
    for (let xx = -1; xx <= w; xx++) s.put(ex + xx, top - 1, 'ink', 0, fem ? 1 : 2);
    if (fem) { s.put(side < 0 ? ex - 2 : ex + w + 1, top - 2, 'ink', 0, 1); s.put(side < 0 ? ex - 1 : ex + w, top - 2, 'ink', 0, 1); s.put(side < 0 ? ex - 2 : ex + w + 1, top, 'ink', 0, 1); }
    else for (let xx = 0; xx < w; xx++) s.put(ex + xx, top - 2, o.skin, 0, 2); // sulco da pálpebra fundo
    // linha de baixo
    for (let xx = 0; xx < w; xx++) s.put(ex + xx, top + h, o.skin, 0, fem ? 3 : 2);
    if (eyeType === 'cansado') for (let xx = 0; xx < w; xx++) s.put(ex + xx, top + h + 1, o.skin, 0, 2);
    // sobrancelha
    const by = top - (fem ? 4 : 3); const thick = o.brow === 'grossa' || (!fem && o.brow !== 'fina') ? 2 : 1;
    for (let xx = -1; xx <= w; xx++) {
      const p = side < 0 ? (w - xx) / (w + 1) : (xx + 1) / (w + 1); const arch = fem ? (p > 0.35 && p < 0.85 ? 1 : 0) - (p > 0.95 ? 1 : 0) : (o.brow === 'franzida' ? (side < 0 ? Math.round(xx * 0.3) : Math.round((w - xx) * 0.3)) : 0);
      for (let k = 0; k < thick; k++) s.put(ex + xx, by - arch + k, o.hair, 0, 1 + k);
    }
  }
  for (const ex of [eL, eR]) for (let xx = -1; xx <= 5; xx++) { const y = eyeY - 2; if (s.at(ex + xx, y) === o.skin) s.put(ex + xx, y, o.skin, 0, fem ? 3 : 2); }
  // ---------- nariz ----------
  const noseLen = o.nose === 'longo' ? 8 : o.nose === 'curto' ? 5 : fem ? 5 : 7;
  for (let y = eyeY + 2; y < eyeY + 2 + noseLen; y++) s.put(cx + 2, y, o.skin, 0, fem ? 3 : 2);
  s.put(cx + 1, eyeY + 1 + noseLen, o.skin, 0, 2); s.put(cx + 2, eyeY + 2 + noseLen, o.skin, 0, 1); s.put(cx + 3, eyeY + 2 + noseLen, o.skin, 0, 2);
  if (!fem || o.nose === 'longo') s.put(cx - 1, eyeY + 2 + noseLen, o.skin, 0, 2);
  // ---------- boca ----------
  const my = eyeY + noseLen + 6;
  if (fem) { for (let x = cx - 1; x <= cx + 3; x++) s.put(x, my, 'red', 0, x === cx - 1 || x === cx + 3 ? 1 : 2); for (let x = cx; x <= cx + 2; x++) s.put(x, my + 1, 'red', 0, x === cx + 1 ? 5 : 4); }
  else { for (let x = cx - 3; x <= cx + 4; x++) s.put(x, my, o.skin, 0, 1); s.put(cx, my + 2, o.skin, 0, 2); s.put(cx + 1, my + 2, o.skin, 0, 2); }
  // bochecha rosada (feminino)
  if (fem) for (const bx of [eL - 1, eR + 4]) { s.put(bx, eyeY + 6, 'red', 0, 5); s.put(bx + 1, eyeY + 6, 'red', 0, 6); }
  // ---------- pelos faciais (só masculino) ----------
  if (!fem && o.beard) {
    const inBeard = (x, y) => s.at(x, y) === o.skin && y > my - 3;
    for (let y = eyeY + 6; y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (!inBeard(x, y) && !(o.beard === 'cheia' && y > my - 6 && s.at(x, y) === o.skin)) continue;
      const mouthGap = y >= my - 1 && y <= my + 1 && x >= cx - 2 && x <= cx + 3;
      if (o.beard === 'por_fazer') {
        // sombra azulada contínua (tom de pele mais escuro), com alguns pontos mais escuros: sem xadrez
        if (y < my - 3) continue; const n = hash(x, y, 3); const k = y * 64 + x;
        if (n < 0.12) s.put(x, y, o.skin, 0, 2); else s.put(x, y, o.skin, s.l[k] - 0.2);
      } else if (o.beard === 'cavanhaque') {
        if ((y >= my + 1 && Math.abs(x - cx - 0.5) < 3.2) || (y === my - 1 && Math.abs(x - cx - 0.5) < 4.5 && !mouthGap)) s.put(x, y, o.hair, 0.45 - (y - my) * 0.04);
      } else if (o.beard === 'cheia' && !mouthGap) {
        s.put(x, y, o.hair, 0.55 - (x - cx) / rx * 0.35 - (y - my) * 0.025);
      }
    }
    if (o.beard === 'cheia') for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = my + 2; y < cy + ry + 3; y++) if (s.at(x, y) === o.hair && hash(x, y) < 0.18) s.put(x, y, o.hair, 0, 1);
  }
  // cicatriz
  if (o.scar) for (let i = 0; i < 9; i++) s.put(eR + 1 + Math.round(i * 0.3), eyeY - 4 + i, o.skin, 0, 1), s.put(eR + 2 + Math.round(i * 0.3), eyeY - 4 + i, 'red', 0, 4);

  // ---------- cabelo da frente ----------
  const H = o.hair;
  const capTop = cy - ry - (fem ? 2 : 1);
  const hairline = (x) => {
    const d = x - cx;
    switch (o.style) {
      case 'curto': return cy - ry + 6 + (d > 6 ? 2 : 0) + (Math.abs(d) < 2 ? -1 : 0);
      case 'raspado': return cy - ry + 5;
      case 'espetado': return cy - ry + 7 + Math.round(Math.abs(Math.sin(d * 0.9)) * 3);
      case 'long': case 'bob': return cy - ry + 8 + (d > 2 ? Math.round((d - 2) * 0.5) : Math.round(-d * 0.2)) + (Math.abs(d - 1) < 1.5 ? 2 : 0);
      case 'pony': return cy - ry + 6 + (d > 3 ? 2 : 0);
      default: return cy - ry + 6;
    }
  };
  for (let y = capTop - (o.style === 'espetado' ? 5 : 0); y < cy + 4; y++) for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
    const dx = (x - cx + 0.5) / (rx + 2.5), dy = (y - (cy - 2)) / (ry + 2);
    const inCap = dx * dx + dy * dy <= 1 && y < hairline(x);
    const side = (o.style === 'long' || o.style === 'bob') && Math.abs(x - cx) > rx - 3 && y < cy + 10 && dx * dx + dy * dy <= 1.2;
    const spike = o.style === 'espetado' && y < cy - ry + 2 && Math.abs(Math.sin((x - cx) * 0.7)) > 0.35 + (cy - ry + 2 - y) * 0.12 && Math.abs(x - cx) < rx;
    if (!(inCap || side || spike)) continue;
    if (o.style === 'raspado' && Math.abs(x - cx) > rx - 3 && y > cy - ry + 5) { s.put(x, y, o.skin, 0, 2); continue; }
    const lit = 0.55 - 0.45 * dx - 0.35 * dy; s.put(x, y, H, lit);
  }
  for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) for (let y = capTop - 5; y < cy + 30; y++) {
    if (s.at(x, y) !== H) continue; const n = hash(x, 0, 11);
    if (n < 0.34 && hash(x, y, 5) < 0.85) s.put(x, y, H, 0, n < 0.15 ? 1 : 2);
  }
  // franja em pontas
  if (o.style !== 'raspado') for (let x = Math.floor(cx - rx + 1); x < cx + rx; x++) { const yb = hairline(x); if ((x + 1) % 3 === 0 && s.at(x, yb - 1) === H) { s.put(x, yb, H, 0, 2); if ((x + 1) % 6 === 0) s.put(x, yb + 1, H, 0, 1); } }
  // mechas (linhas) e brilho em arco
  for (let x = cx - rx + 2; x < cx + rx - 1; x += 3) { const yb = hairline(x) - 1; if (s.at(x, yb) === H) s.put(x, yb, H, 0, 1); if (s.at(x, yb - 4) === H) s.put(x, yb - 4, H, 0, 2); }
  for (let x = cx - 8; x <= cx + 1; x++) { const y = Math.round(cy - ry - 0 + Math.abs(x - cx + 3) * 0.22); if (s.at(x, y) === H) s.put(x, y, H, 0, RAMPS[H].length - 1); }
  if (o.style === 'pony') { s.limb(cx - rx - 1, cy - 9, cx - rx - 2, cy - 5, 2.2, H); }
  if (o.style === 'long') { s.limb(cx + rx, cy, cx + rx + 3, cy + 26, 3, H, { bias: -0.05 }); s.limb(cx - rx, cy, cx - rx - 3, cy + 24, 3.2, H, { bias: 0.1 }); }
  if (o.bandana) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) for (let k = 0; k < 3; k++) if (s.at(x, cy - ry + 5 + k)) s.put(x, cy - ry + 5 + k, o.bandana, 0.6 - (x - cx) * 0.03 - k * 0.1);

  return s.bake();
}
