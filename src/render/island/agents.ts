import { HOME_LAYOUT, layoutOf, type IslandLayout } from '../../game/islandLayout';
import type { BuildingId, GameState, Hero } from '../../types';
import { BONFIRE, PLAZA, PORTAL, bridgeRoute, isWalkable, randomWalkPoint, type Point } from './layout';
import type { EmoteKind } from './props';
import { traitAdd } from '../../game/heroes';
import { expeditionIds, awayReason } from '../../game/availability';
import { heightAt } from '../iso/isoGrid';
import { isoDepth, worldToIso } from '../iso/projection';

export type AgentMode = 'idle' | 'walk' | 'chat' | 'rest' | 'work' | 'march' | 'queue' | 'enter' | 'gone' | 'held' | 'door' | 'duel';
type Intent = 'wander' | 'duel' | 'rest' | 'chat' | 'work' | 'march' | 'enter';

export interface Agent {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Próximos pontos depois de (tx, ty): cabeceiras de ponte e destino. */
  path: Point[];
  /** Onde estava antes de ser erguido pela Mão. */
  home: Point | null;
  mode: AgentMode;
  intent: Intent;
  timer: number;
  facing: 1 | -1;
  walkT: number;
  actT: number;
  emote: { kind: EmoteKind; t: number; dur: number } | null;
  partner: string | null;
  work: BuildingId | null;
  slot: number;
  seat: number;
  marchIndex: number;
  alpha: number;
}

const SEATS = [
  [-17, -3], [19, -3], [-9, 11], [11, 11], [-24, 5], [26, 5], [0, 16], [-1, -14],
].map(([dx, dy]) => ({ x: BONFIRE.x + dx, y: BONFIRE.y + dy }));

const CHAT_EMOTES: EmoteKind[] = ['heart', 'note', 'excl', 'quest', 'dots', 'laugh', 'star', 'anger', 'sweat'];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export interface AgentEvents {
  hit?: (slot: number) => void;
  /** Golpe trocado na praça, em px de mundo. */
  clash?: (x: number, y: number) => void;
  entered?: (a: Agent) => void;
  /** Entrou num prédio pela Mão do Mestre e apareceu no posto. */
  settled?: (a: Agent) => void;
  marchDone?: () => void;
}

/** Lado para onde o boneco olha na vista isométrica (na tela, leste e norte ficam à direita). */
const toward = (a: Point, b: Point): 1 | -1 => (b.x - b.y > a.x - a.y ? 1 : -1);

/** IA visual dos bonecos. Não altera o estado do jogo: apenas reflete tarefas e expedição. */
export class AgentSystem {
  agents = new Map<string, Agent>();
  private marchDoneFired = false;
  private marchKey = '';
  private duelWinner = '';
  private marchStart = 0;

  constructor(private ev: AgentEvents = {}) {}

  private spawn(h: Hero): Agent {
    const p = this.stroll();
    return {
      id: h.id, x: p.x, y: p.y, tx: p.x, ty: p.y, path: [], home: null, mode: 'idle', intent: 'wander', timer: rnd(0.2, 2),
      facing: Math.random() < 0.5 ? 1 : -1, walkT: 0, actT: Math.random() * 3, emote: null, partner: null,
      work: null, slot: -1, seat: -1, marchIndex: -1, alpha: 1,
    };
  }

  /** Onde cada prédio está (muda quando o Mestre troca lotes). */
  layout: IslandLayout = HOME_LAYOUT;
  private free(x: number, y: number) {
    return isWalkable(x, y, this.layout);
  }
  private stroll() {
    return randomWalkPoint(Math.random, this.layout);
  }

  /** Prédios mudaram de lote: quem ficou dentro de uma parede sai andando, e quem trabalha vai ao posto novo. */
  private relocate(next: IslandLayout) {
    const old = this.layout;
    this.layout = next;
    for (const a of this.agents.values()) {
      if (a.marchIndex >= 0 || a.mode === 'held') continue;
      if (a.work) {
        const s = next.sites[a.work].slots[a.slot];
        if (a.mode !== 'door' && next.sites[a.work].plot !== old.sites[a.work].plot) this.walkTo(a, s.x, s.y, 'work');
      } else if (!this.free(a.x, a.y)) {
        Object.assign(a, this.stroll());
        this.setIdle(a, 0.5);
      }
    }
  }

