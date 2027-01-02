import { Application, Container } from 'pixi.js';
import { ART_QUALITY, type ArtLevel, type ArtQuality } from './quality';
import { TextureBook } from './textures';

export interface Stage {
  app: Application;
  /** Raiz da cena. */
  root: Container;
  quality: ArtQuality;
  textures: TextureBook;
  /** Movimento reduzido pedido pelo aparelho. */
  calm: boolean;
  width: number;
  height: number;
}

/** Uma cena: nasce com o palco pronto, recebe o tempo de cada quadro e avisa quando a tela muda de tamanho. */
export interface Scene {
  update(dt: number): void;
  resize?(w: number, h: number): void;
  destroy?(): void;
}

/**
 * Abre o Pixi dentro de `host` e roda a cena até `close()`. Uma aplicação por tela: ao sair, canvas, texturas e
 * contexto vão embora juntos. Falha de WebGL volta como erro para a tela mostrar um aviso.
 */
export async function openStage(host: HTMLElement, level: ArtLevel, build: (s: Stage) => Scene, background = 0x07090f): Promise<{ close(): void; scene: Scene; stage: Stage }> {
  const quality = ART_QUALITY[level];
  const app = new Application();
  const size = () => ({ width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight) });
  const first = size();
  await app.init({
    ...first, background, preference: 'webgl', autoDensity: true, antialias: quality.antialias,
    resolution: quality.resolution, powerPreference: 'high-performance', sharedTicker: false, autoStart: false,
  });
  app.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  app.canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(app.canvas);
  const stage: Stage = { app, root: app.stage, quality, textures: new TextureBook(), calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...first };
  const scene = build(stage);
  scene.resize?.(stage.width, stage.height);
  const seen = new ResizeObserver(() => {
    const { width, height } = size();
    if (width === stage.width && height === stage.height) return;
    app.renderer.resize(width, height);
    Object.assign(stage, { width, height });
    scene.resize?.(width, height);
  });
  seen.observe(host);
  // voltar de outra aba não pode dar um salto no tempo
  app.ticker.add((tk) => scene.update(Math.min(0.05, tk.deltaMS / 1000)));
  app.start();
  return {
    scene, stage,
    close() {
      seen.disconnect();
      app.stop();
      scene.destroy?.();
      stage.textures.destroy();
      app.destroy({ removeView: true }, { children: true });
    },
  };
}
