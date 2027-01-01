import type { IconName } from '../components/ui/Icon';

/** Regras que os Administradores impõem a uma luta (Andar 51 em diante). */
export type BetId = 'sem_magia' | 'gravidade' | 'cura' | 'nevoa' | 'silencio';

export const BETS: Record<BetId, { name: string; desc: string; icon: IconName }> = {
  sem_magia: { name: 'Sem Magia', desc: 'Os heróis só dão o ataque básico.', icon: 'book' },
  gravidade: { name: 'Gravidade Dupla', desc: 'Todos andam 40% mais devagar e atacam 25% mais devagar.', icon: 'stone' },
  cura: { name: 'Cura Reduzida', desc: 'Toda cura vale metade.', icon: 'heart' },
  nevoa: { name: 'Névoa', desc: 'Quem ataca de longe perde 40% do alcance.', icon: 'eye' },
  silencio: { name: 'Silêncio do Mestre', desc: 'As Ordens do Mestre não chegam ao grupo.', icon: 'lock' },
};
export const BET_IDS = Object.keys(BETS) as BetId[];

/** Multiplicadores de cada regra, usados pelo motor. */
export const BET_RULES = { speed: 0.6, attack: 1.25, heal: 0.5, range: 0.6 };

export const BET_FLOOR = 51;
/** Chance nos andares sem chefe; nos de chefe é certa. */
export const BET_CHANCE = 0.4;
