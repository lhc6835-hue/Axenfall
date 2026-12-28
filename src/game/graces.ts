// What World Heaven asks of a player. The gate: ground is safe only where lightning has already been, clouds that give way
// under a cube, feathers of which exactly so many are to be caught, a thread that must not be cut, a shadow that can be
// hurt. The halo: being carried round it, the place where two lights meet, strings that answer whoever crosses them, a
// balance of light and shade, and floating. The lesser foes' own (a mote that hangs and darts, a lance down one line,
// pillars that follow) are here as well. Like the dangers in zones.ts they have no body, and every screen judges its own
// cube against them. gracesArt.ts draws them.
import { TAU, clamp, ease } from '../engine/math';
import { sfx } from '../engine/audio';
import { smite as blow } from './counts';
import { rnd } from './floor/common';
import { PK } from './fx';
import type { Run } from './run';
import type { Zone } from './zones';

export const SCAR = 60, CLOUDS = 61, EXACT = 62, THREAD = 63, SHADE = 64, ORBIT = 65, MEETING = 66, HARP = 67, BALANCE = 68, FLOAT = 69, DART = 70, LANCE = 71, PILLARS = 72, RETORT = 73, SHOVE = 74;

export const RED = 0xff4a62, GREEN = 0x6affa8, GOLD = 0xffd870, LIGHT = 0xfff4d0, SKY = 0x8ad8ff, ROSE = 0xffa8c0;
/** how far from its middle a game still concerns a cube (in co-op the others may be elsewhere) */
export const NEAR = 175;
const Q = Math.PI / 2;
export const gracesFor = (z: Zone) => z.d + (z.k === SCAR || z.k === MEETING ? 0.4 : z.k === DART || z.k === LANCE ? 0.25 : z.k === PILLARS ? 0.45 : z.k === RETORT ? 1.2 : 0.3);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
export const at = (z: Zone, n: number) => rnd(Math.round(z.x * 10), Math.round(z.y * 10), 4300 + n);
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;

// ---------------- the gate ----------------
/** lightning: how wide a mark is, and when in each round it strikes and when the whole sky does */
export const MARK = 20, STRIKE = 0.8;
export const skyAt = (z: Zone) => z.v - 0.18;

/** clouds in rows, every other row set off by half; some are missing from the start */
export const CW = 28, CH = 24, PUFF = 17;
export const CN = 13, CM = 11;
export const cloudAt = (z: Zone, i: number): [number, number] => {
  const r = Math.floor(i / CN) - (CM >> 1), c = (i % CN) - (CN >> 1);
  return [z.x + (c + (r & 1 ? 0.5 : 0)) * CW, z.y + r * CH];
};
const missing = (z: Zone, i: number) => { const [x, y] = cloudAt(z, i); return Math.hypot(x - z.x, y - z.y) > 40 && at(z, 20 + i) < 0.2; };
/** 1 whole, less as it gives way, 0 gone (m[i]: when it was first stepped on, or -1; from BACK on it grows again) */
export const GONE = 2.6;
export function cloudLeft(z: Zone, i: number, m: number[], t = z.t - z.w) {
  const s = m[2 + i];
  if (s === -2) return 0;
  if (s < 0) return 1;
  const f = t - s;
  return f < z.v ? 1 - (f / z.v) * 0.75 : f < z.v + GONE ? 0 : 1;
}

/** feather i: where it is, or null while it is not there */
export const quills = (z: Zone) => Math.round(z.d * z.v);
export function quillAt(z: Zone, i: number, t = z.t - z.w): [number, number, number] | null {
  const s = i / z.v - 0.6, f = t - s, v = 52 + at(z, 60 + i) * 22;
  if (f < 0 || f > 290 / v) return null;
  const a = at(z, 160 + i) * TAU, o = (at(z, 260 + i) - 0.5) * 110, u = -145 + v * f, w = o + Math.sin(f * 2.6 + i) * 11;
  return [z.x + Math.cos(a) * u - Math.sin(a) * w, z.y + Math.sin(a) * u * 0.85 + Math.cos(a) * w, a + Math.cos(f * 2.6 + i) * 0.45];
}

/** the thread: how close and how far it may be held, and the blades that pass its middle */
export const COILS = 38, REEL = 84, GRAZE = 30, CUT_LEAD = 0.95, CUT_T = 0.3;
export const cutAt = (z: Zone, i: number) => 0.5 + i * z.v + CUT_LEAD;

/** the shadow: how long, and which way it falls */
export const LONG = 44, SPEAR = 16, SPEAR_LEAD = 0.85;
export const shadeWay = (z: Zone, t = z.t - z.w) => z.a + Math.sign(z.v || 1) * 0.75 * Math.max(0, t);

