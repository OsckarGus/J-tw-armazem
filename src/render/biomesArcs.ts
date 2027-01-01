import type { BiomeId } from '../game/towerLore';
import type { BiomeDef } from './biomes';

export type ArcBiome = 'salao_apostas' | 'observatorio' | 'fabrica' | 'cemiterio_ilhas' | 'tribunal' | 'raizes' | 'mar_estelar' | 'forja_regras' | 'conselho' | 'trono_vazio';
/** Retângulo: x, y, largura, altura, cor. */
type Px = (x: number, y: number, w: number, h: number, c: string) => void;
type Light = (x: number, y: number, r: number, intensity: number, color?: string, flicker?: number) => void;

interface ArcLook {
  def: BiomeDef;
  /** Bioma de quem herda os detalhes de chão e de primeiro plano. */
  like: BiomeId;
  /** Altura de parede que vira céu. */
  open?: number;
  wall(p: Px, rng: () => number, H: number): void;
  floor(p: Px, rng: () => number, H: number): void;
  decor(p: Px, x: number, t: number, i: number, H: number, light: Light): void;
  /** Partículas do ar. `from`: de onde nascem. */
  motes: { rate: number; colors: string[]; speed: number; life: number; angle: number; spread: number; from: 'top' | 'bottom' | 'any' };
}

const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;
const blink = (t: number, k: number) => Math.sin(t * 2 + k) > 0;

