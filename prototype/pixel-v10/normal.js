import { Sprite } from './engine.js';

// Herói em tamanho normal: 48×68, pés em y = 66, virado para a direita em 3/4.
// o: { sex, skin, hair, style, jaw, top, legs, armor, cape, beard, iris, prop, gem, build }
export function normal(o) {
  const s = new Sprite(48, 72); const fem = o.sex === 'f'; const cx = 23;
  const heightCm = o.heightCm ?? 175;
  // 150 cm ocupa ~56 px; 208 cm ocupa ~70 px. O pé fica fixo e os ossos mudam de lugar: nada é esticado depois.
  const visualH = Math.round(56 + (heightCm - 150) / 58 * 14);
  const footY = 70, headY = footY - visualH + 8;
  const broad = o.build === 'pesado' ? 1.5 : o.build === 'esguio' ? -1 : 0;
  const neckY = headY + 7, shY = neckY + 3;
  // Personagens altos ganham comprimento sobretudo nas pernas; baixos ficam mais compactos.
  const extra = visualH - 62;
  const torso = (fem ? 12 : 13) + Math.round(extra * 0.28);
  const waistY = shY + torso, hipY = waistY + 4, kneeY = hipY + 12 + Math.round(extra * 0.42);
  const shW = (fem ? 6.5 : 9) + broad, waistW = (fem ? 4 : 6.5) + broad * 0.6, hipW = (fem ? 7 : 6.5) + broad * 0.4;

  if (o.cape) { for (let y = shY; y < kneeY + 6; y++) { const w = shW + 1 + (y - shY) * 0.22; for (let x = Math.floor(cx - w - 1); x <= cx - 1; x++) s.put(x, y, o.cape, 0.25 - (cx - x) * 0.02); } }
  if (o.style === 'long') s.box(cx - 7, headY - 2, 11, fem ? 22 : 16, o.hair, { round: 3, bias: -0.3 });

  // ---------- pernas ----------
  const leg = (x0, back) => {
    s.limb(x0, hipY + 1, x0 + 0.5, kneeY, fem ? 2.4 : 2.9, o.legs, { bias: back ? -0.25 : 0 });
    s.limb(x0 + 0.5, kneeY, x0 + 1, footY - 4, fem ? 2 : 2.5, o.legs, { bias: back ? -0.25 : 0 });
    s.box(Math.round(x0 - 2), footY - 6, fem ? 5 : 6, 4, 'leather', { round: 1, bias: back ? -0.2 : 0 });   // cano da bota
    s.box(Math.round(x0 - 2), footY - 2, fem ? 7 : 8, 3, 'leather', { round: 1, bias: back ? -0.25 : -0.05 }); // pé
    s.put(Math.round(x0 + 0.5), kneeY, o.legs, 0, 1);
  };
  leg(cx - 3.5, true); leg(cx + 2.5, false);

  // ---------- braço de trás ----------
  s.limb(cx - shW + 1, shY + 1, cx - shW - 0.5, shY + 9, fem ? 1.7 : 2.3, o.top, { bias: -0.3 });
  s.limb(cx - shW - 0.5, shY + 9, cx - shW + 0.5, shY + 16, fem ? 1.5 : 2, o.skin, { bias: -0.3 });

  // ---------- tronco ----------
  for (let y = shY; y <= hipY + 2; y++) {
    let w;
    if (y < waistY) { const t = (y - shY) / (waistY - shY); w = fem ? shW - (shW - waistW) * Math.pow(t, 0.8) : shW - (shW - waistW) * Math.pow(t, 1.6); }
    else { const t = (y - waistY) / (hipY + 2 - waistY); w = waistW + (hipW - waistW) * t; }
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) { const nx = (x - cx) / w; s.put(x, y, o.top, 0.55 - 0.4 * nx - (y - shY) * 0.012); }
  }
  // busto discreto (feminino) e peitoral (masculino)
  if (fem) { for (const bx of [cx - 2.2, cx + 2.6]) s.ball(bx, shY + 5, 2.6, 2.2, o.top, { bias: 0.08 }); for (let x = cx - 4; x <= cx + 5; x++) s.put(x, shY + 7, o.top, 0, 2); }
  else { for (let x = cx - 5; x <= cx + 5; x++) s.put(x, shY + 6, o.top, 0, 2); s.put(cx, shY + 7, o.top, 0, 2); s.put(cx, shY + 9, o.top, 0, 2); }
  // cinto
  for (let x = Math.floor(cx - waistW - 1); x <= cx + waistW + 1; x++) { s.put(x, waistY + 1, 'leather', 0.4 - (x - cx) * 0.04); s.put(x, waistY + 2, 'leather', 0.2); }
  s.box(cx - 1, waistY, 3, 3, 'gold', { round: 0, bias: 0.15 });
  if (o.armor) {
    s.ball(cx - shW + 1.5, shY + 1.5, fem ? 3.2 : 4.2, fem ? 2.8 : 3.4, 'metal', { bias: 0.05 }); s.ball(cx + shW - 0.5, shY + 1.5, fem ? 3.2 : 4.2, fem ? 2.8 : 3.4, 'metal', { bias: 0.15 });
    for (let y = shY + 2; y < waistY; y++) { const w = (fem ? 4.5 : 6) - (y - shY) * 0.08; for (let x = Math.floor(cx - w); x <= cx + w; x++) s.put(x, y, 'metal', 0.6 - (x - cx) / w * 0.4 - (y - shY) * 0.015); }
    for (let x = cx - 5; x <= cx + 5; x++) { if (s.at(x, shY + 6) === 'metal') s.put(x, shY + 6, 'metal', 0, 2); if (s.at(x, shY + 10) === 'metal') s.put(x, shY + 10, 'metal', 0, 2); }
    s.put(cx + 2, shY + 3, 'metal', 0, 7); s.put(cx + 3, shY + 4, 'metal', 0, 7); // reflexo
    for (let y = hipY; y < hipY + 6; y++) for (let x = cx - 5; x <= cx + 5; x += 3) s.put(x, y, 'metal', 0.5 - (y - hipY) * 0.05);
  }
  // pescoço
  for (let y = neckY - 1; y < shY + 1; y++) for (let x = cx - (fem ? 1.5 : 2.5); x <= cx + (fem ? 1.5 : 2.5); x++) s.put(Math.round(x), y, o.skin, 0.25 - (x - cx) * 0.08);

  // ---------- cabeça ----------
  const rx = fem ? 5 : 5.6, ry = fem ? 6.2 : 6.6; const hx = cx + 1, hy = headY;
  for (let y = Math.floor(hy - ry); y <= hy + ry; y++) {
    const t = (y - hy) / ry; let half;
    const jaw = o.jaw ?? (fem ? 'oval' : 'quadrado');
    if (t < 0.15) half = rx * Math.sqrt(Math.max(0, 1 - ((t - 0.15) / 1.15) ** 2));
    else { const u = (t - 0.15) / 0.85; half = jaw === 'quadrado' ? rx * (u < 0.7 ? 1 : 1 - (u - 0.7) * 1.9) : jaw === 'angular' ? rx * (1 - u * 0.55) : jaw === 'largo' ? rx * (u < 0.55 ? 1.05 : 1.05 - (u - 0.55) * 1.6) : jaw === 'coracao' ? rx * (1 - u * 0.7) : jaw === 'fino' ? rx * 0.95 * (1 - u * 0.62) : rx * Math.sqrt(Math.max(0, 1 - u * u * 0.75)); }
    for (let x = Math.floor(hx - half); x <= Math.ceil(hx + half); x++) { const nx = (x + 0.5 - hx) / Math.max(half, 0.5); if (Math.abs(nx) > 1) continue; s.put(x, y, o.skin, 0.45 - 0.45 * nx - 0.2 * t); }
  }
  s.ball(hx - rx + 0.6, hy + 0.5, 1.2, 1.8, o.skin, { bias: -0.2 }); // orelha
  // rosto
  const ey = hy; const iris = o.iris ?? 'blue';
  for (const ex of [hx - 1, hx + 3]) {
    s.put(ex, ey, 'white', 0, 5); s.put(ex + 1, ey, iris, 0, 3); s.put(ex + 1, ey + 1, iris, 0, 4); s.put(ex, ey + 1, 'white', 0, 4);
    s.put(ex, ey - 1, 'ink', 0, 1); s.put(ex + 1, ey - 1, 'ink', 0, 1); if (fem) s.put(ex + 2, ey - 2, 'ink', 0, 1);
    for (let k = 0; k < (fem ? 2 : 3); k++) s.put(ex - (fem ? 0 : 1) + k, ey - (fem ? 3 : 2), o.hair, 0, 1);
  }
  s.put(hx + 2, ey + 2, o.skin, 0, 2); s.put(hx + 2, ey + 3, o.skin, 0, 2);
  if (fem) { s.put(hx + 1, ey + 5, 'red', 0, 4); s.put(hx + 2, ey + 5, 'red', 0, 4); s.put(hx + 4, ey + 3, 'red', 0, 5); }
  else { s.put(hx + 1, ey + 5, o.skin, 0, 1); s.put(hx + 2, ey + 5, o.skin, 0, 1); s.put(hx + 3, ey + 5, o.skin, 0, 1); }
  if (!fem && o.beard) {
    for (let y = ey + 3; y <= hy + ry + 1; y++) for (let x = hx - rx; x <= hx + rx; x++) {
      if (s.at(x, y) !== o.skin || x < hx - rx + 2) continue; if (y === ey + 5 && x >= hx && x <= hx + 3) continue;
      if (o.beard === 'por_fazer') { if (y >= ey + 4) s.put(x, y, o.skin, 0, ((x * 7 + y * 3) % 5 === 0) ? 1 : 2); }
      else if (o.beard === 'cheia') s.put(x, y, o.hair, 0.5 - (x - hx) * 0.06);
      else if (o.beard === 'cavanhaque' && y > ey + 5 && Math.abs(x - hx - 1.5) < 2) s.put(x, y, o.hair, 0.4);
    }
  }
  // cabelo da frente
  for (let y = Math.floor(hy - ry - 2); y < hy + 2; y++) for (let x = Math.floor(hx - rx - 2); x <= hx + rx + 1; x++) {
    const dx = (x - hx + 0.3) / (rx + 1.5), dy = (y - (hy - 1.5)) / (ry + 1.2); if (dx * dx + dy * dy > 1) continue;
    const line = o.style === 'espetado' ? hy - 2 - Math.round(Math.abs(Math.sin(x * 1.1)) * 2) : o.style === 'long' || o.style === 'bob' ? hy - 1 + (x < hx - 2 ? 5 : 0) : hy - 3 + (x < hx - 3 ? 3 : 0);
    if (y >= line) continue; s.put(x, y, o.hair, 0.55 - 0.4 * dx - 0.35 * dy);
  }
  if (o.style === 'espetado') for (const [dx, dy] of [[-4, -9], [-1, -10], [2, -9], [-6, -6]]) s.limb(hx + dx * 0.5, hy - 5, hx + dx, hy + dy, 1.2, o.hair, { bias: 0.1 });
  if (o.style === 'pony') s.limb(hx - rx - 1, hy - 3, hx - rx - 4, hy + 8, 1.8, o.hair);
  for (let x = hx - 3; x <= hx + 1; x++) { const y = Math.round(hy - ry - 0.5 + Math.abs(x - hx + 1) * 0.3); if (s.at(x, y) === o.hair) s.put(x, y, o.hair, 0, 6); }

  // ---------- braço da frente e arma ----------
  s.limb(cx + shW - 1, shY + 1, cx + shW + 1, shY + 9, fem ? 1.8 : 2.4, o.top);
  s.limb(cx + shW + 1, shY + 9, cx + shW + 3, shY + 15, fem ? 1.6 : 2.1, o.skin);
  s.ball(cx + shW + 3.5, shY + 16, fem ? 1.6 : 2, fem ? 1.6 : 2, o.skin);
  const hxh = cx + shW + 3.5, hyh = shY + 16;
  if (o.prop === 'sword') { s.limb(hxh, hyh, hxh + 7, hyh - 22, 0.9, 'metal', { bias: 0.25 }); s.limb(hxh - 3, hyh - 1.5, hxh + 3, hyh - 2.5, 0.9, 'gold'); s.limb(hxh - 0.5, hyh + 1, hxh - 1, hyh + 4, 0.9, 'leather'); }
  if (o.prop === 'staff') { s.limb(hxh, hyh + 14, hxh + 1, hyh - 26, 1, 'wood'); s.ball(hxh + 1, hyh - 28, 2.6, 2.6, o.gem ?? 'blue', { bias: 0.25 }); }
  if (o.prop === 'shield') { s.box(hxh - 2, hyh - 9, 9, 13, 'metal', { round: 3 }); s.box(hxh, hyh - 7, 5, 9, o.top, { round: 2 }); }
  return s.bake();
}
