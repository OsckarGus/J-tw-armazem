import type { BattleReport, Expedition, ExpeditionResult, GameState } from '../types';
import { addLog } from './jarvis';
import { openAggression } from './judgment';
import { awardMarks } from './personalSkill';
import { RIVALRY, pairRivalry } from './rivalry';
import { isBossFloor } from './towerLore';

/** Junta o que as duas frentes de uma Operação Dividida trouxeram. */
export function mergeReports(main: BattleReport | undefined, flank: BattleReport | undefined): BattleReport | undefined {
  if (!main || !flank) return main ?? flank;
  return { gear: { ...main.gear, ...flank.gear }, near: [...main.near, ...flank.near], feuds: [...main.feuds, ...flank.feuds] };
}

/** O que a luta deixa além do prêmio: marcas de provação, rivalidades e o tribunal. */
export function aftermath(state: GameState, exp: Expedition, outcome: ExpeditionResult['outcome'], deadIds: string[], report: BattleReport | undefined, broken: string[], now: number): GameState {
  const main = exp.heroIds.filter((id) => !deadIds.includes(id));
  const flank = exp.flank?.heroIds.filter((id) => !exp.flank!.result.deadIds.includes(id)) ?? [];
  const notes = broken.map((b) => `Quebrou: ${b}.`);
  let s = state;
  if (outcome === 'victory') {
    const tower = !exp.dungeon && !exp.trial;
    if (tower) s = pairRivalry(s, [...main, ...flank], RIVALRY.win, now);
    const near = report?.near.filter((id) => main.includes(id)) ?? [];
    if (near.length) s = awardMarks(s, near, 'venceu à beira da morte', now);
    if (tower && isBossFloor(exp.floor) && state.settings.difficulty === 'inferno') s = awardMarks(s, main, 'venceu um chefe no Inferno', now);
    if (exp.redPortal) s = awardMarks(s, main, 'venceu um Portal Vermelho', now);
    if (exp.trial) s = awardMarks(s, main, 'passou na Prova de Promoção', now);
  }
  if (flank.length && exp.flank!.result.phase === 'victory') s = awardMarks(s, flank, 'venceu a segunda frente', now);
  for (const h of s.heroes) {
    const was = state.heroes.find((x) => x.id === h.id)?.personal?.rank ?? 'F';
    if (h.personal && h.personal.rank !== was) notes.push(`${h.name}: ${h.feats.at(-1)!.text}`);
  }
  for (const { from, to } of report?.feuds ?? []) {
    const name = (id: string) => s.heroes.find((h) => h.id === id)?.name ?? '?';
    const died = !s.heroes.find((h) => h.id === to)?.alive;
    notes.push(died ? `${name(from)} se voltou contra ${name(to)}, que não voltou.` : `${name(from)} se voltou contra ${name(to)} no meio da luta.`);
    s = openAggression(s, from, to, died, [...main, ...flank], now);
  }
  for (const b of broken) s = addLog(s, `Quebrou na luta: ${b}. Sem conserto, não dá bônus.`, 'warn', now);
  return notes.length && s.lastResult ? { ...s, lastResult: { ...s.lastResult, notes } } : s;
}
