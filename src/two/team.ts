// Friends. In this try-out the computer plays them. Together everybody's blocks become one giant.
import { TAU, clamp, lerp, mix, rand } from '../engine/math';
import { ARMS, type Kind } from './arms';
import { Fort, S, newCell, type Cell } from './fort';
import type { World } from './world';

export const GAUGE = 36;
export const PINK = 0xff62a8, BLUE = 0x3ac0f0;
export const LAST = 8;
export interface Mate { f: Fort; name: string; c: number; vx: number; vy: number; cd: number; ang: number; flies: { kind: Kind; g: number; x0: number; y0: number; a0: number; t: number; x: number; y: number; a: number }[] }

const block = (x0: number, x1: number, y0: number, y1: number) => { const o: [number, number][] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) o.push([x, y]); return o; };
/** the giant: my colour the trunk and head, a friend's each arm, legs in both */
const PLAN: { c: number; at: [number, number][] }[] = [
  { c: 0xffc83c, at: [...block(-1, 1, -1, 2).filter(([x, y]) => x || y), [0, -2], [-1, -3], [0, -3], [1, -3]] },
  { c: BLUE, at: [...block(-4, -2, -2, -1), [-5, -2], [-4, 0], [-4, 1], [-4, 2], [-5, 1], [-1, 3], [-2, 3], [-2, 4], [-2, 5], [-3, 5]] },
  { c: PINK, at: [...block(2, 4, -2, -1), [5, -2], [4, 0], [4, 1], [4, 2], [5, 1], [1, 3], [2, 3], [2, 4], [2, 5], [3, 5]] },
];
const ARMED: [number, number, Kind, number, number][] = [[-4, 2, 'laser', 2.2, 2.4], [4, 2, 'great', 1.25, -0.75], [-3, -2, 'cannon', 2, -2.2], [3, -2, 'twin', 2, -0.95], [-2, 4, 'cannon', 1.3, 2.8], [2, 4, 'cannon', 1.3, 0.35]];

export class Team {
  mates: Mate[] = [];
  gauge = 0; ready = 0;
  robot: Fort | null = null;
  /** seconds since the call, and whether the blocks have locked */
  rt = 0; locked = false; private cd = 0; k = 1;
  constructor(private w: World) {}

