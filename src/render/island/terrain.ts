import { CELL, GH, GW, Ground, getIslandMap, isLand } from './layout';
import { heightAt } from '../iso/isoGrid';
import { mulberry32 } from '../../game/rng';

/**
 * Água animada em resolução de célula (ISLAND / 2); a cena a deita no plano isométrico.
 * O mar e o trecho do rio na praia ficam em `canvas`; o rio do campo, meio nível acima, em `river`.
 */
export class WaterLayer {
  readonly canvas: HTMLCanvasElement;
  readonly river: HTMLCanvasElement;
  /** Sobe a cada quadro novo da água. */
  version = 0;
  private ctx: CanvasRenderingContext2D;
  private img: ImageData;
  private riverCtx: CanvasRenderingContext2D;
  private riverImg: ImageData;
  /** Células do rio que correm no nível do campo. */
  private high: Uint8Array;
  private acc = 1;
  private noise: Float32Array;
  /** Só as células com água: a terra nunca muda. */
  private wet: Int32Array;
  /** Qualidade Baixa: metade dos quadros e sem a faixa de brilho. */
  low = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = GW;
    this.canvas.height = GH;
    this.ctx = this.canvas.getContext('2d')!;
    this.img = this.ctx.createImageData(GW, GH);
    this.river = document.createElement('canvas');
    this.river.width = GW;
    this.river.height = GH;
    this.riverCtx = this.river.getContext('2d')!;
    this.riverImg = this.riverCtx.createImageData(GW, GH);
    const ground = getIslandMap().ground;
    this.high = Uint8Array.from(ground, (g, i) => (g >= Ground.River && heightAt((i % GW) * CELL + 1, ((i / GW) | 0) * CELL + 1) > 0 ? 1 : 0));
    this.wet = Int32Array.from([...ground.keys()].filter((i) => !isLand(ground[i]) || ground[i] === Ground.Bridge));
    const rng = mulberry32(5);
    this.noise = Float32Array.from({ length: GW * GH }, () => rng());
  }

  /** Tom da água no tema da Ilha. */
  tint: [number, number, number] = [1, 1, 1];

  update(dt: number, t: number) {
    const [kr, kg, kb] = this.tint;
    this.acc += dt;
    if (this.acc < (this.low ? 0.18 : 0.08)) return;
    this.acc = 0;
    const m = getIslandMap();
    const sea = this.img.data;
    for (const i of this.wet) {
      const p = i * 4;
      const d = this.high[i] ? this.riverImg.data : sea;
      const dist = m.shoreDist[i];
      const nz = this.noise[i];
      if (m.ground[i] >= Ground.River) {
        // correnteza: faixas claras descendo rumo ao mar
        const gx = i % GW;
        const gy = (i / GW) | 0;
        const flow = Math.sin(gy * 0.9 - t * 7 + Math.sin(gx * 2.3) * 1.6);
        const k = flow > 0.88 ? 90 : flow > 0.4 ? 22 : 0;
        d[p] = (58 + k) * kr;
        d[p + 1] = (142 + k * 0.8) * kg;
        d[p + 2] = (204 + k * 0.5) * kb;
        d[p + 3] = 255;
        continue;
      }
      const wave = Math.sin(t * 2.2 - dist * 0.55 + nz * 0.8);
      let r: number, g: number, b: number;
      if (dist <= 1 && wave > 0.2) {
        r = 220; g = 238; b = 255; // espuma
      } else if (dist <= 4) {
        const k = wave > 0.75 ? 18 : 0;
        r = 64 + k; g = 160 + k; b = 206 + k;
      } else if (dist <= 10) {
        const k = wave > 0.85 ? 16 : 0;
        r = 46 + k; g = 122 + k; b = 186 + k;
      } else {
        const k = wave > 0.92 ? 12 : 0;
        r = 30 + k; g = 82 + k; b = 150 + k;
      }
      // faixa de sol (ou de lua) que passeia pelo mar
      const gleam = this.low || nz < 0.72 ? 0 : Math.sin((i % GW) * 0.045 - ((i / GW) | 0) * 0.03 - t * 0.35);
      if (gleam > 0.82 && nz > 0.9 - (gleam - 0.82)) {
        r += 46; g += 46; b += 40;
      }
      // brilhos
      if (nz > 0.9985 && Math.sin(t * 3 + nz * 1000) > 0.7) {
        r = 235; g = 245; b = 255;
      }
      d[p] = r * kr;
      d[p + 1] = g * kg;
      d[p + 2] = b * kb;
      d[p + 3] = 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
    this.riverCtx.putImageData(this.riverImg, 0, 0);
    this.version++;
  }
}
