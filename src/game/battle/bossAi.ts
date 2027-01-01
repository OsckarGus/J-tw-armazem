import { ALL_CHAPTERS } from '../towerLore';
import { writtenBets } from '../bets';
import type { BattleEngine, Unit } from './engine';

const MAX_SUMMONS = 4;
const CHAPTER_BOSSES = new Set<string>(ALL_CHAPTERS.map((c) => c.boss));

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

const living = (eng: BattleEngine) => eng.heroes.filter((h) => !h.dead);
const strongest = (eng: BattleEngine) => living(eng).sort((a, b) => Math.max(b.atk, b.int) - Math.max(a.atk, a.int))[0];

/** Anuncia a habilidade e para um instante, como nas outras. */
function cast(eng: BattleEngine, u: Unit, name: string, color: string) {
  u.castT = 0.6;
  eng.bossSkill(u, name, color);
}

/** Troca de lugar quem está mais à frente com quem está mais atrás. */
function shuffleGrid(eng: BattleEngine) {
  const line = living(eng).sort((a, b) => b.formX - a.formX || a.y - b.y);
  if (line.length < 2) return false;
  const [a, b] = [line[0], line[line.length - 1]];
  const spot = { x: a.x, y: a.y, formX: a.formX, cell: a.cell };
  Object.assign(a, { x: b.x, y: b.y, formX: b.formX, cell: b.cell });
  Object.assign(b, spot);
  return true;
}

/** A onda recua a grade uma fileira por alguns segundos. */
function tide(eng: BattleEngine, u: Unit) {
  for (const h of living(eng)) {
    h.x = Math.max(eng.camX + 12, h.x - 34);
    h.timers.row ??= h.cell?.row ?? 0;
    if (h.cell) h.cell = { ...h.cell, row: Math.min(2, h.cell.row + 1) as 0 | 1 | 2 };
  }
  u.timers.ebb = eng.time + 6;
}
function ebb(eng: BattleEngine) {
  for (const h of eng.heroes) if (h.cell && h.timers.row !== undefined) {
    h.cell = { ...h.cell, row: h.timers.row as 0 | 1 | 2 };
    delete h.timers.row;
  }
}

/** Ordens do Mestre, dadas pelo 6º Mestre aos monstros. */
function enemyOrder(eng: BattleEngine, u: Unit) {
  const turn = (u.timers.turn = (u.timers.turn ?? -1) + 1) % 4;
  const allies = eng.enemies.filter((e) => !e.dead);
  if (turn === 0) {
    const prey = living(eng).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (prey) prey.timers.marked = eng.time + 5;
    cast(eng, u, 'Ordem: Focar', '#f97316');
  } else if (turn === 1) {
    for (const e of allies) e.timers.guarded = eng.time + 4;
    cast(eng, u, 'Ordem: Postura Defensiva', '#60a5fa');
  } else if (turn === 2) {
    for (const e of allies) e.timers.rush = eng.time + 6;
    cast(eng, u, 'Ordem: Avançar!', '#facc15');
  } else {
    for (const e of allies) {
      const amount = e.maxHp * 0.06 * eng.healMult;
      e.hp = Math.min(e.maxHp, e.hp + amount);
      eng.events.push({ type: 'heal', x: e.x, y: e.y - 20, amount: Math.round(amount) });
    }
    cast(eng, u, 'Ordem: Pulso de Cura', '#4ade80');
  }
}

