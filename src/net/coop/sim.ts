// The co-op room: the authoritative world for two to four players. It owns the enemies (the very same Enemy
// class and AI the solo game uses), spawning, bosses, the team's experience, downs and revives, and
// the result. Each player owns their own cube: where it is, what their gun and blade hit, and whether
// they parried a blow, all judged on their own screen and reported here. Runs in the Durable Object
// and, for practice against a bot, in the browser.
import { Halls } from '../../game/halls';
import { Climb } from '../../game/climb';
import { Core } from '../../game/core';
import { isDuelist, isLast } from '../../game/last';
import { BROKEN_T } from '../../game/kings';
import { TAU, rand } from '../../engine/math';
import { Enemy, SPECS, type EType } from '../../game/enemies';
import type { Zone } from '../../game/zones';
import { crowdCap, oneOnOne, fallen, pickFoe, raised, swarmOf, thin, worldById, type WorldDef } from '../../game/worlds';
import { ESTATES, ETYPES, MAX_PLAYERS, SPOTS, r1, type CMsg, type ESnap, type Ev, type Loadout, type PSnap, type Snap } from './protocol';


/** by how many cubes are playing (0..4): more of everything, while each still levels and earns at the same pace */
const TEAM = {
  hp: [1, 1, 1.35, 1.7, 2.1],
  rate: [1, 1, 1.5, 1.9, 2.2],
  cap: [1, 1, 1.4, 1.55, 1.7],
  boss: [1, 1, 1.7, 2.4, 3.1],
  xp: [1, 1, 0.7, 0.55, 0.48],
  gold: [1, 1, 1, 0.79, 0.68],
  swarm: [10, 10, 10, 8, 7],
  /** how many more may be winding up a blow, or have shots in the air, at once */
  attackers: [0, 0, 0, 2, 4],
  shots: [1, 1, 1, 1.3, 1.6],
};
/** half of the widest screen, and a little more: what appears outside this box is seen by nobody */
const VIEW_X = 252;
const VIEW_Y = 124;
/** a cube has run on for about this long (s) before it sees what the room has just made */
const AHEAD = 0.3;
/** farther than this in one tick is not walking */
const JUMP = 24;
const REVIVE_S = 3;
const REVIVE_R = 24;

export interface Seat {
  s: number;
  load: Loadout;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
  hp: number;
  mx: number;
  down: boolean;
  rv: number;
  online: boolean;
  /** when this position was reported */
  at: number;
  /** the last blow of theirs taken into account */
  n: number;
}

interface HShot {
  sid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** lobbed shells burst where they land */
  lob?: { tx: number; ty: number; t: number; dur: number; n: number; dmg: number; c: number };
  owner: number;
}

/** what Enemy.update expects of a Run, pointed at the cube it is going after */
interface EnemyHost {
  player: Seat;
  enemies: Enemy[];
  fx: unknown;
  attackers(): number;
  attackCap(): number;
  hostileShots(): number;
  shotCap(): number;
  enemyShot(x: number, y: number, vx: number, vy: number, dmg: number, r: number, c: number, kind?: 'crescent' | 'blade', force?: boolean): void;
  lobShot(sx: number, sy: number, tx: number, ty: number, dmg: number, dur: number, c: number, n: number): void;
  sawShot(e: Enemy, a: number): void;
  wave(x: number, y: number, r0: number, v: number, max: number, dmg: number, c: number): void;
  zone(z: Omit<Zone, 't' | 'hit' | 'cd'>): void;
  clearSky(): void;
  bossFell(e: Enemy): void;
  meleeStrike(e: Enemy, dmg: number, hx: number, hy: number): void;
  shake(a: number, sure?: boolean): void;
  hitstop(t: number, sure?: boolean): void;
}

/** effects belong to the screens, not the room: every call on it does nothing */
const NO_FX: unknown = new Proxy({}, { get: () => () => undefined });

