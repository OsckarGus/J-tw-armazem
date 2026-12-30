import type { GameState } from '../types';
import { advanceTime } from './simulation';
import { worldTick } from './worldTick';
import { resolveInterruptedDefense } from './invasion/invasion';
import { addLog } from './jarvis';
import { awayReason } from './availability';
import { resolveExpedition } from './tower';
import { simulateBattle } from './battle/engine';
import { battleOptionsFor } from './battleOptions';
import { createInitialState, normalizeState } from './state';

function formatAway(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}min` : `${m}min`;
}

/** Prepara um save carregado: progresso offline, missões do dia e batalhas interrompidas. */
export function bootState(raw: Partial<GameState> | null, now = Date.now()): GameState {
  let s = raw ? normalizeState(raw) : createInitialState(now);
  if (raw && (raw.version ?? 1) < 4) {
    s = addLog(
      s,
      'Atualização 3.0 instalada: dificuldade Inferno Manhwa ativada (mude na aba Torre), heróis até 7★, Arco 2 da Torre (Andares 26–50), invasões no Portal, aba Disciplina e Árvore de Maestria.',
      'system',
      now,
    );
  }

  if (raw && (raw.version ?? 1) < 5) {
    s = addLog(
      s,
      'Atualização 4.0 instalada: heróis e monstros redesenhados e animados, luz dinâmica na Torre, ilha maior com rio e noite, poderes da Mão do Mestre (Bênção e Chuva) e têmpera na Forja com 4 qualidades. Se o celular travar, mude a Qualidade gráfica na aba Save.',
      'system',
      now,
    );
  }

  const { state, summary } = advanceTime(s, now);
  s = state;
  if (raw && summary.minutes >= 5) {
    const parts = [
      summary.meals && `${summary.meals} refeição(ões) servida(s)`,
      summary.levelUps && `${summary.levelUps} nível(is) ganho(s)`,
      summary.spells && `${summary.spells} magia(s) aprendida(s)`,
      summary.finished && `${summary.finished} tarefa(s) concluída(s)`,
    ].filter(Boolean);
    s = addLog(s, `Bem-vindo de volta. Você ficou fora por ${formatAway(summary.minutes)}.${parts.length ? ` Na ilha: ${parts.join(', ')}.` : ' A ilha esteve tranquila.'}`, 'system', now);
  }

  if (s.expedition?.phase === 'battle') {
    const party = s.heroes.filter((h) => awayReason(s, h.id) === 'torre');
    const r = simulateBattle(party, s.expedition.floor, s.expedition.seed, battleOptionsFor(s, s.expedition.heroIds));
    const outcome = r.phase === 'victory' ? 'victory' : r.phase === 'defeat' ? 'defeat' : 'fled';
    s = resolveExpedition(s, outcome, r.deadIds, true, now);
  }

  s = resolveInterruptedDefense(s, now);
  return worldTick(s, now);
}
