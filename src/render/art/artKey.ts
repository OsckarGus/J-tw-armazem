/** Tudo que muda o desenho de uma textura. Campo novo no desenho entra aqui, senão o cache devolve a arte errada. */
export interface ArtKey {
  /** O que é: `boneco`, `monstro`, `sala`, `fundo`… */
  kind: string;
  hero?: string;
  sex?: string;
  /** `mini` ou `normal`. */
  body?: string;
  pose?: string;
  frame?: number;
  expr?: string;
  /** Arma, armadura, qualidade das peças, cicatrizes. */
  gear?: string;
  quality?: string;
  theme?: string;
  /** Escala de desenho e qualquer detalhe próprio do tipo. */
  size?: number;
  extra?: string;
}

const FIELDS: (keyof ArtKey)[] = ['kind', 'hero', 'sex', 'body', 'pose', 'frame', 'expr', 'gear', 'quality', 'theme', 'size', 'extra'];
export const artKey = (k: ArtKey): string => FIELDS.map((f) => String(k[f] ?? '').replace(/[\\;]/g, '\\$&')).join(';');

/** Cache de tamanho fixo: quando enche, sai o que está há mais tempo sem uso. */
export class ArtCache<T> {
  private map = new Map<string, T>();
  constructor(private max: number, private drop: (v: T) => void = () => {}) {}

  get(key: string, make: () => T): T {
    const old = this.map.get(key);
    if (old !== undefined) {
      this.map.delete(key);
      this.map.set(key, old);
      return old;
    }
    const v = make();
    this.map.set(key, v);
    while (this.map.size > this.max) {
      const [k, oldest] = this.map.entries().next().value!;
      this.map.delete(k);
      this.drop(oldest);
    }
    return v;
  }

  has = (key: string) => this.map.has(key);
  get size() { return this.map.size; }

  /** Solta só as chaves que passam no teste. */
  forget(test: (key: string) => boolean) {
    for (const [k, v] of this.map) if (test(k)) { this.map.delete(k); this.drop(v); }
  }

  clear() {
    for (const v of this.map.values()) this.drop(v);
    this.map.clear();
  }
}