export class CoopSim {
  world: WorldDef;
  seats: (Seat | null)[] = [];
  enemies: Enemy[] = [];
  shots: HShot[] = [];
  time = 0;
  level = 1;
  xp = 0;
  xpNeed = 6;
  kills = 0;
  boss: Enemy | null = null;
  bossDone: boolean[];
  private bossRest = 0;
  private halls: Halls | null = null;
  private climb: Climb | Core | null = null;
  over = false;
  won = false;
  private spawnAcc = 0;
  private eliteT = 55;
  private swarms: number[];
  private sid = 1;
  private events: Ev[] = [];
  private host: EnemyHost;
  private current: Enemy | null = null;
  /** the cube each enemy is after */
  private quarry = new WeakMap<Enemy, Seat>();

  constructor(worldId: number, private now: () => number) {
    this.world = worldById(worldId);
    this.bossDone = this.world.bosses.map(() => false);
    this.swarms = this.world.swarms.slice();
    if (this.world.halls) this.halls = new Halls(this.world, () => this.bossDone);
    if (this.world.climb) this.climb = this.world.mutant ? new Core(this.world, () => this.bossDone) : new Climb(this.world, () => this.bossDone);
    for (let i = 0; i < MAX_PLAYERS; i++) this.seats.push(null);
    const sim = this;
    this.host = {
      player: null as unknown as Seat,
      get enemies() { return sim.enemies; },
      fx: NO_FX,
      attackers: () => this.enemies.filter((e) => !e.dead && !e.boss && (e.state === 'windup' || e.state === 'strike')).length,
      attackCap: () => 3 + Math.floor(this.time / 150) + (this.world.toTheEnd ? 2 : this.world.busy ?? 0) + this.team('attackers'),
      hostileShots: () => this.shots.length,
      shotCap: () => ((this.boss ? 34 : 11 + Math.floor(this.time / 60)) + (this.world.toTheEnd ? 14 : this.world.busy ? 10 : 0)) * this.team('shots'),
      enemyShot(x, y, vx, vy, dmg, r, c, kind, force) {
        if (!force && sim.shots.length >= this.shotCap()) return;
        const sid = sim.sid++;
        const o = sim.current?.id ?? 0;
        sim.shots.push({ sid, x, y, vx, vy, life: 9, owner: o });
        sim.emit({ k: 'shot', t: 0, sid, x: r1(x), y: r1(y), vx: r1(vx), vy: r1(vy), dmg: r1(dmg), r, c, kind, o });
      },
      lobShot(sx, sy, tx, ty, dmg, dur, c, n) {
        if (sim.shots.length >= this.shotCap() + 4) return;
        const sid = sim.sid++;
        const o = sim.current?.id ?? 0;
        sim.shots.push({ sid, x: sx, y: sy, vx: 0, vy: 0, life: dur + 1, owner: o, lob: { tx, ty, t: 0, dur, n, dmg, c } });
        sim.emit({ k: 'lob', t: 0, sid, sx: r1(sx), sy: r1(sy), tx: r1(tx), ty: r1(ty), dur, c, o });
      },
      sawShot(e, a) {
        if (sim.shots.length >= this.shotCap()) return;
        const sid = sim.sid++;
        const x = e.x + Math.cos(a) * (e.r + 3), y = e.y + Math.sin(a) * (e.r + 3);
        sim.shots.push({ sid, x, y, vx: 0, vy: 0, life: 9, owner: e.id });
        sim.emit({ k: 'saw', t: 0, sid, x: r1(x), y: r1(y), vx: r1(Math.cos(a) * 200), vy: r1(Math.sin(a) * 200), dmg: r1(e.dmg), c: e.spec.color, o: e.id });
      },
      wave(x, y, r0, v, max, dmg, c) {
        sim.emit({ k: 'wave', t: 0, x: r1(x), y: r1(y), r0, v, max, dmg: r1(dmg), c });
      },
      zone(z) {
        sim.emit({ k: 'zone', t: 0, z: { ...z, x: r1(z.x), y: r1(z.y), a: Math.round(z.a * 1000) / 1000, dmg: r1(z.dmg) } });
      },
      clearSky() {
        // every screen clears its own when it sees the scene begin
        sim.shots = [];
        for (const e of sim.enemies) if (!e.boss) e.dead = true;
      },
      bossFell(e) {
        sim.kill(e, 0);
      },
      meleeStrike(e, dmg, hx, hy) {
        sim.emit({ k: 'blow', t: 0, id: e.id, to: this.player.s, dmg: r1(dmg), hx: r1(hx), hy: r1(hy) });
      },
      shake: () => undefined,
      hitstop: () => undefined,
    };
  }

