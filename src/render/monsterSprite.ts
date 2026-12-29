import type { BossKind, MonsterKind } from '../data/monsters';
import { mix, shade } from './palette';
import { outline, paint, type Grid } from './pixel';

const T: Record<MonsterKind | BossKind, string[]> = {
  slime: [
    '', '', '', '',
    '.....MM.....',
    '....MMMM....',
    '...MYMMYM...',
    '..MMkMMkMM..',
    '..MMMMMMMM..',
    '..MlMMMMMM..',
    '...mmmmmm...',
  ],
  bat: [
    '', '',
    '.M........M.',
    '.MM......MM.',
    '.MMM.MM.MMM.',
    '..MMMMMMMM..',
    '...MYMMYM...',
    '....MWWM....',
    '.....mm.....',
  ],
  goblin: [
    '',
    '....MMMM....',
    '..MMYMMYMM..',
    '.M.MMMMMM.M.',
    '....MkkM....',
    '....LLLL..K.',
    '...MLLLLMK..',
    '....LLLL.K..',
    '....mm.mm...',
    '....mm.mm...',
  ],
  skeleton: [
    '....WWWW....',
    '...WWWWWW...',
    '...WkWWkW...',
    '...WWWWWW...',
    '....WkkW....',
    '.....WW...K.',
    '...WWWWWW.K.',
    '.....WW...K.',
    '....W..W....',
    '....W..W....',
    '...WW..WW...',
  ],
  spider: [
    '', '', '',
    '...M....M...',
    '..M.MMMM.M..',
    '.M.MMMMMM.M.',
    '..MMYMMYMM..',
    '.M.MMMMMM.M.',
    '..M.mmmm.M..',
    '...M....M...',
  ],
  ghost: [
    '....MMMM....',
    '...MMMMMM...',
    '..MMMMMMMM..',
    '..MkkMMkkM..',
    '..MMMMMMMM..',
    '..MMMkkMMM..',
    '..MMMMMMMM..',
    '..lMMMMMMl..',
    '..MM.MM.MM..',
    '..M...M..M..',
  ],
  rei_slime: [
    '',
    '.....G.G.G......',
    '.....GGGGG......',
    '....MMMMMMM.....',
    '...MMMMMMMMM....',
    '..MMWWMMMWWMM...',
    '..MMWkMMMWkMM...',
    '.MMMMMMMMMMMMM..',
    '.MMlMMkkkMMMMM..',
    '.MMMMMMMMMMMlM..',
    '.MlMMMMMMMMMMM..',
    '..mmmmmmmmmmm...',
  ],
  ogro: [
    '.....MMMMM......',
    '....MMMMMMM.....',
    '....MYMMMYM.....',
    '....MMWMWMM..KK.',
    '.....MMMMM..KKK.',
    '..MMLLLLLLLMMK..',
    '.MMMLLLLLLLMMK..',
    '.MM.LLLLLLL.MM..',
    '.MM.LGGGGGL.....',
    '....LLLLLLL.....',
    '....mmm.mmm.....',
    '....mmm.mmm.....',
    '...mmmm.mmmm....',
  ],
  lich: [
    '.....GGGGG......',
    '.....G.G.G......',
    '.....WWWWW...A..',
    '....WkWWWkW.AAA.',
    '....WWWkWWW..K..',
    '.....WkkkW...K..',
    '...MMMMMMMMM.K..',
    '..MMMMAAMMMMMK..',
    '..MWMMMMMMMWMK..',
    '...MMMMMMMMM.K..',
    '...MMMMMMMMM.K..',
    '..MMMMMMMMMMM...',
    '..mMmMmMmMmMm...',
  ],
  cavaleiro: [
    '.....mmmmm......',
    '....mMMMMMm.....',
    '....mYmmmYm.....',
    '....mMMMMMm..W..',
    '.....mmmmm...W..',
    '..AAMMMMMMMAAW..',
    '..mMMMMlMMMMmW..',
    '..mM.MMMMM.MGGG.',
    '..mM.MlllM..K...',
    '.....MMMMM......',
    '.....mm.mm......',
    '.....mm.mm......',
    '....mmm.mmm.....',
  ],
  dragao: [
    'M...........M...',
    'MM.........MM...',
    'MMM..MMMM.MMM...',
    '.MMMMMMMMMMM....',
    '..MMMYMMYMMM....',
    '..MMMMMMMMMMM...',
    '...MWMWMWMMMMM..',
    '....MMMMMMMlMMM.',
    '...MMlllllMMMMMM',
    '...MMlllllMM..MM',
    '...MM.MMM.MM...M',
    '...mm.....mm....',
  ],
  sentinela: [
    '.....mmmmmm.....',
    '....mMMMMMMm....',
    '....mMRMMRMm....',
    '....mMMMMMMm....',
    '.....mmmmmm.....',
    '..mmKMMMMMMKmm..',
    '.mMMmMMllMMmMMm.',
    '.mMm.MMMMMM.mMm.',
    '.mMm.MKMMKM.mMm.',
    '.KKK.MMMMMM.KKK.',
    '.....mMmmMm.....',
    '.....mM..Mm.....',
    '....mmM..Mmm....',
  ],
  capataz: [
    '.......C........',
    '......CCC.......',
    '....LLLLLLL.....',
    '....MYMMMYM..CC.',
    '....MMMkkMM.CCC.',
    '.....MMMMM..CK..',
    '..CCLLLLLLLMMK..',
    '.CCMLLCLLLLMMK..',
    '.CC.LLLLCLL.....',
    '....LLLLLLL.....',
    '....mmm.mmm.....',
    '....mmm.mmm.....',
    '...CCmm.mmCC....',
  ],
  vane: [
    '.....GGGGG......',
    '....GmmmmmG.....',
    '....mYmmmYm..W..',
    '....mMMMMMm..W..',
    '.RR..mmmmm...W..',
    'RRRAAMMMMMMAAW..',
    'RRmMMMMGMMMMmW..',
    'RRmM.MMMMM.MGGG.',
    '.RmM.MlllM..K...',
    '.R...MMMMM......',
    '.....mm.mm......',
    '.....mm.mm......',
    '....mmm.mmm.....',
  ],
  arcebispo: [
    '......GGG.......',
    '.....GWWWG......',
    '.....WWWWW...G..',
    '....WkWWWkW.GAG.',
    '....WWWWWWW..K..',
    '.....WkkkW...K..',
    '...MMMMGMMMM.K..',
    '..MMMMMGMMMMMK..',
    '..MWMGGGGGMWMK..',
    '...MMMMGMMMM.K..',
    '...MMMMGMMMM.K..',
    '..MMMMMMMMMMM...',
    '..lMlMlMlMlMl...',
  ],
  soberano: [
    '....G.....G.....',
    '....GG...GG.....',
    '.....CCCCCC.....',
    '....CkCCCkCC....',
    '....CCCCCCCC....',
    '.RR.CCCkkCCC....',
    'RRRMMMMMMMMMMGG.',
    'RRMMMMGGGMMMMG..',
    'RRMM.MMMMMM.MG..',
    'RRM..MMGMMM..G..',
    '.R...MMMMMM.....',
    '.....mm..mm.....',
    '....mmm..mmm....',
  ],
};

