import type { CodexEntry, GameState, Hero, TraitId } from '../types';
import { ALL_CONNECTIONS, LORE_MAX_FLOOR, chapterIndexOf, isBossFloor, loreFor } from './towerLore';
import { addLog } from './jarvis';

const TONE: Partial<Record<TraitId, string>> = {
  medroso: 'com a voz tremendo',
  genio: 'analisando cada detalhe',
  corajoso: 'sem desviar o olhar',
  sociavel: 'chamando o grupo para perto',
  glutao: 'com a barriga roncando',
  preguicoso: 'sentando no chão',
  teimoso: 'de braços cruzados',
  berserker: 'cerrando os punhos',
  esforcado: 'anotando tudo',
  sortudo: 'girando uma moeda',
  fragil: 'tossindo com a cinza',
  cozinheiro: 'farejando o ar',
};

/** Veterano: já sobreviveu a um capítulo anterior (ou, no Capítulo 1, a um andar anterior). */
export function isVeteran(hero: Hero, floor: number): boolean {
  const ch = chapterIndexOf(floor);
  return hero.floorsSurvived.some((f) => f.floor < floor && (ch === 0 || chapterIndexOf(f.floor) < ch));
}

export function heroQuote(hero: Hero, floor: number): { quote: string; tone: string; veteran: boolean } | null {
  const lore = loreFor(floor);
  if (!lore) return null;
  const veteran = isVeteran(hero, floor);
  return { quote: veteran ? lore.veteran : lore.line, tone: TONE[hero.traits[0]] ?? TONE[hero.traits[1]] ?? 'em voz baixa', veteran };
}

/** Escolhe quem comenta a pista: prioriza veteranos; desempate determinístico pelo andar. */
export function pickSpeaker(heroes: Hero[], floor: number): Hero | null {
  if (!heroes.length) return null;
  const sorted = [...heroes].sort((a, b) => a.id.localeCompare(b.id));
  const vets = sorted.filter((h) => isVeteran(h, floor));
  const pool = vets.length ? vets : sorted;
  return pool[floor % pool.length];
}

/** Arquiva o fragmento do andar (primeira vitória) com a fala de um sobrevivente. */
export function recordFloor(state: GameState, floor: number, survivorIds: string[], now = Date.now()): GameState {
  if (state.codex.entries[floor]) return state;
  const lore = loreFor(floor);
  // Torre Infinita: sem história nova, só o registro de quem passou
  if (!lore) {
    const by = pickSpeaker(state.heroes.filter((h) => survivorIds.includes(h.id)), floor);
    const s: GameState = { ...state, codex: { ...state.codex, entries: { ...state.codex.entries, [floor]: { floor, at: now, by: by?.name, heroId: by?.id } } } };
    return addLog(s, `Registro do Andar ${floor} arquivado no Códice.`, 'system', now);
  }
  const survivors = state.heroes.filter((h) => survivorIds.includes(h.id));
  const speaker = pickSpeaker(survivors, floor);
  const q = speaker ? heroQuote(speaker, floor) : null;
  const entry: CodexEntry = {
    floor,
    at: now,
    by: speaker?.name,
    heroId: speaker?.id,
    quote: q?.quote,
    tone: q?.tone,
    veteran: q?.veteran,
  };
  let s: GameState = { ...state, codex: { ...state.codex, entries: { ...state.codex.entries, [floor]: entry } } };
  s = addLog(s, `${isBossFloor(floor) ? 'Revelação' : 'Fragmento de Registro'} arquivado no Códice: "${lore.title}".`, 'system', now);
  for (const c of ALL_CONNECTIONS.filter((x) => x.unlockAt === floor)) {
    s = addLog(s, `Conexão desvendada: ${c.title}. Consulte o Códice.`, 'success', now);
  }
  return s;
}

/** Saves da V1: andares já vencidos entram no Códice como registros recuperados pelo Jarvis. */
export function migrateCodex(state: GameState): GameState {
  const entries = { ...state.codex.entries };
  let changed = false;
  for (let f = 1; f <= Math.min(state.tower.bestCleared, LORE_MAX_FLOOR); f++) {
    if (!entries[f]) {
      entries[f] = { floor: f, at: state.lastTick, recovered: true };
      changed = true;
    }
  }
  return changed ? { ...state, codex: { ...state.codex, entries } } : state;
}

export const connectionUnlocked = (state: GameState, unlockAt: number) => !!state.codex.entries[unlockAt];