  // ---------------- seats ----------------
  seat(s: number, load: Loadout) {
    const old = this.seats[s];
    if (old) {
      old.online = true;
      old.load = load;
      return old;
    }
    const st: Seat = { s, load, x: SPOTS[s][0], y: SPOTS[s][1], vx: 0, vy: 0, a: 0, w: 0, hp: 100, mx: 100, down: false, rv: 0, online: true, at: this.now(), n: 0 };
    this.seats[s] = st;
    return st;
  }

  private team(k: keyof typeof TEAM) {
    return TEAM[k][this.seats.filter((p) => p).length];
  }

  private alive() {
    return this.seats.filter((p): p is Seat => !!p && p.online && !p.down);
  }

  // ---------------- input from a player ----------------
  input(s: number, m: CMsg) {
    const p = this.seats[s];
    if (!p) return;
    if ((m.k === 'hit' || m.k === 'parry') && Number.isFinite(m.n)) p.n = m.n;
    switch (m.k) {
      case 'st':
        // the cube is the player's own; only keep it sane
        if (Number.isFinite(m.x) && Number.isFinite(m.y)) {
          p.x = m.x;
          p.y = m.y;
          p.at = this.now();
          p.vx = m.vx;
          p.vy = m.vy;
          p.a = m.a;
          p.w = m.w;
          p.mx = Math.max(1, m.mx);
          if (!p.down) p.hp = m.hp;
        }
        break;
      case 'atk':
        this.emit({ k: 'atk', t: 0, s, a: m.a });
        break;
      case 'skill':
        this.emit({ k: 'skill', t: 0, s, i: m.i ? 1 : 0, a: Number(m.a) || 0, ...(Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : {}) });
        break;
      case 'hit': {
        const e = this.find(m.id);
        if (!e || !Number.isFinite(m.d) || e.untouchable()) break;
        const mass = Math.sqrt(e.spec.mass);
        e.kx += m.kx / mass;
        e.ky += m.ky / mass;
        e.flash = 0.06;
        if (m.b) e.owe();
        if (m.st) {
          e.stun = m.st;
          e.state = 'stun';
          e.t = 0;
        }
        this.damage(e, Math.min(m.d, 5000), s);
        break;
      }
      case 'parry': {
        const e = this.find(m.id);
        if (!e || e.untouchable()) break;
        if (e.stanced) {
          // a risen king keeps its feet until its stance is broken
          e.poise -= (m.pf ? 2 : 1) + (m.x ? 1 : 0);
          if (e.poise <= 0) {
            e.stun = BROKEN_T;
            e.state = 'stun';
            e.t = e.z = 0;
          }
          this.emit({ k: 'parry', t: 0, id: e.id, by: s, pf: m.pf });
          this.damage(e, Math.min(m.d, 5000), s);
          break;
        }
        // the blow is turned: the enemy is thrown off balance, exactly as in a solo run
        e.stun = (e.boss ? 1.6 : 1.8) * (m.pf ? 1.5 : 1);
        e.state = 'stun';
        e.t = 0;
        e.z = 0;
        const kb = e.boss ? 120 : 260;
        e.kx += Math.cos(m.a) * kb;
        e.ky += Math.sin(m.a) * kb;
        this.emit({ k: 'parry', t: 0, id: e.id, by: s, pf: m.pf });
        this.damage(e, Math.min(m.d, 5000), s);
        break;
      }
      case 'refl': {
        const i = this.shots.findIndex((h) => h.sid === m.sid);
        if (i >= 0) this.shots.splice(i, 1);
        this.emit({ k: 'refl', t: 0, sid: m.sid, by: s, pf: m.pf });
        break;
      }
      case 'shit': {
        const i = this.shots.findIndex((h) => h.sid === m.sid);
        if (i >= 0) this.shots.splice(i, 1);
        this.emit({ k: 'gone', t: 0, sid: m.sid });
        break;
      }
      case 'down':
        if (!p.down) {
          p.down = true;
          p.hp = 0;
          p.rv = 0;
          this.emit({ k: 'down', t: 0, s });
        }
        break;
    }
  }

