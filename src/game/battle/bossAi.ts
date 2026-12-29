import type { BattleEngine, Unit } from './engine';

const MAX_SUMMONS = 4;

/** Habilidade com recarga própria guardada no chefe. */
function ready(u: Unit, key: string, dt: number, first: number): boolean {
  u.timers[key] = (u.timers[key] ?? first) - dt;
  return u.timers[key] <= 0;
}

function slam(eng: BattleEngine, u: Unit, power: number, name: string, color: string) {
  u.castT = 0.6;
  eng.bossSkill(u, name, color);
  eng.events.push({ type: 'aoe', x: u.x, y: u.y, color, radius: 70 });
  for (const h of eng.heroes) if (!h.dead) eng.hit(u, h, u.atk * power, false);
}

function shield(eng: BattleEngine, u: Unit, frac: number, name: string, color: string) {
  u.shield = Math.min(u.maxHp * 0.4, u.shield + u.maxHp * frac);
  u.castT = 0.5;
  eng.bossSkill(u, name, color);
  eng.events.push({ type: 'shield', x: u.x, y: u.y - 20, amount: Math.round(u.maxHp * frac) });
}

function summon(eng: BattleEngine, u: Unit, kind: 'skeleton' | 'ghost', n: number, name: string, color: string) {
  const alive = eng.enemies.filter((e) => e.summoned && !e.dead).length;
  const count = Math.min(n, MAX_SUMMONS - alive);
  if (count <= 0) return false;
  u.castT = 0.6;
  eng.bossSkill(u, name, color);
  for (let i = 0; i < count; i++) eng.spawnSummon(kind, u.x + 24 + i * 10, 116 + i * 22);
  return true;
}

/**
 * IA dos chefes de capítulo. Retorna true se o chefe usou uma habilidade neste quadro
 * (nesse caso ele não faz o ataque básico). Golpes em área exigem estar perto (`inRange`).
 */
export function bossAct(eng: BattleEngine, u: Unit, dt: number, inRange: boolean): boolean {
  // Efeitos temporários
  if (u.buffT > 0) {
    u.buffT -= dt;
    if (u.buffT <= 0) u.def = u.baseDef;
  }

  switch (u.monster) {
    case 'sentinela':
      if (ready(u, 'shell', dt, 4)) {
        u.timers.shell = 12;
        shield(eng, u, 0.18, 'Carcaça Endurecida', '#94a3b8');
        return true;
      }
      if (ready(u, 'slam', dt, 6) && inRange) {
        u.timers.slam = 7;
        slam(eng, u, 0.8, 'Pisão de Ferro', '#f97316');
        return true;
      }
      return false;

    case 'capataz':
      if (ready(u, 'crystal', dt, 2)) {
        u.timers.crystal = 10;
        shield(eng, u, 0.22, 'Escudo de Cristal', '#67e8f9');
        return true;
      }
      if (ready(u, 'shatter', dt, 7) && inRange) {
        u.timers.shatter = 7;
        slam(eng, u, 1, 'Estilhaço Pálido', '#a5f3fc');
        return true;
      }
      return false;

    case 'vane':
      if (ready(u, 'archers', dt, 1.5)) {
        u.timers.archers = 12;
        if (summon(eng, u, 'skeleton', 2, 'Arqueiros Espectrais', '#a5b4fc')) return true;
      }
      if (ready(u, 'guard', dt, 8)) {
        u.timers.guard = 14;
        u.def = u.baseDef * 1.8;
        u.buffT = 5;
        u.castT = 0.5;
        eng.bossSkill(u, 'Guarda Erguida', '#fbbf24');
        return true;
      }
      return false;

    case 'arcebispo':
      if (ready(u, 'curse', dt, 2.5)) {
        u.timers.curse = 9;
        u.castT = 0.7;
        eng.bossSkill(u, 'Maldição Cinzenta', '#a1a1aa');
        eng.events.push({ type: 'aoe', x: eng.camX + 110, y: 132, color: '#71717a', radius: 80 });
        for (const h of eng.heroes) {
          if (h.dead) continue;
          h.poison = { dps: u.atk * 0.22, t: 5 };
          // Dreno de energia: atrasa as habilidades dos heróis.
          for (const s of h.skills) s.cd += 2;
        }
        return true;
      }
      return false;

    case 'soberano':
      if (u.phase === 1 && u.hp < u.maxHp * 0.5) {
        u.phase = 2;
        u.atk *= 1.35;
        u.agi += 4;
        u.speed *= 1.3;
        u.castT = 1.2;
        u.shield = u.maxHp * 0.15;
        u.name = 'Soberano Selado — Selo Rompido';
        eng.events.push({ type: 'phase', unit: u });
        summon(eng, u, 'ghost', 2, 'Corte Cristalizada', '#c084fc');
        return true;
      }
      if (ready(u, 'slam', dt, 6) && inRange) {
        u.timers.slam = u.phase === 2 ? 5 : 8;
        slam(eng, u, u.phase === 2 ? 0.85 : 0.75, u.phase === 2 ? 'Fúria do Rei' : 'Decreto Real', u.phase === 2 ? '#ef4444' : '#fbbf24');
        return true;
      }
      return false;

    default:
      // Chefes antigos da V1: pisão simples.
      if (ready(u, 'slam', dt, 6) && inRange) {
        u.timers.slam = 8;
        slam(eng, u, 0.9, 'Pisão', '#ef4444');
        return true;
      }
      return false;
  }
}
