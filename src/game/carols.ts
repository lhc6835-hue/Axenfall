// What the three great ones of Christmas ask of a player. The present: a ribbon to be unwound, a ticking gift to be handed
// back, a crate to be pushed down a chimney, paper that folds over, tape to be shaken off. The bell: the hour to stand at,
// a pendulum, tolls to be counted, alarms to be silenced in order, two hands about to meet. The tree: a fuse to be cut,
// candles against the cold, the one ornament unlike the rest, snow that buries whoever stands still, lights that blink.
// Like the dangers in zones.ts they have no body, and every screen judges its own cube against them. carolsArt.ts draws them.
import { TAU, angDiff, clamp, ease } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, pace, smite } from './counts';
import { rnd } from './floor/common';
import { PK } from './fx';
import type { Run } from './run';
import type { Zone } from './zones';

export const UNTIE = 45, HOT = 46, PUSH = 47, FOLD = 48, TAPE = 49, HOUR = 50, PENDULUM = 51, TOLLS = 52, ALARM = 53, MEET = 54, FUSE = 55, CANDLE = 56, ODD = 57, DRIFT = 58, BLINK = 59;

export const RED = 0xff4a5a, GREEN = 0x6affa8, GOLD = 0xffd24a, SNOW = 0xe8f6ff, ICE = 0x9adcff, WARM = 0xffb050;
/** how far from its middle a game still concerns a cube (in co-op the others may be elsewhere) */
export const NEAR = 175;
const Q = Math.PI / 2;
export const carolsFor = (z: Zone) => z.d + (z.k === PENDULUM || z.k === CANDLE || z.k === DRIFT || z.k === BLINK ? 0.3 : z.k === TOLLS || z.k === ODD ? 0.45 : 0.1);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const at = (z: Zone, n: number) => rnd(Math.round(z.x * 10), Math.round(z.y * 10), 3300 + n);
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;

// ---------------- the present ----------------
/** the ribbon: which way it has to be walked off just now, and how far out it lets you go */
export const untieWay = (z: Zone, left: number) => (z.a >= 0 ? 1 : -1) * (z.n && left < z.v / 2 ? -1 : 1);
export const leash = (z: Zone) => 50 - 20 * clamp((z.t - z.w) / z.d, 0, 1);

/** the chimney the crate belongs in */
export const CRATE = 10, PAD = 13;
export const padOf = (z: Zone): [number, number] => {
  const c = Math.cos(z.a), s = Math.sin(z.a), v = z.n * z.v * 0.85;
  return [Math.round(z.x + c * z.v - s * v), Math.round(z.y + s * z.v + c * v)];
};

/** the paper before each fold: its edges, the side that comes over (0 left, 1 right, 2 top, 3 bottom), how wide the flap is */
export interface Sheet { l: number; r: number; t: number; b: number; side: number; f: number }
export function sheets(z: Zone): Sheet[] {
  let l = z.x - 122, r = z.x + 122, t = z.y - 82, b = z.y + 82;
  const out: Sheet[] = [];
  let flat = at(z, 0) < 0.65;
  for (let i = 0; i <= z.n; i++) {
    const side = (flat ? 0 : 2) + (at(z, i + 1) < 0.5 ? 0 : 1), len = flat ? r - l : b - t, f = Math.round(Math.min(len * 0.36, (len - 40) / 2));
    out.push({ l, r, t, b, side, f });
    if (side === 0) l += f;
    else if (side === 1) r -= f;
    else if (side === 2) t += f;
    else b -= f;
    flat = !flat;
  }
  return out;
}
/** in the ground a fold takes: the flap itself and what it comes down on */
export const folded = (s: Sheet, x: number, y: number) => (s.side === 0 ? x - s.l : s.side === 1 ? s.r - x : s.side === 2 ? y - s.t : s.b - y) < s.f * 2;
export const FLIP = 0.3;

// ---------------- the bell ----------------
export const DIAL = 86;
/** the hour called in round i, 1..12 */
export const hourOf = (z: Zone, i: number) => {
  let h = Math.floor(at(z, 1) * 12);
  for (let j = 1; j <= i; j++) h += (at(z, j * 2) < 0.5 ? -1 : 1) * (2 + Math.floor(at(z, j * 2 + 1) * 3));
  return (((h % 12) + 12) % 12) + 1;
};
export const hourAngle = (h: number) => -Q + (h * TAU) / 12;