  private find(id: number) {
    for (const e of this.enemies) if (e.id === id && !e.dead) return e;
    return null;
  }

  private damage(e: Enemy, d: number, by: number) {
    if (e.dead) return;
    e.lose(d);
    if (e.hp <= 0) this.kill(e, by);
  }

  private kill(e: Enemy, by: number) {
    e.dead = true;
    this.kills++;
    const bounty = e.boss ? 1 : 2;
    const gc = e.spec.gold * (e.elite ? 12 : 1) * bounty * this.world.gold * (e.boss ? 1 : this.team('gold'));
    const g = Math.floor(gc) + (Math.random() < gc % 1 ? 1 : 0);
    this.emit({ k: 'kill', t: 0, id: e.id, by, x: r1(e.x), y: r1(e.y), g });
    this.gainXp(e.spec.xp * (e.elite ? 5 : 1) * bounty * this.team('xp'));
    if (e.type === 'splitter') {
      for (let i = 0; i < (e.elite ? 3 : 2) + (e.risen ? 1 : 0); i++) {
        const sa = (i / 2) * TAU + rand(0, 1);
        const sh = this.spawn('shard', false, e.x + Math.cos(sa) * 4, e.y + Math.sin(sa) * 4);
        sh.spawnT = 0;
        sh.kx = Math.cos(sa) * 120;
        sh.ky = Math.sin(sa) * 120;
        sh.cd = rand(0.6, 1);
      }
    }
    if (e.type === 'mitote') {
      for (const s of [-1, 1]) {
        const b = this.spawn('bud', false, e.x + s * 6, e.y);
        b.spawnT = 0;
        b.kx = s * 130;
        b.ky = rand(-60, 60);
        b.cd = rand(0.7, 1.2);
      }
    }
    if (e.boss) {
      const W = this.world, i = W.bosses.findIndex((b) => b.type === e.type), B = W.bosses[i];
      this.boss = null;
      if (!B) return;
      this.bossDone[i] = true;
      this.bossRest = W.rest ?? 0;
      if (i < W.bosses.length - 1) {
        // (the white swordsman takes his leave in words of his own, and comes again)
        if (!isDuelist(e.type)) this.emit({ k: 'banner', t: 0, text: `${B.name} 격파`, sub: W.climb ? W.mutant ? '노심이 잠시 식습니다' : '위층으로 가는 문이 열립니다' : W.toTheEnd ? `${W.halls ? '코인' : '봉인'} ${fallen(this.bossDone)} / ${W.bosses.length - 1}` : '보상 골드 획득', color: B.color });
      } else {
        if (!W.toTheEnd) this.emit({ k: 'banner', t: 0, text: `${B.name} 격파`, sub: '승리', color: '#ffd25a' });
        this.finish(true);
      }
    }
  }

