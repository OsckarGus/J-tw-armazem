import { BANNER_TODAY, DECOR, ISLAND_THEMES } from '../data/decor';
import type { BuildingId, DecorId, DecorKind, GameState, IslandStyle, IslandTheme, PlotId } from '../types';
import { canSpend, spend } from './inventory';
import { ALEMBICS, ANVIL, BUILDINGS, CAULDRON, DUMMIES, RIVER, RIVER_HALF, SECTORS, inRect, riverX, type Point, type Rect, type Sector } from './islandMap';
import { rankAtLeast } from './lobby';
import { BUILDING_INFO, buildingLevel } from './simulation';

/**
 * Lotes, enfeites e tema da Ilha (V9.0). As posições de hoje continuam em `islandMap.ts`; aqui elas viram lotes que
 * os prédios podem trocar entre si. Quem desenha ou anda pela Ilha lê tudo de `layoutOf`.
 */
export const defaultIslandStyle = (): IslandStyle => ({ theme: 'livre', plots: {}, decor: {}, banner: BANNER_TODAY });

/** Saves de antes da V9.0 não têm a chave até serem normalizados. */
export const styleOf = (state: Pick<GameState, 'islandStyle'>): IslandStyle => state.islandStyle;

// ---------------------------------------------------------------- lotes

export interface Plot {
  /** Prédio que nasceu neste lote. */
  home: BuildingId;
  size: 'grande' | 'medio';
  rect: Rect;
  sector: Sector;
}

const IDS = Object.keys(BUILDINGS) as BuildingId[];
const BIG: BuildingId[] = ['training', 'mansion', 'maze'];
export const plotSize = (b: BuildingId): Plot['size'] => (BIG.includes(b) ? 'grande' : 'medio');
/** Lotes p1 a p8, na ordem dos prédios de `islandMap.ts`. */
export const PLOTS = Object.fromEntries(
  IDS.map((b, i) => [`p${i + 1}`, { home: b, size: plotSize(b), rect: BUILDINGS[b].rect, sector: SECTORS[b] }]),
) as Record<PlotId, Plot>;
export const PLOT_IDS = Object.keys(PLOTS) as PlotId[];
export const homePlot = (b: BuildingId): PlotId => PLOT_IDS[IDS.indexOf(b)];

export const plotOf = (state: Pick<GameState, 'islandStyle'>, b: BuildingId): PlotId => styleOf(state).plots[b] ?? homePlot(b);
export const occupantOf = (state: Pick<GameState, 'islandStyle'>, p: PlotId): BuildingId => IDS.find((b) => plotOf(state, b) === p)!;

/** Um prédio no lugar: base, porta, postos e o setor murado em volta. */
export interface Site {
  plot: PlotId;
  rect: Rect;
  door: Point;
  slots: Point[];
  sector: Sector;
}

export interface IslandLayout {
  /** Muda quando algum prédio troca de lote. */
  key: string;
  sites: Record<BuildingId, Site>;
  anvil: Point;
  cauldron: Point;
  alembics: Point[];
  dummies: Point[];
  /** Canteiro da Biblioteca e horta da Cozinha, quando cabem no setor. */
  garden: Sector | null;
  farm: Sector | null;
}

const clampTo = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const inside = (p: Point, s: Sector, pad: number): Point => ({ x: clampTo(p.x, s.x0 + pad, s.x1 - pad), y: clampTo(p.y, s.y0 + pad, s.y1 - pad) });

/**
 * Base do prédio no lote: centrada na largura, com a frente (sul) na mesma linha, sempre dentro dos muros e sem subir
 * nem ir a oeste da célula de 20 px onde o lote começa (dali em diante pode ser praia).
 */
function rectIn(b: BuildingId, plot: Plot): Rect {
  const { w, h } = BUILDINGS[b].rect;
  const { rect: r, sector: s } = plot;
  return {
    x: Math.round(clampTo(r.x + (r.w - w) / 2, Math.max(s.x0 + 2, Math.floor(r.x / 20) * 20), s.x1 - 2 - w)), y: Math.round(clampTo(r.y + r.h - h, Math.max(s.y0 + 2, Math.floor(r.y / 20) * 20), s.y1 - 2 - h)), w, h,
  };
}

/** Chão livre do lote: dentro dos muros, fora da base e da água. */
function yardOf(rect: Rect, s: Sector, solid: Point[]): Point[] {
  const out: Point[] = [];
  for (let y = s.y0 + 4; y <= s.y1 - 3; y += 2) for (let x = s.x0 + 4; x <= s.x1 - 3; x += 2) {
    if (inRect(rect, x, y, 3) || solid.some((p) => Math.hypot(p.x - x, p.y - y) < 6)) continue;
    if (y > RIVER[0].y - 4 && Math.abs(x - riverX(y)) < RIVER_HALF + 4) continue;
    out.push({ x, y });
  }
  return out;
}

