/**
 * Até a V9.0 o lugar dos heróis se chamava Ilha. Registros gravados em saves antigos, o diário das Operações (idêntico
 * desde a V5.0, por teste) e três falas fixas ainda dizem assim: a tela troca o nome na hora de mostrar.
 */
const SWAPS: [RegExp, string][] = [
  [/\b([ao]) ilha inteira\b/gi, 'o Lobby inteiro'], [/\btoda a ilha\b/gi, 'todo o Lobby'], [/\bà ilha\b/gi, 'ao Lobby'], [/\bpela ilha\b/gi, 'pelo Lobby'],
  [/\b(d|n)a ilha\b/g, '$1o Lobby'], [/\b(d|n)a Ilha\b/g, '$1o Lobby'], [/\bN[ao] ilha\b/gi, 'No Lobby'], [/\bEsta aqui é a sua ilha\b/gi, 'Este aqui é o seu Lobby'],
  [/\ba sua ilha\b/gi, 'o seu Lobby'], [/\bsua ilha\b/gi, 'seu Lobby'], [/\bnossa ilha\b/gi, 'nosso Lobby'], [/\bA ilha\b/gi, 'o Lobby'], [/\bilha\b/gi, 'Lobby'],
];
export function lobbyText(text: string): string {
  if (!/\bilha\b/i.test(text)) return text;
  const out = SWAPS.reduce((t, [a, b]) => t.replace(a, b), text);
  return /^[A-ZÀ-Ú]/.test(text) ? out[0].toUpperCase() + out.slice(1) : out;
}
