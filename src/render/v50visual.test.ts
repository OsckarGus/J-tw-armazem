import { describe, expect, it } from 'vitest';
import { SKILLS } from '../data/skills';
import { GROUND_BOTTOM, GROUND_TOP } from '../game/battle/engine';
import { elementOf } from './elements';
import { dayPhase } from './island/nature';
import { depthScale, floorRows, snapScale } from './projection';
import { weatherFor } from './weather';

describe('ciclo do dia', () => {
  it('cada hora cai na fase certa', () => {
    expect([6, 12, 18, 23, 2].map((h) => dayPhase(h).phase)).toEqual(['aurora', 'dia', 'entardecer', 'noite', 'noite']);
    expect(dayPhase(12).tintAlpha).toBeLessThan(0.01);
    expect(dayPhase(18).sun).toBeGreaterThan(0.5);
    expect(dayPhase(6).sun).toBeLessThan(-0.5);
  });
  it('é contínuo ao longo do dia, inclusive na virada da meia-noite', () => {
    let prev = dayPhase(0);
    for (let m = 1; m <= 1440; m++) {
      const cur = dayPhase(m / 60);
      expect(Math.abs(cur.tintAlpha - prev.tintAlpha)).toBeLessThan(0.2);
      expect(Math.abs(cur.sun - prev.sun)).toBeLessThan(0.2);
      expect(cur.tint).toMatch(/^#[0-9a-f]{6}$/);
      prev = cur;
    }
  });
});

describe('clima do dia', () => {
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  it('o mesmo dia tem sempre o mesmo clima', () => {
    for (const d of days.slice(0, 40)) expect(weatherFor(d)).toBe(weatherFor(d));
  });
  it('os 4 climas aparecem num ano, com o céu limpo na frente', () => {
    const n = { limpo: 0, chuva: 0, vento: 0, neblina: 0 };
    for (const d of days) n[weatherFor(d)]++;
    expect(Math.min(...Object.values(n))).toBeGreaterThan(10);
    expect(n.limpo).toBeGreaterThan(n.chuva);
    expect(n.limpo / 365).toBeGreaterThan(0.45);
    expect(n.limpo / 365).toBeLessThan(0.65);
  });
});

describe('arena 2.5D', () => {
  it('depthScale cresce do fundo para a frente, entre 0,86 e 1,10', () => {
    let prev = 0;
    for (let y = GROUND_TOP; y <= GROUND_BOTTOM; y++) {
      const s = depthScale(y);
      expect(s).toBeGreaterThan(prev);
      expect(s).toBeGreaterThanOrEqual(0.86);
      expect(s).toBeLessThanOrEqual(1.1 + 1e-9);
      prev = s;
    }
  });
  it('a profundidade continua visível depois de prender a escala', () => {
    expect(snapScale(depthScale(114))).toBeLessThan(snapScale(depthScale(134)));
    expect(snapScale(depthScale(134))).toBeLessThan(snapScale(depthScale(158)));
  });
  it('fileiras do piso crescem para a frente e fecham a altura', () => {
    const rows = floorRows(76);
    expect(rows.reduce((a, b) => a + b, 0)).toBe(76);
    expect(rows[0]).toBeLessThan(rows[rows.length - 1]);
  });
  it('toda habilidade tem elemento', () => {
    for (const s of Object.values(SKILLS)) expect(elementOf(s.color), s.id).not.toBeNull();
    expect(elementOf(SKILLS.bola_fogo.color)).toBe('fogo');
    expect(elementOf(SKILLS.nova_gelo.color)).toBe('gelo');
    expect(elementOf(SKILLS.veneno.color)).toBe('veneno');
  });
});
