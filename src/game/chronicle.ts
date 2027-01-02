import { classFor, classOf, sexOf } from './sex';
import type { ChronicleEvent, GameState } from '../types';
import { MASTER_TITLES } from '../data/titles';
import { ALL_CONNECTIONS, ALL_LORE, LORE_MAX_FLOOR, chapterOf } from './towerLore';

export interface ChronicleChapter {
  id: 'fundacao' | 'herois' | 'andares' | 'caidos' | 'julgamentos' | 'casa' | 'infinita';
  title: string;
  lines: string[];
}

const day = (at: number) => new Date(at).toLocaleDateString('pt-BR');
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`);
const stars = (n: number) => `${n} ${n > 1 ? 'estrelas' : 'estrela'}`;

/** Guarda nas Crônicas o que não fica escrito em outro lugar do save. */
export const addChronicle = (state: GameState, kind: ChronicleEvent['kind'], text: string, at: number): GameState =>
  ({ ...state, chronicle: [...state.chronicle, { at, kind, text }] });

/** O livro dos sobreviventes, escrito a partir do save. Pura: mesmo save, mesmo livro. */
export function chronicle(state: GameState): ChronicleChapter[] {
  const events = (...kinds: ChronicleEvent['kind'][]) => state.chronicle.filter((e) => kinds.includes(e.kind)).map((e) => `Em ${day(e.at)}, ${e.text}`);
  const titles = (state.master.titles?.unlocked ?? []).map((id) => MASTER_TITLES[id]?.name).filter(Boolean);
  const first = [...state.heroes].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)).slice(0, 3);
  const bosses = ALL_LORE.filter((l) => l.reveal && state.codex.entries[l.floor]);
  const solved = ALL_CONNECTIONS.filter((c) => state.codex.entries[c.unlockAt]).length;

  const book: ChronicleChapter[] = [
    {
      id: 'fundacao', title: 'Fundação',
      lines: [
        `Em ${day(state.createdAt)}, o sétimo Lobby acendeu sua fogueira, e um Mestre de fora respondeu ao chamado.`,
        ...(titles.length ? [`Com o tempo, passaram a chamar o Mestre de ${list(titles)}.`] : []),
      ],
    },
    {
      id: 'herois', title: 'Primeiros Heróis',
      lines: first.map((h, i) => `${i ? 'Depois veio' : 'O primeiro rosto na roleta foi'} ${h.name}, ${classOf(h)} de ${stars(h.rarity)}, em ${day(h.createdAt)}.${h.alive ? '' : ' Já não está entre nós.'}`),
    },
    {
      id: 'andares', title: 'Os Andares que Marcaram',
      lines: [
        ...bosses.map((l) => {
          const e = state.codex.entries[l.floor];
          return `No Andar ${l.floor} caiu ${chapterOf(l.floor).bossName}.${e.by && e.quote ? ` ${e.by} disse: “${e.quote}”` : ''}`;
        }),
        ...(solved ? [`${solved === 1 ? 'Um mistério da Torre foi desvendado' : `${solved} mistérios da Torre foram desvendados`}.`] : []),
      ],
    },
    {
      id: 'caidos', title: 'Os Caídos',
      lines: state.memorial.map((m) => `${m.name}, ${classFor(m.sex ?? sexOf(m.heroId), m.heroClass)} de ${stars(m.rarity)}, caiu em ${day(m.diedAt)} (${m.place ?? `Andar ${m.floor}`}).`),
    },
    { id: 'julgamentos', title: 'Julgamentos', lines: events('julgamento', 'fuga', 'decomposto') },
    { id: 'casa', title: 'Os que Voltaram para Casa', lines: events('desperto') },
    {
      id: 'infinita', title: 'A Torre Infinita',
      lines: state.tower.bestCleared < LORE_MAX_FLOOR ? [] : [
        'O trono ficou vazio, e a escada continuou.',
        ...state.infinite.records.map((r) => `Andar ${r.floor}, em ${day(r.at)}: ${list(r.heroNames)}.`),
      ],
    },
  ];
  return book.filter((c) => c.lines.length);
}