const nearest = (p: Point, list: Point[]) => list.reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a), list[0] ?? p);

const cache = new Map<string, IslandLayout>();

function build(key: string, plotFor: (b: BuildingId) => PlotId): IslandLayout {
  const sites = {} as Record<BuildingId, Site>;
  const loose = { anvil: ANVIL, cauldron: CAULDRON, alembics: ALEMBICS, dummies: DUMMIES };
  for (const b of IDS) {
    const id = plotFor(b);
    const plot = PLOTS[id];
    const { rect: from, door, slots } = BUILDINGS[b];
    if (plot.home === b) {
      sites[b] = { plot: id, rect: from, door, slots, sector: plot.sector };
      continue;
    }
    const rect = rectIn(b, plot);
    const sector: Sector = { ...plot.sector, kind: SECTORS[b].kind };
    const shift = (p: Point): Point => ({ x: p.x - from.x + rect.x, y: p.y - from.y + rect.y });
    const beside = (p: Point) => inside(shift(p), sector, 6);
    if (b === 'forge') loose.anvil = beside(ANVIL);
    if (b === 'kitchen') loose.cauldron = beside(CAULDRON);
    if (b === 'alchemy') loose.alembics = ALEMBICS.map(beside);
    if (b === 'training') loose.dummies = DUMMIES.map(shift);
    const solid = b === 'forge' ? [loose.anvil] : b === 'kitchen' ? [loose.cauldron] : b === 'alchemy' ? loose.alembics : [];
    let yard = yardOf(rect, sector, solid);
    const way = nearest(inside(shift(door), sector, 4), yard);
    // no Campo de Treino os postos ficam sobre o piso; nos outros, cada um acha o chão livre mais perto
    const posts = b === 'training' ? slots.map(shift) : slots.map((p) => {
      const q = nearest(shift(p), yard);
      yard = yard.filter((o) => Math.hypot(o.x - q.x, o.y - q.y) >= 7);
      return q;
    });
    sites[b] = { plot: id, rect, door: way, slots: posts, sector };
  }
  const lib = sites.library;
  const kit = sites.kitchen;
  return {
    key, sites, ...loose,
    garden: lib.rect.x + lib.rect.w + 2 < lib.sector.x1 - 9 ? lib.sector : null,
    farm: kit.sector.x0 + 17 < kit.rect.x ? kit.sector : null,
  };
}

/** Onde tudo está agora (pronto em cache por arranjo de lotes). */
export function layoutOf(state: Pick<GameState, 'islandStyle'>): IslandLayout {
  const key = IDS.map((b) => plotOf(state, b)).join('');
  let l = cache.get(key);
  if (!l) cache.set(key, (l = build(key, (b) => plotOf(state, b))));
  return l;
}

export const buildingRect = (state: Pick<GameState, 'islandStyle'>, b: BuildingId): Rect => layoutOf(state).sites[b].rect;
export const buildingDoor = (state: Pick<GameState, 'islandStyle'>, b: BuildingId): Point => layoutOf(state).sites[b].door;
/** Arranjo de sempre, sem nenhuma troca. */
export const HOME_LAYOUT = layoutOf({ islandStyle: defaultIslandStyle() });

// ---------------------------------------------------------------- trocas

export const swapCost = (state: GameState, a: BuildingId, b: BuildingId) => Math.round((200 * (buildingLevel(state, a) + buildingLevel(state, b))) / 2);

export function swapError(state: GameState, a: BuildingId, plot: PlotId): string | null {
  if (!PLOTS[plot]) return 'Este lote não existe.';
  const b = occupantOf(state, plot);
  if (a === b) return 'O prédio já está neste lote.';
  if (plotSize(a) !== PLOTS[plot].size) return 'Só cabe em lote do mesmo tamanho.';
  const busy = [a, b].find((x) => state.heroes.some((h) => h.alive && h.task?.building === x));
  if (busy) return `Há gente trabalhando: ${BUILDING_INFO[busy].name}.`;
  return canSpend(state, { gold: swapCost(state, a, b) }) ? null : 'Falta Ouro.';
}

function swapPlots(state: GameState, a: BuildingId, plot: PlotId): GameState {
  const b = occupantOf(state, plot);
  const plots = { ...styleOf(state).plots, [a]: plot, [b]: plotOf(state, a) };
  // quem voltou para casa não precisa de registro
  for (const x of [a, b]) if (plots[x] === homePlot(x)) delete plots[x];
  return withStyle(spend(state, { gold: swapCost(state, a, b) })!, { plots });
}

// ---------------------------------------------------------------- enfeites

/** Pontos livres da Ilha para enfeitar: longe de prédio, muro, rio, ponte, praça, Portal, cais, árvore e caminho. */
export const DECOR_SPOTS: Record<string, Point> = Object.fromEntries(
  ([[301, 60], [67, 234], [268, 258], [400, 225], [178, 108], [70, 126], [316, 168], [157, 207], [247, 138], [211, 183], [343, 228], [148, 153],
    [268, 183], [115, 243], [298, 219], [232, 96], [205, 138], [256, 222], [232, 252], [334, 66], [298, 141], [94, 219], [67, 156], [298, 255]] as const)
    .map(([x, y], i) => [`d${i + 1}`, { x, y }]),
);

