import { nounOf } from '../game/sex';
import type { GameState, Hero, StatMods } from '../types';
import { HOME_WORLDS } from './memories';

export type MasterTitleId = 'inabalavel' | 'senhor_torre' | 'arquiteto' | 'pai_caidos' | 'sem_penalidade';
export type HeroTitleId = 'desafiante' | 'cacador' | 'inquebravel' | 'veterano' | 'batizado' | 'marcado_portal' | 'salvador';

/** Bônus do título do Mestre, somado onde cada regra acontece. */
export interface MasterTitleMods {
  energy?: number;
  gold?: number;
  production?: number;
  faith?: number;
  promotion?: number;
}

interface TitleInfo<Id, Mods> {
  id: Id;
  name: string;
  /** Como se conquista. */
  how: string;
  bonus: string;
  mods: Mods;
}

export const MASTER_TITLES: Record<MasterTitleId, TitleInfo<MasterTitleId, MasterTitleMods>> = {
  inabalavel: { id: 'inabalavel', name: 'Inabalável', how: '30 dias seguidos concluídos na Disciplina', bonus: '+1 Energia do Mestre máxima', mods: { energy: 1 } },
  senhor_torre: { id: 'senhor_torre', name: 'Senhor da Torre', how: 'Vencer o Andar 25', bonus: '+10% de Ouro na Torre, nas Masmorras e nas Operações', mods: { gold: 0.1 } },
  arquiteto: { id: 'arquiteto', name: 'Arquiteto', how: 'Todos os prédios no nível 5', bonus: '+10% de produção em todos os prédios', mods: { production: 0.1 } },
  pai_caidos: { id: 'pai_caidos', name: 'Pai dos Caídos', how: '10 heróis no Memorial', bonus: '+5 de Fé ao vencer na Torre', mods: { faith: 5 } },
  sem_penalidade: { id: 'sem_penalidade', name: 'Sem Penalidade', how: '60 dias sem cair na Zona de Penalidade', bonus: '−10% no custo da Câmara de Promoção', mods: { promotion: -0.1 } },
};

export const HERO_TITLES: Record<HeroTitleId, TitleInfo<HeroTitleId, StatMods>> = {
  desafiante: { id: 'desafiante', name: 'Desafiante da Morte', how: 'Vencer uma batalha tendo chegado a 1% de HP ou menos', bonus: '+5% de crítico', mods: { crit: 0.05 } },
  cacador: { id: 'cacador', name: 'Caçador de Chefes', how: 'Vencer 10 chefes da Torre', bonus: '+8% ATQ e INT', mods: { atk: 0.08, int: 0.08 } },
  inquebravel: { id: 'inquebravel', name: 'Inquebrável', how: 'Sobreviver a uma crise de Sanidade', bonus: 'Recupera Sanidade até 110', mods: {} },
  veterano: { id: 'veterano', name: 'Veterano', how: 'Sobreviver a 50 andares', bonus: '+5% em todos os atributos', mods: { hp: 0.05, atk: 0.05, def: 0.05, agi: 0.05, int: 0.05 } },
  batizado: { id: 'batizado', name: 'Batizado em Sangue', how: 'Primeira vitória na Torre com uma arma Mítica', bonus: '+3% ATQ e INT', mods: { atk: 0.03, int: 0.03 } },
  marcado_portal: { id: 'marcado_portal', name: 'Marcado pelo Portal', how: 'Ficar de pé até o fim num Portal Vermelho (25% de chance)', bonus: '+5% HP e DEF', mods: { hp: 0.05, def: 0.05 } },
  salvador: { id: 'salvador', name: 'Salvador do Mundo Natal', how: 'Completar a História Pessoal', bonus: '+5% HP e +5% ATQ', mods: { hp: 0.05, atk: 0.05 } },
};

/** O Salvador leva o nome do próprio mundo. */
export const heroTitles = (h: Pick<Hero, 'homeWorld' | 'id' | 'sex'>) =>
  Object.values(HERO_TITLES).map((t) => ({ ...t, name: nounOf(h, t.id === 'salvador' ? `Salvador ${HOME_WORLDS[h.homeWorld].of}` : t.name) }));

/** Valor do título equipado pelo Mestre para uma regra (0 sem título). */
export const masterTitleMod = (state: Pick<GameState, 'master'>, key: keyof MasterTitleMods): number => {
  const id = state.master.titles?.equipped;
  return (id && MASTER_TITLES[id]?.mods[key]) || 0;
};

export const heroTitle = (h: Pick<Hero, 'titles' | 'homeWorld' | 'id' | 'sex'>) => heroTitles(h).find((t) => t.id === h.titles?.equipped);
