/** Ícones pixel art 8×8, usados pela interface (SVG) e pelos canvas. Não dependem de fontes do sistema. */
export const ICONS = {
  gold: ['..XXXX..', '.XYYYYX.', 'XYYXXYYX', 'XYXYYYYX', 'XYXYYYYX', 'XYYXXYYX', '.XYYYYX.', '..XXXX..'],
  gem: ['..XXXX..', '.XYYXXX.', 'XYYXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...', '........'],
  tome: ['XXXXXXX.', 'XYYYYYXX', 'XYXXXYXX', 'XYYYYYXX', 'XYXXYYXX', 'XYYYYYXX', 'XXXXXXXX', '.XXXXXXX'],
  herb: ['....XX..', '...XYX..', '.XXXX...', 'XYX.X...', '.X..X.XX', '....XXYX', '....X.X.', '...XXX..'],
  star: ['...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '.XXXXXX.', '.XX..XX.', 'XX....XX'],
  check: ['........', '.......X', '......XX', 'X....XX.', 'XX..XX..', '.XXXX...', '..XX....', '........'],
  play: ['.X......', '.XX.....', '.XXX....', '.XXXX...', '.XXXX...', '.XXX....', '.XX.....', '.X......'],
  pause: ['........', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '........'],
  clock: ['..XXXX..', '.X....X.', 'X...X..X', 'X...X..X', 'X...XX.X', 'X......X', '.X....X.', '..XXXX..'],
  terminal: ['XXXXXXXX', 'X......X', 'X.X....X', 'X..X...X', 'X.X.XX.X', 'X......X', 'XXXXXXXX', '........'],
  target: ['..XXXX..', '.X....X.', 'X..XX..X', 'X.X..X.X', 'X.X..X.X', 'X..XX..X', '.X....X.', '..XXXX..'],
  crystal: ['...XX...', '..XYYX..', '.XYXXXX.', 'XYXXXXXX', '.XXXXXX.', '..XXXX..', '.XXXXXX.', 'XXXXXXXX'],
  person: ['..XXXX..', '..XXXX..', '..XXXX..', '...XX...', '.XXXXXX.', 'X.XXXX.X', '..X..X..', '.XX..XX.'],
  tree: ['..XXXX..', '.XXXXXX.', 'XXXYXXXX', 'XXXXXXXX', '.XXXXXX.', '...YY...', '...YY...', '..YYYY..'],
  tower: ['X.X..X.X', 'XXXXXXXX', '.XXXXXX.', '.XX..XX.', '.XXXXXX.', '.XXYYXX.', '.XXYYXX.', 'XXXXXXXX'],
  scroll: ['.XXXXXX.', 'XYYYYYYX', '.XYXXYX.', '.XYYYYX.', '.XYXXYX.', '.XYYYYX.', 'XYYYYYYX', '.XXXXXX.'],
  heart: ['........', '.XX..XX.', 'XYXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'],
  bolt: ['....XXX.', '...XXX..', '..XXX...', '.XXXXXX.', '...XXX..', '..XXX...', '.XX.....', 'X.......'],
  pick: ['.XXXXX..', 'X.....X.', '...Y...X', '...Y....', '...Y....', '...Y....', '...Y....', '...Y....'],
  hammer: ['XXXXX...', 'XXXXXY..', 'XXXXX.Y.', '.......Y', '........', '........', '........', '........'],
  flask: ['..XXXX..', '...XX...', '...XX...', '..XYYX..', '.XYYYYX.', 'XYYYYYYX', 'XYYYYYYX', '.XXXXXX.'],
  grave: ['..XXXX..', '.XXXXXX.', '.XXYXXX.', '.XYYYXX.', '.XXYXXX.', '.XXXXXX.', '.XXXXXX.', 'XXXXXXXX'],
  disk: ['XXXXXXX.', 'XYYYYXXX', 'XYYYYXXX', 'XXXXXXXX', 'XX....XX', 'XX....XX', 'XX....XX', 'XXXXXXXX'],
  sword: ['......XX', '.....XYX', '....XYX.', '...XYX..', 'X.XYX...', '.XXX....', '.XX.....', 'X..X....'],
  bow: ['..XX....', '.X..Y...', 'X....Y..', 'X....Y..', 'X....Y..', 'X....Y..', '.X..Y...', '..XX....'],
  staff: ['..YYY...', '.YXXXY..', '..YYY...', '...X....', '...X....', '...X....', '...X....', '...X....'],
  shield: ['XXXXXXXX', 'XYYYYYYX', 'XYYXXYYX', 'XYXXXXYX', 'XYYXXYYX', '.XYYYYX.', '..XYYX..', '...XX...'],
  hand: ['..X.X...', '..X.X.X.', '..X.X.X.', 'X.XXXXX.', 'XXXXXXX.', '.XXXXXX.', '..XXXX..', '..YYYY..'],
  rain: ['..XXX...', '.XXXXXX.', 'XXXXXXXX', '.XXXXXX.', '........', '.Y..Y..Y', 'Y..Y..Y.', '........'],
  sun: ['X..XX..X', '.X....X.', '..XXXX..', 'X.XYYX.X', 'X.XYYX.X', '..XXXX..', '.X....X.', 'X..XX..X'],
  moon: ['..XXX...', '.XXX....', 'XXX.....', 'XXX.....', 'XXX....X', 'XXXX..XX', '.XXXXXX.', '..XXXX..'],
  wind: ['...XX...', '..X..X..', '.....X..', 'XXXXX...', '........', 'XXXXXX..', '......X.', '....XX..'],
  fog: ['.XXXXX..', '........', 'XXXXXXX.', '........', '..XXXXXX', '........', 'XXXXX...', '........'],
  skull: ['.XXXXXX.', 'XXXXXXXX', 'XYYXXYYX', 'XYYXXYYX', 'XXXXXXXX', '.XXYYXX.', '.XXXXXX.', '.X.XX.X.'],
  boot: ['..XXX...', '..XXX...', '..XXX...', '..XXX...', '..XXXX..', '.XXXXXXX', '.XXXXXXX', '.YYYYYYY'],
  fire: ['...X....', '...XX...', '..XXX.X.', '.XXXXXX.', '.XXYYXX.', 'XXYYYYXX', '.XYYYYX.', '..XXXX..'],
  chest: ['........', '.XXXXXX.', 'XXXXXXXX', 'YYYYYYYY', 'XXXYYXXX', 'XXXYYXXX', 'XXXXXXXX', '........'],
  crate: ['XXXXXXXX', 'XXXYYXXX', 'XXXYYXXX', 'XYYYYYYX', 'XYYYYYYX', 'XXXYYXXX', 'XXXYYXXX', 'XXXXXXXX'],
  stone: ['...XX...', '..XYYX..', '.XYYYYX.', 'XYYXXYYX', 'XYYXXYYX', '.XYYYYX.', '..XYYX..', '...XX...'],
  book: ['XXXXXXX.', 'XYYYYYXX', 'XYYXYYXX', 'XYXXXYXX', 'XYYXYYXX', 'XYYYYYXX', 'XXXXXXXX', '.XXXXXXX'],
  potion: ['..YYYY..', '...XX...', '...XX...', '..X..X..', '.X....X.', 'X.XXXX.X', 'XXXXYXXX', '.XXXXXX.'],
  ration: ['........', '..XXXX..', '.XXXXXX.', 'XXYXXYXX', 'XXXYXXYX', '.XXXXXX.', '..YYYY..', '........'],
  scroll2: ['XXXXXXX.', 'XYYYYXXX', '.XYYYX.X', '.XYXYXX.', '.XYYYX..', '.XYXYX..', 'XXYYYXX.', 'XXXXXXX.'],
  ore: ['........', '...XXX..', '..XYXXX.', '.XYYXXXX', '.XXXXYXX', 'XXYXXXXX', 'XXXXXYXX', '.XXXXXX.'],
  bag: ['..XXXX..', '..X..X..', '.XXXXXX.', 'XXXXXXXX', 'XXYYYYXX', 'XXYXXYXX', 'XXXXXXXX', '.XXXXXX.'],
  dagger: ['.......X', '......XX', '.....XX.', '....XX..', '.X.XX...', '..XX....', '.X.X....', 'X.......'],
  rook: ['X.XXXX.X', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '..XXXX..', '.XXXXXX.', 'XXXXXXXX'],
  lock: ['..XXXX..', '.X....X.', '.X....X.', 'XXXXXXXX', 'XXXYYXXX', 'XXXYYXXX', 'XXXXXXXX', '........'],
  cross: ['...XX...', '...XX...', '.XXXXXX.', '.XXXXXX.', '...XX...', '...XX...', '...XX...', '...XX...'],
  back: ['..X.....', '.XX.....', 'XXXXXX..', '.XX...X.', '..X...X.', '......X.', '...XXX..', '........'],
  next: ['........', 'X...X...', 'XX..XX..', 'XXX.XXX.', 'XX..XX..', 'X...X...', '........', '........'],
  arrow: ['........', '....X...', '....XX..', 'XXXXXXX.', '....XX..', '....X...', '........', '........'],
  reset: ['..XXX.X.', '.X...XX.', 'X...XXX.', 'X.......', 'X......X', '.X....X.', '..XXXX..', '........'],
  down: ['...XX...', '...XX...', '.XXXXXX.', '..XXXX..', '...XX...', '........', 'XXXXXXXX', '........'],
  up: ['...XX...', '..XXXX..', '.XXXXXX.', '...XX...', '...XX...', '........', 'XXXXXXXX', '........'],
  diamond: ['........', '...XX...', '..XXXX..', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '...XX...', '........'],
  spark: ['...X....', '...X....', '..XXX...', 'XXXXXXX.', '..XXX...', '...X....', '...X....', '........'],
  crown: ['........', 'X..XX..X', 'XX.XX.XX', 'XXXXXXXX', 'XXXXXXXX', 'XYXYYXYX', 'XXXXXXXX', '........'],
  umbrella: ['...X....', '.XXXXX..', 'XXXXXXX.', 'X..X..X.', '...X....', '...X....', '.X.X....', '..X.....'],
  box: ['XXXXXXXX', 'X......X', 'X......X', 'X......X', 'X......X', 'X......X', 'X......X', 'XXXXXXXX'],
  boxOn: ['XXXXXXXX', 'X......X', 'X.....XX', 'XX...XXX', 'XXX.XX.X', 'X.XXX..X', 'X..X...X', 'XXXXXXXX'],
  swords: ['X......X', 'XX....XX', '.XX..XX.', '..XXXX..', '...XX...', '.XXXXXX.', '.XX..XX.', 'X......X'],
  flag: ['XXXXXX..', 'XXXXXXX.', 'XXXXXX..', 'X.......', 'X.......', 'X.......', 'X.......', 'XX......'],
  eye: ['........', '..XXXX..', '.X....X.', 'X..YY..X', 'X..YY..X', '.X....X.', '..XXXX..', '........'],
  trap: ['X......X', 'XX....XX', 'X.X..X.X', 'XX.XX.XX', '.XX..XX.', '..XXXX..', 'XXXXXXXX', '........'],
  soul: ['...XX...', '..X..X..', '.X.XX.X.', 'X.XXXX.X', 'X.XXXX.X', '.X.XX.X.', '..X..X..', '...XX...'],
  door: ['.XXXXXX.', '.X....X.', '.X....X.', '.X....X.', '.X..Y.X.', '.X....X.', '.X....X.', 'XXXXXXXX'],
} as const;

export type IconName = keyof typeof ICONS;

/** Símbolos que aparecem em textos gravados (registro do Jarvis, linha do tempo) e o ícone de cada um. */
export const SYMBOL_ICON: Record<string, IconName> = { '★': 'star', '→': 'arrow' };

/** Desenha um ícone no canvas, com o canto em (x, y) e `size` px por quadradinho. */
export function drawIcon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, color: string, size = 1) {
  ctx.fillStyle = color;
  ICONS[name].forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch !== '.') ctx.fillRect(x + i * size, y + j * size, size, size);
  }));
}