  private gainXp(v: number) {
    this.xp += v;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.xpNeed = Math.round(6 + this.level * 4.2 + Math.pow(this.level, 1.55));
      this.emit({ k: 'lvl', t: 0, lv: this.level });
    }
  }

  private finish(won: boolean) {
    if (this.over) return;
    this.over = true;
    this.won = won;
    this.emit({ k: 'over', t: 0, won, mt: r1(this.time), kills: this.kills });
  }

  emit(e: Ev) {
    e.t = this.now();
    this.events.push(e);
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------------- the world ----------------
  private scale() {
    const t = this.time;
    return (1 + t / 95 + Math.max(0, t - 300) / 70) * this.world.hp * this.team('hp');
  }

  /** a spot just outside everyone's screen, near one of them */
  private offstage(): [number, number] {
    const ps = this.alive();
    const near = ps.length ? ps.map((p) => ({ x: p.x + p.vx * AHEAD, y: p.y + p.vy * AHEAD })) : [this.seats.find((q) => q) ?? { x: 0, y: 0 }];
    let best: [number, number] = [0, 0], out = -Infinity;
    for (let i = 0; i < 14; i++) {
      const p = near[Math.floor(Math.random() * near.length)], a = rand(0, TAU), c = Math.cos(a), s = Math.sin(a);
      const R = Math.min(VIEW_X / Math.max(1e-6, Math.abs(c)), VIEW_Y / Math.max(1e-6, Math.abs(s)));
      const x = p.x + c * R, y = p.y + s * R;
      // how far outside the nearest screen it is; the first that is outside them all will do
      const o = Math.min(...near.map((q) => Math.max(Math.abs(q.x - x) / VIEW_X, Math.abs(q.y - y) / VIEW_Y)));
      if (o > out) {
        out = o;
        best = [x, y];
      }
      if (o >= 0.999) break;
    }
    return best;
  }

  private spawn(type: EType, elite = false, x?: number, y?: number) {
    let sx = x, sy = y;
    if (sx === undefined || sy === undefined) {
      [sx, sy] = this.offstage();
    }
    const e = new Enemy(type, sx, sy, this.scale(), elite, raised(this.world, type));
    this.enemies.push(e);
    return e;
  }

  /** a boss enters */
  private bring(B: WorldDef['bosses'][number], last: boolean, hp: number, dmg?: number) {
    const ps = this.alive();
    if (isDuelist(B.type)) this.enemies = this.enemies.filter((e) => e.boss);
    if (isLast(B.type)) {
      // born in the midst of them; everything lesser is swept off the stage
      const mx = ps.reduce((a, p) => a + p.x, 0) / ps.length, my = ps.reduce((a, p) => a + p.y, 0) / ps.length;
      this.host.clearSky();
      this.boss = this.spawn(B.type, false, mx, my - (B.type === 'origin' ? 58 : 74));
    } else if (isDuelist(B.type)) this.boss = this.spawn(B.type, false, ps[0].x, ps[0].y - 62);
    else this.boss = this.spawn(B.type);
    this.boss.hp = this.boss.max = hp * (1 + this.level * 0.03) * this.team('boss');
    if (dmg) this.boss.dmg = dmg;
    this.emit({ k: 'banner', t: 0, text: last ? '최종 보스' : '보스 출현', sub: B.name, color: B.color, boss: B.type });
  }
  private surround(kinds: EType[]) {
    for (const p of this.alive()) {
      const m = this.team('swarm');
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU;
        this.spawn(kinds[i % 3 === 0 ? 1 : 0], false, p.x + Math.cos(a) * 150, p.y + Math.sin(a) * 150);
      }
    }
    this.emit({ k: 'banner', t: 0, text: '포위', sub: '사방에서 몰려옵니다', color: '#ff8a5a' });
  }

  private director(dt: number) {
    const t = this.time;
    const W = this.world;
    const ps = this.alive();
    if (!ps.length) return;
    if (this.halls) {
      if (this.boss?.scene()) return;
      this.halls.step(dt, {
        cubes: ps,
        boss: this.boss,
        foes: this.enemies.length,
        cap: crowdCap(W, t, this.boss?.type) * this.team('cap'),
        rate: (0.75 + t / 50) * thin(W, this.boss?.type) * this.team('rate'),
        spawn: (k, elite) => void this.spawn(k, elite),
        surround: (k) => this.surround(k),
        bring: (i, hp, dmg) => this.bring(W.bosses[i], i === 3, hp, dmg),
        clear: () => {
          this.host.clearSky();
          this.enemies = this.enemies.filter((e) => e.boss);
        },
      });
      return;
    }
    if (this.climb) {
      if (this.boss?.scene()) return;
      this.climb.step(dt, {
        cubes: ps,
        boss: this.boss,
        foes: this.enemies.length,
        cap: crowdCap(W, t, this.boss?.type) * this.team('cap'),
        rate: (0.75 + t / 50) * thin(W, this.boss?.type) * this.team('rate'),
        kills: this.kills,
        surround: (k) => this.surround(k),
        spawn: (k, elite, x, y) => this.spawn(k, elite, x, y),
        bring: (i, hp, dmg) => this.bring(W.bosses[i], i === W.bosses.length - 1, hp, dmg),
        clear: () => {
          this.host.clearSky();
          this.enemies = this.enemies.filter((e) => e.boss);
        },
      });
      return;
    }
    const n = fallen(this.bossDone), B = W.bosses[n];
    this.bossRest -= dt;
    if (!this.boss && B && t >= B.at && this.bossRest <= 0) {
      this.bring(B, n === W.bosses.length - 1, B.hp, B.dmg);
    }
    if (this.boss?.scene()) return;
    if (oneOnOne(W, this.boss?.type)) return;
    if (isLast(this.boss?.type)) this.swarms = [];
    if (this.swarms.length && t >= this.swarms[0]) {
      this.swarms.shift();
      this.surround(swarmOf(W, n));
    }
    this.eliteT -= dt;
    if (this.eliteT <= 0 && !isLast(this.boss?.type)) {
      this.eliteT = W.toTheEnd || W.busy ? rand(22, 30) : rand(40, 55);
      const types = W.elites(t, n);
      this.spawn(types[Math.floor(Math.random() * types.length)], true);
    }
    const cap = isLast(this.boss?.type) ? 22 : crowdCap(W, t, this.boss?.type) * this.team('cap');
    if (this.enemies.length > cap) return;
    const rate = (0.75 + t / 50) * thin(W, this.boss?.type) * this.team('rate');
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.spawn(pickFoe(W, t, n));
    }
  }

  tick(dt: number) {
    if (this.over) return;
    this.time += dt;
    this.director(dt);
    const ps = this.alive();
    // each enemy goes after the nearest cube that is still standing
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (ps.length) {
        let best = ps[0], bd = Infinity;
        for (const p of ps) {
          const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
        // it finishes what it started on one cube, and is not torn between two that are as near
        const old = this.quarry.get(e);
        if (old && old !== best && ps.includes(old) && (e.state !== 'chase' || (old.x - e.x) ** 2 + (old.y - e.y) ** 2 < bd * 1.5)) best = old;
        this.quarry.set(e, best);
        this.host.player = best;
      } else this.host.player = this.seats.find((q) => q) as Seat;
      this.current = e;
      const x = e.x, y = e.y;
      e.update(this.host as never, dt);
      if (Math.abs(e.x - x) + Math.abs(e.y - y) > JUMP && Math.hypot(e.x - x, e.y - y) > JUMP) e.jumps++;
    }
    this.current = null;
    this.separate();
    // forget enemies far from everyone
    this.enemies = this.enemies.filter((e) => !e.dead && (e.boss || this.seats.some((p) => p && Math.hypot(p.x - e.x, p.y - e.y) < 700)));
    if (this.boss && this.boss.dead) this.boss = null;
    this.updateShots(dt);
    this.updateRevives(dt);
    const present = this.seats.filter((p): p is Seat => !!p && p.online);
    if (present.length && present.every((p) => p.down)) this.finish(false);
  }

  private updateShots(dt: number) {
    for (const h of this.shots) {
      h.life -= dt;
      if (h.lob) {
        const L = h.lob;
        L.t += dt;
        if (L.t >= L.dur) {
          h.life = 0;
          // the shell bursts: its pellets belong to whoever lobbed it
          const off = rand(0, TAU);
          const owner = this.enemies.find((e) => e.id === h.owner) ?? null;
          this.current = owner;
          for (let i = 0; i < L.n; i++) {
            const a = off + (i / L.n) * TAU;
            this.host.enemyShot(L.tx, L.ty, Math.cos(a) * 72, Math.sin(a) * 72, L.dmg, 2.5, L.c, undefined, true);
          }
          this.current = null;
        }
        continue;
      }
      h.x += h.vx * dt;
      h.y += h.vy * dt;
    }
    this.shots = this.shots.filter((h) => h.life > 0);
  }

  private updateRevives(dt: number) {
    for (const p of this.seats) {
      if (!p || !p.down) continue;
      const helper = this.seats.find((q) => q && q !== p && q.online && !q.down && Math.hypot(q.x - p.x, q.y - p.y) < REVIVE_R);
      p.rv = helper ? p.rv + dt / REVIVE_S : Math.max(0, p.rv - dt * 0.5);
      if (p.rv >= 1) {
        p.down = false;
        p.rv = 0;
        p.hp = p.mx * 0.5;
        this.emit({ k: 'rev', t: 0, s: p.s });
      }
    }
  }

  private separate() {
    const cell = 16;
    const grid = new Map<number, Enemy[]>();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = (Math.floor(e.x / cell) & 0xffff) | ((Math.floor(e.y / cell) & 0xffff) << 16);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      arr.push(e);
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const cx = Math.floor(e.x / cell), cy = Math.floor(e.y / cell);
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++) {
          const arr = grid.get(((cx + ox) & 0xffff) | (((cy + oy) & 0xffff) << 16));
          if (!arr) continue;
          for (const o of arr) {
            if (o.id <= e.id) continue;
            const dx = o.x - e.x, dy = o.y - e.y;
            const rr = e.r + o.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 === 0) continue;
            const d = Math.sqrt(d2), push = (rr - d) * 0.5;
            const nx = dx / d, ny = dy / d;
            const me = e.spec.mass, mo = o.spec.mass, tot = me + mo;
            e.x -= nx * push * (mo / tot);
            e.y -= ny * push * (mo / tot);
            o.x += nx * push * (me / tot);
            o.y += ny * push * (me / tot);
          }
        }
      // bodies stay off the cubes
      for (const p of this.seats) {
        if (!p || p.down) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), rr = e.r + 6;
        if (d < rr && d > 0 && e.z < 5 && !e.anchored) {
          e.x += (dx / d) * (rr - d);
          e.y += (dy / d) * (rr - d);
        }
      }
    }
  }

  // ---------------- snapshot ----------------
  snapshot(): Snap {
    const e: ESnap[] = [];
    for (const n of this.enemies) {
      if (n.dead) continue;
      const row: ESnap = [
        n.id, ETYPES.indexOf(n.type), Math.round(n.x * 10), Math.round(n.y * 10), ESTATES.indexOf(n.state),
        Math.round(n.t * 1000), Math.round(n.atk * 1000), Math.round(n.face * 1000), Math.ceil(n.hp), Math.round(n.max),
        (n.elite ? 1 : 0) | (n.sawOut > 0 ? 2 : 0) | (n.phase << 2) | (Math.max(0, n.poise) << 4), Math.round(n.z), Math.round(n.spawnT * 100), n.jumps,
      ];
      if (n.boss || n.type === 'box') row.push(n.pattern, Math.round(n.sub * 100), Math.round(n.tx), Math.round(n.ty), Math.round(n.guardCd * 100), ...n.marks.map((v) => Math.round(v)));
      e.push(row);
    }
    const p: PSnap[] = [];
    for (const q of this.seats) {
      if (!q) continue;
      // where it must be by now, going on as it was
      const on = q.down || !q.online ? 0 : Math.min(120, Math.max(0, this.now() - q.at)) / 1000;
      p.push({ s: q.s, x: r1(q.x + q.vx * on), y: r1(q.y + q.vy * on), vx: r1(q.vx), vy: r1(q.vy), a: r1(q.a * 100) / 100, w: r1(q.w * 100) / 100, hp: Math.ceil(q.hp), mx: q.mx, dn: q.down ? 1 : 0, rv: r1(q.rv), on: q.online ? 1 : 0, n: q.n });
    }
    return { k: 'snap', t: this.now(), mt: r1(this.time), e, p, lv: this.level, xp: r1(this.xp), xn: this.xpNeed, b: this.boss?.id ?? 0, bd: this.bossDone, h: (this.halls ?? this.climb)?.pack() };
  }
}

export { SPECS };