const BASE: Record<MonsterKind | BossKind, string> = {
  slime: '#4ade80', bat: '#7c3aed', goblin: '#65a30d', skeleton: '#e7e5e4', spider: '#52525b', ghost: '#a5b4fc',
  rei_slime: '#22d3ee', ogro: '#6b8e23', lich: '#6d28d9', cavaleiro: '#374151', dragao: '#dc2626',
  sentinela: '#8b6b4a', capataz: '#7c8794', vane: '#4b5563', arcebispo: '#52525b', soberano: '#3f3f5a',
};

/** Tom aplicado aos monstros comuns de cada capítulo (Porto, Minas, Muralha, Catedral, Trono). */
const TIER_TINT = ['#000000', '#67e8f9', '#f97316', '#38bdf8', '#a855f7'];
const BOSS_KINDS = new Set(['sentinela', 'capataz', 'vane', 'arcebispo', 'soberano']);

const cache = new Map<string, HTMLCanvasElement>();

export function monsterSprite(kind: MonsterKind | BossKind, tier: number, flash = false): HTMLCanvasElement {
  const key = `${kind}|${tier}|${flash ? 1 : 0}`;
  let c = cache.get(key);
  if (c) return c;
  const rows = T[kind];
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  // Alinha todos os monstros pela base do canvas (13 px comuns, 15 px chefes).
  const h = Math.max(rows.length + 2, w > 14 ? 15 : 13);
  const g: Grid = Array.from({ length: h }, () => Array(w).fill('.'));
  const offY = h - 1 - rows.length;
  rows.forEach((r, y) => r.split('').forEach((ch, x) => ch !== '.' && (g[offY + y][x + 1] = ch)));
  let main = BASE[kind];
  if (tier > 0 && !BOSS_KINDS.has(kind)) main = mix(main, TIER_TINT[tier % TIER_TINT.length], 0.35);
  const colors: Record<string, string> = {
    M: main, m: shade(main, -0.4), l: shade(main, 0.35), Y: '#fde047', k: '#111827', W: kind === 'skeleton' || kind === 'lich' ? '#f5f5f4' : '#ffffff',
    G: '#fbbf24', K: '#8b5a2b', L: '#78350f', A: '#c084fc', O: '#0b0b12', C: '#a5f3fc', R: '#b91c1c',
  };
  if (kind === 'skeleton') colors.W = mix('#e7e5e4', TIER_TINT[tier % TIER_TINT.length], tier ? 0.2 : 0);
  if (flash) for (const k of Object.keys(colors)) if (k !== 'O') colors[k] = '#ffffff';
  c = paint(outline(g), colors);
  cache.set(key, c);
  return c;
}
