/** Missões da Zona de Penalidade: corpo ou foco, sem meio-termo. */
export interface PenaltyTemplate {
  id: string;
  title: string;
  description: string;
  minutes: number;
}

export const PENALTIES: PenaltyTemplate[] = [
  { id: 'agachamentos', title: '100 agachamentos em séries', description: 'Divida como quiser (ex.: 5 × 20), com descanso curto. Pare se sentir dor.', minutes: 15 },
  { id: 'corrida', title: '20 minutos de corrida', description: 'Corra ou caminhe rápido, sem parar, no seu ritmo.', minutes: 20 },
  { id: 'foco_celular', title: '45 minutos de foco sem celular', description: 'Celular em outro cômodo. Uma única tarefa importante do começo ao fim.', minutes: 45 },
  { id: 'circuito', title: 'Circuito de corpo inteiro', description: '4 voltas: 10 flexões, 20 agachamentos, 30 s de prancha. Adapte ao seu nível.', minutes: 20 },
  { id: 'leitura', title: '40 minutos de leitura sem pausa', description: 'Um livro ou material de estudo, sem telas e sem interrupção.', minutes: 40 },
  { id: 'escadas', title: '15 minutos de escada ou polichinelos', description: 'Suba e desça escadas ou alterne polichinelos com marcha no lugar.', minutes: 15 },
];
