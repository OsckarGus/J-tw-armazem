import type { StrikeResult } from '../forgeQuality';
import { mulberry32, randRange } from '../rng';
import type { Track } from './rhythm';

export const TRAPS = 6;
/** Janela para reagir: a primeira armadilha dá mais tempo que a última. */
export const REFLEX_WINDOW = [0.95, 0.6];
/** Reação mais rápida que isto (segundos) é perfeita. */
export const REFLEX_PERFECT = 0.32;
/** Desvios que bastam para a sessão render o máximo. */
export const REFLEX_PASS = 4;

export interface Trap {
  /** 0 = lâmina baixa, pular; 1 = dardo alto, abaixar. */
  track: Track;
  /** Momento em que dispara. */
  at: number;
  window: number;
  result: StrikeResult | null;
}

/** Labirinto: seis armadilhas disparam sem aviso; reaja com o movimento certo antes que acertem. */
export class ReflexRun {
  t = 0;
  readonly notes: Trap[];

  constructor(seed = 1) {
    const rng = mulberry32(seed);
    let at = 1;
    this.notes = Array.from({ length: TRAPS }, (_, i) => {
      const window = REFLEX_WINDOW[0] + ((REFLEX_WINDOW[1] - REFLEX_WINDOW[0]) * i) / (TRAPS - 1);
      const n: Trap = { track: rng() < 0.5 ? 0 : 1, at, window, result: null };
      at += window + randRange(rng, 0.45, 1.3);
      return n;
    });
  }

  get done() {
    return this.notes.every((n) => n.result);
  }
  get strikes(): StrikeResult[] {
    return this.notes.flatMap((n) => (n.result ? [n.result] : []));
  }
  /** Armadilha que já disparou e espera reação. */
  get live(): Trap | null {
    return this.notes.find((n) => !n.result && this.t >= n.at) ?? null;
  }

  /** Avança o tempo; devolve quantas armadilhas acertaram o herói. */
  update(dt: number): number {
    if (this.done) return 0;
    this.t += dt;
    let missed = 0;
    for (const n of this.notes) {
      if (n.result || this.t - n.at <= n.window) continue;
      n.result = { hit: false, perfect: false };
      missed++;
    }
    return missed;
  }

  /** Movimento do herói. Sem armadilha no ar não conta (null); o movimento errado leva o golpe. */
  hit(track: Track): StrikeResult | null {
    const n = this.live;
    if (!n) return null;
    const hit = n.track === track;
    return (n.result = { hit, perfect: hit && this.t - n.at <= REFLEX_PERFECT });
  }

  giveUp(): StrikeResult[] {
    for (const n of this.notes) n.result ??= { hit: false, perfect: false };
    return this.strikes;
  }
}