  sync(state: GameState) {
    const layout = layoutOf(state);
    if (layout.key !== this.layout.key) this.relocate(layout);
    const exp = state.expedition;
    const inBattle = exp?.phase === 'battle';
    const climbers = expeditionIds(state);
    const party = new Set(climbers);
    const visible = state.heroes.filter((h) => h.alive && !(inBattle && party.has(h.id)) && awayReason(state, h.id) !== 'operacao');
    const ids = new Set(visible.map((h) => h.id));
    for (const id of [...this.agents.keys()]) if (!ids.has(id)) this.release(id, true);

    const key = exp && exp.phase === 'marching' ? `${exp.startedAt}` : '';
    if (key !== this.marchKey) {
      this.marchKey = key;
      this.marchDoneFired = false;
      this.marchStart = performance.now();
    }

    for (const h of visible) {
      let a = this.agents.get(h.id);
      if (!a) {
        a = this.spawn(h);
        this.agents.set(h.id, a);
      }
      if (a.mode === 'held') continue;
      if (key && party.has(h.id)) {
        if (a.marchIndex < 0) this.startMarch(a, climbers.indexOf(h.id));
        continue;
      }
      if (a.marchIndex >= 0) {
        a.marchIndex = -1;
        a.alpha = 1;
        this.setIdle(a, 0.5);
      }
      const want = h.task?.building ?? null;
      if (want !== a.work) {
        this.freeSocial(a);
        a.work = want;
        if (want) {
          a.slot = this.freeSlot(want, a.id);
          const s = this.layout.sites[want].slots[a.slot];
          // quem está entrando pela porta aparece direto no posto
          if (a.mode !== 'door') this.walkTo(a, s.x, s.y, 'work');
        } else {
          a.slot = -1;
          if (a.mode !== 'door') this.setIdle(a, 0.3);
        }
      }
    }
  }

  private release(id: string, remove: boolean) {
    const a = this.agents.get(id);
    if (!a) return;
    this.freeSocial(a);
    if (remove) this.agents.delete(id);
  }

  /** Duelo na praça: os dois correm para a arena, trocam golpes e quem venceu comemora. */
  duel(aId: string, bId: string, winnerId: string) {
    const pair = [aId, bId].map((id) => this.agents.get(id));
    if (pair.some((a) => !a || a.work || a.marchIndex >= 0 || a.mode === 'held' || a.mode === 'door')) return;
    this.duelWinner = winnerId;
    pair.forEach((a, i) => {
      this.freeSocial(a!);
      a!.emote = { kind: 'anger', t: 0, dur: 1 };
      this.walkTo(a!, PLAZA.x + (i ? 7 : -7), PLAZA.y + (i ? -7 : 7), 'duel');
    });
    pair[0]!.partner = bId;
    pair[1]!.partner = aId;
  }

  private freeSocial(a: Agent) {
    if (a.partner) {
      const p = this.agents.get(a.partner);
      if (p && p.partner === a.id) {
        p.partner = null;
        if (p.mode === 'chat' || p.intent === 'chat' || p.intent === 'duel') this.setIdle(p, 0.5);
      }
      a.partner = null;
    }
    a.seat = -1;
  }

  private freeSlot(b: BuildingId, self: string) {
    const used = new Set([...this.agents.values()].filter((x) => x.work === b && x.id !== self).map((x) => x.slot));
    const n = this.layout.sites[b].slots.length;
    for (let i = 0; i < n; i++) if (!used.has(i)) return i;
    return Math.floor(Math.random() * n);
  }

  private startMarch(a: Agent, index: number) {
    this.freeSocial(a);
    a.work = null;
    a.marchIndex = index;
    a.emote = { kind: 'excl', t: 0, dur: 1.2 };
    this.walkTo(a, PORTAL.x + (index % 2 ? 3 : -3), PORTAL.y + 34 + index * 9, 'march');
  }

  private walkTo(a: Agent, x: number, y: number, intent: Intent) {
    const [first, ...rest] = [...bridgeRoute(a, { x, y }), { x, y }];
    a.tx = first.x;
    a.ty = first.y;
    a.path = rest;
    a.intent = intent;
    a.mode = 'walk';
  }

  private setIdle(a: Agent, t: number) {
    a.mode = 'idle';
    a.intent = 'wander';
    a.timer = t;
  }

  /** Decide o que um herói livre faz a seguir. */
  private decide(a: Agent, h: Hero | undefined) {
    const r = Math.random();
    const tired = (h?.energy ?? 100) < 35;
    const social = h ? traitAdd(h, 'chat') : 0;
    if (h && h.satiety < 25 && Math.random() < 0.3) a.emote = { kind: 'food', t: 0, dur: 1.5 };
    if ((tired && r < 0.6) || (!tired && r > 0.82)) return this.goRest(a);
    if (r < 0.28 + social * 0.08 && this.tryChat(a)) return;
    const p = this.stroll();
    const nx = a.x + (p.x - a.x) * 0.6;
    const ny = a.y + (p.y - a.y) * 0.6;
    if (this.free(nx, ny)) this.walkTo(a, nx, ny, 'wander');
    else this.walkTo(a, p.x, p.y, 'wander');
  }

