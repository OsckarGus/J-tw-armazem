import type { StrikeResult } from '../forgeQuality';
import { mulberry32, randRange } from '../rng';

export const NOTES = 6;
/** Segundos de tolerância em volta da linha: acerto, perfeito e toque adiantado (estraga a nota). */
export const RHYTHM_HIT = 0.2;
export const RHYTHM_PERFECT = 0.075;
export const RHYTHM_EARLY = 0.5;
/** Tempo que a nota leva para cair até a linha. */
export const FALL = 1.5;

export type Track = 0 | 1;
export interface Note {
  track: Track;
  /** Momento em que cruza a linha. */
  at: number;
  result: StrikeResult | null;
}

/** Ritmo: seis notas caem em duas trilhas; toque na trilha certa quando cruzarem a linha. */
export class RhythmRun {
  t = 0;
  readonly notes: Note[];

  constructor(seed = 1) {
    const rng = mulberry32(seed);
    let at = FALL + 0.5;
    this.notes = Array.from({ length: NOTES }, () => {
      const n: Note = { track: rng() < 0.5 ? 0 : 1, at, result: null };
      at += randRange(rng, 0.6, 0.95);
      return n;
    });
  }

  get done() {
    return this.notes.every((n) => n.result);
  }
  /** Resultado das notas já resolvidas, na ordem em que caem. */
  get strikes(): StrikeResult[] {
    return this.notes.flatMap((n) => (n.result ? [n.result] : []));
  }

  /** Avança o tempo; devolve quantas notas passaram da linha sem toque. */
  update(dt: number): number {
    if (this.done) return 0;
    this.t += dt;
    let missed = 0;
    for (const n of this.notes) {
      if (n.result || this.t - n.at <= RHYTHM_HIT) continue;
      n.result = { hit: false, perfect: false };
      missed++;
    }
    return missed;
  }

  /** Toque numa trilha. Cedo demais estraga a próxima nota; longe de qualquer nota, não conta (null). */
  hit(track: Track): StrikeResult | null {
    const n = this.notes.find((x) => !x.result && x.track === track);
    if (!n || n.at - this.t > RHYTHM_EARLY) return null;
    const d = Math.abs(n.at - this.t);
    return (n.result = { hit: d <= RHYTHM_HIT, perfect: d <= RHYTHM_PERFECT });
  }

  giveUp(): StrikeResult[] {
    for (const n of this.notes) n.result ??= { hit: false, perfect: false };
    return this.strikes;
  }
}
