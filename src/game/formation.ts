import type { BattlePlan, DoctrineId, Formation, GameState, Hero, Lane, LobbyRank, Row } from '../types';
import { CLASS_INFO } from '../data/heroData';
import { rankAtLeast } from './lobby';

/** Grade tática 3×3, doutrinas e regras do grupo (V7.0). Puro: o motor só lê o que vem em `BattleOptions`. */
export const ROWS: Row[] = [0, 1, 2];
export const LANES3: Lane[] = [0, 1, 2];
export const ROW_NAME = ['Vanguarda', 'Meio', 'Retaguarda'];
export const LANE_NAME = ['topo', 'centro', 'base'];
/** Onde cada fileira e faixa fica na arena. */
export const ROW_X = [128, 98, 68];
export const LANE_Y = [122, 134, 146];

/** Escudeiro na Vanguarda cobre quem está atrás dele na mesma faixa. */
export const SHIELD_DEF = 0.1;

export interface DoctrineDef {
  name: string;
  rank: LobbyRank;
  desc: string;
}
export const DOCTRINES: Record<DoctrineId, DoctrineDef> = {
  falange: { name: 'Falange Defensiva', rank: 'F', desc: 'Vanguarda com +25% de DEF. Todo o grupo anda 10% mais devagar.' },
  conjuradores: { name: 'Proteger Conjuradores', rank: 'E', desc: 'Magos e Arqueiros recebem 25% menos dano e, na Retaguarda, causam +15%. Só o Escudeiro provoca, a cada 8 s.' },
  pinca: { name: 'Pinça', rank: 'D', desc: 'Corpo a corpo no topo e na base com +15% de ATQ. Inimigo atingido pelas duas pontas em 2 s fica cercado: +20% de dano. O centro perde 10% de DEF.' },
  emboscada: { name: 'Emboscada', rank: 'C', desc: 'Nos primeiros 5 s de cada onda, +40% de dano e o primeiro golpe de cada herói é crítico. A primeira onda ataca 1,5 s depois e, em Extração e Investigação, a surpresa nela dura 8 s.' },
};
export const PHALANX = { def: 1.25, speed: 0.9 };
/** `atk` = Magos e Arqueiros na Retaguarda. */
export const CASTER_GUARD = { taken: 0.75, every: 8, taunt: 3, atk: 1.15 };
/** `surround` = dano extra em quem levou golpe das duas pontas dentro da janela, em segundos. */
export const PINCER = { atk: 1.15, def: 0.9, surround: 1.2, window: 2 };
/** `time` = segundos de surpresa em cada onda; `long` = duração na primeira onda onde a surpresa rende mais (Extração e Investigação). */
export const AMBUSH = { dmg: 1.4, time: 5, delay: 1.5, long: 8 };

const cellKey = (c: { row: Row; lane: Lane }) => `${c.row}:${c.lane}`;

function firstFree(f: Formation, rows: Row[], lanes: Lane[]): { row: Row; lane: Lane } | null {
  const used = new Set(Object.values(f).map(cellKey));
  for (const row of rows) for (const lane of lanes) if (!used.has(cellKey({ row, lane }))) return { row, lane };
  return null;
}

/** Fileiras por ordem de preferência da classe. */
const rowsFor = (h: Hero): Row[] => (CLASS_INFO[h.heroClass].front ? [0, 1, 2] : [2, 1, 0]);

/**
 * A posição clássica vista na grade: classes de frente na Vanguarda, as outras na Retaguarda, com as faixas na ordem de sempre.
 * O motor reconhece esta grade e roda a batalha exatamente como sem formação.
 */
export function autoFormation(heroes: Hero[]): Formation {
  const front = heroes.filter((h) => CLASS_INFO[h.heroClass].front);
  const back = heroes.filter((h) => !CLASS_INFO[h.heroClass].front);
  const f: Formation = {};
  [...front, ...back].forEach((h, i) => {
    const lane = ([0, 2, 1] as const)[i % 3];
    const cell = firstFree(f, rowsFor(h), [lane]) ?? firstFree(f, rowsFor(h), LANES3);
    if (cell) f[h.id] = cell;
  });
  return f;
}

export function isAutoFormation(f: Formation, heroes: Hero[]): boolean {
  const auto = autoFormation(heroes);
  return heroes.every((h) => f[h.id] && auto[h.id] && cellKey(f[h.id]) === cellKey(auto[h.id]));
}

/** Respeita as casas já escolhidas e acomoda quem chegou numa casa livre da sua classe. */
export function arrange(heroes: Hero[], chosen: Formation): Formation {
  const f: Formation = {};
  for (const h of heroes) {
    const c = chosen[h.id];
    if (c && !Object.values(f).some((o) => cellKey(o) === cellKey(c))) f[h.id] = c;
  }
  for (const h of heroes) if (!f[h.id]) {
    const cell = firstFree(f, rowsFor(h), [1, 0, 2]);
    if (cell) f[h.id] = cell;
  }
  return f;
}

/** Leva um herói a uma casa; se ocupada, os dois trocam de lugar. */
export function moveTo(f: Formation, heroId: string, cell: { row: Row; lane: Lane }): Formation {
  const from = f[heroId];
  const other = Object.keys(f).find((id) => id !== heroId && cellKey(f[id]) === cellKey(cell));
  return { ...f, [heroId]: cell, ...(other && from ? { [other]: from } : {}) };
}

/** Motivo para recusar a grade, ou null. */
export function formationError(f: Formation, heroIds: string[]): string | null {
  const seen = new Set<string>();
  for (const id of heroIds) {
    const c = f[id];
    if (!c) return 'Há herói sem posição na grade.';
    if (!ROWS.includes(c.row) || !LANES3.includes(c.lane)) return 'Posição fora da grade.';
    if (seen.has(cellKey(c))) return 'Dois heróis na mesma casa.';
    seen.add(cellKey(c));
  }
  return Object.keys(f).some((id) => !heroIds.includes(id)) ? 'A grade tem alguém de fora do grupo.' : null;
}

/** Escudeiros da Vanguarda que cobrem este herói. */
export function coveredBy(f: Formation, hero: Hero, heroes: Hero[]): Hero | undefined {
  const c = f[hero.id];
  return heroes.find((o) => o.id !== hero.id && o.heroClass === 'escudeiro' && f[o.id]?.row === 0 && c && c.row > 0 && f[o.id].lane === c.lane);
}

export const doctrineUnlocked = (rank: LobbyRank, d: DoctrineId) => rankAtLeast(rank, DOCTRINES[d].rank);

/** Plano pronto para entrar na expedição: descarta grade inválida e doutrina que a patente ainda não libera. */
export function validPlan(state: GameState, plan: BattlePlan | undefined, heroIds: string[]): BattlePlan | undefined {
  if (!plan) return undefined;
  const formation = plan.formation && Object.fromEntries(Object.entries(plan.formation).filter(([id]) => heroIds.includes(id)));
  return {
    ...(formation && !formationError(formation, heroIds) ? { formation } : {}),
    ...(plan.doctrine && doctrineUnlocked(state.lobby.rank, plan.doctrine) ? { doctrine: plan.doctrine } : {}),
    rules: plan.rules ?? {},
  };
}