/** Muda de fase ao cruzar um limite de vida. */
function nextPhase(eng: BattleEngine, u: Unit, at: number, to: 2 | 3, atk: number, name: string) {
  if (u.phase !== to - 1 || u.hp >= u.maxHp * at) return false;
  u.phase = to;
  u.atk *= atk;
  u.agi += 3;
  u.castT = 1.2;
  u.name = name;
  eng.events.push({ type: 'phase', unit: u });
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

  // Mecânicas letais comuns a todos os chefes de capítulo:
  // Execução no herói mais ferido e Fúria após 50 s de luta.
  if (CHAPTER_BOSSES.has(u.monster as string)) {
    if (!u.timers.enraged && eng.time - (u.timers.spawnAt ??= eng.time) > 50) {
      u.timers.enraged = 1;
      u.atk *= 1.5;
      u.agi += 6;
      eng.bossSkill(u, 'FÚRIA', '#dc2626');
    }
    if (ready(u, 'exec', dt, 8)) {
      const prey = eng.heroes.filter((h) => !h.dead).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (prey && prey.hp < prey.maxHp * 0.45) {
        u.timers.exec = 10;
        u.castT = 0.6;
        eng.bossSkill(u, 'Execução', '#991b1b');
        eng.hit(u, prey, u.atk, false, 2.2);
        return true;
      }
      u.timers.exec = 1;
    }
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

    case 'arquivista':
      if (ready(u, 'silence', dt, 3)) {
        u.timers.silence = 11;
        u.castT = 0.7;
        eng.bossSkill(u, 'Silêncio do Arquivo', '#d6d3d1');
        for (const h of eng.heroes) if (!h.dead) for (const s of h.skills) s.cd += 4;
        return true;
      }
      if (ready(u, 'pages', dt, 6) && inRange) {
        u.timers.pages = 7;
        slam(eng, u, 0.85, 'Páginas Cortantes', '#fef3c7');
        return true;
      }
      return false;

    case 'reflexo':
      if (ready(u, 'mirror', dt, 4)) {
        u.timers.mirror = 12;
        u.reflect = 0.2;
        u.timers.mirrorEnd = eng.time + 4;
        u.castT = 0.6;
        eng.bossSkill(u, 'Espelho Distorcido', '#a5b4fc');
        return true;
      }
      if (u.reflect > 0 && eng.time > (u.timers.mirrorEnd ?? 0)) u.reflect = 0;
      if (ready(u, 'echoes', dt, 2)) {
        u.timers.echoes = 14;
        const pool = eng.echoPool();
        const alive = eng.enemies.filter((e) => e.summoned && !e.dead).length;
        if (alive < 4) {
          u.castT = 0.6;
          eng.bossSkill(u, 'Chamado dos Ecos', '#a78bfa');
          for (let i = 0; i < 2; i++) {
            if (pool.length) eng.spawnEcho(pool[(eng.time * 7 + i) % pool.length | 0], u.x + 24 + i * 10, 116 + i * 22);
            else eng.spawnSummon('ghost', u.x + 24 + i * 10, 116 + i * 22);
          }
          return true;
        }
      }
      return false;

    case 'comandante':
      if (ready(u, 'shout', dt, 3)) {
        u.timers.shout = 12;
        u.castT = 0.6;
        eng.bossSkill(u, 'Grito Renegado', '#ef4444');
        for (const e of eng.enemies) if (!e.dead && (e.timers.shouts ?? 0) < 2) {
          e.atk *= 1.25;
          e.timers.shouts = (e.timers.shouts ?? 0) + 1;
        }
        summon(eng, u, 'skeleton', 2, 'Heróis Abandonados', '#fca5a5');
        return true;
      }
      return false;

    case 'valquiria': {
      if (u.hp < u.maxHp * 0.5 && ready(u, 'wings', dt, 1)) {
        u.timers.wings = 15;
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.08);
        eng.bossSkill(u, 'Asas Restauradoras', '#fef9c3');
        eng.events.push({ type: 'heal', x: u.x, y: u.y - 30, amount: Math.round(u.maxHp * 0.08) });
        return true;
      }
      if (ready(u, 'dive', dt, 4)) {
        u.timers.dive = 8;
        const prey = eng.heroes.filter((h) => !h.dead).sort((a, b) => a.hp - b.hp)[0];
        if (prey) {
          u.x = prey.x + 14;
          u.y = prey.y;
          u.castT = 0.6;
          eng.bossSkill(u, 'Mergulho da Valquíria', '#fde047');
          eng.events.push({ type: 'aoe', x: prey.x, y: prey.y, color: '#fde047', radius: 30 });
          eng.hit(u, prey, u.atk, false, 1.5);
          return true;
        }
      }
      return false;
    }

    case 'arquiteto':
      if (u.phase === 1 && u.hp < u.maxHp * 0.5) {
        u.phase = 2;
        u.atk *= 1.3;
        u.agi += 5;
        u.castT = 1.2;
        u.shield = u.maxHp * 0.12;
        u.name = 'O Arquiteto — Regras Reescritas';
        eng.rulesRewritten = true;
        eng.events.push({ type: 'phase', unit: u });
        summon(eng, u, 'ghost', 2, 'Processos do Sistema', '#22d3ee');
        return true;
      }
      if (ready(u, 'collapse', dt, 5)) {
        u.timers.collapse = u.phase === 2 ? 5 : 8;
        slam(eng, u, u.phase === 2 ? 0.8 : 0.65, u.phase === 2 ? 'Colapso do Sistema' : 'Linha de Código', '#22d3ee');
        return true;
      }
      return false;

    // ------------------------------------------------ Arco 3
    case 'crupie':
      if (ready(u, 'deal', dt, 6)) {
        u.timers.deal = 15;
        if (shuffleGrid(eng)) {
          cast(eng, u, 'Embaralhar', '#34d399');
          return true;
        }
      }
      if (ready(u, 'cards', dt, 4) && inRange) {
        u.timers.cards = 8;
        slam(eng, u, 0.7, 'Chuva de Cartas', '#fbbf24');
        return true;
      }
      return false;

    case 'vigia':
      if (ready(u, 'mark', dt, 3)) {
        u.timers.mark = 10;
        const prey = strongest(eng);
        if (prey) prey.timers.marked = eng.time + 6;
        cast(eng, u, 'Olhar Fixo', '#f472b6');
        return true;
      }
      if (ready(u, 'beam', dt, 6) && inRange) {
        u.timers.beam = 8;
        slam(eng, u, 0.7, 'Mil Olhares', '#c4b5fd');
        return true;
      }
      return false;

    case 'tecela':
      if (ready(u, 'sew', dt, 4)) {
        u.timers.sew = 9;
        // cada morto só volta uma vez
        const fallen = eng.enemies.filter((e) => e.dead && !e.boss && !e.timers.sewn).slice(-3);
        fallen.forEach((e, i) => {
          Object.assign(e, { dead: false, deathT: 0, hp: e.maxHp * 0.5, x: u.x + 20 + i * 12, y: 116 + i * 20, poison: null, fleeing: false });
          e.timers.sewn = 1;
        });
        if (fallen.length) {
          cast(eng, u, 'Costurar Almas', '#f0abfc');
          return true;
        }
      }
      if (ready(u, 'needles', dt, 6) && inRange) {
        u.timers.needles = 7;
        slam(eng, u, 0.75, 'Mil Agulhas', '#f5d0fe');
        return true;
      }
      return false;

    case 'mestre_caido':
      if (ready(u, 'command', dt, 3)) {
        u.timers.command = 6;
        enemyOrder(eng, u);
        return true;
      }
      return false;

    case 'juiz':
      if (ready(u, 'scales', dt, 12)) {
        u.timers.scales = 20;
        const all = living(eng);
        const mean = all.reduce((n, h) => n + h.hp / h.maxHp, 0) / all.length;
        for (const h of all) h.hp = Math.max(1, h.maxHp * mean);
        cast(eng, u, 'Balança Igual', '#fbbf24');
        return true;
      }
      if (ready(u, 'gavel', dt, 5) && inRange) {
        u.timers.gavel = 7;
        slam(eng, u, 0.85, 'Martelo da Sentença', '#fde68a');
        return true;
      }
      return false;

    // ------------------------------------------------ Arco 4
    case 'raiz':
      if (ready(u, 'grip', dt, 4)) {
        u.timers.grip = 12;
        const prey = strongest(eng);
        if (prey) prey.timers.rooted = eng.time + 3;
        cast(eng, u, 'Abraço da Raiz', '#84cc16');
        return true;
      }
      if (ready(u, 'quake', dt, 6) && inRange) {
        u.timers.quake = 7;
        slam(eng, u, 0.85, 'Terra Partida', '#a3e635');
        return true;
      }
      return false;

    case 'leviata':
      if (u.timers.ebb && eng.time > u.timers.ebb) {
        u.timers.ebb = 0;
        ebb(eng);
      }
      if (ready(u, 'wave', dt, 5)) {
        u.timers.wave = 12;
        slam(eng, u, 0.6, 'Onda sem Margem', '#38bdf8');
        tide(eng, u);
        return true;
      }
      return false;

    case 'escriba':
      if (!u.timers.wrote && ready(u, 'write', dt, 2)) {
        u.timers.wrote = 1;
        cast(eng, u, 'Contrato Duplo', '#fb923c');
        eng.writeBets(writtenBets(eng.seed, 0, 2));
        return true;
      }
      if (ready(u, 'clause', dt, 6) && inRange) {
        u.timers.clause = 7;
        slam(eng, u, 0.85, 'Cláusula de Fogo', '#f97316');
        return true;
      }
      return false;

    case 'gemeos': {
      const twin = eng.enemies.find((e) => e !== u && e.boss && !e.dead);
      if (!twin && !u.timers.alone) {
        u.timers.alone = 1;
        u.atk *= 1.35;
        u.agi += 5;
        cast(eng, u, 'Luto do Gêmeo', '#ef4444');
        return true;
      }
      if (twin && ready(u, 'pact', dt, 6)) {
        u.timers.pact = 12;
        twin.shield = Math.min(twin.maxHp * 0.3, twin.shield + twin.maxHp * 0.12);
        cast(eng, u, 'Pacto de Irmãos', '#a5b4fc');
        eng.events.push({ type: 'shield', x: twin.x, y: twin.y - 20, amount: Math.round(twin.maxHp * 0.12) });
        return true;
      }
      if (ready(u, 'verdict', dt, 7) && inRange) {
        u.timers.verdict = 9;
        slam(eng, u, 0.6, 'Voto Contrário', '#c7d2fe');
        return true;
      }
      return false;
    }

    case 'primeiro':
      if (nextPhase(eng, u, 0.66, 2, 1.15, 'O Primeiro Administrador, de Pé')) {
        u.shield = u.maxHp * 0.1;
        return true;
      }
      if (nextPhase(eng, u, 0.33, 3, 1.15, 'O Primeiro Administrador, Sem Regras')) return true;
      if (u.phase === 3 && ready(u, 'rules', dt, 0)) {
        u.timers.rules = 20;
        u.timers.turn = (u.timers.turn ?? 0) + 1;
        cast(eng, u, 'Nova Aposta', '#f8fafc');
        eng.writeBets(writtenBets(eng.seed, u.timers.turn, 1));
        return true;
      }
      if (ready(u, 'decree', dt, 5) && inRange) {
        u.timers.decree = u.phase === 3 ? 6 : 8;
        slam(eng, u, 0.6 + u.phase * 0.1, 'Decreto do Trono Vazio', '#fde68a');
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
