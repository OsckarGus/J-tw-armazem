/** Ícones pixel art 8x8 em SVG (não dependem de fontes do sistema). */
const ICONS = {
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
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  /** Cor do detalhe (Y). Padrão: cor principal clareada. */
  detail?: string;
  className?: string;
}

export function Icon({ name, size = 14, color = 'currentColor', detail, className = '' }: Props) {
  const rows = ICONS[name];
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch === '.') return;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={ch === 'Y' ? (detail ?? 'rgba(255,255,255,0.55)') : color} />);
    }),
  );
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" className={`inline-block shrink-0 ${className}`} aria-hidden>
      {rects}
    </svg>
  );
}

export const CLASS_ICON: Record<string, IconName> = {
  guerreiro: 'sword', arqueiro: 'bow', mago: 'staff', escudeiro: 'shield', assassino: 'dagger',
};