/** Cenários dos andares 51–100. Cada um tem parede, piso, decoração, luz e ar próprios. */
export const ARC_BIOMES: Record<ArcBiome, ArcLook> = {
  salao_apostas: {
    def: { wall: '#123f38', floor: '#1c5a48', accent: '#34d399', pillar: '#8a6a24', light: { ambient: '#04140f', darkness: 0.4, torch: '#fcd34d' } },
    like: 'trono',
    wall(p, _r, H) {
      for (let x = 0; x < 64; x += 16) for (let y = 6; y < H; y += 16) { p(x + 7, y, 2, 2, '#c9a227'); p(x + 6, y + 2, 4, 2, '#c9a227'); p(x + 7, y + 4, 2, 2, '#c9a227'); }
      p(0, H - 26, 64, 3, '#c9a227'); p(0, H - 23, 64, 23, '#4a2412');
    },
    floor(p, _r, H) { for (let y = 4; y < H; y += 24) { p(4, y, 24, 1, '#e7c65a'); p(4, y + 14, 24, 1, '#e7c65a'); p(4, y, 1, 14, '#e7c65a'); p(27, y, 1, 14, '#e7c65a'); } },
    decor(p, x, t, i, H, light) {
      // lustre e mesa com fichas
      p(x, 0, 1, 14, '#c9a227'); p(x - 9, 14, 19, 2, '#fcd34d');
      for (const d of [-8, -3, 3, 8]) { p(x + d, 10, 1, 4, '#fff7ed'); p(x + d, 8 - (blink(t * 4, d + i) ? 1 : 0), 1, 2, '#fb923c'); }
      light(x, 14, 42, 0.9, '#fcd34d', 0.06);
      p(x + 20, H - 16, 26, 4, '#15803d'); p(x + 20, H - 12, 26, 2, '#4a2412'); p(x + 23, H - 10, 3, 10, '#4a2412'); p(x + 40, H - 10, 3, 10, '#4a2412');
      ['#ef4444', '#f8fafc', '#34d399'].forEach((c, k) => p(x + 24 + k * 6, H - 20 + k, 4, 4 - k, c));
    },
    motes: { rate: 5, colors: ['#fcd34d', '#34d399'], speed: 5, life: 5, angle: 0, spread: 6.3, from: 'any' },
  },
  observatorio: {
    def: { wall: '#2a1c4a', floor: '#352a56', accent: '#c084fc', pillar: '#4a3a72', sky: ['#05030f', '#2e1065'], light: { ambient: '#070314', darkness: 0.5, torch: '#c084fc' } },
    like: 'invertida', open: 40,
    wall(p, _r, H) { for (let x = 0; x < 64; x += 32) { p(x + 4, 42, 24, 2, '#a78bfa'); p(x + 8, 46, 16, H - 50, '#1a1033'); } },
    floor(p, _r, H) { for (let y = 8; y < H; y += 20) for (let x = 4; x < 32; x += 16) { p(x, y, 9, 1, '#a78bfa'); p(x + 2, y - 1, 5, 3, '#1a1033'); p(x + 4, y, 1, 1, '#f0abfc'); } },
    decor(p, x, t, i, H, light) {
      // olhos-estrela e luneta
      for (let k = 0; k < 5; k++) { const ex = x - 30 + k * 17; const ey = 6 + ((k * 11 + Math.abs(i) * 7) % 30); if (blink(t * 0.8, k * 2 + i)) { p(ex - 3, ey, 7, 1, '#e9d5ff'); p(ex - 1, ey - 1, 3, 3, '#ffffff'); p(ex, ey, 1, 1, '#7e22ce'); } else p(ex - 2, ey, 5, 1, '#6d28d9'); }
      for (let k = 0; k < 16; k++) p(x - 8 + k, H - 26 - k, 4, 4, k > 12 ? '#fde68a' : '#8b5cf6');
      p(x - 2, H - 24, 2, 24, '#1a1033'); p(x - 8, H - 3, 14, 3, '#1a1033');
      light(x + 8, H - 42, 34, 0.75);
    },
    motes: { rate: 6, colors: ['#e9d5ff', '#ffffff'], speed: 4, life: 4, angle: 0, spread: 6.3, from: 'any' },
  },
  fabrica: {
    def: { wall: '#4a2233', floor: '#3d2a35', accent: '#f472b6', pillar: '#6b6470', light: { ambient: '#12040c', darkness: 0.55, torch: '#f472b6' } },
    like: 'nucleo',
    wall(p, _r, H) { for (let y = 10; y < H; y += 24) { p(0, y, 64, 4, '#7b7480'); p(0, y, 64, 1, '#a8a0ae'); for (let x = 4; x < 64; x += 12) p(x, y + 1, 2, 2, '#2a1620'); } },
    floor(p, _r, H) { p(0, 20, 32, 24, '#241820'); for (let x = 0; x < 32; x += 8) p(x, 20, 2, 24, '#5b4a55'); p(0, 19, 32, 1, '#f9a8d4'); p(0, 44, 32, 1, '#f9a8d4'); p(0, H - 6, 32, 1, '#5b4a55'); },
    decor(p, x, t, i, H, light) {
      // casulo pendurado e engrenagem
      const d = Math.round(Math.sin(t + i) * 2);
      p(x, 0, 1, 24, '#a8a0ae'); p(x - 5 + d, 24, 11, 24, '#be185d'); p(x - 7 + d, 28, 15, 16, '#db2777'); p(x - 3 + d, 28, 5, 14, '#fbcfe8'); p(x - 2 + d, 32, 3, 4, '#831843');
      light(x + d, 36, 32, 0.7 + 0.2 * Math.sin(t * 2 + i));
      const g = x + 30;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + t * (i % 2 ? 0.8 : -0.8); p(g + Math.cos(a) * 10 - 1, H - 24 + Math.sin(a) * 10 - 1, 4, 4, '#8f8796'); }
      p(g - 7, H - 31, 15, 15, '#6b6470'); p(g - 2, H - 26, 5, 5, '#241820');
    },
    motes: { rate: 7, colors: ['#fbcfe8', '#f472b6'], speed: 10, life: 4, angle: UP, spread: 0.5, from: 'bottom' },
  },
  cemiterio_ilhas: {
    def: { wall: '#1d2733', floor: '#3b4552', accent: '#94a3b8', pillar: '#2c3742', sky: ['#020617', '#1e293b'], light: { ambient: '#03070e', darkness: 0.55, torch: '#93c5fd' } },
    like: 'muralha', open: 62,
    wall(p, _r, H) { for (let x = 6; x < 64; x += 21) { p(x, H - 20, 11, 20, '#475569'); p(x + 1, H - 22, 9, 2, '#64748b'); p(x + 5, H - 16, 1, 7, '#1e293b'); p(x + 3, H - 14, 5, 1, '#1e293b'); } },
    floor(p, rng, H) { for (let i = 0; i < 22; i++) p(Math.floor(rng() * 30), Math.floor(rng() * H), 3, 1, '#64748b'); },
    decor(p, x, t, i, H, light) {
      // ilha apagada à deriva, com a última lanterna acesa
      const y = 22 + Math.round(Math.sin(t * 0.6 + i * 2) * 3);
      p(x - 18, y, 36, 4, '#475569'); p(x - 14, y + 4, 28, 5, '#334155'); p(x - 8, y + 9, 16, 5, '#1e293b'); p(x - 3, y + 14, 6, 4, '#1e293b');
      p(x - 10, y - 9, 11, 9, '#293548'); p(x - 12, y - 11, 15, 3, '#64748b'); p(x - 6, y - 5, 3, 5, '#0f172a');
      p(x + 8, y - 8, 1, 8, '#64748b'); p(x + 7, y - 10, 3, 3, blink(t, i) ? '#fde68a' : '#a16207');
      light(x + 8, y - 9, 24, 0.8, '#fde68a', 0.15); light(x, H - 14, 26, 0.45);
    },
    motes: { rate: 9, colors: ['#94a3b8', '#cbd5e1', '#475569'], speed: 9, life: 7, angle: DOWN, spread: 0.8, from: 'top' },
  },
  tribunal: {
    def: { wall: '#8c8272', floor: '#a59a86', accent: '#eab308', pillar: '#d8cfbd', light: { ambient: '#1c150a', darkness: 0.25, torch: '#fde68a' } },
    like: 'altar',
    wall(p, _r, H) { p(0, 12, 64, 3, '#c8a94a'); for (let x = 0; x < 64; x += 16) { p(x + 2, 18, 12, H - 30, '#766c5d'); p(x + 3, 19, 10, 1, '#b5ab99'); } p(0, H - 12, 64, 12, '#5b2c1a'); p(0, H - 12, 64, 2, '#8a4a2c'); },
    floor(p, _r, H) { for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 0 : 16; x < 32; x += 32) p(x, y, 16, 16, 'rgba(60,45,25,0.35)'); },
    decor(p, x, t, i, H, light) {
      // balança dourada e bancada
      const d = Math.round(Math.sin(t * 0.9 + i) * 3);
      p(x, 24, 2, 32, '#ca8a04'); p(x - 6, 55, 14, 3, '#ca8a04'); p(x - 14, 26, 30, 2, '#facc15');
      for (const s of [-1, 1]) { p(x + s * 13, 28, 1, 8 + s * d, '#ca8a04'); p(x + s * 13 - 5, 36 + s * d, 11, 3, '#facc15'); }
      p(x + 24, H - 24, 30, 24, '#6b3520'); p(x + 24, H - 24, 30, 2, '#a65f3a'); p(x + 36, H - 17, 6, 6, '#facc15');
      light(x, 34, 40, 0.75);
    },
    motes: { rate: 3, colors: ['#fef3c7', '#fde68a'], speed: 4, life: 6, angle: DOWN, spread: 1, from: 'top' },
  },
  raizes: {
    def: { wall: '#2b2013', floor: '#4a3820', accent: '#a3e635', pillar: '#5a4020', light: { ambient: '#0a0702', darkness: 0.55, torch: '#a3e635' } },
    like: 'pantano',
    wall(p, rng, H) { for (let r = 0; r < 7; r++) { let x = Math.floor(rng() * 60); for (let y = 0; y < H; y += 4) { p(x, y, 3, 5, r % 2 ? '#6b4a26' : '#80592e'); x += Math.floor(rng() * 5) - 2; } } },
    floor(p, rng, H) { for (let r = 0; r < 5; r++) { let y = 6 + r * 15; for (let x = 0; x < 32; x += 4) { p(x, y, 5, 2, '#6b4a26'); y += Math.floor(rng() * 3) - 1; if (y > H - 3) y = H - 3; } } for (let i = 0; i < 12; i++) p(Math.floor(rng() * 30), Math.floor(rng() * H), 2, 1, '#65a30d'); },
    decor(p, x, t, i, H, light) {
      // raiz mestra com veios de seiva que correm
      for (let y = 0; y < H; y += 3) { const w = 14 - Math.round(Math.sin(y * 0.08 + i) * 4); const dx = Math.round(Math.sin(y * 0.06 + i * 2) * 7); p(x + dx - w / 2, y, w, 3, '#6b4a26'); p(x + dx - w / 2, y, 2, 3, '#9a6c38'); if ((y + Math.floor(t * 14)) % 30 < 9) p(x + dx, y, 2, 3, '#bef264'); }
      light(x, 30, 30, 0.6); light(x + 6, H - 12, 26, 0.5);
    },
    motes: { rate: 6, colors: ['#bef264', '#a16207'], speed: 7, life: 5, angle: DOWN, spread: 1.2, from: 'top' },
  },
  mar_estelar: {
    def: { wall: '#0c1c3f', floor: '#123a6b', accent: '#60a5fa', pillar: '#1e3a6e', sky: ['#020617', '#1e3a8a'], light: { ambient: '#020716', darkness: 0.45, torch: '#7dd3fc' } },
    like: 'catedral', open: 78,
    wall(p, _r, H) { for (let x = 0; x < 64; x += 4) p(x, H - 22 + Math.round(Math.sin(x / 10.2) * 3), 4, 24, '#1d4ed8'); for (let x = 0; x < 64; x += 8) p(x, H - 20 + Math.round(Math.sin(x / 10.2) * 3), 5, 1, '#93c5fd'); },
    floor(p, rng, H) { for (let i = 0; i < 20; i++) p(Math.floor(rng() * 26), Math.floor(rng() * H), 6, 1, '#3b82f6'); for (let i = 0; i < 9; i++) p(Math.floor(rng() * 31), Math.floor(rng() * H), 1, 1, '#ffffff'); },
    decor(p, x, t, i, H, light) {
      // farol de um mundo distante e a rota acesa na água
      const c = ['#f59e0b', '#67e8f9', '#a78bfa', '#84cc16', '#f87171', '#f0abfc'][((i % 6) + 6) % 6];
      const y = 30 + ((Math.abs(i) * 9) % 16);
      p(x - 2, y, 5, H - 24 - y, '#1e293b'); p(x - 4, y - 2, 9, 3, '#475569'); p(x - 1, y - 7, 3, 5, c);
      for (let k = 0; k < 18; k++) p(x + 3 + k * 2, y - 6 + Math.round(Math.sin(t) * k * 0.3), 2, 2, `${c}44`);
      for (let k = 0; k < 5; k++) p(x - 6 + ((k * 7) % 12), H - 18 + k * 4, 6, 1, c);
      light(x, y - 5, 30, 0.9, c, 0.05);
      for (let k = 0; k < 6; k++) if (blink(t, k * 3 + i)) p(x - 40 + k * 15, 4 + ((k * 13 + Math.abs(i) * 5) % 34), 1, 1, '#ffffff');
    },
    motes: { rate: 7, colors: ['#bae6fd', '#ffffff'], speed: 8, life: 4, angle: UP, spread: 0.6, from: 'bottom' },
  },
  forja_regras: {
    def: { wall: '#3a1a10', floor: '#2c201c', accent: '#fb923c', pillar: '#4a3b35', light: { ambient: '#120502', darkness: 0.5, torch: '#fb923c' } },
    like: 'porto',
    wall(p, rng, H) { for (let y = 8; y < H - 8; y += 9) { let x = 4; while (x < 58) { const w = 3 + Math.floor(rng() * 8); p(x, y, Math.min(w, 60 - x), 2, rng() < 0.3 ? '#fdba74' : '#8a3a1c'); x += w + 3; } } },
    floor(p, rng, H) { for (let i = 0; i < 8; i++) { const x = Math.floor(rng() * 26); const y = Math.floor(rng() * (H - 4)); p(x, y, 6, 1, '#ea580c'); p(x + 5, y + 1, 1, 3, '#ea580c'); } },
    decor(p, x, t, i, H, light) {
      // bigorna com página em brasa e calha de tinta derretida
      p(x + 20, 0, 8, H, '#1c0f0a'); for (let y = 0; y < H; y += 6) p(x + 22, (y + Math.floor(t * 20)) % H, 4, 4, '#f97316'); light(x + 24, 44, 36, 0.8, '#f97316', 0.08);
      p(x - 12, H - 18, 24, 5, '#57534e'); p(x - 16, H - 17, 5, 3, '#57534e'); p(x - 5, H - 13, 10, 7, '#44403c'); p(x - 9, H - 6, 18, 6, '#57534e');
      p(x - 7, H - 22, 14, 4, '#ffedd5'); p(x - 5, H - 21, 8, 1, blink(t * 2, i) ? '#ef4444' : '#7c2d12'); light(x, H - 22, 28, 0.7);
    },
    motes: { rate: 10, colors: ['#f97316', '#fbbf24', '#7c2d12'], speed: 24, life: 3, angle: UP, spread: 0.6, from: 'bottom' },
  },
  conselho: {
    def: { wall: '#242a47', floor: '#2f3558', accent: '#a5b4fc', pillar: '#555f8f', light: { ambient: '#060818', darkness: 0.45, torch: '#a5b4fc' } },
    like: 'trono',
    wall(p, _r, H) { for (let x = 0; x < 64; x += 32) { p(x + 6, 6, 20, 46, '#171b32'); p(x + 8, 8, 16, 42, '#3b4270'); p(x + 15, 8, 2, 42, '#171b32'); p(x + 8, 26, 16, 2, '#171b32'); } p(0, H - 8, 64, 2, '#818cf8'); },
    floor(p, _r, H) { p(0, 20, 32, 24, '#1f2547'); p(0, 20, 32, 1, '#818cf8'); p(0, 43, 32, 1, '#818cf8'); for (let x = 4; x < 32; x += 16) p(x, 30, 6, 4, '#3f4880'); p(0, H - 8, 32, 1, '#3f4880'); },
    decor(p, x, t, i, H, light) {
      // cadeira alta virada para a parede
      p(x - 8, H - 44, 17, 30, '#4338ca'); p(x - 8, H - 44, 2, 30, '#818cf8'); p(x - 4, H - 50, 9, 6, '#6366f1'); p(x - 1, H - 54, 3, 4, '#e0e7ff'); p(x - 10, H - 14, 21, 4, '#312e81'); p(x - 9, H - 10, 3, 10, '#312e81'); p(x + 7, H - 10, 3, 10, '#312e81');
      if (i % 4 === 0) { p(x - 3, H - 36, 3, 1, blink(t, i) ? '#ffffff' : '#4338ca'); p(x + 2, H - 36, 3, 1, blink(t, i) ? '#ffffff' : '#4338ca'); }
      light(x, H - 52, 34, 0.75);
    },
    motes: { rate: 4, colors: ['#c7d2fe', '#818cf8'], speed: 4, life: 5, angle: 0, spread: 6.3, from: 'any' },
  },
  trono_vazio: {
    def: { wall: '#c9cede', floor: '#dfe3ee', accent: '#bae6fd', pillar: '#f8fafc', sky: ['#dbeafe', '#fef3c7'], light: { ambient: '#262a3a', darkness: 0.12, torch: '#fffbeb' } },
    like: 'altar', open: 50,
    wall(p, _r, H) { for (let x = 0; x < 64; x += 32) { p(x + 8, 52, 16, H - 52, '#eef1f8'); p(x + 10, 54, 12, H - 54, '#b4bbd0'); } p(0, 50, 64, 2, '#eab308'); },
    floor(p, _r, H) { p(0, 26, 32, 16, '#f8fafc'); p(0, 26, 32, 1, '#eab308'); p(0, 41, 32, 1, '#eab308'); for (let y = 8; y < H; y += 24) p(14, y, 4, 2, '#b4bbd0'); },
    decor(p, x, t, i, H, light) {
      // degraus que sobem para o céu e, a cada quatro vãos, o trono
      for (let k = 0; k < 7; k++) p(x - 24 + k * 8, 44 - k * 6 + Math.round(Math.sin(t * 0.8 + k) * 1.2), 9, 2, k % 2 ? '#ffffff' : '#fde68a');
      if (i % 4 === 0) { p(x - 9, H - 46, 19, 34, '#eab308'); p(x - 7, H - 44, 15, 30, '#ffffff'); p(x - 12, H - 16, 25, 5, '#eab308'); p(x - 11, H - 11, 4, 11, '#ca8a04'); p(x + 8, H - 11, 4, 11, '#ca8a04'); p(x - 1, H - 52, 3, 6, '#fde047'); }
      light(x, 40, 44, 0.8);
    },
    motes: { rate: 6, colors: ['#ffffff', '#fde68a'], speed: 9, life: 6, angle: UP, spread: 0.5, from: 'bottom' },
  },
};

export const arcLook = (id: BiomeId): ArcLook | undefined => (ARC_BIOMES as Partial<Record<BiomeId, ArcLook>>)[id];
