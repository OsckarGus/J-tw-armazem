import { describe, expect, it } from 'vitest';
import type { Gear } from '../heroSprite';
import { PORTRAIT_FRAMES, PORTRAIT_LETTERS, PORTRAIT_SIZE, buildPortraitGrid } from './portraitGrid';
import type { Appearance, HeroClass, ScarKind, WeaponStyle } from '../../types';
import type { MonsterKind } from '../../data/monsters';
import { FRAME_COUNT, HERO_LETTERS, buildHeroGrid, type Anim, type SpriteSize } from './heroGrid';
import { CHAPTER_BOSSES, MONSTER_LETTERS, buildMonsterGrid } from './monsterGrid';

const CLASSES: HeroClass[] = ['guerreiro', 'arqueiro', 'mago', 'escudeiro', 'assassino'];
const SIZES: SpriteSize[] = [16, 24, 32];
const ANIMS = Object.keys(FRAME_COUNT) as Anim[];
const FORGED: Record<HeroClass, WeaponStyle> = { guerreiro: 'aco', arqueiro: 'longo', mago: 'runico', escudeiro: 'pesado', assassino: 'aco' };
const look = (hairStyle: number): Appearance => ({ skin: 0, hairStyle, hairColor: 0, outfit: 0, accent: 1 });
const text = (g: string[][]) => g.map((r) => r.join('')).join('\n');
const stray = (g: string[][], known: string) => [...new Set(g.flat())].filter((c) => c.length !== 1 || !known.includes(c));

describe('sprites dos heróis', () => {
  it('toda combinação tem o tamanho exato e só usa letras da paleta', () => {
    for (const cls of CLASSES) for (const size of SIZES) for (const anim of ANIMS) for (let frame = 0; frame < FRAME_COUNT[anim]; frame++) {
      for (let hair = 0; hair < 6; hair++) for (const gear of [undefined, { weapon: FORGED[cls], armor: 'placas' as const }]) {
        const g = buildHeroGrid(look(hair), cls, { size, anim, frame, gear, blink: hair % 2 === 0 });
        expect(g).toHaveLength(size);
        expect(g.every((r) => r.length === size)).toBe(true);
        expect(stray(g, HERO_LETTERS)).toEqual([]);
      }
    }
  });

  it('caminhada tem 4 poses diferentes; respiração e golpe se movem', () => {
    for (const cls of CLASSES) for (const size of SIZES) {
      const frames = (anim: Anim) => Array.from({ length: FRAME_COUNT[anim] }, (_, frame) => text(buildHeroGrid(look(0), cls, { size, anim, frame })));
      expect(new Set(frames('walk')).size).toBe(4);
      expect(new Set(frames('attack')).size).toBe(3);
      expect(new Set(frames('cast')).size).toBe(3);
      const idle = frames('idle');
      expect(idle[0]).not.toBe(idle[1]);
    }
  });

  it('piscar, penteado e arma forjada mudam o desenho', () => {
    const base = (o = {}) => text(buildHeroGrid(look(0), 'guerreiro', { size: 32, anim: 'idle', frame: 0, ...o }));
    expect(base({ blink: true })).not.toBe(base());
    expect(base({ gear: { weapon: 'aco' } })).not.toBe(base());
    const hairs = SIZES.map((size) => new Set(Array.from({ length: 6 }, (_, h) => text(buildHeroGrid(look(h), 'guerreiro', { size, anim: 'idle', frame: 0 })))).size);
    expect(hairs).toEqual([6, 6, 6]);
  });
});

describe('retrato 48×48', () => {
  const SCARS: ScarKind[] = ['corte_rosto', 'olho', 'queimadura', 'braco', 'cabelo_branco'];
  it('toda combinação tem o tamanho exato e só usa letras conhecidas', () => {
    for (const cls of CLASSES) for (let hair = 0; hair < 6; hair++) for (let frame = 0; frame < PORTRAIT_FRAMES; frame++) {
      for (const gear of [undefined, { weapon: FORGED[cls], armor: 'placas' as const }, { armor: 'manto' as const }]) {
        const g = buildPortraitGrid(look(hair), cls, gear, frame, hair % 2 ? SCARS : []);
        expect(g).toHaveLength(PORTRAIT_SIZE);
        expect(g.every((r) => r.length === PORTRAIT_SIZE)).toBe(true);
        expect(stray(g, PORTRAIT_LETTERS)).toEqual([]);
      }
    }
  });
  it('respirar, balançar a mecha, piscar, penteado e arma mudam a grade', () => {
    for (const cls of CLASSES) {
      const at = (hair: number, frame: number, gear?: Gear) => text(buildPortraitGrid(look(hair), cls, gear, frame));
      for (let hair = 0; hair < 6; hair++) expect(new Set([0, 1, 2, 4].map((f) => at(hair, f))).size).toBe(4);
      expect(new Set([0, 1, 2, 3, 4, 5].map((h) => at(h, 0))).size).toBe(6);
      expect(at(0, 0, { weapon: FORGED[cls] })).not.toBe(at(0, 0));
    }
  });
  it('cada cicatriz aparece no retrato e no boneco', () => {
    for (const cls of CLASSES) for (const k of SCARS) {
      expect(text(buildPortraitGrid(look(0), cls, undefined, 0, [k]))).not.toBe(text(buildPortraitGrid(look(0), cls, undefined, 0)));
    }
    const small = (scars?: string) => text(buildHeroGrid(look(0), 'guerreiro', { size: 24, anim: 'idle', frame: 0, gear: { scars } }));
    for (const k of SCARS) expect(small(k)).not.toBe(small());
  });
});

describe('sprites dos monstros', () => {
  const check = (kind: Parameters<typeof buildMonsterGrid>[0], size: number) => {
    const all = [buildMonsterGrid(kind, 'idle', 0), buildMonsterGrid(kind, 'idle', 1), buildMonsterGrid(kind, 'attack', 0)];
    for (const g of all) {
      expect(g).toHaveLength(size);
      expect(g.every((r) => r.length === size)).toBe(true);
      expect(stray(g, MONSTER_LETTERS)).toEqual([]);
    }
    expect(new Set(all.map(text)).size).toBe(3);
  };

  it('monstros comuns são 24×24 com 2 frames de idle e 1 de ataque', () => {
    for (const k of ['slime', 'bat', 'goblin', 'skeleton', 'spider', 'ghost'] as MonsterKind[]) check(k, 24);
  });

  it('os 10 chefes de capítulo são 32×32', () => {
    expect(CHAPTER_BOSSES).toHaveLength(10);
    for (const k of CHAPTER_BOSSES) check(k, 32);
  });

  it('chefes da V1 continuam desenháveis', () => {
    for (const k of ['rei_slime', 'ogro', 'lich', 'cavaleiro', 'dragao'] as const) check(k, 32);
  });
});