// ---------------- the halo ----------------
export const LANES = [44, 68, 92], WALL_IN = 30, WALL_OUT = 108;
/** round the halo: which way and how far it has carried the cube since it began */
export const carried = (z: Zone, t: number) => {
  const half = z.d / 2, dir = z.a >= 0 ? 1 : -1;
  return dir * z.v * (z.n >= 10 && t > half ? half * 2 - t : t);
};
export const gates = (z: Zone) => z.n % 10;
/** when the cube comes to gate i, and in which lane its opening lies */
export const gateAt = (z: Zone, i: number) => {
  const n = gates(z), first = 1.25, turn = z.n >= 10 ? 1.1 : 0, step = (z.d - first - turn - 0.25) / (n - 1);
  return first + i * step + (turn && i >= n / 2 ? turn : 0);
};
export const openLane = (z: Zone, i: number) => {
  let l = Math.floor(at(z, 1) * 3);
  for (let j = 1; j <= i; j++) l = (l + 1 + Math.floor(at(z, 1 + j) * 2)) % 3;
  return l;
};
export const GAP = 13;

/** the lights: how wide, and where light i stands in round r (f 0..1 through it) */
export const DISC = 42;
const lightEnd = (z: Zone, r: number, i: number): [number, number] => {
  const a = at(z, r * 9 + 1) * TAU, R = r < 0 ? 40 : 46 + at(z, r * 9 + 2) * 26, b = at(z, r * 9 + 3) * TAU, cx = z.x + Math.cos(a) * R, cy = z.y + Math.sin(a) * R * 0.8;
  const who = (i + Math.floor(at(z, r * 9 + 4) * z.n)) % z.n;
  if (who < 2) return [cx + Math.cos(b) * 27 * (who ? 1 : -1), cy + Math.sin(b) * 27 * (who ? 1 : -1)];
  // the others stand well away: they look the part, but meet nobody
  const c = b + Q * (who === 2 ? 1 : -1) + (at(z, r * 9 + 5) - 0.5) * 0.5;
  return [cx + Math.cos(c) * 92, cy + Math.sin(c) * 92];
};
export function discAt(z: Zone, i: number, t = z.t - z.w): [number, number] {
  const r = clamp(Math.floor(t / z.v), 0, 9), f = ease.inOutSine(clamp((t - r * z.v) / (z.v * 0.72), 0, 1)), a = lightEnd(z, r - 1, i), b = lightEnd(z, r, i);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
export const rounds = (z: Zone) => Math.round((z.d - 0.05) / z.v);

/** the strings: how far apart, how long after being crossed they sound, and how wide */
export const STRUNG = 32, ANSWER = 0.55, SING = 6;
export const along = (z: Zone, x: number, y: number) => (x - z.x) * Math.cos(z.a) + (y - z.y) * Math.sin(z.a);
export const BURN_AT = 0.82;

/** the pools of light */
export const poolAt = (z: Zone, i: number, t = z.t - z.w): [number, number, number] => {
  const a = at(z, i * 5) * TAU + (i * TAU) / z.n + t * (0.2 + at(z, i * 5 + 1) * 0.22) * (i & 1 ? 1 : -1), R = 34 + ((i * 41) % 60) + at(z, i * 5 + 2) * 10;
  return [z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * 0.78, 25 + at(z, i * 5 + 3) * 7];
};
export const RAY = 9, RAY_LEAD = 0.8;

export const PLACE = 16;

/** pillars: how far each step comes, and how soon the next follows */
export const STRIDE = 27, BLOCK = 13;

/** blades that come back: as many as were spent on its armour, one after another */
export const BACK_V = 215;
const backAt = (z: Zone, i: number, m: number[]): [number, number] => { const f = Math.max(0, z.t - z.w - i * z.v) * BACK_V + 18; return [z.x + Math.cos(m[1 + i * 2]) * f, z.y + Math.sin(m[1 + i * 2]) * f]; };
/** the blades still on their way: x, y, angle */
export function backs(z: Zone): [number, number, number][] {
  const m = z.mem, out: [number, number, number][] = [];
  if (m) for (let i = 0; i < z.n; i++) if (!m[2 + i * 2] && z.t - z.w >= i * z.v) { const [x, y] = backAt(z, i, m); out.push([x, y, m[1 + i * 2]]); }
  return out;
}

/** which way a blade should face for the sake of this, or null */
export function graceFacing(z: Zone, x: number, y: number): number | null {
  if (z.k === RETORT) {
    let b = 86, a: number | null = null;
    for (const [u, v] of backs(z)) { const d = Math.hypot(u - x, v - y); if (d < b) { b = d; a = Math.atan2(v - y, u - x); } }
    return a;
  }
  if (z.k !== DART || !z.mem || z.mem[3] || z.t < z.w - 0.12) return null;
  const d = Math.hypot(z.mem[0] - x, z.mem[1] - y);
  return d < 74 ? Math.atan2(z.mem[1] - y, z.mem[0] - x) : null;
}

/** a pillar of light comes down */
export function pillar(run: Run, x: number, y: number, c: number, big = false) {
  const fx = run.fx;
  fx.tracer(x + (big ? 0 : 8), y - 190, x, y, c, big ? 7 : 4, 0.16);
  fx.tracer(x + (big ? 0 : 8), y - 190, x, y, 0xffffff, big ? 3 : 2, 0.12);
  fx.light(x, y, big ? 80 : 52, c, 1, 0.22);
  fx.ring(x, y, 4, big ? 40 : 26, 0.26, c, 3);
  fx.sparks(x, y, -Q, 1.4, big ? 10 : 6, 150, c, 0xffffff, 0.3);
}
/** a game well played flies back at its master as a mote of light */
export function reward(run: Run, n: number) {
  const e = run.boss, p = run.player, fx = run.fx;
  if (!e || e.dead) return;
  const a = Math.atan2(e.y - p.y, e.x - p.x);
  fx.tracer(p.x, p.y, e.x, e.y, GOLD, 3, 0.16);
  fx.ring(e.x, e.y, 8, e.r + 22, 0.28, GOLD, 4);
  fx.shards(e.x, e.y, 8, GOLD, 0xffffff, 1.3);
  fx.light(e.x, e.y, 70, GOLD, 0.45, 0.2);
  run.hitstop(0.05, true);
  run.damageEnemy(e, p.sword.dmg() * n + e.max * 0.0022 * n, Math.cos(a) * 60, Math.sin(a) * 60, true, 'parry');
}

// ---------------- a step ----------------
export function stepGrace(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  /** (whoever loses a game outright should be hurt, not wiped out: each hit of one game weighs less than the last) */
  const smite = (r: Run, dmg: number, a: number) => { const hit = blow(r, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const bolt = (x: number, y: number, c: number, big = false) => pillar(run, x, y, c, big), win = (n: number) => reward(run, n);
  switch (z.k) {
    case SCAR: {
      // round by round: x, y of three marks, how many times it went well
      const m = (z.mem ??= [0, 0, 0, 0, 0, 0, 0]), r = Math.floor(t / z.v);
      if (first) sfx.cue('gr_gather');
      if (t < 0 || r >= z.n) return;
      if (was < 0 || Math.floor(was / z.v) !== r) {
        // one where the cube stands, two more within a run of it
        const a = at(z, r * 4) * TAU;
        for (let i = 0; i < 3; i++) {
          m[i * 2] = Math.round(p.x + (i ? Math.cos(a + (i - 1) * 2.3) * 58 : 0));
          m[i * 2 + 1] = Math.round(p.y + (i ? Math.sin(a + (i - 1) * 2.3) * 50 : 0));
        }
        sfx.cue('gr_mark', 0.9, 1 + r * 0.04);
      }
      const on3 = (R: number) => { let b = false; for (let i = 0; i < 3; i++) if (Math.hypot(p.x - m[i * 2], p.y - m[i * 2 + 1]) < R) b = true; return b; };
      if (pass(r * z.v + STRIKE)) {
        for (let i = 0; i < 3; i++) bolt(m[i * 2], m[i * 2 + 1], GOLD);
        sfx.cue('gr_bolt');
        run.shake(5, true);
        if (can && on3(MARK + 1)) smite(run, z.dmg, p.sword.aim);
      }
      if (pass(r * z.v + skyAt(z))) {
        sfx.cue('gr_sky');
        run.flash(0.35, 0xfff0c0);
        run.shake(8, true);
        for (let i = 0; i < 9; i++) bolt(p.x + (Math.random() - 0.5) * 280, p.y + (Math.random() - 0.5) * 170, i & 1 ? SKY : GOLD, true);
        if (!can) return;
        if (on3(MARK + 4)) { say('같은 자리는 안전합니다'); win(4.5); }
        else smite(run, z.dmg, p.sword.aim);
      }
      return;
    }
    case CLOUDS: {
      const N = CN * CM, m = (z.mem ??= [0, 0, ...Array.from({ length: N }, (_, i) => (missing(z, i) ? -2 : -1))]);
      if (first) sfx.cue('gr_part');
      if (on) m[0] = +(Math.abs(p.x - z.x) < CW * 5 && Math.abs(p.y - z.y) < CH * 4);
      if (t < 0 || t > z.d || !m[0]) return;
      if (!can) return;
      let b = -1, bd = 1e9;
      for (let i = 0; i < N; i++) {
        if (m[2 + i] >= 0 && t - m[2 + i] > z.v + GONE) m[2 + i] = -1;
        if (!cloudLeft(z, i, m)) continue;
        const [x, y] = cloudAt(z, i), d = Math.hypot(x - p.x, y - p.y);
        if (d < bd) { bd = d; b = i; }
      }
      // (in the air over a gap, nothing gives way)
      if (p.dashT > 0 || p.lift > 0) return;
      if (b >= 0 && bd < PUFF + 1) {
        if (m[2 + b] < 0) { m[2 + b] = t; sfx.cue('gr_puff', 0.7, 0.9 + Math.random() * 0.3); fx.dust(p.x, p.y + 4, 2); }
        return;
      }
      if (z.cd > 0) return;
      // down it goes, and is put back on the nearest cloud
      z.cd = 0.9;
      sfx.cue('gr_fall');
      fx.ring(p.x, p.y, 16, 2, 0.3, SKY, 3);
      if (p.inv > 0 || smite(run, z.dmg, p.sword.aim)) {
        if (b < 0) b = N >> 1;
        const [x, y] = cloudAt(z, b);
        m[2 + b] = -1;
        p.x = x;
        p.y = y;
        p.vx = p.vy = 0;
        p.inv = Math.max(p.inv, 0.7);
        fx.ring(x, y, 4, 24, 0.3, LIGHT, 3);
      }
      return;
    }
    case EXACT: {
      // caught so far, then a flag for each feather
      const N = quills(z), m = (z.mem ??= [0, ...Array(N).fill(0)]);
      if (first) sfx.cue('gr_quills');
      if (t < 0 || !can) return;
      if (t <= z.d && near(z, p.x, p.y)) for (let i = 0; i < N; i++) {
        if (m[1 + i]) continue;
        const q = quillAt(z, i);
        if (!q || Math.hypot(q[0] - p.x, q[1] - p.y) > 12) continue;
        // one too many weighs as much as none at all
        if (m[0] >= z.n && p.inv > 0) continue;
        m[1 + i] = 1;
        m[0]++;
        fx.sparks(q[0], q[1], q[2], 1.4, 6, 90, LIGHT, GOLD, 0.3);
        if (m[0] <= z.n) {
          sfx.cue('gr_catch', 1, 0.85 + (m[0] / z.n) * 0.45);
          fx.pop(p.x, p.y - 24, m[0] === z.n ? '이제 그만!' : `${m[0]}`, m[0] === z.n ? '#8affc0' : '#fff0b0', 1.25, true);
        } else {
          m[0] = z.n;
          sfx.cue('gr_wrong');
          fx.shards(p.x, p.y, 8, RED, 0xffffff, 1.2);
          smite(run, z.dmg * 0.8, q[2]);
        }
      }
      if (!pass(z.d - 0.02) || !near(z, p.x, p.y)) return;
      if (m[0] === z.n) { say(`딱 ${z.n}장입니다!`); win(8); return; }
      sfx.cue('gr_wrong');
      bolt(p.x, p.y, RED, true);
      run.shake(7, true);
      smite(run, z.dmg, p.sword.aim);
      return;
    }
    case THREAD: {
      // for each blade: the side it passes on
      const m = (z.mem ??= [0, 0, ...Array(z.n * 2).fill(NaN)]);
      if (first) sfx.cue('gr_spin');
      if (on) m[0] = +near(z, p.x, p.y);
      if (!can || (t >= 0 && !m[0])) return;
      if (t > z.d) return;
      let dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1;
      if (t < 0 && d > NEAR) return;
      const lim = t < 0 ? Math.max(REEL, REEL + (d - REEL) * (1 - clamp(z.t / z.w, 0, 1))) : REEL;
      if (d > lim) { p.x = z.x + (dx / d) * lim; p.y = z.y + (dy / d) * lim; }
      else if (d < COILS) {
        // the spindle itself is too hot to stand at
        p.x = z.x + (dx / d) * COILS;
        p.y = z.y + (dy / d) * COILS;
      }
      dx = p.x - z.x; dy = p.y - z.y; d = Math.hypot(dx, dy) || 1;
      const a = Math.atan2(dy, dx), two = z.a > 0;
      for (let i = 0; i < z.n; i++) {
        const T = cutAt(z, i);
        if (pass(T - CUT_LEAD)) {
          m[2 + i * 2] = a;
          m[3 + i * 2] = two && i % 2 ? a + (at(z, i) < 0.5 ? 1 : -1) * 2.2 : NaN;
          sfx.cue('gr_whet', 0.9, 1 + (i % 3) * 0.06);
        }
        if (!pass(T)) continue;
        sfx.cue('gr_snip');
        run.shake(3, true);
        let hurt = false;
        for (const f of [m[2 + i * 2], m[3 + i * 2]]) {
          if (Number.isNaN(f)) continue;
          const c = Math.cos(f), s = Math.sin(f);
          fx.tracer(z.x + c * GRAZE - s * 150, z.y + s * GRAZE + c * 150, z.x + c * GRAZE + s * 150, z.y + s * GRAZE - c * 150, 0xffffff, 3, 0.14);
          // it cuts whatever part of the thread lies across its way
          if ((dx * c + dy * s) > GRAZE + 1) hurt = true;
        }
        if (hurt) {
          sfx.cue('gr_cut');
          fx.sparks((p.x + z.x) / 2, (p.y + z.y) / 2, a, 3, 12, 150, ROSE, 0xffffff, 0.35);
          smite(run, z.dmg, a + Math.PI);
        } else m[1]++;
      }
      if (pass(z.d - 0.02) && m[1] >= z.n - 1) { say('실을 지켰습니다!'); win(7); }
      return;
    }
    case SHADE: {
      // for each round, three places
      const n = z.n, m = (z.mem ??= [0, ...Array(n * 6).fill(0)]), step = Math.abs(z.v);
      if (first) sfx.cue('gr_sun');
      if (t < 0) return;
      const w = shadeWay(z), sx = p.x + Math.cos(w) * LONG, sy = p.y + Math.sin(w) * LONG;
      for (let i = 0; i < n; i++) {
        const T = 0.35 + i * step;
        if (pass(T)) {
          // under the shadow, where it is about to swing to, and where a step back would put it
          const f = shadeWay(z, t + SPEAR_LEAD), g = Math.atan2(p.vy, p.vx), go = Math.hypot(p.vx, p.vy) > 30 ? 40 : 0;
          const put = (q: number, x: number, y: number) => { m[1 + i * 6 + q * 2] = x; m[2 + i * 6 + q * 2] = y; };
          put(0, sx, sy);
          put(1, p.x + Math.cos(f) * LONG, p.y + Math.sin(f) * LONG);
          put(2, p.x + Math.cos(f) * LONG + Math.cos(g) * go, p.y + Math.sin(f) * LONG + Math.sin(g) * go);
          sfx.cue('gr_aim', 0.8, 1 + (i & 1) * 0.08);
        }
        if (!pass(T + SPEAR_LEAD)) continue;
        sfx.cue('gr_spear');
        run.shake(4, true);
        let hurt = false;
        for (let q = 0; q < 3; q++) {
          const x = m[1 + i * 6 + q * 2], y = m[2 + i * 6 + q * 2];
          bolt(x, y, GOLD);
          if (Math.hypot(sx - x, sy - y) < SPEAR + 3) hurt = true;
        }
        if (!hurt || !can) { if (can) m[0]++; continue; }
        fx.tracer(sx, sy, p.x, p.y, RED, 3, 0.18);
        fx.shards(sx, sy, 8, 0x3a3a80, RED, 1.1);
        smite(run, z.dmg, w);
      }
      if (pass(z.d - 0.02) && can && m[0] >= n - 1) { say('그림자를 지켰습니다!'); win(7); }
      return;
    }
    case ORBIT: {
      // caught or not, the angle it began at, how far out, gates passed
      const m = (z.mem ??= [0, 0, 60, 0]);
      if (first) sfx.cue('gr_lift');
      if (!can) return;
      const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1;
      if (on) { m[0] = +(d < NEAR); m[1] = Math.atan2(dy, dx); m[2] = clamp(d, WALL_IN, WALL_OUT); }
      if (t < 0 || t > z.d || !m[0]) return;
      // whatever way it walks, only in and out are left to it
      const A0 = m[1] + carried(z, Math.max(0, was)), A = m[1] + carried(z, t);
      m[2] = clamp(dx * Math.cos(A0) + dy * Math.sin(A0), WALL_IN, WALL_OUT);
      p.x = z.x + Math.cos(A) * m[2];
      p.y = z.y + Math.sin(A) * m[2];
      if (Math.random() < 0.6) fx.spawn(PK.Spark, p.x, p.y, 0, 0, 0.35, Math.random() < 0.5 ? GOLD : 0xffffff, { s: 1 });
      if (z.n >= 10 && pass(z.d / 2)) { sfx.cue('gr_turn'); say('반대로 돕니다', '#fff0b0', 1.2); fx.ring(z.x, z.y, 30, 110, 0.4, GOLD, 3); }
      for (let i = 0; i < gates(z); i++) {
        if (!pass(gateAt(z, i))) continue;
        const R = LANES[openLane(z, i)];
        if (Math.abs(m[2] - R) < GAP + 1) { m[3]++; sfx.cue('gr_through', 0.9, 0.95 + m[3] * 0.05); fx.ring(p.x, p.y, 4, 20, 0.2, GREEN, 2); }
        else { sfx.cue('gr_crash'); fx.shards(p.x, p.y, 10, LIGHT, GOLD, 1.3); run.shake(6, true); smite(run, z.dmg, A + Q * Math.sign(z.a || 1)); }
      }
      if (pass(z.d - 0.02) && m[3] >= gates(z) - 1) { say('궤도를 벗어났습니다!'); win(9); }
      return;
    }
    case MEETING: {
      if (first) { z.mem = [0]; sfx.cue('gr_lights'); }
      for (let r = 0; r < rounds(z); r++) {
        if (r && pass(r * z.v)) sfx.cue('gr_glide', 0.8, 1 + r * 0.05);
        if (!pass((r + 1) * z.v - 0.04)) continue;
        const on2 = Array.from({ length: z.n }, (_, i) => discAt(z, i, (r + 1) * z.v - 0.05)).filter(([x, y]) => Math.hypot(p.x - x, p.y - y) < DISC + 2).length;
        sfx.cue('gr_flash');
        run.flash(0.3, 0xfff0c0);
        run.shake(6, true);
        if (!can || !near(z, p.x, p.y)) continue;
        if (on2 > 1) { say(z.mem![0]++ ? '좋습니다!' : '빛이 겹쳤습니다!'); win(4.5); }
        else smite(run, z.dmg, p.sword.aim);
      }
      return;
    }
    case HARP: {
      // which space it stands in, then strings that were crossed (which, when), then this beat's spaces
      const m = (z.mem ??= [NaN, NaN, NaN, NaN, ...Array(10).fill(-9), 0]), u = along(z, p.x, p.y), cell = Math.floor(u / STRUNG);
      if (first) sfx.cue('gr_strum');
      if (t < 0) { m[0] = cell; return; }
      const n = Math.round(z.d / z.v);
      for (let i = 0; i < n; i++) {
        const T = i * z.v;
        if (pass(T + 0.02)) {
          // the space it stands in will burn, and once awake one beside it
          m[1] = cell;
          m[2] = z.n ? cell + (u / STRUNG - cell > 0.5 === at(z, i) < 0.75 ? 1 : -1) : NaN;
          m[3] = i;
          sfx.cue('gr_tone', 0.9, [1, 1.12, 1.26, 1.5][i % 4]);
        }
        if (!pass(T + BURN_AT)) continue;
        sfx.cue('gr_chord', 1, [1, 1.12, 1.26, 1.5][i % 4]);
        run.shake(3, true);
        for (const c of [m[1], m[2]]) {
          if (Number.isNaN(c)) continue;
          for (let q = -4; q <= 4; q++) { const o = (c + 0.5) * STRUNG, s = q * 28 - (p.x - z.x) * Math.sin(z.a) + (p.y - z.y) * Math.cos(z.a); fx.light(z.x + Math.cos(z.a) * o - Math.sin(z.a) * s, z.y + Math.sin(z.a) * o + Math.cos(z.a) * s, 30, GOLD, 0.7, 0.18); }
        }
        if (can && near(z, p.x, p.y) && (cell === m[1] || cell === m[2])) smite(run, z.dmg, z.a);
        else if (can) m[14]++;
      }
      if (!can || t > z.d) return;
      if (cell !== m[0]) {
        // every string between the two spaces has been touched
        const lo = Math.min(cell, m[0]) + 1, hi = Math.max(cell, m[0]);
        for (let s = lo; s <= hi; s++) {
          let j = 4;
          for (let q = 4; q < 14; q += 2) if (m[q + 1] < m[j + 1]) j = q;
          m[j] = s;
          m[j + 1] = t;
          sfx.cue('gr_pluck', 0.9, 0.8 + (((s % 7) + 7) % 7) * 0.09);
        }
        m[0] = cell;
      }
      for (let j = 4; j < 14; j += 2) if (pass(m[j + 1] + ANSWER)) {
        sfx.cue('gr_answer', 0.8);
        if (Math.abs(u - m[j] * STRUNG) < SING + 3 && near(z, p.x, p.y)) smite(run, z.dmg * 0.8, z.a);
      }
      if (pass(z.d - 0.02) && m[14] >= n - 1) { say('한 곡을 마쳤습니다!'); win(7); }
      return;
    }
    case BALANCE: {
      // how much light it has taken in, then where the ray falls (x, y, angle)
      const m = (z.mem ??= [0.5, 0, 0, 0, 0]);
      if (first) sfx.cue('gr_dawn');
      if (t < 0 || t > z.d || !can) return;
      if (!near(z, p.x, p.y)) { m[0] = 0.5; return; }
      let lit = false;
      for (let i = 0; i < z.n; i++) { const [x, y, R] = poolAt(z, i); if (Math.hypot(p.x - x, p.y - y) < R + 1) lit = true; }
      m[0] = clamp(m[0] + (lit ? 1 : -1) * z.v * dt, 0, 1);
      if ((m[0] > 0.8 || m[0] < 0.2) && Math.floor(t / 0.22) !== Math.floor(was / 0.22)) sfx.cue('gr_edge', 0.8, m[0] > 0.5 ? 1.2 : 0.8);
      if (m[0] <= 0 || m[0] >= 1) {
        const hot = m[0] >= 1;
        m[0] = 0.5;
        m[4]++;
        sfx.cue(hot ? 'gr_scorch' : 'gr_chill');
        fx.ring(p.x, p.y, 30, 5, 0.25, hot ? GOLD : SKY, 3);
        fx.shards(p.x, p.y, 10, hot ? GOLD : SKY, 0xffffff, 1.3);
        run.shake(5, true);
        smite(run, z.dmg, p.sword.aim);
      }
      const every = z.a > 0 ? 1.5 : 2;
      for (let i = 0; (i + 1) * every < z.d; i++) {
        const T = 0.7 + i * every;
        if (pass(T)) { m[1] = p.x; m[2] = p.y; m[3] = at(z, 40 + i) * Math.PI; sfx.cue('gr_aim', 0.7); }
        if (!pass(T + RAY_LEAD)) continue;
        sfx.cue('gr_ray');
        const c = Math.cos(m[3]), s = Math.sin(m[3]);
        fx.tracer(m[1] - c * 220, m[2] - s * 220, m[1] + c * 220, m[2] + s * 220, GOLD, 9, 0.18);
        fx.tracer(m[1] - c * 220, m[2] - s * 220, m[1] + c * 220, m[2] + s * 220, 0xffffff, 4, 0.14);
        const off = (p.y - m[2]) * c - (p.x - m[1]) * s;
        if (Math.abs(off) < RAY + 3) run.hazard(z.dmg, m[3] + (off > 0 ? -Q : Q));
      }
      if (pass(z.d - 0.02) && !m[4]) { say('균형을 지켰습니다!'); win(8); }
      return;
    }
    case FLOAT: {
      // its own drift (x, y, vx, vy), the place to come down at, how many went well
      const m = (z.mem ??= [p.x, p.y, 0, 0, p.x, p.y, 0, 0]);
      if (first) sfx.cue('gr_lift');
      if (t < 0 || !can) { m[0] = p.x; m[1] = p.y; return; }
      if (on) { m[2] = p.vx * 0.6; m[3] = p.vy * 0.6; m[7] = +near(z, p.x, p.y); fx.ring(p.x, p.y, 6, 34, 0.3, SKY, 3); }
      if (t > z.d || !m[7]) return;
      const sp = Math.hypot(p.vx, p.vy), top = p.speed;
      if (p.dashT > 0) { m[2] += (p.dashX * 150 - m[2]) * Math.min(1, dt * 14); m[3] += (p.dashY * 150 - m[3]) * Math.min(1, dt * 14); }
      else if (sp > 12) { m[2] += (p.vx / top) * 215 * dt; m[3] += (p.vy / top) * 215 * dt; }
      const v = Math.hypot(m[2], m[3]), cap = Math.min(1, 130 / (v || 1)), drag = 1 - dt * 0.35;
      m[2] *= cap * drag;
      m[3] *= cap * drag;
      m[0] += m[2] * dt;
      m[1] += m[3] * dt;
      p.x = m[0];
      p.y = m[1];
      if (Math.random() < 0.5) fx.spawn(PK.Star, p.x + (Math.random() - 0.5) * 12, p.y + 6, -m[2] * 0.2, -m[3] * 0.2 + 8, 0.5, Math.random() < 0.5 ? SKY : 0xffffff, { s: 1 });
      for (let i = 0; i < z.n; i++) {
        if (pass(i * z.v + 0.02)) {
          // never the way it already drifts
          const a = Math.atan2(m[3], m[2]) + (1.1 + at(z, i) * 1.6) * (at(z, 20 + i) < 0.5 ? 1 : -1), R = 58 + at(z, 40 + i) * 16;
          let x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R * 0.85;
          const o = Math.hypot(x - z.x, y - z.y);
          // in sight, and not under the great body in the middle
          if (o > 100 || o < 46) { const f = clamp(o, 52, 78) / (o || 1); x = z.x + (x - z.x) * f; y = z.y + (y - z.y) * f; }
          m[4] = Math.round(x);
          m[5] = Math.round(y);
          sfx.cue('gr_mark', 0.9, 1 + i * 0.06);
        }
        if (!pass((i + 1) * z.v - 0.05)) continue;
        run.shake(5, true);
        run.flash(0.2, SKY);
        fx.ring(m[4], m[5], PLACE, 130, 0.35, SKY, 4);
        sfx.cue('gr_flash', 0.9, 1.15);
        if (Math.hypot(p.x - m[4], p.y - m[5]) < PLACE + 5) { m[6]++; m[2] *= 0.35; m[3] *= 0.35; say('사뿐히!'); win(4.5); }
        else smite(run, z.dmg, Math.atan2(m[5] - p.y, m[4] - p.x));
      }
      return;
    }
    case RETORT: {
      // for each blade: its way, and whether it is spent
      const m = (z.mem ??= [0, ...Array(z.n * 2).fill(0)]);
      if (first) sfx.cue('gr_return');
      if (t < 0) return;
      for (let i = 0; i < z.n; i++) {
        if (pass(i * z.v)) {
          // a little ahead of a cube that runs
          const l = Math.hypot(p.x - z.x, p.y - z.y) / BACK_V * 0.6;
          m[1 + i * 2] = Math.atan2(p.y + p.vy * l - z.y, p.x + p.vx * l - z.x);
          sfx.cue('gr_blade', 1, 0.94 + i * 0.05);
        }
        if (t < i * z.v || m[2 + i * 2]) continue;
        const [x, y] = backAt(z, i, m);
        if (Math.random() < 0.6) fx.spawn(PK.Spark, x, y, 0, 0, 0.22, z.c, { s: 2 });
        if (t - i * z.v > 1.15) { m[2 + i * 2] = 1; continue; }
        if (!can || Math.hypot(p.x - x, p.y - y) > 14 || p.inv > 0) continue;
        m[2 + i * 2] = 1;
        const a = Math.atan2(z.y - p.y, z.x - p.x), e = run.boss;
        if (e && !e.dead && p.sword.guards(a)) { m[0]++; run.parry(e, x, y); if (m[0] === z.n && z.n > 2) say('전부 받아쳤습니다!', '#ffe46a', 1.5); } else run.hurtPlayer(z.dmg, a);
      }
      return;
    }
    case SHOVE: {
      // it shakes off whoever clings to it: no harm done, but the ground is its own again
      const m = (z.mem ??= [0]);
      if (first) { sfx.cue('gr_shove'); fx.ring(z.x, z.y, 14, z.v + 12, 0.32, z.c, 5); fx.ring(z.x, z.y, 8, z.v * 0.7, 0.26, 0xffffff, 3); run.shake(4, true); m[0] = +(Math.hypot(p.x - z.x, p.y - z.y) < z.v); }
      if (!can || !m[0]) return;
      const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1, go = Math.max(0, z.v - d) * Math.min(1, dt * 13);
      p.x += (dx / d) * go;
      p.y += (dy / d) * go;
      return;
    }
    // ---- the lesser foes' ----
    case DART: {
      // hangs where it was sung, then goes for the cube
      const m = (z.mem ??= [z.x, z.y, 0, 0]);
      if (m[3]) return;
      if (t < 0) { if (z.t < z.w - 0.2 || first) m[2] = Math.atan2(p.y - z.y, p.x - z.x); return; }
      if (on) sfx.cue('gr_dart', 0.6);
      m[0] += Math.cos(m[2]) * z.v * dt;
      m[1] += Math.sin(m[2]) * z.v * dt;
      if (Math.random() < 0.7) fx.spawn(PK.Spark, m[0], m[1], 0, 0, 0.2, z.c, { s: 1 });
      if (!can || Math.hypot(p.x - m[0], p.y - m[1]) > 9) return;
      const got = run.hazard(z.dmg, Math.atan2(m[1] - p.y, m[0] - p.x));
      if (got === 'dash') return;
      m[3] = 1;
      fx.sparks(m[0], m[1], m[2] + Math.PI, 1, 6, 120, z.c, 0xffffff, 0.25);
      over(z);
      return;
    }
    case LANCE: {
      if (first) z.mem = [0];
      if (!on) return;
      sfx.cue('foe_ray');
      const c = Math.cos(z.a), s = Math.sin(z.a);
      let hurt = false;
      for (let i = 0; i < z.n; i++) {
        const u = i & 1 ? -s * (i > 2 ? -1 : 1) : c * (i ? -1 : 1), v = i & 1 ? c * (i > 2 ? -1 : 1) : s * (i ? -1 : 1);
        fx.tracer(z.x, z.y, z.x + u * z.v, z.y + v * z.v, z.c, 7, 0.16);
        fx.tracer(z.x, z.y, z.x + u * z.v, z.y + v * z.v, 0xffffff, 3, 0.12);
        const f = (p.x - z.x) * u + (p.y - z.y) * v;
        if (f > 0 && f < z.v && Math.abs((p.x - z.x) * v - (p.y - z.y) * u) < 8) hurt = true;
      }
      fx.light(z.x, z.y, 50, z.c, 0.9, 0.18);
      if (hurt && can) run.hazard(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return;
    }
    case PILLARS: {
      // each comes up a stride nearer to where the cube then is: x, y of the last and of the one before
      const m = (z.mem ??= [z.x, z.y, z.x, z.y]);
      const n = z.n;
      if (z.t - dt <= 0 || first) { const a = Math.atan2(p.y - m[1], p.x - m[0]), l = Math.min(STRIDE, Math.hypot(p.x - m[0], p.y - m[1])); m[0] = Math.round(m[0] + Math.cos(a) * l); m[1] = Math.round(m[1] + Math.sin(a) * l); }
      for (let i = 0; i < n; i++) {
        if (!pass(i * z.v)) continue;
        const [x, y] = [m[0], m[1]];
        fx.dust(x, y + 6, 5);
        fx.light(x, y, 40, z.c, 0.8, 0.2);
        sfx.cue('foe_pillar', 0.9, 1 + i * 0.05);
        run.shake(2.5, true);
        if (can && Math.abs(p.x - x) < BLOCK + 4 && Math.abs(p.y - y) < BLOCK + 4) run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x) || p.sword.aim);
        m[2] = x;
        m[3] = y;
        if (i === n - 1) continue;
        const a = Math.atan2(p.y - y, p.x - x), l = Math.min(STRIDE, Math.hypot(p.x - x, p.y - y));
        m[0] = Math.round(x + Math.cos(a) * l);
        m[1] = Math.round(y + Math.sin(a) * l);
      }
    }
  }
}