  join(quiet = false) {
    if (this.mates.length >= 2) return;
    const i = this.mates.length, c = i ? BLUE : PINK, f = new Fort(this.w.me.x + (i ? 1 : -1) * (this.w.view.w / 2 + 30), this.w.me.y + 20, c);
    const m: Mate = { f, name: i ? '파랑' : '분홍', c, vx: 0, vy: 0, cd: 2.5, ang: i ? 0 : Math.PI, flies: [] };
    for (const k of i ? ['twin', 'gun', 'axe', 'cannon'] as Kind[] : ['gun', 'axe', 'gun'] as Kind[]) f.add(k, 1, Math.max(1, this.level - 0.6), true).t = 9;
    this.mates.push(m);
    if (quiet) return;
    this.w.say2('친구 합류!');
    this.w.tell('mate', '함께 싸우며 게이지를 채우면 합체할 수 있습니다!');
    this.w.say('levelup', 0.4);
  }
  /** as strong as the floor asks */
  private get level() { return 1 + (this.w.floor - 1) * 0.16; }
  gain(n: number) {
    if (!this.mates.length || this.robot) return;
    const was = this.gauge;
    this.gauge = Math.min(GAUGE, this.gauge + n);
    if (was < GAUGE && this.gauge >= GAUGE) { this.w.say('awaken_done', 0.5); this.ready = 1; }
  }
  call() {
    const w = this.w;
    if (this.robot || this.gauge < GAUGE || !this.mates.length || w.dead || w.ask) return;
    const r = new Fort(w.me.x, w.me.y, 0xffc83c);
    // everybody's blocks fly in; what is missing grows from the middle
    const pool: { x: number; y: number }[] = [];
    for (const f of [w.me, ...this.mates.map((m) => m.f)]) for (const q of f.cells) { const [x, y] = f.pos(q); pool.push({ x: x - r.x, y: y - r.y }); }
    for (const p of PLAN) for (const [gx, gy] of p.at) {
      const q = newCell(null, 1, 1, this.mates.length < 2 && p.c === BLUE ? mix(0xffc83c, 0x6a4a10, 0.25) : p.c), from = pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : { x: 0, y: 0 };
      q.gx = gx; q.gy = gy; q.x = from.x; q.y = from.y; q.t = 9; r.cells.push(q);
    }
    this.robot = r; this.rt = 0; this.locked = false; this.gauge = 0; this.ready = 0;
    w.late = []; w.words = []; w.stop(0.25, 0.9); w.gray = 1; w.flash = 0.2;
    w.say('awaken_rise', 0.9); w.say2('합체!');
    // the giant is as strong as everything that went into it, and then some
    const base = ARMED.reduce((s, [, , k]) => s + ARMS[k].dmg / ARMS[k].rate, 0);
    this.k = (1.7 * (w.me.power + this.mates.reduce((s, m) => s + m.f.power * 0.6, 0)) + w.foeHp * 2) / base;
  }
  /** the button while joined: the great sword, all the way round */
  stroke() {
    const r = this.robot, w = this.w;
    if (!r || !this.locked || this.cd > 0) return;
    const q = r.cells.find((o) => o.kind === 'great');
    if (!q) return;
    let a = Math.atan2(w.vy, w.vx), d = 1e9;
    for (const e of w.targets()) { const k = Math.hypot(e.x - r.x, e.y - r.y); if (k < d) { d = k; a = Math.atan2(e.y - r.y, e.x - r.x); } }
    const L = 62 * q.s!;
    this.cd = 0.36; q.st = 0; q.sa = a; q.side = -q.side; q.cd = 0.5;
    const [x, y] = r.pos(q);
    w.cuts.push({ x, y, r: L * 1.05, a0: a - q.side * 1.5, a1: a + q.side * 1.2, w: 34, c: 0xff7a8a, t: 0, d: 0.42, f: r, q });
    let hit = false;
    for (const e of w.targets()) if (Math.hypot(e.x - x, e.y - y) < L + 22) { w.hurt(e, 10 * this.k, e.x, e.y, Math.cos(a) * 160, Math.sin(a) * 160); hit = true; }
    r.px += Math.cos(a) * 6; r.py += Math.sin(a) * 6;
    w.quake(hit ? 6 : 3); if (hit) w.stop(0.08, 0.06);
    w.say('cut_heavy1', 0.9);
  }
  private split() {
    const r = this.robot!, w = this.w, fx = w.fx;
    this.robot = null;
    w.me.x = r.x; w.me.y = r.y; w.me.white = 1; w.me.sqv += 8; w.safe = 1.2;
    this.mates.forEach((m, i) => { m.f.x = r.x + (i ? 40 : -40); m.f.y = r.y + 14; m.f.white = 1; m.vx = (i ? 1 : -1) * 120; });
    fx.ring(r.x, r.y, 8, 90, 0.5, 0xffe08a, 4); fx.light(r.x, r.y, 90, 0xffd080, 0.6, 0.3); w.quake(5); w.say('fin_break', 0.6);
  }

