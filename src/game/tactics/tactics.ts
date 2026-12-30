import type { GameState, TacticResult } from '../../types';
import { addLog } from '../jarvis';
import { canJoin } from '../tower';
import { isBossFloor } from '../towerLore';
import { STEALTH_DETECTED } from './stealth';

/** Motivo pelo qual não dá para preparar agora, ou null. Só uma tentativa por expedição. */
export function tacticError(state: GameState, floor: number, heroIds: string[]): string | null {
  if (!isBossFloor(floor)) return 'Só nos andares de chefe.';
  if (floor > state.tower.unlocked) return 'Andar ainda fechado.';
  if (state.expedition) return 'Há uma expedição em andamento.';
  if (state.tactic) return 'A preparação já foi feita. Uma nova só depois da próxima expedição.';
  if (!heroIds.length) return 'Escolha o grupo primeiro.';
  if (heroIds.some((id) => { const h = state.heroes.find((x) => x.id === id); return !h || canJoin(h, state) !== null; })) return 'Há herói indisponível no grupo.';
  return null;
}

/**
 * Registra a tentativa. O Reconhecimento é gravado já no início como "detectado" (`open`):
 * sair no meio conta como falha, e o resultado de verdade entra por `finishTactic`.
 */
export function beginTactic(state: GameState, floor: number, heroIds: string[], result: TacticResult | null, now = Date.now()): GameState {
  if (tacticError(state, floor, heroIds)) return state;
  const s: GameState = { ...state, tactic: { floor, heroIds, result: result ?? STEALTH_DETECTED, open: !result } };
  return result ? addLog(s, `Preparação para o Andar ${floor}: ${tacticText(result).join('; ')}.`, 'info', now) : s;
}

export function finishTactic(state: GameState, result: TacticResult, now = Date.now()): GameState {
  if (!state.tactic?.open) return state;
  const s: GameState = { ...state, tactic: { ...state.tactic, result, open: false } };
  return addLog(s, `Preparação para o Andar ${state.tactic.floor}: ${tacticText(result).join('; ')}.`, result.bossAtkMult ? 'warn' : 'success', now);
}

/** A preparação vale só para o mesmo andar e o mesmo grupo. */
export function tacticFor(state: GameState, floor: number, heroIds: string[]): TacticResult | undefined {
  const t = state.tactic;
  return t && t.floor === floor && t.heroIds.length === heroIds.length && t.heroIds.every((id) => heroIds.includes(id)) ? t.result : undefined;
}

/** Efeitos em frases curtas para a tela e o Jarvis. */
export function tacticText(t: TacticResult): string[] {
  const out: string[] = [];
  if (t.bossHpMult) out.push(`chefe começa com ${Math.round(t.bossHpMult * 100)}% do HP`);
  if (t.firstStrike) out.push('o grupo ataca primeiro');
  if (t.bossAtkMult) out.push(`grupo detectado, chefe com +${Math.round((t.bossAtkMult - 1) * 100)}% de ATQ`);
  if (t.kind === 'cerco') out.push(t.skipWaves ? `${t.skipWaves} onda${t.skipWaves > 1 ? 's repelidas' : ' repelida'}` : 'nenhuma onda repelida');
  if (t.startHp) {
    const v = Object.values(t.startHp);
    const mean = v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
    if (mean < 0.995) out.push(`grupo entra com ${Math.round(mean * 100)}% da vida`);
  }
  return out;
}