  private goRest(a: Agent) {
    const taken = new Set([...this.agents.values()].map((x) => x.seat));
    const free = SEATS.map((_, i) => i).filter((i) => !taken.has(i));
    if (!free.length) return this.setIdle(a, 2);
    a.seat = pickOne(free);
    this.walkTo(a, SEATS[a.seat].x, SEATS[a.seat].y, 'rest');
  }

  private tryChat(a: Agent): boolean {
    const others = [...this.agents.values()].filter(
      (o) => o.id !== a.id && !o.work && o.marchIndex < 0 && !o.partner && (o.mode === 'idle' || (o.mode === 'walk' && o.intent === 'wander')) && Math.hypot(o.x - a.x, o.y - a.y) < 180,
    );
    if (!others.length) return false;
    const o = pickOne(others);
    let mx = (a.x + o.x) / 2;
    let my = (a.y + o.y) / 2;
    if (!this.free(mx - 6, my) || !this.free(mx + 6, my)) ({ x: mx, y: my } = this.stroll());
    a.partner = o.id;
    o.partner = a.id;
    a.seat = -1;
    o.seat = -1;
    this.walkTo(a, mx - 6, my, 'chat');
    this.walkTo(o, mx + 6, my, 'chat');
    return true;
  }

  update(dt: number, heroes: Map<string, Hero>) {
    let marching = 0;
    let gone = 0;
    let queued = 0;
    for (const a of this.agents.values()) {
      if (a.emote) {
        a.emote.t += dt;
        if (a.emote.t > a.emote.dur) a.emote = null;
      }
      a.actT += dt;
      const h = heroes.get(a.id);
      switch (a.mode) {
        case 'idle':
          a.timer -= dt;
          if (a.timer <= 0 && !a.work && a.marchIndex < 0) this.decide(a, h);
          break;
        case 'walk':
          this.step(a, dt, a.intent === 'march' || a.intent === 'enter' ? 30 : a.intent === 'duel' ? 44 : a.intent === 'work' ? 26 : 18);
          break;
        case 'chat': {
          a.timer -= dt;
          const p = a.partner ? this.agents.get(a.partner) : null;
          if (p) a.facing = toward(a, p);
          if (!a.emote && Math.random() < dt * 0.9) a.emote = { kind: pickOne(CHAT_EMOTES), t: 0, dur: 1.3 };
          if (a.timer <= 0 || !p) {
            this.freeSocial(a);
            this.setIdle(a, rnd(0.5, 2));
          }
          break;
        }
        case 'duel': {
          const p = a.partner ? this.agents.get(a.partner) : null;
          if (!p || p.intent !== 'duel') {
            this.freeSocial(a);
            this.setIdle(a, 1);
            break;
          }
          a.facing = toward(a, p);
          // espera o outro chegar antes do primeiro golpe
          if (p.mode !== 'duel') break;
          a.timer -= dt;
          if (Math.floor(a.actT / 0.64) !== Math.floor((a.actT - dt) / 0.64)) this.ev.clash?.((a.x + p.x) / 2, (a.y + p.y) / 2);
          if (a.timer > 0) break;
          this.freeSocial(a);
          for (const x of [a, p]) {
            this.setIdle(x, 2.5);
            x.emote = { kind: x.id === this.duelWinner ? 'star' : 'sweat', t: 0, dur: 2.2 };
          }
          break;
        }
        case 'rest':
          a.timer -= dt;
          a.facing = toward(a, BONFIRE);
          if (!a.emote && Math.random() < dt * 0.25) a.emote = { kind: (h?.energy ?? 100) < 60 ? 'zzz' : 'note', t: 0, dur: 1.6 };
          if (a.timer <= 0) {
            a.seat = -1;
            this.setIdle(a, 0.5);
          }
          break;
        case 'work':
          if (a.work === 'training') {
            a.facing = 1;
            if (Math.floor(a.actT / 0.32) !== Math.floor((a.actT - dt) / 0.32) && Math.floor(a.actT / 0.32) % 2 === 0) this.ev.hit?.(a.slot);
          } else if (a.work === 'forge') {
            a.facing = toward(a, this.layout.anvil);
          } else if (a.work === 'alchemy') {
            a.facing = toward(a, this.layout.alembics[0]);
          } else if (a.work === 'kitchen') {
            a.facing = toward(a, this.layout.cauldron);
            if (!a.emote && Math.random() < dt * 0.08) a.emote = { kind: 'food', t: 0, dur: 1.4 };
          } else {
            if (a.work === 'mansion' && !a.emote && Math.random() < dt * 0.2) a.emote = { kind: 'zzz', t: 0, dur: 1.6 };
            a.facing = a.slot % 2 ? -1 : 1;
          }
          break;
        case 'door':
          a.timer -= dt;
          if (a.timer <= 0) {
            if (a.work) {
              const s = this.layout.sites[a.work].slots[a.slot];
              a.x = s.x;
              a.y = s.y;
              a.mode = 'work';
            } else this.setIdle(a, 1);
            this.ev.settled?.(a);
          }
          break;
        case 'queue':
          queued++;
          break;
        case 'enter':
          this.step(a, dt, 30);
          break;
        case 'gone':
          gone++;
          break;
      }
      if (a.marchIndex >= 0) marching++;
    }

    // Marcha: forma a fila e entra um por vez no portal.
    if (marching > 0) {
      const party = [...this.agents.values()].filter((a) => a.marchIndex >= 0).sort((x, y) => x.marchIndex - y.marchIndex);
      const timeout = performance.now() - this.marchStart > 20000;
      if (queued + gone === party.length || timeout) {
        const next = party.find((a) => a.mode === 'queue' || (timeout && a.mode !== 'gone' && a.mode !== 'enter'));
        const entering = party.some((a) => a.mode === 'enter');
        if (next && !entering) this.walkTo(next, PORTAL.x, PORTAL.y + 4, 'enter');
      }
      if (gone === party.length && !this.marchDoneFired) {
        this.marchDoneFired = true;
        this.ev.marchDone?.();
      }
    }
  }

