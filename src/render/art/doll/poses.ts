import type { HeroClass } from '../../../types';
import type { Pose, Prop } from './skeleton';

export const POSES = [
  'parado', 'andar', 'correr', 'sentar_chao', 'sentar_banco', 'deitar_chao', 'deitar_cama', 'dormir_sentado', 'comer', 'beber', 'conversar', 'treinar',
  'estudar', 'martelar', 'mexer_panela', 'mexer_caldeirao', 'serrar', 'alongar', 'bocejar', 'cocar_cabeca', 'olhar_janela', 'ajoelhar', 'comemorar',
  'guarda', 'atacar', 'conjurar', 'defender', 'ferido', 'cair',
] as const;
export type PoseId = (typeof POSES)[number];
/** Quem está assim está dormindo. */
export const SLEEPING: PoseId[] = ['deitar_chao', 'deitar_cama', 'dormir_sentado'];
/** No Baixo só estas se mexem. */
export const ESSENTIAL: PoseId[] = ['andar', 'correr', 'treinar', 'martelar', 'mexer_panela', 'mexer_caldeirao', 'serrar', 'atacar', 'conjurar', 'defender', 'cair', ...SLEEPING];

const REST: Pose = {
  hip: 0, torso: 0, head: 0, armN: [-6, 12, 0], armF: [8, 12, 0], legN: [-3, 0, 0], legF: [3, 0, 0],
  sway: 0, lift: 0, dx: 0, flat: true, away: false, eyes: 'abertos', hold: null,
};
const pose = (o: Partial<Pose>): Pose => ({ ...REST, ...o });
const TAU = Math.PI * 2;
/** Vai e volta entre 0 e 1. */
const wave = (t: number, per: number) => 0.5 - 0.5 * Math.cos((t / per) * TAU);
const ease = (k: number) => k * k * (3 - 2 * k);
/** Interpola uma lista de marcos [instante, valor]. */
const track = (k: number, ...keys: [number, number][]) => {
  const i = keys.findIndex(([at]) => at > k);
  if (i <= 0) return i === 0 ? keys[0][1] : keys[keys.length - 1][1];
  const [[a, x], [b, y]] = [keys[i - 1], keys[i]];
  return x + (y - x) * ease((k - a) / (b - a));
};

export interface PoseInput {
  /** Segundos. */
  t: number;
  /** Andamento de 0 a 1 dos golpes, da conjuração e da queda. Ausente, a pose roda em laço. */
  k?: number;
  cls?: HeroClass;
}

const work = (o: Partial<Pose>, hold: Prop): Pose => pose({ legN: [-10, -4, 0], legF: [14, -8, 0], hold, ...o });

