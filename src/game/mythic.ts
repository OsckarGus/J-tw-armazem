import type { EquipItem, Hero } from '../types';
import { MYTHIC_MILESTONES, MYTHIC_PASSIVES, type MythicPassiveId } from '../data/mythic';
import { addFeat } from './feats';
import { hashString } from './rng';

export const itemName = (i: EquipItem) => i.customName ?? i.name;

/** Batismo: 2 a 24 caracteres, só letras, espaço e hífen. Devolve o motivo da recusa, ou null. */
export function validateWeaponName(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 2 || name.length > 24) return 'O nome precisa ter de 2 a 24 caracteres.';
  if (!/^\p{L}[\p{L} -]*$/u.test(name)) return 'Use só letras, espaço e hífen, começando por uma letra.';
  return null;
}

/** Passiva do marco: sempre a mesma para a mesma arma, sem repetir as que ela já tem. */
export function mythicPassive(itemId: string, milestone: number, owned: MythicPassiveId[] = []): MythicPassiveId {
  const pool = (Object.keys(MYTHIC_PASSIVES) as MythicPassiveId[]).filter((id) => !owned.includes(id));
  return pool[hashString(`${itemId}${milestone}`) % pool.length];
}

/** Soma uma vitória na Torre às peças Míticas equipadas; nos marcos, elas evoluem. */
export function creditVictory(hero: Hero, now: number): { hero: Hero; evolved: string[] } {
  const evolved: string[] = [];
  let next = hero;
  for (const slot of ['weapon', 'armor'] as const) {
    const old = next.equipment[slot];
    if (old.quality !== 'mitica') continue;
    const victories = (old.victories ?? 0) + 1;
    const passives = [...(old.passives ?? [])];
    let item: EquipItem = { ...old, victories };
    if (MYTHIC_MILESTONES.includes(victories)) {
      const id = mythicPassive(old.id ?? old.name, victories, passives);
      item = { ...item, passives: [...passives, id] };
      evolved.push(`${itemName(item)} chegou a ${victories} vitórias e despertou ${MYTHIC_PASSIVES[id].name} (${MYTHIC_PASSIVES[id].desc}).`);
      next = addFeat(next, { at: now, kind: 'arma_evoluiu', text: evolved[evolved.length - 1] });
    }
    next = { ...next, equipment: { ...next.equipment, [slot]: item } };
  }
  return { hero: next, evolved };
}