  private step(a: Agent, dt: number, speed: number) {
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    a.walkT += dt;
    if (Math.abs(dx - dy) > 0.5) a.facing = dx > dy ? 1 : -1;
    if (d <= speed * dt || d < 0.5) {
      a.x = a.tx;
      a.y = a.ty;
      const next = a.path.shift();
      if (next) {
        a.tx = next.x;
        a.ty = next.y;
      } else this.arrive(a);
      return;
    }
    a.x += (dx / d) * speed * dt;
    a.y += (dy / d) * speed * dt;
  }

  private arrive(a: Agent) {
    switch (a.intent) {
      case 'wander':
        this.setIdle(a, rnd(1, 4));
        if (Math.random() < 0.12) a.emote = { kind: pickOne(['note', 'star', 'quest'] as EmoteKind[]), t: 0, dur: 1.2 };
        break;
      case 'rest':
        a.mode = 'rest';
        a.timer = rnd(6, 14);
        break;
      case 'chat': {
        const p = a.partner ? this.agents.get(a.partner) : null;
        if (!p) return this.setIdle(a, 1);
        a.mode = 'chat';
        a.timer = rnd(4, 7);
        if (p.mode === 'chat') p.timer = a.timer;
        else if (p.intent !== 'chat') {
          a.partner = null;
          this.setIdle(a, 1);
        }
        break;
      }
      case 'duel':
        a.mode = 'duel';
        a.timer = 3.5;
        a.actT = 0;
        break;
      case 'work':
        a.mode = 'work';
        break;
      case 'march':
        a.mode = 'queue';
        a.facing = 1;
        break;
      case 'enter':
        a.mode = 'gone';
        a.alpha = 0;
        this.ev.entered?.(a);
        break;
    }
  }

  /** Arraste manual. */
  hold(id: string) {
    const a = this.agents.get(id);
    if (!a || a.marchIndex >= 0) return false;
    this.freeSocial(a);
    a.home = { x: a.x, y: a.y };
    a.mode = 'held';
    return true;
  }

  drop(id: string, x: number, y: number) {
    const a = this.agents.get(id);
    if (!a) return;
    if (this.free(x, y)) {
      a.x = x;
      a.y = y;
    } else if (a.home) {
      // solto na água ou dentro de parede: volta para onde estava
      a.x = a.home.x;
      a.y = a.home.y;
    }
    a.emote = { kind: 'sweat', t: 0, dur: 1 };
    if (a.work) {
      const s = this.layout.sites[a.work].slots[a.slot];
      this.walkTo(a, s.x, s.y, 'work');
    } else this.setIdle(a, 1);
  }

  /** Solto sobre um prédio que aceitou a tarefa: some na porta e aparece no posto. */
  dropInside(id: string, door: Point) {
    const a = this.agents.get(id);
    if (!a) return;
    a.x = door.x;
    a.y = door.y;
    a.path = [];
    a.mode = 'door';
    a.timer = 0.6;
  }

  /** Boneco tocado em (sx, sy) da tela isométrica: o sprite fica acima do pé. */
  hitTest(sx: number, sy: number): Agent | null {
    let best: Agent | null = null;
    for (const a of this.agents.values()) {
      if (a.mode === 'gone' || a.mode === 'door') continue;
      const p = worldToIso(a.x, a.y, heightAt(a.x, a.y));
      if (Math.abs(sx - p.sx) <= 9 && sy >= p.sy - 24 && sy <= p.sy + 4 && (!best || isoDepth(a.x, a.y) > isoDepth(best.x, best.y))) best = a;
    }
    return best;
  }
}