const MAKE: Record<PoseId, (i: Required<PoseInput>) => Pose> = {
  parado: ({ t }) => { const b = wave(t, 3.2); return pose({ torso: b * 1.5, head: -b * 2, armN: [-6 - b * 3, 12 + b * 3, 0], armF: [8 + b * 3, 12 + b * 3, 0], sway: (b - 0.5) * 5 }); },
  andar: ({ t }) => gait(t, 0.9, 27, 34, 3),
  correr: ({ t }) => ({ ...gait(t, 0.56, 46, 74, 14), armN: [-Math.sin((t / 0.56) * TAU) * 50, 80, 0], armF: [Math.sin((t / 0.56) * TAU) * 50, 80, 0] }),
  sentar_chao: ({ t }) => { const b = wave(t, 3.6); return pose({ torso: -6 + b * 2, head: 4 - b * 3, armN: [-24, 10, 0], armF: [30, 30, 0], legN: [82, -96, 0], legF: [70, -60, 0], sway: b * 3 }); },
  sentar_banco: ({ t }) => { const b = wave(t, 3.4); return pose({ torso: 3 + b * 2, head: -b * 3, armN: [26, 34, 0], armF: [34, 34, 0], legN: [84, -84, 0], legF: [88, -84, 0], sway: b * 3 }); },
  deitar_chao: ({ t }) => { const b = wave(t, 4.2); return pose({ hip: -86, torso: b * 2, head: 8, armN: [20 + b * 4, 70, 0], armF: [-14, 10, 0], legN: [-2, 0, 0], legF: [26, -46, 0], flat: false, eyes: 'fechados' }); },
  deitar_cama: ({ t }) => { const b = wave(t, 4.2); return pose({ hip: -88, torso: b * 2, head: 4, armN: [24 + b * 5, 62, 0], armF: [18 + b * 5, 62, 0], legN: [0, 0, 0], legF: [6, -6, 0], flat: false, eyes: 'fechados' }); },
  dormir_sentado: ({ t }) => { const b = wave(t, 4.4); return pose({ torso: -10 + b * 2, head: 26 + b * 5, armN: [14, 40, 0], armF: [22, 44, 0], legN: [78, -70, 0], legF: [62, -40, 0], eyes: 'fechados' }); },
  comer: ({ t }) => { const b = wave(t, 1.5); return pose({ torso: 6 + b * 3, head: 4 + b * 4, armN: [30 + b * 22, 62 + b * 62, 0], armF: [34, 50, 0], legN: [84, -84, 0], legF: [88, -84, 0], hold: 'colher' }); },
  beber: ({ t }) => { const b = track((t % 3.2) / 3.2, [0, 0], [0.25, 1], [0.6, 1], [0.85, 0], [1, 0]); return pose({ torso: 3 - b * 9, head: -b * 12, armN: [30 + b * 32, 52 + b * 66, 0], armF: [30, 30, 0], legN: [84, -84, 0], legF: [88, -84, 0], hold: 'caneca' }); },
  conversar: ({ t }) => { const b = wave(t, 1.9); const c = wave(t + 0.6, 2.7); return pose({ torso: 2 + b * 2, head: -4 + c * 8, armN: [18 + b * 16, 56 + c * 40, c * 20], armF: [10 + c * 22, 34 + b * 44, 0], sway: b * 4 }); },
  treinar: ({ t, cls }) => ({ ...strike((t % 1.1) / 1.1, cls), hold: 'arma' }),
  estudar: ({ t }) => { const b = wave(t, 5); return pose({ torso: 5, head: 13 + b * 5, armN: [30, 86, 0], armF: [30, 80, 0], legN: [84, -84, 0], legF: [88, -84, 0], hold: 'livro' }); },
  martelar: ({ t }) => { const b = track((t % 0.9) / 0.9, [0, 0], [0.45, 1], [0.6, 0], [1, 0]); return work({ torso: 16 - b * 14, head: 6, armN: [60 + b * 84, 46 + b * 34, b * 20], armF: [44, 34, 0] }, 'martelo'); },
  mexer_panela: ({ t }) => { const a = (t / 1.3) * TAU; return work({ torso: 9 + Math.sin(a) * 2, head: 8, armN: [52 + Math.sin(a) * 9, 48 + Math.cos(a) * 12, 0], armF: [16, 60, 0] }, 'concha'); },
  mexer_caldeirao: ({ t }) => { const a = (t / 1.9) * TAU; return work({ torso: 13 + Math.sin(a) * 5, head: 6, armN: [60 + Math.sin(a) * 14, 34 + Math.cos(a) * 16, 0], armF: [64 + Math.sin(a) * 14, 30 + Math.cos(a) * 16, 0] }, 'vassoura'); },
  serrar: ({ t }) => { const b = wave(t, 0.75); return work({ torso: 24 + b * 6, head: 2, armN: [16 + b * 46, 74 - b * 46, 0], armF: [52, 22, 0] }, 'serra'); },
  alongar: ({ t }) => { const b = wave(t, 4); return pose({ torso: -5 * b, head: -12 * b, armN: [-6 - 138 * b, 12 * (1 - b), 0], armF: [8 + 138 * b, 12 * (1 - b), 0], lift: 0, eyes: b > 0.6 ? 'fechados' : 'abertos' }); },
  bocejar: ({ t }) => { const b = wave(t, 3); return pose({ torso: -4 * b, head: -14 * b, armN: [34 + 40 * b, 96 + 30 * b, 0], armF: [8, 12, 0], eyes: b > 0.35 ? 'fechados' : 'meio' }); },
  cocar_cabeca: ({ t }) => { const b = wave(t, 0.5); return pose({ head: 8, armN: [136, 104 + b * 16, 0], armF: [8, 20, 0] }); },
  olhar_janela: ({ t }) => { const b = wave(t, 5); return pose({ head: -6 - b * 4, armN: [-22, 44, 0], armF: [-18, 40, 0], away: true, sway: b * 4 }); },
  ajoelhar: ({ t }) => { const b = wave(t, 4.6); return pose({ torso: 9 + b * 2, head: 22 + b * 3, armN: [34, 74, 0], armF: [36, 70, 0], legN: [-4, -92, -50], legF: [84, -88, 0], flat: false, eyes: 'fechados' }); },
  comemorar: ({ t }) => { const b = Math.abs(Math.sin((t / 0.62) * Math.PI)); return pose({ torso: -3, head: -8, armN: [-136 - b * 12, 4, 0], armF: [136 + b * 12, 10, 0], legN: [-8 - b * 8, -b * 24, 0], legF: [10 + b * 12, -b * 30, 0], lift: b * 20, sway: -b * 12 }); },
  guarda: ({ t }) => { const b = wave(t, 1.9); return pose({ torso: 8 + b * 2, head: -5, armN: [18 + b * 4, 70, 0], armF: [44 + b * 3, 58, 0], legN: [-20, -10 - b * 4, 0], legF: [28, -24 - b * 4, 0], sway: -6 + b * 4, hold: 'arma' }); },
  atacar: ({ k, cls }) => ({ ...strike(k, cls), hold: 'arma' }),
  conjurar: ({ k, t }) => { const b = track(k, [0, 0], [0.45, 1], [0.7, 1], [1, 0.2]); return pose({ torso: -7 * b, head: -7 * b, armN: [60 + 84 * b, 40 - 22 * b, 0], armF: [60 + 30 * b, 40 - 20 * b, 0], legN: [-16, -6, 0], legF: [20, -14, 0], sway: Math.sin(t * 18) * 7 * b, lift: 5 * b, hold: 'arma' }); },
  defender: ({ t }) => { const b = wave(t, 0.5); return pose({ torso: 15, head: 7, armN: [6, 84, 0], armF: [64, 50 + b * 4, 0], legN: [-34, -18, 0], legF: [40, -48, 0], hold: 'arma' }); },
  ferido: ({ t }) => { const b = wave(t, 1.3); return pose({ torso: 24 + b * 5, head: 9 + b * 4, armN: [8, 22, 0], armF: [30, 104, 0], legN: [-22, -18, 0], legF: [32, -44, 0], eyes: 'meio', hold: 'arma' }); },
  cair: ({ k }) => { const b = ease(Math.min(1, k * 1.25)); return pose({ hip: -88 * b, torso: -10 * (1 - b) * b * 4, head: -12 + 20 * b, armN: [70 * (1 - b) - 26 * b, 24, 0], armF: [90 * (1 - b) + 30 * b, 20, 0], legN: [-6 + 10 * b, -30 * (1 - b), 0], legF: [30 * (1 - b) + 12 * b, -40 * (1 - b) - 22 * b, 0], flat: b < 0.3, eyes: k > 0.5 ? 'fechados' : 'meio', lift: Math.sin(b * Math.PI) * 16 }); },
};

