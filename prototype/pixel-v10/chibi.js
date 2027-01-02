import { Sprite } from './engine.js';

// Boneco mini (chibi) de 30×38. Pés em y = 37. Olhando para a direita em 3/4.
// opts: { sex, skin, hair, style, top, top2, legs, pose, frame, beard, eye, prop }
export function chibi(o) {
  const W = 30, H = 38; const s = new Sprite(W, H);
  const fem = o.sex === 'f'; const f = o.frame ?? 0;
  const bob = o.pose === 'stand' || o.pose === 'stir' ? (f % 2) * 0.5 : 0;
  const hx = 15, hy = 11 + bob; // centro da cabeça

  // ---------- cabelo de trás ----------
  if (o.style === 'long') { s.ball(hx - 0.5, hy + 2, 9.5, 9.5, o.hair, { bias: -0.15 }); s.limb(hx - 7, hy + 4, hx - 6, hy + 17, 3.4, o.hair, { bias: -0.2 }); s.limb(hx + 6, hy + 4, hx + 6, hy + 14, 2.8, o.hair, { bias: -0.2 }); }
  if (o.style === 'pony') { s.limb(hx - 8, hy - 2, hx - 11, hy + 12, 2.6, o.hair, { bias: -0.1 }); s.ball(hx - 8, hy - 2, 3, 3, o.hair); }
  if (o.style === 'bun') s.ball(hx - 6, hy - 8, 3.6, 3.4, o.hair, { bias: 0.05 });

  const sitting = o.pose === 'sit' || o.pose === 'eat';
  // ---------- pernas ----------
  const legTop = 29 + bob;
  if (sitting) {
    s.limb(12, 29, 18, 30, 2.4, o.legs, { bias: -0.1 }); s.limb(18, 30, 19, 35, 2.2, o.legs, { bias: -0.1 });
    s.ball(20, 35.5, 2.6, 1.7, 'leather');
    s.limb(14, 29, 20, 30, 2.4, o.legs); s.limb(20, 30, 21, 35, 2.2, o.legs); s.ball(22, 35.5, 2.6, 1.7, 'leather');
  } else {
    const st = o.pose === 'walk' ? [1, -1][f % 2] : 0;
    s.limb(12.5 - st, legTop, 12 - st, 35, 2.3, o.legs, { bias: -0.15 }); s.ball(12.5 - st, 35.8, 2.9, 1.8, 'leather', { bias: -0.1 });
    s.limb(17.5 + st, legTop, 18 + st, 35, 2.3, o.legs); s.ball(18.5 + st, 35.8, 2.9, 1.8, 'leather');
  }

  // ---------- braço de trás ----------
  const shY = 21 + bob;
  if (o.pose !== 'stir') s.limb(fem ? 10 : 9, shY, fem ? 9 : 8, shY + 6, 1.9, o.top, { bias: -0.25 });

  // ---------- tronco ----------
  if (fem) {
    s.box(10, 19 + bob, 11, 7, o.top, { round: 2 });          // peito e cintura
    s.box(9, 25 + bob, 13, 5, o.top2 ?? o.top, { round: 2, bias: -0.05 }); // quadril / saia curta
  } else {
    s.box(8, 19 + bob, 14, 11, o.top, { round: 2, taper: 1 }); // ombros largos, cintura estreita
  }
  if (o.belt !== false) for (let x = fem ? 10 : 9; x <= (fem ? 20 : 20); x++) s.pix(x, (fem ? 25 : 26) + bob, 'leather', 0.35);
  if (o.apron) { s.box(12, 22 + bob, 8, 9, 'white', { round: 1, bias: 0.05 }); }
  if (o.armor) { s.ball(fem ? 10 : 9, 20 + bob, 3, 2.4, 'metal', { bias: 0.1 }); s.ball(fem ? 20.5 : 21, 20 + bob, 3, 2.4, 'metal', { bias: 0.1 }); s.box(11, 20 + bob, 8, 5, 'metal', { round: 1 }); }
  if (o.cape) { s.limb(8, 20 + bob, 6, 31, 2, o.cape, { bias: -0.3 }); }

  // pescoço (masculino mais grosso)
  s.box(fem ? 13 : 12, 17 + bob, fem ? 4 : 6, 3, o.skin, { round: 0, bias: -0.25 });

  // ---------- cabeça ----------
  s.ball(hx, hy, fem ? 8.2 : 8.9, fem ? 8 : 8.2, o.skin, { flat: 0.45 });
  // queixo: cada tipo muda o contorno de baixo do rosto
  const jaw = o.jaw ?? (fem ? 'oval' : 'quadrado');
  if (jaw === 'quadrado') s.box(hx - 5, hy + 4, 11, 4, o.skin, { round: 1, bias: 0.05 });
  if (jaw === 'largo') s.box(hx - 6, hy + 3, 13, 5, o.skin, { round: 2, bias: 0.05 });
  if (jaw === 'angular') { s.box(hx - 4, hy + 5, 9, 2, o.skin, { round: 0 }); s.box(hx - 2, hy + 7, 5, 1, o.skin, { round: 0 }); }
  if (jaw === 'oval') s.ball(hx + 0.5, hy + 5.5, 4, 2.6, o.skin, { flat: 0.55 });
  if (jaw === 'fino') s.ball(hx + 0.5, hy + 6, 2.6, 2.4, o.skin, { flat: 0.55 });
  if (jaw === 'redondo') s.ball(hx + 0.3, hy + 4.5, 6, 3.6, o.skin, { flat: 0.55 });
  if (jaw === 'coracao') { s.ball(hx + 0.5, hy + 6.2, 2.2, 2, o.skin, { flat: 0.55 }); }
  // orelha
  s.ball(hx - 7.3, hy + 1.5, 1.6, 2.1, o.skin, { bias: -0.15 });

  // ---------- rosto ----------
  const ey = Math.round(hy + 1); const eL = hx - 3, eR = hx + 3; const iris = o.eye ?? 'blue';
  const sleeping = o.pose === 'sleep' || o.eyes === 'closed';
  if (sleeping) {
    for (const ex of [eL, eR]) { s.pix(ex - 1, ey + 1, 'ink', 0, 1); s.pix(ex, ey + 2, 'ink', 0, 1); s.pix(ex + 1, ey + 1, 'ink', 0, 1); }
  } else {
    for (const ex of [eL, eR]) {
      // pálpebra de cima (cílios no feminino)
      for (let dx = -1; dx <= 1; dx++) s.pix(ex + dx, ey - 1, 'ink', 0, 1);
      if (fem) s.pix(ex + 2, ey - 2, 'ink', 0, 1);
      s.pix(ex - 1, ey, iris, 0, 2); s.pix(ex, ey, iris, 0, 3); s.pix(ex + 1, ey, iris, 0, 1);
      s.pix(ex - 1, ey + 1, iris, 0, 3); s.pix(ex, ey + 1, iris, 0, 5); s.pix(ex + 1, ey + 1, iris, 0, 2);
      s.pix(ex - 1, ey + 2, 'ink', 0, 2); s.pix(ex, ey + 2, iris, 0, 4); s.pix(ex + 1, ey + 2, 'ink', 0, 2);
      s.pix(ex, ey, 'glow', 0, 1, 1); // brilho
    }
  }
  // sobrancelhas
  const browY = ey - 3;
  for (const ex of [eL, eR]) { s.pix(ex - 1, browY, o.hair, 0, 1); s.pix(ex, browY, o.hair, 0, 1); if (!fem) { s.pix(ex + 1, browY, o.hair, 0, 1); s.pix(ex, browY + 0, o.hair, 0, 1); } }
  // nariz e boca
  s.pix(hx + 1, ey + 3, o.skin, 0, 2);
  if (o.mouth === 'open') { s.pix(hx, ey + 5, 'red', 0, 2); s.pix(hx + 1, ey + 5, 'red', 0, 2); s.pix(hx, ey + 6, 'red', 0, 3); }
  else if (sleeping) { s.pix(hx, ey + 5, o.skin, 0, 1); s.pix(hx + 1, ey + 5, o.skin, 0, 2); }
  else { s.pix(hx, ey + 5, fem ? 'red' : o.skin, 0, fem ? 4 : 1); s.pix(hx + 1, ey + 5, fem ? 'red' : o.skin, 0, fem ? 3 : 1); }
  // bochecha
  if (fem || o.blush) { s.pix(eL - 1, ey + 3, 'red', 0, 5); s.pix(eR + 1, ey + 3, 'red', 0, 5); }
  // barba (só masculino)
  if (!fem && o.beard) {
    const b = o.beard;
    if (b === 'full') for (let x = hx - 6; x <= hx + 6; x++) for (let y = ey + 3; y <= hy + 8; y++) { const dx = x - hx, dy = y - (ey + 3); if (dx * dx / 40 + (dy - 5) * (dy - 5) / 30 < 1 && !(y === ey + 5 && Math.abs(dx - 0.5) < 2)) s.pix(x, y, o.hair, 0.5 - dy * 0.05); }
    if (b === 'stubble') for (let x = hx - 6; x <= hx + 6; x++) for (let y = ey + 4; y <= hy + 9; y++) {
      if (s.at(x, y) !== o.skin || (y === ey + 5 && x >= hx - 1 && x <= hx + 2)) continue;
      const n = ((x * 73856093) ^ (y * 19349663)) >>> 0; s.pix(x, y, o.skin, 0, n % 7 === 0 ? 1 : 2);
    }
    if (b === 'goatee') for (const [dx, dy] of [[0, 6], [1, 6], [0, 7], [1, 7], [-1, 5], [2, 5]]) s.pix(hx + dx, ey + dy, o.hair, 0.4);
  }

  // ---------- cabelo da frente ----------
  const cap = (clipY) => s.ball(hx - 0.3, hy - 2.2, 9.2, 7.6, o.hair, { clip: (x, y) => y < clipY(x) });
  if (o.style === 'short') { cap((x) => hy - 3 + (x < hx - 4 ? 6 : x > hx + 5 ? 2 : (x % 3 === 0 ? 1 : 0))); s.limb(hx - 8, hy - 2, hx - 7.5, hy + 3, 1.6, o.hair); }
  if (o.style === 'spiky') { cap((x) => hy - 3 + ((x * 7) % 4)); for (const [dx, dy] of [[-7, -8], [-3, -10], [2, -10], [6, -8], [-9, -4]]) s.limb(hx + dx * 0.6, hy - 5, hx + dx, hy + dy, 1.8, o.hair, { bias: 0.1 }); s.limb(hx - 8, hy - 2, hx - 8, hy + 3, 1.7, o.hair); }
  if (o.style === 'long' || o.style === 'pony' || o.style === 'bun' || o.style === 'bob') {
    cap((x) => hy - 2 + (x < hx - 5 ? 8 : x > hx + 4 ? 3 : (x % 2 === 0 ? 1 : 2)));
    s.limb(hx - 8, hy - 2, hx - 7.5, hy + (o.style === 'bob' ? 6 : 8), 2.1, o.hair); // mecha lateral
    if (o.style === 'bob') s.limb(hx + 7, hy - 2, hx + 7.5, hy + 5, 1.8, o.hair);
  }
  // brilho do cabelo (anel de luz)
  for (let x = hx - 5; x <= hx + 1; x++) { const y = Math.round(hy - 7 + Math.abs(x - hx + 2) * 0.35); if (s.at(x, y) === o.hair) s.pix(x, y, o.hair, 0, -1); }
  if (o.bandana) for (let x = hx - 8; x <= hx + 8; x++) s.pix(x, hy - 4 + (x > hx ? 0 : 0), o.bandana, 0.6 - (x - hx) * 0.03);

  // ---------- braço da frente e objetos ----------
  if (o.pose === 'stir') {
    const a = [0, 1, 2, 1][f % 4];
    s.limb(20, shY, 24, shY + 3 - a, 1.9, o.top); s.ball(25, shY + 3 - a, 1.6, 1.6, o.skin);
    s.limb(25, shY + 2 - a, 27 - a, shY - 6, 0.8, 'wood'); // colher de pau
  } else if (o.pose === 'eat') {
    const a = f % 4 === 1 || f % 4 === 2 ? 3 : 0;
    s.limb(20, shY, 22, shY + 4 - a, 1.9, o.top); s.ball(23, shY + 4 - a, 1.6, 1.6, o.skin);
    if (a) { s.pix(23, shY - a + 1, 'food', 0.7); s.pix(24, shY - a + 1, 'food', 0.5); }
  } else if (o.pose === 'sit') {
    s.limb(20, shY, 21, shY + 6, 1.9, o.top); s.ball(21.5, shY + 7, 1.6, 1.6, o.skin);
  } else {
    s.limb(fem ? 20 : 21, shY, fem ? 21 : 22, shY + 6, 1.9, o.top); s.ball(fem ? 21.5 : 22.5, shY + 7, 1.6, 1.6, o.skin);
  }
  if (o.prop === 'sword') { s.limb(23, shY + 7, 26, shY - 6, 0.7, 'metal', { bias: 0.2 }); s.limb(21, shY + 5, 25, shY + 5, 0.8, 'gold'); }
  if (o.prop === 'staff') { s.limb(23, shY + 9, 23, shY - 10, 0.8, 'wood'); s.ball(23, shY - 11, 1.8, 1.8, o.gem ?? 'blue', { bias: 0.2 }); }
  return s.bake();
}

