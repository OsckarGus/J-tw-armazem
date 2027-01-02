import { Rectangle, Texture, TextureSource, CanvasSource } from 'pixi.js';
import { ArtCache, artKey, type ArtKey } from './artKey';

/** Uma folha de desenho (canvas) que vira textura da placa de vídeo. */
export function canvasTexture(canvas: HTMLCanvasElement, resolution = 1): Texture {
  return new Texture({ source: new CanvasSource({ resource: canvas, resolution, scaleMode: 'linear', autoGenerateMipmaps: false }) });
}

export const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
};

/**
 * Texturas de uma cena. Cada tela tem a sua e a destrói ao sair: a placa de vídeo do celular não guarda o que ninguém vê.
 */
export class TextureBook {
  private cache = new ArtCache<Texture>(600, (t) => t.destroy(true));

  /** Desenha uma vez, em pontos lógicos; `res` é quantos pixels cada ponto ganha. */
  draw(key: ArtKey, w: number, h: number, res: number, paint: (ctx: CanvasRenderingContext2D) => void): Texture {
    return this.cache.get(artKey({ ...key, size: res, extra: `${key.extra ?? ''}:${w}x${h}` }), () => {
      const [c, ctx] = makeCanvas(w * res, h * res);
      ctx.scale(res, res);
      paint(ctx);
      return canvasTexture(c, res);
    });
  }

  /** Joga fora os desenhos de um tipo (`predio:`…) antes de pintá-los de novo. */
  forget(kind: string) { this.cache.forget((k) => k.startsWith(kind)); }

  destroy() { this.cache.clear(); }
}

/** Recorte de uma folha, em pixels da folha. */
export const sliceOf = (source: TextureSource, x: number, y: number, w: number, h: number) => new Texture({ source, frame: new Rectangle(x, y, w, h) });
