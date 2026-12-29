declare const __APP_VERSION__: string;
declare const __BUILD_DATE__: string;

/** Versão do jogo (vem do package.json no build). */
export const APP_VERSION = __APP_VERSION__;

/** Data e hora em que esta versão foi publicada, no fuso do jogador. */
export const BUILD_LABEL = new Date(__BUILD_DATE__).toLocaleString('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