/** Herói dormindo deitado (de lado), para bancos e chão. 38×16, cabeça à esquerda. */
export function sleeper(o) {
  // deitado de barriga para cima, cabeça à esquerda apoiada no braço; 42×20
  const s = new Sprite(42, 20); const fem = o.sex === 'f'; const br = (o.frame ?? 0) % 2 ? 0.5 : 0;
  s.limb(16, 13 - br, 29, 13, 4.6, o.top, { bias: -0.05 });
  s.limb(29, 14, 38, 15, 2.5, o.legs, { bias: -0.1 }); s.ball(39.5, 14.5, 2, 2.6, 'leather');
  s.limb(29, 12, 37, 12.5, 2.4, o.legs); s.ball(38.5, 12, 2, 2.5, 'leather');
  s.limb(18, 11, 24, 14, 1.9, o.top, { bias: 0.15 }); s.ball(25, 14.5, 1.6, 1.6, o.skin);
  s.limb(6, 15, 14, 14, 2, o.top, { bias: -0.2 }); // braço de travesseiro
  if (o.style === 'long') s.limb(2, 9, 1, 17, 3.6, o.hair, { bias: -0.2 });
  // cabeça de perfil, rosto virado para cima
  s.ball(9, 9, 7.6, 7.4, o.skin, { flat: 0.5 });
  s.ball(6.5, 7.5, 6.8, 7, o.hair, { clip: (x, y) => x < 7 + (y > 10 ? -2 : 0) });
  s.limb(3, 4, 9, 2.5, 2.2, o.hair, { bias: 0.1 });
  s.ball(7, 9, 1.4, 1.8, o.skin, { bias: -0.15 }); // orelha
  // olho fechado, sobrancelha, nariz, boca aberta roncando
  s.pix(11, 7, 'ink', 0, 1); s.pix(12, 8, 'ink', 0, 1); s.pix(13, 8, 'ink', 0, 1); s.pix(14, 7, 'ink', 0, 1);
  s.pix(11, 5, o.hair, 0, 1); s.pix(12, 5, o.hair, 0, 1); s.pix(13, 5, o.hair, 0, 1);
  s.pix(16, 9, o.skin, 0, 2); s.pix(15, 12, 'red', 0, 2); s.pix(14, 12, 'red', 0, 1); s.pix(15, 13, 'red', 0, 3);
  if (!fem && o.beard === 'stubble') for (let x = 10; x <= 16; x++) for (let y = 11; y <= 15; y++) if ((x + y) % 2 === 0 && s.at(x, y) === o.skin) s.pix(x, y, o.skin, 0, 1);
  if (!fem && o.beard === 'full') for (let x = 9; x <= 16; x++) for (let y = 11; y <= 16; y++) if (s.at(x, y) === o.skin && !(y === 12 && x > 13)) s.pix(x, y, o.hair, 0.45);
  if (fem) { s.pix(12, 10, 'red', 0, 5); }
  return s.bake();
}
