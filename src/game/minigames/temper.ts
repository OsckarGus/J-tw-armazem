import { STRIKES, type StrikeResult } from '../forgeQuality';
import { mulberry32, randRange, type Rng } from '../rng';

/** Pausa depois de cada golpe, com o cursor parado, para ver o resultado. */
const REST = 0.65;

/** Cursor da têmpera, sem DOM: vai e volta de 0 a 1 e acelera a cada golpe. */
export class TemperRun {
  pos = 0;
  dir: 1 | -1 = 1;
  strikes: StrikeResult[] = [];
  /** Centro da zona de têmpera; muda de lugar a cada golpe. */
  center = 0.5;
  /** Meia largura da zona verde: receitas mais trabalhosas têm zona menor. */
  readonly half: number;
  /** Meia largura do centro perfeito. */
  readonly perfectHalf: number;
  private rest = 0;
  private rng: Rng;

  constructor(work: number, seed = 1) {
    this.half = Math.max(0.07, Math.min(0.17, 0.21 - work * 0.002));
    this.perfectHalf = this.half * 0.32;
    this.rng = mulberry32(seed);
    this.place();
  }

  private place() {
    this.center = randRange(this.rng, 0.25, 0.75);
  }

  get done() {
    return this.strikes.length >= STRIKES;
  }
  /** Aceita golpe agora? (não durante a pausa nem depois do terceiro) */
  get ready() {
    return !this.done && this.rest <= 0;
  }
  /** Larguras da barra por segundo. */
  get speed() {
    return 0.75 + this.strikes.length * 0.3;
  }

  update(dt: number) {
    if (this.done) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.place();
      return;
    }
    let p = this.pos + this.dir * this.speed * dt;
    // reflete nas pontas (vale para qualquer dt)
    while (p < 0 || p > 1) {
      p = p < 0 ? -p : 2 - p;
      this.dir = this.dir > 0 ? -1 : 1;
    }
    this.pos = p;
  }

  /** Martelada na posição atual. Fora de hora não conta. */
  strike(): StrikeResult {
    if (!this.ready) return { hit: false, perfect: false };
    const d = Math.abs(this.pos - this.center);
    const r = { hit: d <= this.half, perfect: d <= this.perfectHalf };
    this.strikes.push(r);
    this.rest = REST;
    return r;
  }

  /** Desistiu depois de começar: os golpes que faltam contam como erro. */
  giveUp(): StrikeResult[] {
    while (this.strikes.length < STRIKES) this.strikes.push({ hit: false, perfect: false });
    return this.strikes;
  }
}