function gait(t: number, per: number, swing: number, bend: number, lean: number): Pose {
  const a = (t / per) * TAU;
  const s = Math.sin(a);
  const c = Math.cos(a);
  // o joelho dobra quando a perna vem de trás para a frente
  return pose({
    torso: lean, head: -lean * 0.6, legN: [s * swing, -Math.max(0, c) * bend - 3, s > 0 ? 8 * s : 20 * s], legF: [-s * swing, -Math.max(0, -c) * bend - 3, s < 0 ? -8 * s : -20 * s],
    armN: [-s * swing * 0.85, 22, 0], armF: [s * swing * 0.85, 22, 0], lift: Math.abs(c) * bend * 0.06, sway: -6 - Math.abs(s) * 4,
  });
}

/** O golpe de cada classe, de 0 a 1: preparo, golpe, acompanhamento, volta à guarda. */
function strike(k: number, cls: HeroClass): Pose {
  const g = MAKE.guarda({ t: 0, k: 0, cls });
  const hit = track(k, [0, 0], [0.3, -1], [0.5, 1], [0.72, 0.9], [1, 0]);
  const back = Math.max(0, -hit);
  const on = Math.max(0, hit);
  const step: Partial<Pose> = { legN: [-20 - on * 18, -10 - back * 10, 0], legF: [28 + on * 16, -24 - on * 8, 0], dx: on * 12 - back * 7, sway: -hit * 14 };
  if (cls === 'arqueiro') {
    const pull = track(k, [0, 0], [0.42, 1], [0.5, 0], [1, 0]);
    return { ...g, torso: -3 - pull * 3, head: 0, armF: [90, 2, 0], armN: [74 - pull * 4, 18 + pull * 108, 0], legN: [-24, -4, 0], legF: [24, -8, 0], sway: -pull * 5 };
  }
  if (cls === 'mago') return { ...g, ...step, torso: 4 - back * 10 + on * 10, armN: [60 + back * 54 + on * 24, 50 - on * 42, 0], armF: [40 + on * 44, 50 - on * 30, 0] };
  if (cls === 'assassino') return { ...g, ...step, torso: 12 + on * 16 - back * 6, armN: [18 - back * 60 + on * 66, 70 + back * 30 - on * 62, 0], armF: [44 + back * 40 - on * 70, 60, 0], dx: on * 20 - back * 8 };
  if (cls === 'escudeiro') return { ...g, ...step, torso: 10 + on * 12 - back * 6, armF: [46 + on * 38 - back * 26, 56 - on * 46, 0], armN: [18 + on * 30, 74, 0] };
  return { ...g, ...step, torso: 8 - back * 16 + on * 18, armN: [18 + back * 134 + on * 34, 70 - back * 6 - on * 62, back * 20 - on * 34], armF: [44 - on * 50, 58, 0] };
}

/** Pose no instante dado. Pura: o mesmo tempo dá sempre o mesmo esqueleto. */
export function poseOf(id: PoseId, { t, k, cls = 'guerreiro' }: PoseInput): Pose {
  const loop = id === 'cair' ? 1 : (t % 1.2) / 1.2;
  return MAKE[id]({ t, k: Math.max(0, Math.min(1, k ?? loop)), cls });
}

/** Olhos fechados nesta hora? O intervalo entre piscadas é de cada um. */
export const blinking = (t: number, every: number) => t % every < 0.13;
