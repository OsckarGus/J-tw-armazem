import { cape, humanoid, pauldrons, sword, type Draw } from './brush';

/** Chefes dos capítulos 11–20, no mesmo pincel dos outros (32×32, redesenhado em 48×48). */
export type AdminBoss = 'crupie' | 'vigia' | 'tecela' | 'mestre_caido' | 'juiz' | 'raiz' | 'leviata' | 'escriba' | 'gemeos' | 'primeiro';

export const ADMIN_DRAW: Record<AdminBoss, Draw> = {
  // Colete de jade, viseira e um leque de braços com cartas.
  crupie(b, f, atk) {
    const up = atk ? -3 : f;
    for (const [hx, hy] of [[1, 5], [0, 13], [3, 21], [29, 5], [30, 13], [27, 21]] as const) {
      const x = hx < 15 ? 11 : 20;
      b.line(x, 15 + f, hx < 15 ? hx + 2 : hx - 1, hy + 2 + up, 'W', 2);
      b.art(hx < 15 ? hx : hx - 2, hy - 2 + up, ['WWWW', 'WRRW', 'WRRW', 'WWWW', 'wwww']);
    }
    const h = humanoid(b, f, atk, { torso: 'Mlm', arm: 'WWw', leg: 'nmk', boot: 'k', w: 11, far: false });
    b.rect(h.cx - 1, 14 + f, 3, 8 - f, 'W');
    b.art(h.cx - 3, 13 + f, ['R.....R', 'RRrRrRR', 'R.....R']);
    b.dot(h.cx, 18 + f, 'G');
    b.dot(h.cx, 20 + f, 'G');
    b.ell(h.cx, 8 + f, 4.6, 4.6, 'WWw');
    b.rect(h.cx - 5, 5 + f, 11, 2, 'g');
    b.rect(h.cx - 4, 7 + f, 10, 2, 'G');
    b.dot(h.cx - 1, 9 + f, 'k');
    b.dot(h.cx + 3, 9 + f, 'k');
    b.rect(h.cx - 1, 11 + f, 5, 1, atk ? 'R' : 'k');
    b.art(h.cx - 4, 2 + f, ['.kkkkkk..', 'kkkkkkkk.', 'kkkkkkkkk']);
  },
  // Um olho enorme cercado de olhos menores, com véu de estrelas.
  vigia(b, f, atk) {
    for (let y = 18; y <= 30; y++) {
      for (let x = 6; x <= 25; x++) if ((x + Math.floor(y / 3) + f) % 4 !== 0 && y - 18 < 12 - Math.abs(x - 15.5) * 0.7) b.dot(x, y, x % 4 === 1 ? 'l' : 'm');
    }
    for (const [x, y] of [[3, 6], [28, 6], [2, 17], [29, 17], [8, 1], [23, 1]] as const) {
      b.ell(x, y + (f ? 1 : 0), 2.4, 2, 'WWw');
      b.dot(x + (atk ? 1 : 0), y + (f ? 1 : 0), 'R');
    }
    b.ell(15.5, 12 + f, 11, 9, 'Mlm');
    b.ell(15.5, 12 + f, 9, atk ? 7.4 : 6.2, 'WWw');
    b.ell(17, 12 + f, 5, atk ? 5.6 : 5, 'Aaa');
    b.ell(17.5, 12 + f, atk ? 1.6 : 2.6, atk ? 4.4 : 2.8, 'kkk');
    b.rect(18, 9 + f, 2, 2, 'W');
    for (const [x, y] of [[8, 9], [9, 15], [23, 8]] as const) b.line(x, y + f, x + 2, y + 1 + f, 'R');
    b.art(8, 2 + f, ['Y.....Y.....Y..', '.Y...GYG...Y...']);
  },
  // Capuz, mãos finas e agulhas: fios descem do teto.
  tecela(b, f, atk) {
    for (const x of [4, 9, 22, 27]) b.line(x, 0, x + (f ? 1 : 0), 12, 'w');
    const h = humanoid(b, f, atk, { robe: 'Mlm', arm: 'mMn', w: 10, far: false });
    b.line(h.x, 15 + f, 4, 10 + f, 'm', 2);
    b.line(h.x, 17 + f, 3, 22 - f, 'm', 2);
    b.line(3, 11 + f, 3, 3 + f, 'W');
    b.line(2, 23 - f, 7, 29, 'W');
    b.rect(h.x + 1, 18 + f, 8, 1, 'A');
    for (let i = 0; i < 4; i++) b.art(h.x + 1 + (i % 2) * 4, 21 + i * 2, ['A..A', '.AA.']);
    b.ell(h.cx, 8 + f, 5.6, 6, 'Mlm');
    b.ell(h.cx + 1, 9 + f, 3.6, 4, 'wWm');
    b.dot(h.cx, 8 + f, 'k');
    b.dot(h.cx + 3, 8 + f, 'k');
    b.art(h.cx - 1, 11 + f, ['k.k.k', '.k.k.']);
    b.art(h.cx - 1, 1 + f, ['AA.', 'aAA', '.aA']);
    const [hx, hy] = h.hand;
    if (atk) {
      b.line(hx, hy, 31, 8, 'W', 2);
      b.line(31, 8, 20, 2, 'A');
    } else {
      b.line(hx + 1, hy + 2, hx + 4, 6, 'W');
      b.line(hx + 4, 6, h.cx, 20, 'A');
    }
  },
  // Casaco puído de Mestre, máscara de guardião rachada e a mão que dá ordens.
  mestre_caido(b, f, atk) {
    cape(b, f, atk, 'm', 'n');
    const h = humanoid(b, f, atk, { torso: 'Mlm', w: 13, leg: 'nmk', boot: 'L' });
    b.rect(h.x, 21, 13, 7, 'M');
    b.rect(h.cx - 1, 14 + f, 2, 14 - f, 'n');
    for (const y of [15, 18, 21, 24]) b.dot(h.cx + 2, y + (y < 22 ? f : 0), 'G');
    b.art(h.x, 12 + f, ['LL.......LL', 'LLLL...LLLL', '.LLL...LLL.']);
    b.ell(h.cx, 8 + f, 4.8, 5, 'WWw');
    b.rect(h.cx - 4, 4 + f, 5, 9, 'n');
    b.line(h.cx + 1, 4 + f, h.cx, 12 + f, 'k');
    b.rect(h.cx - 3, 8 + f, 2, 1, 'C');
    b.rect(h.cx + 2, 8 + f, 2, 1, 'k');
    b.line(h.cx + 1, 11 + f, h.cx + 3, 11 + f, 'k');
    b.art(h.cx - 5, 1 + f, ['..KKKKKKK..', '.KKLKKLKKK.', 'KKL.....KKK']);
    const [hx, hy] = h.hand;
    if (atk) {
      b.rect(hx + 2, hy, 4, 1, 'W');
      b.art(27, hy - 4, ['G..G.', '.G.GG', 'GG...', '.G.GG', 'G..G.']);
    } else {
      b.art(hx - 1, hy - 5, ['WWWWW', 'WkkkW', 'WWWWW', 'WkkWW', 'WWWWW', 'WkkkW', 'WWWWW']);
    }
    for (const [x, y] of [[2, 6], [29, 4], [4, 27]] as const) b.art(x, y - f, ['C', 'c']);
  },
  // Toga, peruca de magistrado, venda nos olhos, balança e martelo.
  juiz(b, f, atk) {
    const h = humanoid(b, f, atk, { robe: 'nmk', torso: 'nmk', arm: 'mMn', w: 14 });
    b.art(h.x + 2, 12 + f, ['WWWWWWWWWW', '.WWwWWwWW.', '..WWwwWW..', '...WWWW...', '...wWWw...']);
    b.rect(h.x + 2, 21, 10, 2, 'G');
    b.ell(h.cx, 8 + f, 4.4, 4.8, 'lWM');
    b.rect(h.cx - 4, 7 + f, 9, 2, 'R');
    b.rect(h.cx - 1, 11 + f, 4, 1, 'k');
    b.art(h.cx - 7, 1 + f, ['...WWWWWWWW...', '..WwWWwWWwWWW.', '.WWWwwwwwwWWW.', '.WwW......WwW.', '.WWW......WWW.', '.WwW......WwW.', '.WWW......WWW.', '..W........W..']);
    // balança na mão esquerda
    const t = f ? 1 : 0;
    b.line(3, 12, 3, 24, 'G');
    b.line(0, 13 + t, 8, 13 - t, 'G');
    b.art(-1 + 1, 16 + t, ['G.G', 'GGG']);
    b.art(6, 16 - t, ['G.G', 'GGG']);
    const [hx, hy] = h.hand;
    if (atk) {
      b.line(hx, hy, 27, 20, 'K', 2);
      b.box(25, 18, 7, 8, 'LKn');
      b.rect(25, 21, 7, 1, 'G');
    } else {
      b.line(hx + 1, hy, hx + 1, 10, 'K', 2);
      b.box(hx - 2, 5 + f, 8, 6, 'LKn');
      b.rect(hx + 1, 5 + f, 1, 6, 'G');
    }
  },
  // Tronco vivo: raízes no lugar de pernas, galhos abertos e um olho de seiva.
  raiz(b, f, atk) {
    for (const [x0, x1, y1] of [[11, 1, 30], [13, 7, 31], [16, 16, 31], [18, 24, 31], [20, 30, 30]] as const) {
      b.line(x0, 21, (x0 + x1) / 2, 27 - f, 'M', 3);
      b.line((x0 + x1) / 2, 27 - f, x1, y1, 'm', 2);
    }
    b.ell(15.5, 16 + f, 7.5, 9, 'Mlm');
    for (const [x, y, n] of [[11, 10, 8], [14, 19, 6], [20, 11, 9], [17, 8, 4]] as const) b.line(x, y + f, x + 1, y + n + f, 'n');
    // galhos
    const s = atk ? 4 : 0;
    b.line(10, 11 + f, 3, 5 + f, 'M', 2);
    b.line(4, 6 + f, 1, 9 + f, 'm');
    b.line(6, 7 + f, 6, 1 + f, 'm');
    b.line(21, 11 + f, 27 + (atk ? 2 : 0), 5 + f + s * 2, 'M', 2);
    b.line(26, 6 + f + s, 30, 9 + f + s, 'm');
    b.line(24, 8 + f, 25, 1 + f, 'm');
    for (const [x, y] of [[0, 8], [5, 0], [2, 3], [24, 0], [28, 3], [30, 8], [12, 4], [18, 4]] as const) b.art(x, y + f, ['Gg', 'gG']);
    b.ell(15.5, 13 + f, 3.6, atk ? 4 : 2.8, 'kkk');
    b.ell(16, 13 + f, 2, atk ? 2.6 : 1.8, 'YWG');
    b.art(11, 19 + f, atk ? ['kkkkkkkkk', 'kWkWkWkWk', '.kkkkkkk.'] : ['k.k.k.k.k', '.k.k.k.k.']);
    b.line(13, 22 + f, 12, 26, 'Y');
  },
  // Serpente marinha em S, barbatanas de cristal e estrelas no dorso.
  leviata(b, f, atk) {
    const pts: [number, number, number][] = [[3, 27, 2], [6, 29, 3], [11, 28, 3.6], [15, 25, 4], [16, 20, 4.4], [13, 16, 4.6], [11, 12, 4.6], [13, 8, 4.8]];
    pts.forEach(([x, y, r], i) => b.ell(x + (i % 2 ? f : 0), y, r, r, 'Mlm'));
    pts.slice(2, 7).forEach(([x, y, r], i) => {
      b.ell(x + r * 0.45, y + 0.6, r * 0.5, r * 0.55, 'CWc');
      b.art(x - r - 2, y - 2 + (i % 2), ['..C', '.Cc', 'Ccc', '.cc']);
      b.dot(x - 1, y - 1, 'W');
    });
    b.art(0, 20, ['C...', 'CC..', '.CCc', '..cc']);
    const hx = atk ? 19 : 16;
    b.ell(hx, 7 + f, 6.4, 5, 'Mlm');
    b.box(hx + 2, 6 + f, atk ? 10 : 9, 3, 'Mlm');
    b.box(hx + 2, atk ? 12 + f : 10 + f, 8, 2, 'mMn');
    b.art(hx + 4, 9 + f, atk ? ['W.W.W.W', '.......', '.W.W.W.'] : ['W.W.W.W']);
    if (atk) b.art(hx + 5, 10, ['CWWWCC', 'CCWWWC']);
    b.rect(hx, 5 + f, 3, 2, 'Y');
    b.dot(hx + 2, 5 + f, 'k');
    b.art(hx - 7, 0 + f, ['C....C..', '.C..CC..', '.CCcCc..', '..CcccC.']);
    for (const [x, y] of [[26, 24], [23, 28], [29, 19]] as const) b.art(x, y - f * 2, ['.C.', 'CWC', '.C.']);
  },
  // Túnica manchada de tinta, pena de ferreiro e dois contratos no ar.
  escriba(b, f, atk) {
    const h = humanoid(b, f, atk, { robe: 'Mlm', arm: 'Mlm', w: 12 });
    b.rect(h.x + 2, 15 + f, 8, 12, 'W');
    for (const y of [16, 18, 20, 22, 24]) b.rect(h.x + 3, y + (y < 21 ? f : 0), y % 4 ? 6 : 4, 1, 'k');
    b.rect(h.x + 7, 24, 2, 2, 'R');
    b.ell(h.cx, 8 + f, 5, 5.4, 'Mlm');
    b.ell(h.cx + 1, 9 + f, 3.2, 3.4, 'nnk');
    b.dot(h.cx, 9 + f, 'Y');
    b.dot(h.cx + 3, 9 + f, 'Y');
    b.art(h.cx - 5, 2 + f, ['...GGGGGG..', '..GGgGGgGG.']);
    for (const [x, y] of [[0, 3 + f * 2], [1, 18 - f * 2]] as const) b.art(x, y, ['wWWWWw', '.WkkW.', '.WWWW.', '.WkkW.', '.WRWW.', 'wWWWWw']);
    const [hx, hy] = h.hand;
    if (atk) {
      b.line(hx - 2, hy + 3, 31, hy - 5, 'K', 2);
      b.art(17, hy + 1, ['R.R..', '.RRRR', 'RRRr.']);
      b.art(27, hy - 7, ['.YY.', 'YWWY', '.YY.']);
    } else {
      b.line(hx + 1, 29, hx + 1, 9, 'K');
      b.art(hx - 1, 0 + f, ['...RR', '..RRR', '.RrRR', '.RrRr', 'RRrR.', 'RrrR.', '.RrR.', '..r..', '..r..']);
      b.rect(hx, 28, 3, 3, 'k');
    }
  },
  // Terno de duas cores, gola alta, máscara sem boca e espada fina.
  gemeos(b, f, atk) {
    const h = humanoid(b, f, atk, { torso: 'Mlm', w: 11, leg: 'nmk', boot: 'k' });
    b.rect(h.x, 13 + f, 5, 10 - f, 'W');
    b.rect(h.x, 13 + f, 1, 10 - f, 'w');
    b.rect(h.cx - 1, 13 + f, 1, 10 - f, 'G');
    b.rect(h.x, 21, 11, 1, 'G');
    b.art(h.x - 2, 10 + f, ['MM...........MM', '.MM.........MM.', '.MMM.......MMM.', '..MM.......MM..']);
    b.ell(h.cx, 7 + f, 4.4, 5, 'WWw');
    b.rect(h.cx, 2 + f, 5, 10, 'n');
    b.rect(h.cx - 3, 6 + f, 2, 2, 'k');
    b.rect(h.cx + 2, 6 + f, 2, 2, 'W');
    b.line(h.cx, 2 + f, h.cx, 11 + f, 'G');
    b.art(h.cx - 4, 0 + f, ['A.A.A.A.A', 'AAAaAaAAA']);
    sword(b, h.hand, atk, 'A', 'W');
  },
  // Manto branco sem rosto, auréola de doze pontas e mãos soltas do corpo.
  primeiro(b, f, atk) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + f * 0.26;
      b.art(15 + Math.cos(a) * 13, 11 + Math.sin(a) * 10, i % 3 ? ['G'] : ['GG', 'GG']);
    }
    cape(b, f, atk, 'W', 'w');
    const h = humanoid(b, f, atk, { robe: 'MWm', torso: 'MWm', arm: 'MWm', w: 13, far: false });
    pauldrons(b, h.x, f, h.w, 'GWg');
    b.rect(h.cx - 1, 14 + f, 3, 16 - f, 'G');
    b.rect(h.cx + 1, 14 + f, 1, 16 - f, 'g');
    b.ell(h.cx, 18 + f, 2.6, 2.6, 'CWc');
    b.ell(h.cx, 8 + f, 4.8, 5.4, 'MWm');
    b.ell(h.cx + 0.5, 9 + f, 3.2, 3.8, 'kkk');
    b.dot(h.cx, 8 + f, 'W');
    b.dot(h.cx + 2, 10 + f, 'w');
    b.art(h.cx - 5, 0 + f, ['G....G....G', 'GG..GGG..GG', 'GGGGGWGGGGG']);
    const palm = ['G.G.G', 'GGGGG', 'gGWGg', '.gGg.'];
    b.art(0, (atk ? 8 : 20) - f, palm);
    b.art(27, (atk ? 9 : 20) - f, palm);
    if (atk) b.art(24, 14, ['..Y..', '.YWY.', 'YWWWY', '.YWY.', '..Y..']);
  },
};