export const BOB = 15, ARC = 1.12, POISE = 0.5;
/** where the bob hangs in pass i, f 0..1 through its swing */
export const bobAt = (z: Zone, i: number, f: number, L: number): [number, number] => {
  const a = z.a + (i & 1 ? 1 : -1) * ARC * (1 - 2 * ease.inOutSine(clamp(f, 0, 1)));
  return [z.x + Math.cos(a) * L, z.y + Math.sin(a) * L];
};

export const BAND_W = 25, TOLL_AT = 0.45;
/** 1 as the great bell is struck, then back to rest: its body swings by it */
export const rung = { f: 0 };

export const clockAt = (z: Zone, i: number): [number, number] => {
  const a = at(z, 1) * TAU + (i * TAU) / z.n + (at(z, 10 + i) - 0.5) * 0.5, R = 44 + at(z, 20 + i) * 26;
  return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.78)];
};
/** the order they go off in is not the order they stand in */
const turnOf = (z: Zone, i: number) => { const s = 1 + Math.floor(at(z, 3) * (z.n - 1)); return (i * (z.n % s || s === 1 ? s : 1) + Math.floor(at(z, 4) * z.n)) % z.n; };
export const ringAt = (z: Zone, i: number) => 1.9 + turnOf(z, i) * (z.mem?.[1] ?? z.v);
export const rank = turnOf;

/** both hands: [the quick one, the slow one, where they are going to meet] */
export const rounds = (z: Zone) => z.n % 10;
export function handsAt(z: Zone, t = z.t - z.w): [number, number, number] {
  const i = clamp(Math.floor(t / z.v), 0, rounds(z) - 1), f = clamp(t / z.v - i, 0, 1), d = (j: number) => (0.36 + at(z, 5 + j) * 0.28) * TAU;
  let a = z.a;
  for (let j = 0; j < i; j++) a += d(j);
  return [a + d(i) * f, a - (TAU - d(i)) * f, a + d(i)];
}
export const coneOf = (z: Zone) => (z.n >= 10 ? 0.82 : 1.12);

// ---------------- the tree ----------------
const BENDS = 6, BURN = 2.5;
/** the last stretch before the bulb is sheathed in steel: no blade cuts it */
export const SHEATH = 0.7;
/** the cord of fuse i, from the tree to the big bulb */
export function cord(z: Zone, i: number): [number, number][] {
  const c = Math.cos(z.a), s = Math.sin(z.a), out: [number, number][] = [];
  for (let j = 0; j <= BENDS; j++) {
    const f = j / BENDS, o = j && j < BENDS ? (at(z, i * 10 + j) - 0.5) * 34 + (j & 1 ? 1 : -1) * 13 + (i - (z.n - 1) / 2) * 46 * Math.sin(f * Math.PI) : 0, u = z.v * (1 - f);
    out.push([z.x + c * u - s * o, z.y + s * u + c * o]);
  }
  return out;
}
export const along = (pts: [number, number][], f: number): [number, number] => {
  const q = clamp(f, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), k = q - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
};
/** when the spark of fuse i gets there, and how far it has come */
export const fuseEnd = (z: Zone, i: number) => 2.7 + i * (z.mem?.[1] ?? 1.2);
export const sparkAt = (z: Zone, i: number) => 1 - (fuseEnd(z, i) - (z.t - z.w)) / BURN;
/** the nearest place to cut, still ahead of the spark: x, y, distance, how far along */
function ahead(z: Zone, i: number, x: number, y: number): [number, number, number, number] {
  const pts = cord(z, i), from = Math.max(0, sparkAt(z, i) + 0.03);
  let best: [number, number, number, number] = [0, 0, 1e9, 0];
  for (let q = 0; q <= 40; q++) {
    const f = q / 40;
    if (f < from || f > SHEATH) continue;
    const [u, v] = along(pts, f), d = Math.hypot(u - x, v - y);
    if (d < best[2]) best = [u, v, d, f];
  }
  return best;
}

export const LEAD = 0.95;
export const candleAt = (z: Zone, i: number): [number, number] => {
  let x = z.x, y = z.y, a = at(z, 1) * TAU;
  for (let j = 0; j <= i; j++) {
    const L = j ? 66 + at(z, 10 + j) * 14 : 30;
    if (j) a += (at(z, 20 + j) < 0.5 ? -1 : 1) * (1.2 + at(z, 30 + j) * 1.1);
    x += Math.cos(a) * L;
    y += Math.sin(a) * L * 0.8;
  }
  return [Math.round(x), Math.round(y)];
};
/** how far candle i warms just now; 0 while it does not burn */
export const warmth = (z: Zone, i: number, t = z.t - z.w) => {
  const a = i * z.v - (i ? LEAD : 0), b = (i + 1) * z.v;
  return t < a || t > b ? 0 : (17 + 19 * clamp((b - t) / (z.v * 0.8), 0, 1)) * clamp((t - a) / 0.25, 0.2, 1);
};

