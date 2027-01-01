import { STRIKES, type StrikeResult } from '../forgeQuality';
import { mulberry32, randRange, type Rng } from '../rng';

const REST = 0.6;
/** Folga (fração da oscilação) para encaixar a viga e para o encaixe perfeito. */
export const ALIGN_HALF = 0.3;
export const ALIGN_PERFECT = 0.11;

/** Alinhamento de Estrutura: a viga balança e precisa ser travada no prumo, três vezes. */
export class AlignRun {
  strikes: StrikeResult[] = [];
  /** Desvio do prumo, de -1 a 1. */
  offset = -1;
  private phase = -Math.PI / 2;
  private rest = 0;
  private rng: Rng;

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
  }

  get done() {
    return this.strikes.length >= STRIKES;
  }
  get ready() {
    return !this.done && this.rest <= 0;
  }
  /** Radianos por segundo: cada viga balança mais rápido que a anterior. */
  get speed() {
    return 2 + this.strikes.length * 0.5;
  }

  update(dt: number) {
    if (this.done) return;
    if (this.rest > 0) {
      this.rest -= dt;
      // a próxima viga chega por um dos lados
      if (this.rest <= 0) this.phase = (this.rng() < 0.5 ? -1 : 1) * randRange(this.rng, 1.2, Math.PI / 2);
      else return;
    } else this.phase += this.speed * dt;
    this.offset = Math.sin(this.phase);
  }

  strike(): StrikeResult {
    if (!this.ready) return { hit: false, perfect: false };
    const d = Math.abs(this.offset);
    const r = { hit: d <= ALIGN_HALF, perfect: d <= ALIGN_PERFECT };
    this.strikes.push(r);
    this.rest = REST;
    return r;
  }

  giveUp(): StrikeResult[] {
    while (this.strikes.length < STRIKES) this.strikes.push({ hit: false, perfect: false });
    return this.strikes;
  }
}
