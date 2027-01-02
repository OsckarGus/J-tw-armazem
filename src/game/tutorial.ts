import type { GameState, TutorialState } from '../types';
import { TUTORIAL_STEPS } from '../data/tutorial';
import { addLog } from './jarvis';

export const TUTORIAL_GEMS = 10;

export const freshTutorial = (): TutorialState => ({ active: false, step: 'lobby', done: false, replay: false });
/** Quem já jogava antes da V8.0 não é interrompido. */
export const veteranTutorial = (): TutorialState => ({ ...freshTutorial(), step: 'fim', done: true });

const set = (s: GameState, t: Partial<TutorialState>): GameState => ({ ...s, tutorial: { ...s.tutorial, ...t } });

export const startTutorial = (s: GameState): GameState => set(s, { active: true, replay: false, step: 'lobby' });
export const replayTutorial = (s: GameState): GameState => set(s, { active: true, replay: true, step: 'lobby' });
export const skipTutorial = (s: GameState): GameState => set(s, { active: false, done: true });

const nextStep = (s: GameState): GameState => set(s, { step: TUTORIAL_STEPS[Math.min(TUTORIAL_STEPS.length - 1, TUTORIAL_STEPS.indexOf(s.tutorial.step) + 1)] });

const working = (s: GameState, b: 'training' | 'kitchen') => s.heroes.some((h) => h.alive && h.task?.building === b);

/** O jogador já fez o que o passo pede? `lobby`, `grade` e `fim` dependem da tela. */
function fulfilled(s: GameState): boolean {
  switch (s.tutorial.step) {
    case 'invocacao': return s.gacha.pulls > 0;
    case 'treino': return working(s, 'training');
    case 'cozinha': return working(s, 'kitchen');
    case 'andar1': return s.tower.bestCleared >= 1 || (!!s.expedition && s.expedition.floor === 1 && !s.expedition.dungeon && !s.expedition.trial);
    default: return false;
  }
}

/** Avança no máximo um passo por vez, no relógio do mundo e depois de cada ação. */
export function tutorialTick(s: GameState): GameState {
  const t = s.tutorial;
  return t?.active && !t.replay && fulfilled(s) ? nextStep(s) : s;
}

/** O passo tem botão na fala? Na primeira vez, só os que não dependem de uma ação do jogo. */
export const canAdvance = (t: TutorialState) => t.replay || t.step === 'lobby' || t.step === 'fim';

/** Botão "Entendi", "Próximo" ou "Encerrar". */
export function advanceTutorial(s: GameState, now = Date.now()): GameState {
  const t = s.tutorial;
  if (!t.active || !canAdvance(t)) return s;
  if (t.step !== 'fim') return nextStep(s);
  const end = skipTutorial(s);
  if (t.replay || t.done) return end;
  return addLog({ ...end, currency: { ...end.currency, gems: end.currency.gems + TUTORIAL_GEMS } }, `Isel deixou ${TUTORIAL_GEMS} Gemas na sua mão. "São as Gemas do seu primeiro dia de disciplina. As próximas, só a sua vida real paga."`, 'success', now);
}

/** A primeira subida do tutorial (passo `andar1`, Andar 1) é protegida: quem cair volta exausto, sem morrer. */
export const guidedClimb = (s: GameState, floor: number) => floor === 1 && !!s.tutorial?.active && !s.tutorial.replay && s.tutorial.step === 'andar1';

/** A grade 3×3 apareceu na tela da Torre com alguém nela. */
export const gridSeen = (s: GameState): GameState => (s.tutorial.active && !s.tutorial.replay && s.tutorial.step === 'grade' ? nextStep(s) : s);