export const COLS = 5, ROWS = 3, GX = 43, GY = 41;
export const oddOne = (z: Zone) => { const i = Math.floor(at(z, 1) * (COLS * ROWS - 1)); return i >= 7 ? i + 1 : i; };
export const spot = (z: Zone, i: number): [number, number] => [z.x + ((i % COLS) - 2) * GX, z.y + (Math.floor(i / COLS) - 1) * GY];

export const HEAP = 17;
export const heapAt = (z: Zone, i: number): [number, number] => {
  const a = at(z, 1) * TAU + i * 2.4, R = 44 + ((i * 37) % 95) + at(z, 10 + i) * 12;
  return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.75)];
};

const PERIOD = 1, LIT = 0.54;
export const FROM = 150;
export const stringAt = (z: Zone, i: number, t = z.t - z.w) => -FROM + (t - i * STEP(z)) * z.v;
export const STEP = (z: Pick<Zone, 'v'>) => 98 / z.v;
export const blinkTime = (n: number, v: number) => ((n - 1) * 98 + 2 * FROM) / v;
/** 0..1 through its blink: lit up to LIT, dark after */
export const blinkAt = (z: Zone, i: number, t = z.t - z.w) => { const q = (t / PERIOD + at(z, 10 + i)) % 1; return q < 0 ? q + 1 : q; };
export const isLit = (z: Zone, i: number, t?: number) => blinkAt(z, i, t) < LIT;

/** which way a blade should face for the sake of this game, or null */
export function carolFacing(z: Zone, x: number, y: number): number | null {
  if (z.t < z.w || !z.mem) return null;
  if (z.k === ALARM) {
    let b = 78, a: number | null = null;
    for (let i = 0; i < z.n; i++) {
      if (z.mem[2 + i]) continue;
      const [u, v] = clockAt(z, i), d = Math.hypot(u - x, v - y);
      if (d < b) { b = d; a = Math.atan2(v - y, u - x); }
    }
    return a;
  }
  if (z.k === FUSE) for (let i = 0; i < z.n; i++) {
    if (z.mem[2 + i] || sparkAt(z, i) < -0.05) continue;
    const [u, v, d] = ahead(z, i, x, y);
    if (d < 90) return d < 3 ? 0 : Math.atan2(v - y, u - x);
  }
  return null;
}