  step(dt: number, real: number) {
    const w = this.w, r = this.robot;
    this.ready = Math.max(0, this.ready - real * 0.5); this.cd = Math.max(0, this.cd - dt);
    if (r) {
      this.rt += real;
      r.x = w.me.x; r.y = w.me.y;
      r.step(this.locked ? dt : real * 0.75);
      if (this.locked) r.white = Math.max(0, r.white - real * 4);
      if (!this.locked && this.rt > 0.72) {
        this.locked = true;
        for (const [gx, gy, kind, s, a] of ARMED) { const q = r.cells.find((o) => o.gx === gx && o.gy === gy)!; q.kind = kind; q.s = s; q.a = q.rest = a; q.t = 0.15; q.g = 3; q.lv = 1; q.cd = rand(0.1, 0.4); }
        r.white = 0.7; r.sqv += 9; w.flash = 0.3; w.quake(12); w.stop(0.06, 0.2); w.say('fin_join', 1); w.say('parry_perfect', 0.7);
        w.fx.ring(r.x, r.y, 10, 190, 0.8, 0xffffff, 5); w.fx.ring(r.x, r.y, 10, 110, 0.5, 0xffe08a, 5); w.fx.light(r.x, r.y, 130, 0xffc070, 0.35, 0.3);
        for (const e of w.foes) { const a = Math.atan2(e.y - r.y, e.x - r.x); e.kx += Math.cos(a) * 260; e.ky += Math.sin(a) * 260; }
        w.tell('robot', '쳐내기 버튼을 누르면 거대한 검을 휘두릅니다!');
      }
      if (this.locked) {
        w.arms(r, dt, this.k);
        // small ones underfoot
        for (const e of w.foes) if (!e.dead && Math.abs(e.x - r.x) < 5 * S && Math.abs(e.y - r.y) < 6 * S && w.near(e.x, e.y, r)[2] < e.s) w.kill(e);
      }
      if (this.rt > LAST + 0.72 || w.dead) this.split();
      return;
    }
    for (const m of this.mates) this.stepMate(m, dt);
  }
  private stepMate(m: Mate, dt: number) {
    const w = this.w, f = m.f, me = w.me, i = this.mates.indexOf(m), R = w.size + 34;
    // it stays at its side of me and drifts towards whoever is close
    let tx = me.x + (i ? 1 : -1) * R, ty = me.y + 16 + Math.sin(w.clock * 0.7 + i * 2) * 14, near = 1e9, foe = null;
    for (const e of w.foes) { const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < near && !e.robbed) { near = d; foe = e; } }
    if (w.boss) { const a = Math.atan2(f.y - w.boss.f.y, f.x - w.boss.f.x), d = Math.hypot(f.x - w.boss.f.x, f.y - w.boss.f.y); if (d < 78) { tx = f.x + Math.cos(a) * 40; ty = f.y + Math.sin(a) * 40; } }
    const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy), v = clamp(d * 3, 0, 120), k = 1 - Math.exp(-6 * dt);
    m.vx += ((d ? dx / d : 0) * v - m.vx) * k; m.vy += ((d ? dy / d : 0) * v - m.vy) * k;
    f.x += m.vx * dt; f.y += m.vy * dt;
    if (d > w.view.w) { f.x = me.x + (i ? 1 : -1) * (w.view.w / 2 + 20); f.y = me.y; }
    f.step(dt);
    w.arms(f, dt, 0.55);
    // now and then it takes a weapon too
    m.cd -= dt;
    if (m.cd <= 0 && foe && near < 60 && !foe.lesson && w.inView(foe.x, foe.y)) {
      m.cd = rand(5, 8);
      const a = Math.atan2(foe.y - f.y, foe.x - f.x), x = f.x + Math.cos(a) * 14, y = f.y + Math.sin(a) * 14;
      w.stars.push({ x, y, s: 9, t: 0, d: 0.18, a: a + 0.4, c: m.c }); w.fx.ring(x, y, 5, 18, 0.2, m.c, 1.4); w.fx.sparks(x, y, a, 1, 7, 150, 0xffd070);
      w.cuts.push({ x: f.x, y: f.y, r: 17, a0: a - 1.3, a1: a + 1.1, w: 5, c: m.c, t: 0, d: 0.2 }); w.say('parry', 0.22, 0.1);
      m.flies.push({ kind: foe.kind, g: foe.g, x0: foe.x, y0: foe.y, a0: foe.a, t: 0, x: foe.x, y: foe.y, a: foe.a });
      foe.robbed = true; foe.st = 'stun'; foe.t = 0; foe.white = 1; foe.hp = Math.min(foe.hp, 1); foe.kx = Math.cos(a) * 150; foe.ky = Math.sin(a) * 150;
      w.shots = w.shots.filter((s) => s.foe !== foe);
      this.gain(1);
    }
    for (const v of m.flies) {
      v.t += dt / 0.42;
      const [nx, ny] = f.next(), t = Math.min(1, v.t);
      v.x = lerp(v.x0, nx, t * t); v.y = lerp(v.y0, ny, t * t) - Math.sin(Math.PI * t) * 24; v.a = v.a0 + TAU * t;
      if (v.t < 1) continue;
      if (f.arms >= 9) { const q = f.cells.filter((o) => !o.core).sort((p, o) => p.lv - o.lv)[0] as Cell; f.drop(q); }
      f.add(v.kind, v.g, Math.max(v.g, this.level - 0.4)); w.say('clip', 0.2);
    }
    m.flies = m.flies.filter((v) => v.t < 1);
  }
}
