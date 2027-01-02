import { stampSex } from './sex';
import { endInvestigation } from './tower';
import type { GameState } from '../types';
import { LOBBY_TIME_SCALE, advanceTime } from './simulation';
import { resolveOperations } from './operations/operations';
import { worldTick } from './worldTick';
import { addLog } from './jarvis';
import { resolveBattle } from './dungeons';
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
  let s = raw ? stampSex(normalizeState(raw, now)) : createInitialState(now);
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
      'Atualização 4.0 instalada: heróis e monstros redesenhados e animados, luz dinâmica na Torre, Lobby maior com rio e noite, poderes da Mão do Mestre (Bênção e Chuva) e têmpera na Oficina com 4 qualidades. Se o celular travar, mude a Qualidade gráfica na aba Save.',
      'system',
      now,
    );
  }

  if (raw && (raw.version ?? 1) < 6) {
    s = addLog(
      s,
      'Atualização 5.0 instalada: Operações longas e Provações Solitárias com Transmissão ao Vivo (aba Torre), Preparação Tática antes dos chefes, retrato detalhado, cicatrizes e linha do tempo no cartão de cada herói, e clima novo no Lobby. Nas Operações a morte também é permanente.',
      'system',
      now,
    );
  }

  if (raw && (raw.version ?? 1) < 7) {
    s = addLog(s, 'Atualização 6.0 instalada: o Lobby, agora em vista isométrica, virou um Santuário, e as hordas foram para as Masmorras Diárias (aba Torre). Seus recursos estão na aba Inventário. A Câmara de Promoção sobe estrelas com Pedras e Ouro; a de Síntese transfere e infunde. Nas Operações, envie Rações, Poções e Pergaminhos ao vivo. Heróis e monstros ganharam sprites novos. Se o celular travar, mude a Qualidade gráfica na aba Save.', 'system', now);
  }

  if (raw && (raw.version ?? 1) < 8) {
    s = addLog(s, 'Atualização 7.0 instalada: cada herói agora tem Potencial Oculto, mundo natal e Sanidade; o Lobby tem Patente, Fé, Capitão e uma praça com Fada e Barco Mercador. Na Torre há grade 3×3, doutrinas e andares com objetivo. Nas Masmorras III ou maiores pode surgir um Portal Vermelho. Há um Laboratório de Magia no Lobby, armas Míticas com nome próprio e títulos. Um dia sem nenhuma missão real ativa a Zona de Penalidade. ATENÇÃO: subir de estrela agora exige vencer uma Prova Solitária, e quem perde morre.', 'system', now);
  }

  if (raw && (raw.version ?? 1) < 9) {
    s = addLog(s, 'Atualização 8.0 instalada: a Torre vai até o Andar 100 e depois não tem fim, com andares de Investigação e Cerco e Apostas dos Administradores a partir do 51. No Lobby o tempo passa 3× mais rápido, os prédios mudam de cara a cada estágio, e a Patente libera Marcenaria, Mansão e Labirinto. Heróis agora têm Lealdade: quem tem pouca pode trair e ir a Julgamento, e quem tem muita pode salvar o próprio Mundo Natal. Na Câmara de Síntese há Pedras de Alma. A Isel pode rever o tutorial com você no Lobby.', 'system', now);
  }

  if (raw && (raw.version ?? 1) < 10) {
    s = addLog(s, 'Atualização 9.0 instalada: 7★ param no Nv.80 até concluir a História Pessoal, que leva ao 100. Heróis despreparados entram em Pânico, e o Sistema pode puxar alguém para uma Missão Forçada. O Lobby agora é personalizável, a luta ganhou tela nova, e há 3 esquadrões com Operação Dividida. Armas têm durabilidade e quebram na luta; rivais podem se atacar. O Mestre tem Proficiência de Ofício, e cada herói, uma Habilidade Pessoal. Gemas agora só vêm das suas missões reais.', 'system', now);
  }

  if (raw && (raw.version ?? 1) < 10 && raw.heroes?.some((h) => h.alive && h.rarity === 7 && !h.awakened)) {
    s = addLog(s, 'A Torre selou o Nv.80 dos 7★. A História Pessoal abre o caminho até o 100.', 'warn', now);
  }

  // Quem voltou de uma Operação no meio da ausência descansa no Lobby pelo resto do tempo.
  const summary = { minutes: 0, meals: 0, levelUps: 0, spells: 0, finished: 0 };
  const stops = s.operations.active.map((o) => o.endsAt).filter((t) => t <= now).sort((a, b) => a - b);
  for (const t of [...stops, now]) {
    const r = advanceTime(s, t, LOBBY_TIME_SCALE);
    for (const k of Object.keys(summary) as (keyof typeof summary)[]) summary[k] += r.summary[k];
    s = resolveOperations(r.state, t);
  }
  if (raw && summary.minutes >= 5) {
    const parts = [
      summary.meals && `${summary.meals} refeição(ões) servida(s)`,
      summary.levelUps && `${summary.levelUps} nível(is) ganho(s)`,
      summary.spells && `${summary.spells} magia(s) aprendida(s)`,
      summary.finished && `${summary.finished} tarefa(s) concluída(s)`,
    ].filter(Boolean);
    s = addLog(s, `Bem-vindo de volta. Você ficou fora por ${formatAway(summary.minutes)}.${parts.length ? ` No Lobby: ${parts.join(', ')}.` : ' O Lobby esteve tranquilo.'}`, 'system', now);
  }

  // Investigação interrompida: se não tinha acabado limpa, conta como descoberta.
  s = endInvestigation(s, true, now);
  if (s.expedition?.phase === 'battle') {
    const party = s.heroes.filter((h) => s.expedition!.heroIds.includes(h.id));
    const r = simulateBattle(party, s.expedition.floor, s.expedition.seed, battleOptionsFor(s, s.expedition.heroIds));
    const outcome = r.phase === 'victory' ? 'victory' : r.phase === 'defeat' ? 'defeat' : 'fled';
    s = resolveBattle(s, outcome, r.deadIds, true, now, r.lowHpIds, r.limitBreaks, r.clutchIds, r.report);
  }

  return worldTick(s, now);
}