// ---------------- a step ----------------
export function stepCarol(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const burst = (x: number, y: number, R: number, c: number, cue: Parameters<typeof sfx.cue>[0] = 'cr_boom') => {
    run.shake(7, true);
    run.flash(0.25, c);
    for (let i = 0; i < 3; i++) fx.ring(x, y, 6, R * (0.6 + i * 0.35), 0.3 + i * 0.1, i ? c : 0xffffff, 4 - i);
    fx.shards(x, y, 14, c, GOLD, 1.7);
    fx.light(x, y, R * 1.6, c, 1.1, 0.3);
    sfx.cue(cue);
  };
  /** it goes home, and the one who sent it pays */
  const repay = (n: number) => {
    const e = run.boss;
    if (!e) return;
    run.hitstop(0.14, true);
    burst(e.x, e.y, 60, GOLD, 'cr_boom');
    fx.pop(e.x, e.y - e.r - 16, '배달 완료!', '#ffe46a', 1.7, true);
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    run.damageEnemy(e, p.sword.dmg() * n, Math.cos(a) * 120, Math.sin(a) * 120, true, 'parry');
  };
  /** a game well played flies back at it as a mote of light */
  const win = (n: number) => {
    const e = run.boss;
    if (!e || e.dead) return;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    fx.tracer(p.x, p.y, e.x, e.y, GOLD, 3, 0.16);
    fx.ring(e.x, e.y, 8, e.r + 22, 0.28, GOLD, 4);
    fx.shards(e.x, e.y, 8, GOLD, 0xffffff, 1.3);
    fx.light(e.x, e.y, 90, GOLD, 1, 0.22);
    run.hitstop(0.05, true);
    run.damageEnemy(e, p.sword.dmg() * n, Math.cos(a) * 60, Math.sin(a) * 60, true, 'parry');
  };
  switch (z.k) {
    case UNTIE: {
      const m = (z.mem ??= [p.x, p.y, 0, z.v]);
      if (first) sfx.cue('cr_ribbon');
      if (t < 0) { m[0] = p.x; m[1] = p.y; return; }
      if (on) { m[2] = Math.atan2(p.y - m[1], p.x - m[0]); fx.ring(p.x, p.y, 30, 6, 0.25, z.c, 3); }
      if (!can || t > z.d) return;
      let dx = p.x - m[0], dy = p.y - m[1], d = Math.hypot(dx, dy);
      const R = leash(z), a = Math.atan2(dy, dx);
      if (d > R) {
        // it only gives so much
        p.x = m[0] + (dx / d) * R;
        p.y = m[1] + (dy / d) * R;
        dx = p.x - m[0]; dy = p.y - m[1]; d = R;
      }
      if (d > 9) {
        const by = angDiff(m[2], a) * untieWay(z, m[3]), k = Math.floor(m[3] / (TAU / 2));
        m[3] = Math.min(z.v, m[3] - by);
        if (Math.floor(m[3] / (TAU / 2)) < k) { sfx.cue('cr_unwind', 0.9, 1 + (1 - m[3] / z.v) * 0.5); fx.sparks(p.x, p.y, a, 1.2, 4, 90, z.c, GOLD, 0.3); }
        m[2] = a;
      } else m[2] = a;
      if (m[3] <= 0) {
        say('풀었습니다!');
        win(7);
        sfx.cue('cr_free');
        fx.ring(m[0], m[1], 8, 52, 0.35, GREEN, 3);
        for (let i = 0; i < 14; i++) fx.sparks(m[0], m[1], (i * TAU) / 14, 0.2, 1, 150, i & 1 ? z.c : GOLD, 0xffffff, 0.4);
        return over(z);
      }
      if (!pass(z.d - 0.02)) return;
      sfx.cue('cr_tight');
      run.shake(6, true);
      fx.ring(p.x, p.y, 34, 4, 0.2, z.c, 4);
      fx.shards(p.x, p.y, 8, z.c, GOLD, 1.2);
      smite(run, z.dmg, a);
      return;
    }
    case HOT: {
      // 0 on the cube, 1 handed over, 2 coming back
      const e = run.boss, m = (z.mem ??= [0, 0, z.v, z.n]);
      if (first) sfx.cue('cr_toss');
      if (!e) return over(z);
      if (on) { sfx.cue('cr_stick'); m[2] = z.v; fx.ring(p.x, p.y, 20, 6, 0.2, RED, 3); }
      if (t < 0) return;
      if (m[0] === 0) {
        const left = m[2] - t, gap = left > 1.6 ? 0.5 : left > 0.8 ? 0.3 : 0.16;
        if (Math.floor((left + dt) / gap) !== Math.floor(left / gap)) sfx.cue('cr_tick', 0.9, 1 + (1 - clamp(left / z.v, 0, 1)) * 0.5);
        if (!can) return over(z);
        if (Math.random() < 0.6) fx.sparks(p.x + 5, p.y - 21, -Q, 0.9, 1, 60, GOLD, 0xffffff, 0.2);
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 14) {
          m[0] = 1;
          m[1] = t;
          run.hitstop(0.05, true);
          fx.ring(e.x, e.y, 8, e.r + 26, 0.25, GOLD, 3);
          sfx.cue('cr_hand');
          say(m[3] > 0 ? '떠넘겼습니다' : '떠넘기기 성공!', '#ffe46a');
        } else if (left <= 0) {
          burst(p.x, p.y, 58, RED);
          smite(run, z.dmg, Math.atan2(e.y - p.y, e.x - p.x));
          over(z);
        }
      } else if (m[0] === 1) {
        if (m[3] > 0) {
          if (t < m[1] + 0.45) return;
          m[3]--;
          m[0] = 2;
          m[1] = t;
          sfx.cue('cr_toss', 1, 1.15);
        } else if (t > m[1] + 0.4) { repay(7); over(z); }
      } else if (t > m[1] + 0.45) {
        m[0] = 0;
        m[2] = t + z.v * 0.85;
        sfx.cue('cr_stick');
        say('다시 돌아왔습니다', '#ffb0a0', 1.1);
      }
      return;
    }
    case PUSH: {
      const m = (z.mem ??= [z.x, z.y, -1, 0]), [ux, uy] = padOf(z);
      if (first) sfx.cue('cr_drop');
      if (m[2] >= 0) {
        // down the chimney, and out over the one who sent it
        if (t > m[2] + 0.55) { repay(6); over(z); }
        return;
      }
      if (t < -0.25) return;
      if (can) {
        const dx = p.x - m[0], dy = p.y - m[1], qx = CRATE + 5 - Math.abs(dx), qy = CRATE + 5 - Math.abs(dy);
        if (qx > 0 && qy > 0) {
          const flat = qx < qy, by = flat ? qx : qy, s = Math.sign(flat ? dx : dy) || 1;
          if (flat) { m[0] -= s * by * 0.82; p.x += s * by * 0.18; } else { m[1] -= s * by * 0.82; p.y += s * by * 0.18; }
          if ((m[3] -= dt) <= 0) { m[3] = 0.2; sfx.cue('cr_push', 0.8, 0.95 + Math.random() * 0.1); fx.dust(m[0], m[1] + 9, 2); }
        }
        if (Math.abs(m[0] - ux) < 7 && Math.abs(m[1] - uy) < 7) {
          m[0] = ux;
          m[1] = uy;
          m[2] = Math.max(0, t);
          say('쏙!', '#8affc0', 1.6);
          sfx.cue('cr_chimney');
          fx.ring(ux, uy, 6, 40, 0.3, GREEN, 3);
          fx.dust(ux, uy, 10);
          return;
        }
      }
      const left = z.d - t;
      if (t > 0 && Math.floor((left + dt) / 0.5) !== Math.floor(left / 0.5)) sfx.cue('cr_tick', 0.7, left < 1.5 ? 1.3 : 1);
      if (!pass(z.d - 0.02)) return;
      burst(m[0], m[1], 120, RED);
      if (can && Math.hypot(p.x - m[0], p.y - m[1]) < 260) smite(run, z.dmg, Math.atan2(m[1] - p.y, m[0] - p.x));
      return;
    }
    case FOLD: {
      const S = sheets(z), i = clamp(Math.floor(Math.max(0, t) / z.v), 0, z.n), s = S[i];
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('cr_unroll');
      if (on) m[0] = +(p.x > s.l - 6 && p.x < s.r + 6 && p.y > s.t - 6 && p.y < s.b + 6);
      if (t < 0 || t > z.n * z.v + 0.02) return;
      const j = Math.round(t / z.v);
      for (let k = 0; k < z.n; k++) if (pass((k + 1) * z.v - FLIP)) sfx.cue('cr_fold', 1, 1 + k * 0.05);
      if (j > 0 && j <= z.n && pass(j * z.v)) {
        const o = S[j - 1], q = o.side, x = q === 0 ? o.l + o.f * 1.5 : q === 1 ? o.r - o.f * 1.5 : (o.l + o.r) / 2, y = q === 2 ? o.t + o.f * 1.5 : q === 3 ? o.b - o.f * 1.5 : (o.t + o.b) / 2;
        sfx.cue('cr_slap');
        run.shake(6, true);
        for (let n = 0; n < 10; n++) fx.dust(q < 2 ? x + (Math.random() - 0.5) * o.f : o.l + Math.random() * (o.r - o.l), q < 2 ? o.t + Math.random() * (o.b - o.t) : y + (Math.random() - 0.5) * o.f, 1);
        if (can && m[0] && folded(o, p.x, p.y)) run.hazard(z.dmg, p.sword.aim);
        z.cd = Math.max(z.cd, 0.4);
        if (j === z.n) { fx.ring((s.l + s.r) / 2, (s.t + s.b) / 2, 10, 70, 0.35, GOLD, 3); return; }
      }
      if (!can || !m[0]) return;
      // tied down all round: nobody leaves the paper
      const n = S[clamp(Math.floor(t / z.v), 0, z.n)], x = clamp(p.x, n.l + 6, n.r - 6), y = clamp(p.y, n.t + 6, n.b - 6);
      if (x === p.x && y === p.y) return;
      const a = Math.atan2(p.y - y, p.x - x);
      p.x = x;
      p.y = y;
      if (z.cd > 0) return;
      z.cd = 0.7;
      sfx.cue('cr_unwind', 0.7, 0.8);
      fx.sparks(x, y, a + Math.PI, 0.8, 5, 110, GOLD, 0xffffff, 0.25);
      return;
    }
    case TAPE: {
      const m = (z.mem ??= [z.n, NaN, 0, p.x, p.y]);
      if (first) sfx.cue('cr_tape');
      if (t < 0 || !can) { m[3] = p.x; m[4] = p.y; return; }
      if (on) fx.ring(p.x, p.y, 26, 6, 0.2, z.c, 3);
      p.x -= (p.x - m[3]) * 0.5;
      p.y -= (p.y - m[4]) * 0.5;
      m[3] = p.x;
      m[4] = p.y;
      m[2] += dt;
      if (Math.hypot(p.vx, p.vy) > 34 && m[2] > 0.06) {
        const a = Math.atan2(p.vy, p.vx);
        if (Number.isNaN(m[1])) m[1] = a;
        else if (Math.abs(angDiff(m[1], a)) > 1.8) {
          m[1] = a;
          m[2] = 0;
          m[0]--;
          sfx.cue('cr_rip', 0.9, 0.9 + (1 - m[0] / z.n) * 0.4);
          fx.shards(p.x, p.y, 4, z.c, 0xffffff, 1);
          run.shake(2, true);
        }
      }
      if (m[0] <= 0) {
        say('떨어졌습니다!');
        win(5);
        sfx.cue('cr_free');
        fx.ring(p.x, p.y, 6, 40, 0.3, GREEN, 3);
        return over(z);
      }
      if (!pass(z.d - 0.02)) return;
      sfx.cue('cr_tight');
      fx.shards(p.x, p.y, 10, z.c, RED, 1.3);
      run.shake(6, true);
      smite(run, z.dmg, p.sword.aim);
      return;
    }
    case HOUR: {
      if (first) { z.mem = [0]; sfx.cue('cr_dial'); }
      if (t < 0) return;
      const i = Math.floor(t / z.v), f = t - i * z.v;
      if (i < z.n && Math.floor(f / 0.5) !== Math.floor((f - dt) / 0.5) && f > 0.4) sfx.cue('cr_second', 0.8, 1 + (Math.floor(f / 0.5) & 1) * 0.12);
      for (let k = 0; k < z.n; k++) {
        if (!pass((k + 1) * z.v)) continue;
        const a = hourAngle(hourOf(z, k)), dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), off = Math.abs(angDiff(a, Math.atan2(dy, dx))) * d;
        burst(z.x, z.y, 100, z.c, 'cr_strike');
        fx.ring(z.x + Math.cos(a) * 62, z.y + Math.sin(a) * 62, 6, 32, 0.35, GREEN, 3);
        if (!can || !near(z, p.x, p.y)) continue;
        if (d > 16 && d < DIAL + 14 && off < d * 0.3 + 5) { say('정각!'); win(5); }
        else smite(run, z.dmg, Math.atan2(-dy, -dx));
      }
      return;
    }
    case PENDULUM: {
      const m = (z.mem ??= []);
      if (first) sfx.cue('cr_chain');
      if (t < 0 || t > z.d) return;
      const i = Math.floor(t / z.v);
      if (i >= z.n) return;
      // each pass comes at the height its prey then stands at
      m[i] ??= clamp(Math.hypot(p.x - z.x, p.y - z.y), 46, 235);
      const T = t - i * z.v;
      if (T < POISE) return;
      if (T - dt < POISE) sfx.cue('cr_swing', 1, 1 + (i & 1) * 0.06);
      const [x, y] = bobAt(z, i, (T - POISE) / (z.v - POISE), m[i]);
      if (Math.random() < 0.7) fx.spawn(PK.Spark, x, y, 0, 0, 0.25, GOLD, { s: 2 });
      if (!can || z.cd > 0 || Math.hypot(p.x - x, p.y - y) > BOB + 4) return;
      z.cd = 0.5;
      run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x));
      return;
    }
    case TOLLS: {
      if (first) z.mem = [rung.f = 0];
      rung.f = Math.max(0, rung.f - dt / 0.42);
      for (let i = 0; i < z.n; i++) if (z.t - dt < TOLL_AT + i * z.v && z.t >= TOLL_AT + i * z.v) {
        const e = run.boss;
        z.mem![0] = i + 1;
        rung.f = 1;
        sfx.cue('cr_toll');
        run.shake(3, true);
        if (e) { fx.ring(e.x, e.y, 10, 64, 0.35, 0xfff0c0, 4); fx.light(e.x, e.y, 110, WARM, 1, 0.3); }
      }
      if (!on) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), lo = (z.n - 1) * BAND_W, hi = z.n * BAND_W;
      burst(z.x, z.y, 110, z.c, 'cr_strike');
      fx.ring(z.x, z.y, lo + 2, hi, 0.4, GREEN, 3);
      if (!can || d > NEAR) return;
      if (d > lo - 5 && d < hi + 5) { say(`${z.n}번, 맞습니다!`); win(7); }
      else smite(run, z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return;
    }
    case ALARM: {
      const m = (z.mem ??= [p.sword.combo, Math.max(z.v, pace(run) + 0.35), ...Array(z.n).fill(0)]);
      if (first) sfx.cue('cr_clocks');
      if (t < 0 || !can) return;
      if (!near(z, p.x, p.y)) return;
      const a = cut(p, m, 0);
      if (a !== null) {
        let b = -1, soon = 1e9;
        for (let i = 0; i < z.n; i++) {
          if (m[2 + i]) continue;
          const [x, y] = clockAt(z, i), d = Math.hypot(x - p.x, y - p.y);
          if (d < p.sword.reach() + 12 && (d < 12 || Math.abs(angDiff(a, Math.atan2(y - p.y, x - p.x))) < 1.2) && ringAt(z, i) < soon) { soon = ringAt(z, i); b = i; }
        }
        if (b >= 0) {
          const [x, y] = clockAt(z, b);
          m[2 + b] = 1;
          run.hitstop(0.04, true);
          fx.shards(x, y, 9, GOLD, 0xffffff, 1.3);
          fx.ring(x, y, 4, 26, 0.25, GREEN, 3);
          sfx.cue('cr_hush', 1, 1 + m.slice(2).filter((q) => q === 1).length * 0.08);
        }
      }
      for (let i = 0; i < z.n; i++) if (!m[2 + i] && t >= ringAt(z, i)) {
        const [x, y] = clockAt(z, i);
        m[2 + i] = 2;
        burst(x, y, 90, RED, 'cr_alarm');
        smite(run, z.dmg, Math.atan2(y - p.y, x - p.x));
      }
      if (m.slice(2).every((q) => q)) {
        if (m.slice(2).every((q) => q === 1)) { say('모두 재웠습니다!'); win(8); }
        over(z);
      }
      return;
    }
    case MEET: {
      if (first) { z.mem = [0]; sfx.cue('cr_hands'); }
      if (t < 0) return;
      for (let i = 0; i < rounds(z); i++) {
        if (!pass((i + 1) * z.v)) continue;
        const a = handsAt(z, i * z.v + 0.01)[2], dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), C = coneOf(z);
        run.shake(7, true);
        sfx.cue('cr_strike', 1, 1 + i * 0.05);
        for (const o of z.n >= 10 ? [0, Math.PI] : [0]) {
          fx.light(z.x + Math.cos(a + o) * 60, z.y + Math.sin(a + o) * 60, 130, GOLD, 1.1, 0.25);
          for (let q = 0; q < 12; q++) { const b = a + o + (q / 11 - 0.5) * 2 * C; fx.sparks(z.x + Math.cos(b) * 24, z.y + Math.sin(b) * 24, b, 0.1, 2, 300, GOLD, 0xffffff, 0.35); }
        }
        const off = Math.min(...(z.n >= 10 ? [0, Math.PI] : [0]).map((o) => Math.abs(angDiff(a + o, Math.atan2(dy, dx)))));
        if (can && d < NEAR && (off * Math.max(d, 1) < C * d - 4 || (d < 8 && z.n < 10))) smite(run, z.dmg, Math.atan2(-dy, -dx));
        else if (can && d < DIAL + 30) win(4.5);
      }
      return;
    }
    case FUSE: {
      const m = (z.mem ??= [p.sword.combo, Math.max(1.15, pace(run) + 0.35), ...Array(z.n).fill(0)]);
      if (first) sfx.cue('cr_cable');
      if (t < 0) return;
      for (let i = 0; i < z.n; i++) if (!m[2 + i] && pass(fuseEnd(z, i) - BURN)) sfx.cue('cr_fuse');
      if (!can) return;
      if (near(z, p.x, p.y)) {
        const a = cut(p, m, 0);
        if (a !== null) for (let i = 0; i < z.n; i++) {
          if (m[2 + i]) continue;
          const [x, y, d, f] = ahead(z, i, p.x, p.y);
          if (d > p.sword.reach() + 9 || (d > 12 && Math.abs(angDiff(a, Math.atan2(y - p.y, x - p.x))) > 1.2)) continue;
          m[2 + i] = f;
          run.hitstop(0.04, true);
          fx.ring(x, y, 3, 24, 0.22, GREEN, 3);
          fx.sparks(x, y, a, 2, 10, 170, GOLD, 0xffffff, 0.35);
          sfx.cue('cr_snip');
          if (m.slice(2).every((q) => q > 0)) { say('모두 끊었습니다!'); win(6); }
          break;
        }
      }
      for (let i = 0; i < z.n; i++) if (!m[2 + i] && pass(fuseEnd(z, i))) {
        m[2 + i] = -1;
        burst(z.x, z.y, 120, WARM);
        if (Math.hypot(p.x - z.x, p.y - z.y) < 260) smite(run, z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      }
      if (m.slice(2).every((q) => q) && t > fuseEnd(z, 0) - BURN + 0.4) over(z);
      return;
    }
    case CANDLE: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('cr_blizzard');
      if (t < 0 || t > z.d) return;
      for (let i = 0; i < z.n; i++) if (pass(i ? i * z.v - LEAD : 0)) { const [x, y] = candleAt(z, i); sfx.cue('cr_light'); fx.ring(x, y, 4, 40, 0.35, WARM, 3); fx.light(x, y, 70, WARM, 0.9, 0.4); }
      if (!can) return;
      const i = clamp(Math.floor(t / z.v), 0, z.n - 1), [cx, cy] = candleAt(z, i);
      if (Math.hypot(p.x - cx, p.y - cy) > 230) return;
      const warm = [i, i + 1].some((k) => { if (k >= z.n) return false; const R = warmth(z, k), [x, y] = candleAt(z, k); return R > 0 && Math.hypot(p.x - x, p.y - y) < R + 5; });
      m[0] = clamp(m[0] + (warm ? -2.4 : 1 / 1.5) * dt, 0, 1);
      m[1] = +warm;
      if (m[0] < 1) return;
      m[0] = 0.35;
      sfx.cue('cr_freeze');
      fx.shards(p.x, p.y, 12, ICE, 0xffffff, 1.4);
      fx.ring(p.x, p.y, 30, 5, 0.25, ICE, 3);
      run.shake(5, true);
      smite(run, z.dmg, p.sword.aim);
      return;
    }
    case ODD: {
      if (first) { z.mem = [0]; sfx.cue('cr_hang'); }
      if (!on) return;
      const o = oddOne(z), [x, y] = spot(z, o);
      burst(z.x, z.y, 120, z.c, 'cr_pop');
      for (let i = 0; i < COLS * ROWS; i++) if (i !== o) { const [u, v] = spot(z, i); fx.shards(u, v, 4, [RED, GOLD, GREEN, ICE][i % 4], 0xffffff, 1.2); }
      fx.ring(x, y, 6, 34, 0.4, GREEN, 3);
      if (!can || !near(z, p.x, p.y)) return;
      if (Math.hypot(p.x - x, p.y - y) < 25) { say('찾았습니다!'); win(6); }
      else smite(run, z.dmg, p.sword.aim);
      return;
    }
    case DRIFT: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('cr_snowfall');
      if (t < 0 || t > z.d || !can || !near(z, p.x, p.y)) return;
      let deep = false;
      for (let i = 0; i < z.n; i++) { const [x, y] = heapAt(z, i); if (Math.hypot(p.x - x, p.y - y) < HEAP + 1) deep = true; }
      const go = Math.hypot(p.vx, p.vy) > 40;
      if (deep) { p.x -= p.vx * dt * 0.3; p.y -= p.vy * dt * 0.3; if (Math.random() < 0.3) fx.spawn(PK.Dust, p.x, p.y + 4, 0, -10, 0.3, SNOW, { s: 2 }); }
      m[0] = clamp(m[0] + (deep ? 1 / 0.75 : go ? -1.3 : 1 / 0.85) * dt, 0, 1);
      if (m[0] > 0.5 && m[1] <= 0) { m[1] = 1; sfx.cue('cr_crunch'); }
      if (m[0] < 0.3) m[1] = 0;
      if (m[0] < 1) return;
      m[0] = 0.25;
      sfx.cue('cr_bury');
      fx.shards(p.x, p.y, 14, SNOW, ICE, 1.4);
      for (let i = 0; i < 10; i++) fx.dust(p.x + (Math.random() - 0.5) * 20, p.y + (Math.random() - 0.5) * 14, 1);
      run.shake(5, true);
      smite(run, z.dmg, p.sword.aim);
      return;
    }
    case BLINK: {
      if (first) { z.mem = [0]; sfx.cue('cr_strings'); }
      if (t < 0 || t > z.d) return;
      const c = Math.cos(z.a), s = Math.sin(z.a), u = (p.x - z.x) * c + (p.y - z.y) * s;
      let close = -1;
      for (let i = 0; i < z.n; i++) {
        const d = stringAt(z, i) - u;
        if (Math.abs(d) < 44 && t > i * STEP(z)) close = i;
        if (!can || z.cd > 0 || Math.abs(d) > 5.5 || t < i * STEP(z) || !isLit(z, i) || !near(z, p.x, p.y)) continue;
        const got = run.hazard(z.dmg, d < 0 ? z.a + Math.PI : z.a);
        if (got === 'dash') return;
        z.cd = 0.6;
        fx.sparks(p.x, p.y, z.a, 3, 10, 190, GOLD, 0xffffff, 0.3);
      }
      if (close >= 0 && isLit(z, close) !== isLit(z, close, t - dt)) sfx.cue(isLit(z, close) ? 'cr_bulb_on' : 'cr_bulb_off', 0.8);
    }
  }
}
