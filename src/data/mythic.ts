import type { StatMods } from '../types';

export type MythicPassiveId = 'sede' | 'muralha' | 'vento' | 'sangue_antigo' | 'olho_fatal' | 'furia_runica' | 'coroa' | 'eco_eterno';

export interface MythicPassive {
  id: MythicPassiveId;
  name: string;
  desc: string;
  mods: StatMods;
}

/** O que uma arma Mítica desperta com as vitórias. ATQ e INT andam juntos para servir a todas as classes. */
export const MYTHIC_PASSIVES: Record<MythicPassiveId, MythicPassive> = {
  sede: { id: 'sede', name: 'Sede de Batalha', desc: '+6% ATQ e INT', mods: { atk: 0.06, int: 0.06 } },
  muralha: { id: 'muralha', name: 'Muralha Viva', desc: '+8% DEF', mods: { def: 0.08 } },
  vento: { id: 'vento', name: 'Passo do Vento', desc: '+8% AGI', mods: { agi: 0.08 } },
  sangue_antigo: { id: 'sangue_antigo', name: 'Sangue Antigo', desc: '+8% HP', mods: { hp: 0.08 } },
  olho_fatal: { id: 'olho_fatal', name: 'Olho Fatal', desc: '+5% de crítico', mods: { crit: 0.05 } },
  furia_runica: { id: 'furia_runica', name: 'Fúria Rúnica', desc: '+4% ATQ e INT, +2% de crítico', mods: { atk: 0.04, int: 0.04, crit: 0.02 } },
  coroa: { id: 'coroa', name: 'Peso da Coroa', desc: '+5% HP e DEF', mods: { hp: 0.05, def: 0.05 } },
  eco_eterno: { id: 'eco_eterno', name: 'Eco Eterno', desc: '+3% em todos os atributos', mods: { hp: 0.03, atk: 0.03, def: 0.03, agi: 0.03, int: 0.03 } },
};

/** Vitórias na Torre em que a arma ganha uma passiva. */
export const MYTHIC_MILESTONES = [10, 25, 50, 100];