/** Estátuas guardam de quem são: `estatua:<id>`. */
export const decorKind = (id: DecorId): DecorKind => id.split(':')[0] as DecorKind;
export const statueOf = (id: DecorId): string | null => (id.startsWith('estatua:') ? id.slice(8) : null);

/** Quem pode virar estátua: heróis vivos da Ilha e os do Memorial. É só pedra: ninguém volta. */
export const statueModels = (state: GameState) => [
  ...state.heroes.filter((h) => h.alive).map((h) => ({ id: h.id, name: h.name, dead: false })),
  ...state.memorial.map((m) => ({ id: m.heroId, name: m.name, dead: true })),
];

export const sellPrice = (id: DecorId) => Math.floor(DECOR[decorKind(id)].gold / 2);

export function decorError(state: GameState, spot: string, id: DecorId): string | null {
  const def = DECOR[decorKind(id)];
  if (!DECOR_SPOTS[spot] || !def) return 'Este ponto não aceita enfeite.';
  if (styleOf(state).decor[spot]) return 'Venda o enfeite que está aqui antes.';
  if (def.rank && !rankAtLeast(state.lobby.rank, def.rank)) return `Libera na Patente ${def.rank}.`;
  if (decorKind(id) === 'estatua' && !statueModels(state).some((m) => m.id === statueOf(id))) return 'Escolha de quem é a estátua.';
  return canSpend(state, { gold: def.gold }) ? null : 'Falta Ouro.';
}

// ---------------------------------------------------------------- edição

/** Um passo do modo Personalizar Ilha. */
export type StyleStep =
  | { kind: 'theme'; theme: IslandTheme }
  | { kind: 'banner'; color: string }
  | { kind: 'swap'; building: BuildingId; plot: PlotId }
  | { kind: 'decor'; spot: string; id: DecorId }
  | { kind: 'sell'; spot: string };

const withStyle = (state: GameState, patch: Partial<IslandStyle>): GameState => ({ ...state, islandStyle: { ...styleOf(state), ...patch } });

export function styleError(state: GameState, step: StyleStep): string | null {
  switch (step.kind) {
    case 'theme': return ISLAND_THEMES[step.theme] ? null : 'Tema desconhecido.';
    case 'banner': return /^#[0-9a-f]{6}$/i.test(step.color) ? null : 'Cor inválida.';
    case 'swap': return swapError(state, step.building, step.plot);
    case 'decor': return decorError(state, step.spot, step.id);
    case 'sell': return styleOf(state).decor[step.spot] ? null : 'Não há enfeite aqui.';
  }
}

/** Aplica um passo; recusado, o estado volta igual. */
export function applyStyle(state: GameState, step: StyleStep): GameState {
  if (styleError(state, step)) return state;
  const { decor } = styleOf(state);
  switch (step.kind) {
    case 'theme': return withStyle(state, { theme: step.theme });
    case 'banner': return withStyle(state, { banner: step.color });
    case 'swap': return swapPlots(state, step.building, step.plot);
    case 'decor': return withStyle(spend(state, { gold: DECOR[decorKind(step.id)].gold })!, { decor: { ...decor, [step.spot]: step.id } });
    case 'sell': {
      const { [step.spot]: sold, ...rest } = decor;
      return withStyle({ ...state, currency: { ...state.currency, gold: state.currency.gold + sellPrice(sold) } }, { decor: rest });
    }
  }
}

/** Confirma a edição inteira: ou todos os passos valem, ou nada muda. */
export function confirmStyle(state: GameState, steps: StyleStep[]): GameState {
  let s = state;
  for (const step of steps) {
    if (styleError(s, step)) return state;
    s = applyStyle(s, step);
  }
  return s;
}

/** Estilo de um save: chaves que faltam ganham o padrão e um arranjo impossível volta ao de sempre. */
export function normalizeStyle(raw: Partial<IslandStyle> | undefined): IslandStyle {
  const base = defaultIslandStyle();
  const style: IslandStyle = { ...base, ...raw, plots: { ...raw?.plots }, decor: { ...raw?.decor } };
  if (!ISLAND_THEMES[style.theme]) style.theme = base.theme;
  const used = IDS.map((b) => style.plots[b] ?? homePlot(b));
  if (new Set(used).size !== IDS.length || IDS.some((b, i) => PLOTS[used[i]]?.size !== plotSize(b))) style.plots = {};
  for (const [spot, id] of Object.entries(style.decor)) if (!DECOR_SPOTS[spot] || !DECOR[decorKind(id)]) delete style.decor[spot];
  return style;
}
