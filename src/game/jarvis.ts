import type { GameState, LogTone, Pillar } from '../types';
import { PILLAR_INFO } from '../data/pillars';
import { uid } from './rng';
import { APP_VERSION } from '../version';

export const MAX_LOG = 200;

export function addLog(state: GameState, text: string, tone: LogTone = 'info', t = Date.now()): GameState {
  const log = [...state.log, { id: uid('l'), t, text, tone }];
  return { ...state, log: log.length > MAX_LOG ? log.slice(log.length - MAX_LOG) : log };
}

const anyOf = (list: string[]) => list[Math.floor(Math.random() * list.length)];

export const jarvis = {
  boot: () => `JARVIS v${APP_VERSION} online. Sistemas do Mestre inicializados.`,
  diagnosis: (weak: Pillar[]) =>
    `Diagnóstico concluído. Fraquezas críticas detectadas: ${weak.map((p) => PILLAR_INFO[p].name).join(' e ')}. Vou priorizá-las nas missões.`,
  newDay: (weak: Pillar[]) =>
    anyOf([
      `Novo ciclo. 4 missões geradas com foco em ${PILLAR_INFO[weak[0]].name}.`,
      `Bom dia, Mestre. Quadro atualizado. ${PILLAR_INFO[weak[0]].name} continua sendo seu ponto fraco.`,
      `Dados do dia carregados. Lembre-se: consistência vence intensidade.`,
    ]),
  missionDone: (title: string, critical: boolean, pending: number) => {
    const base = critical
      ? anyOf([`"${title}" concluída. Isso atacou uma fraqueza crítica. Ótimo.`, `Fraqueza confrontada: "${title}". O sistema registrou o progresso.`])
      : anyOf([`"${title}" concluída. Recompensas creditadas.`, `Missão "${title}" ok. Continue.`]);
    if (pending === 0) return `${base} Todas as missões do dia finalizadas. Desempenho exemplar.`;
    return `${base} Restam ${pending}.`;
  },
  timerStart: (title: string) => `Cronômetro iniciado para "${title}". Estou monitorando.`,
  levelUp: (lvl: number) => `Nível do Mestre aumentou para ${lvl}. Sua evolução real fortalece o Lobby.`,
  streak: (n: number) => `Sequência de ${n} dias seguidos. Não quebre a corrente.`,
  summon: (name: string, rarity: number) =>
    rarity >= 6
      ? `ANOMALIA ${rarity}★ CONFIRMADA. ${name} atravessou o portal. Isso quase nunca acontece, Mestre.`
      : rarity >= 5
      ? `ALERTA: assinatura lendária detectada. ${name} (${rarity}★) atendeu ao chamado!`
      : rarity >= 4
        ? `Leitura épica: ${name} (${rarity}★) se juntou ao Lobby.`
        : `${name} (${rarity}★) chegou ao Lobby.`,
};
