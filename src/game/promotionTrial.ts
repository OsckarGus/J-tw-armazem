import { nounFor, sexOf } from './sex';
import type { Expedition, ExpeditionResult, GameState, Hero, HeroClass, LimitBreak, Rarity } from '../types';
import { CHAPTER_ELITE, CHAPTER_MONSTERS, type MonsterKind } from '../data/monsters';
import { dungeonName } from '../data/dungeons';
import { killHeroes } from './death';
import { addScar } from './feats';
import { spend } from './inventory';
import { addLog } from './jarvis';
import { applyLimitBreaks } from './limitBreak';
import { ascend, promoteCost, promoteError } from './promotion';
import { clamp, hashString, mulberry32, pick } from './rng';
import { affectSanity, calmDown } from './sanity';
import { canJoin, floorScale, type FloorConfig } from './tower';
import { LORE_MAX_FLOOR, chapterIndexOf } from './towerLore';

/** Andar equivalente da Prova para sair de cada estrela (1★ a 6★). */
export const TRIAL_FLOOR = [4, 9, 16, 26, 36, 46];
export const TRIAL_WAVES = 2;
/**
 * O herói luta sozinho, então os inimigos vêm com parte da força do andar, e a Prova se ajusta à classe.
 * Calibrado rodando o motor: no nível máximo, equipado, a vitória é provável; com a arma inicial, é arriscada.
 */
export const TRIAL_FORCE = [0.62, 0.75, 0.64, 0.66, 0.68, 0.67];
export const TRIAL_CLASS: Record<HeroClass, number> = { escudeiro: 1, guerreiro: 1, arqueiro: 1.25, mago: 0.52, assassino: 0.8 };
/** Recuar salva a vida, mas não o custo nem o orgulho. */
export const TRIAL_FLEE_SANITY = -10;

export const trialPlace = (toRarity: number) => `Prova de Promoção ★${toRarity}`;

/** Nome da batalha fora da Torre: Masmorra ou Prova. */
export const battleTitle = (e: Pick<Expedition, 'dungeon' | 'trial'>) => (e.dungeon ? dungeonName(e.dungeon) : e.trial ? `Prova de Promoção: ${e.trial.toRarity} estrelas` : undefined);

/** Duas ondas pequenas e uma dupla de elite do capítulo correspondente. */
export function trialConfig(hero: Pick<Hero, 'rarity' | 'heroClass'>): FloorConfig {
  const i = Math.min(hero.rarity, TRIAL_FLOOR.length) - 1;
  const floor = TRIAL_FLOOR[i];
  const chapter = chapterIndexOf(floor);
  const rng = mulberry32(hashString(`prova:${floor}`));
  const waves = Array.from({ length: TRIAL_WAVES }, () => Array.from({ length: 2 }, (): MonsterKind => pick(rng, CHAPTER_MONSTERS[chapter])));
  return { floor, waves, final: { kind: CHAPTER_ELITE[chapter], boss: false, twins: true }, scale: floorScale(floor) * TRIAL_FORCE[i] * TRIAL_CLASS[hero.heroClass], chapter };
}

export function trialError(state: GameState, heroId: string): string | null {
  const err = promoteError(state, heroId);
  if (err) return err;
  const why = canJoin(state.heroes.find((h) => h.id === heroId)!, state);
  return why ? `Não pode entrar na Prova agora: ${why.toLowerCase()}.` : null;
}

/** Paga o custo e põe o herói sozinho na arena, sem marcha. */
export function startTrial(state: GameState, heroId: string, now = Date.now()): GameState {
  if (trialError(state, heroId)) return state;
  const h = state.heroes.find((x) => x.id === heroId)!;
  const toRarity = (h.rarity + 1) as Rarity;
  const s: GameState = {
    ...spend(state, promoteCost(h.rarity, state))!,
    expedition: { floor: trialConfig(h).floor, heroIds: [heroId], seed: (now ^ hashString(heroId)) >>> 0, startedAt: now, phase: 'battle', trial: { heroId, toRarity } },
    lastResult: null,
  };
  return addLog(s, `${h.name} entrou na Prova de Promoção para ${toRarity}★. Só um lado sai de pé.`, 'warn', now);
}

/** Fim da Prova: ascensão, morte permanente ou recuo sem reembolso. */
export function resolveTrial(state: GameState, outcome: ExpeditionResult['outcome'], auto = false, now = Date.now(), lowHpIds: string[] = [], limitBreaks: LimitBreak[] = []): GameState {
  const exp = state.expedition;
  if (!exp?.trial) return state;
  const { heroId, toRarity } = exp.trial;
  const place = trialPlace(toRarity);
  const dead = outcome === 'defeat';
  const name = state.heroes.find((h) => h.id === heroId)?.name ?? '?';
  let s = applyLimitBreaks({ ...state, expedition: null }, limitBreaks, place, now);
  if (auto) s = addLog(s, 'A Prova de Promoção foi decidida enquanto o app estava fechado.', 'warn', now);
  if (dead) s = killHeroes(s, [heroId], { floor: Math.min(LORE_MAX_FLOOR, state.tower.unlocked), name: place }, now);
  else {
    s = {
      ...s,
      heroes: s.heroes.map((h) => {
        if (h.id !== heroId) return h;
        const tired = { ...calmDown(h), energy: clamp(h.energy - 30, 0, 100), satiety: clamp(h.satiety - 15, 0, 100) };
        return lowHpIds.includes(h.id) ? addScar(tired, place, now) : tired;
      }),
    };
    if (outcome === 'victory') s = ascend(s, heroId, now);
    else s = addLog(affectSanity(s, heroId, TRIAL_FLEE_SANITY, now), `${name} recuou da Prova. Está ${nounFor(sexOf(heroId), 'vivo')}, mas as Pedras e o Ouro se foram.`, 'warn', now);
  }
  const lastResult: ExpeditionResult = {
    floor: exp.floor, outcome, deadIds: dead ? [heroId] : [], survivorIds: dead ? [] : [heroId], rewards: { gold: 0, gems: 0, xp: 0, items: {} },
    relicIds: s.relics.slice(state.relics.length).filter((r) => r.heroId === heroId).map((r) => r.id), firstClear: false, upgraded: null, auto, at: now, trial: exp.trial,
  };
  return { ...s, lastResult };
}
