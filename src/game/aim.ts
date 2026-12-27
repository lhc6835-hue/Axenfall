// Where an area skill should go. Every skill lists the ground it really covers, and the place or the
// direction that catches the most is worked out from that, on foes as they will stand when it lands.
import { TAU, angDiff, clamp } from '../engine/math';
import type { Enemy } from './enemies';
import type { Run } from './run';

const { cos, sin, PI, hypot } = Math;
type Pt = [number, number];

/** a foe where it is going to be, w what it is worth */
export interface Mark {
  e: Enemy;
  x: number;
  y: number;
  r: number;
  w: number;
}

/** how much of a blow someone u ahead and v aside of its origin takes, 0..1 */
export type Shape = (u: number, v: number, er: number) => number;

export type AimSpec =
  /** round the player: nothing to aim */
  | { k: 'self' }
  /** a circle dropped within reach; bar: a slab laid across it, whose angle is picked too */
  | { k: 'spot'; reach: number; r: number; lead: number; bar?: [number, number] }
  /** let go in one direction; hold: seconds during which the direction may still be corrected */
  | { k: 'way'; shape: Shape; lead: number; hold?: number };

/** sure hits count in full, the rim (where one step saves them) for less */
const soft = (d: number, r: number, er: number) => {
  const a = r * 0.82, b = r + er * 0.6;
  return d <= a ? 1 : d >= b ? 0 : 1 - (0.75 * (d - a)) / (b - a);
};
const lane = (from: number, to: number, w: number, grow = 0): Shape => (u, v, er) =>
  u < from - er || u > to + er ? 0 : soft(Math.abs(v), w + Math.max(0, u) * grow, er) * (u > to ? 0.5 : 1);
const fan = (L: number, half: number): Shape => (u, v, er) => {
  const d = hypot(u, v);
  if (d < 12) return 1;
  return soft(d, L, er) * soft(Math.abs(Math.atan2(v, u)) * d, half * d, er);
};
const ahead = (d: number, r: number): Shape => (u, v, er) => soft(hypot(u - d, v), r, er);

const self: AimSpec = { k: 'self' };
const spot = (reach: number, r: number, lead: number, bar?: [number, number]): AimSpec => ({ k: 'spot', reach, r, lead, bar });
const way = (shape: Shape, lead: number, hold = 0): AimSpec => ({ k: 'way', shape, lead, hold });

/** job, or job.path once advanced */
export const AIMS: Record<string, [AimSpec, AimSpec]> = {
  j_merc: [spot(155, 42, 0.55), self],
  'j_merc.1': [spot(160, 48, 0.5), way(lane(10, 232, 34), 0.6)],
  'j_merc.2': [spot(95, 64, 0.4), way(lane(0, 250, 64), 0.45)],
  j_hunter: [way(fan(130, 0.95), 0.3), spot(160, 48, 0.5)],
  'j_hunter.1': [way(lane(16, 260, 13), 0.1, 0.55), spot(170, 66, 0.5)],
  'j_hunter.2': [self, self],
  j_ninja: [way(fan(105, 0.8), 0.15), self],
  'j_ninja.1': [self, self],
  'j_ninja.2': [spot(170, 34, 0.3), spot(155, 62, 0.3)],
  j_berserker: [self, way(lane(8, 155, 20), 0.25)],
  'j_berserker.1': [self, way(lane(8, 170, 22), 0.3)],
  'j_berserker.2': [way(fan(88, 1.9), 0.1, 1.5), spot(130, 88, 0.65)],
  j_alchemist: [spot(150, 48, 0.5), self],
  'j_alchemist.1': [way(lane(0, 200, 58), 0.4), spot(130, 66, 0.4)],
  'j_alchemist.2': [spot(135, 64, 0.3), self],
  j_paladin: [self, self],
  'j_paladin.1': [spot(150, 44, 0.42), spot(140, 28, 0.2)],
  'j_paladin.2': [way(lane(10, 150, 32), 0.35), self],
  j_storm: [self, self],
  'j_storm.1': [spot(175, 46, 0.45), spot(140, 74, 0.5)],
  'j_storm.2': [way(lane(0, 170, 52), 0.5), spot(145, 68, 0.4)],
  j_necro: [self, self],
  'j_necro.1': [way(ahead(34, 58), 0.1), spot(145, 54, 0.3)],
  'j_necro.2': [self, way(lane(14, 237, 25, 0.07), 0.5)],
  j_dragoon: [way(fan(98, 0.46), 0.15, 1.6), spot(165, 54, 0.75)],
  'j_dragoon.1': [spot(170, 46, 0.5), way(fan(215, 0.8), 0.45)],
  'j_dragoon.2': [way(fan(104, 0.36), 0.05, 1.3), spot(170, 42, 0.42)],
  j_chrono: [self, self],
  'j_chrono.1': [spot(150, 74, 0.3), self],
  'j_chrono.2': [way(lane(0, 195, 46), 0.5), spot(150, 84, 0.5)],
  j_blood: [way(fan(108, 0.72), 0.15), self],
  'j_blood.1': [spot(175, 48, 0.5), self],
  'j_blood.2': [way(lane(4, 185, 28), 0.25, 1), spot(155, 78, 0.7)],
  j_arcade: [way(lane(0, 190, 26), 0.2), spot(150, 64, 0.35)],
  'j_arcade.1': [way(lane(0, 190, 40), 0.2), self],
  'j_arcade.2': [way(lane(0, 170, 46), 0.1), self],
  j_heaven: [spot(180, 46, 0.4), spot(150, 62, 0.35)],
  'j_heaven.1': [spot(155, 74, 0.45), self],
  'j_heaven.2': [way(lane(0, 205, 36), 0.25), self],
  j_legacy: [spot(160, 52, 0.35), spot(150, 50, 0.35)],
  'j_legacy.1': [self, way(lane(0, 262, 30), 0.6, 0.6)],
  'j_legacy.2': [spot(155, 62, 0.35), self],
  j_xmas: [spot(150, 62, 0.6), way(lane(0, 215, 34), 0.3, 0.4)],
  'j_xmas.1': [spot(150, 80, 0.6), self],
  j_star: [spot(150, 78, 0.35), self],
  'j_star.1': [self, way(lane(0, 235, 28), 1.1)],
  'j_star.2': [spot(165, 60, 0.35, [84, 40]), spot(150, 96, 0.4)],
};

// ---------------- where they are going ----------------
const pace = new WeakMap<Enemy, { x: number; y: number; vx: number; vy: number }>();
/** foes carry no speed of their own (the server moves them in co-op), so it is read off their steps */
export function watch(list: Enemy[], dt: number) {
  if (dt <= 0) return;
  for (const e of list) {
    const s = pace.get(e);
    if (!s) {
      pace.set(e, { x: e.x, y: e.y, vx: 0, vy: 0 });
      continue;
    }
    const vx = (e.x - s.x) / dt, vy = (e.y - s.y) / dt;
    s.x = e.x;
    s.y = e.y;
    // knocked back, dashing or put right by the server: not where it is walking
    if (hypot(vx, vy) > 170) continue;
    const k = Math.min(1, dt * 6);
    s.vx += (vx - s.vx) * k;
    s.vy += (vy - s.vy) * k;
  }
}

/** everyone worth aiming at within range of (x, y), as they will stand in `lead` seconds */
export function marks(run: Run, x: number, y: number, range: number, lead: number, inView: boolean): Mark[] {
  const out: Mark[] = [], g = run.g, x0 = -g.ox, y0 = -g.oy, t = run.timeStop > 0 ? 0 : lead;
  for (const e of run.enemies) {
    if (e.dead || e.z > 20 || e.spawnT > 0.2 + lead || e.hidden || e.untouchable()) continue;
    let ex = e.x, ey = e.y;
    const s = t > 0 ? pace.get(e) : undefined;
    if (s) {
      const v = hypot(s.vx, s.vy), k = v > 1 ? Math.min(t, 46 / v) : 0;
      ex += s.vx * k;
      ey += s.vy * k;
    }
    const d = hypot(ex - x, ey - y);
    if (d > range + e.r) continue;
    let w = (e.boss ? 5 : e.elite ? 2 : 1) * (1 - 0.16 * Math.min(1, d / 220));
    // what cannot be seen is worth little: a skill should not go off outside the screen
    if (inView && (ex < x0 + 6 || ex > x0 + g.w - 6 || ey < y0 + 6 || ey > y0 + g.h - 6)) w *= 0.3;
    out.push({ e, x: ex, y: ey, r: e.r, w });
  }
  return out;
}

// ---------------- the best place ----------------
const worth = (ms: Mark[], x: number, y: number, r: number) => {
  let n = 0;
  for (const m of ms) {
    const dx = m.x - x, dy = m.y - y;
    if (Math.abs(dx) < r + m.r && Math.abs(dy) < r + m.r) n += m.w * soft(hypot(dx, dy), r, m.r);
  }
  return n;
};

/** walks a circle to the middle of whoever is in it, and keeps the best place it passed */
function settle(ms: Mark[], x: number, y: number, r: number, fit: (x: number, y: number) => Pt): { at: Pt; n: number } {
  let at = fit(x, y), n = worth(ms, at[0], at[1], r), [cx, cy] = at;
  for (let i = 0; i < 5; i++) {
    let sx = 0, sy = 0, sw = 0;
    for (const m of ms) {
      if (hypot(m.x - cx, m.y - cy) > r + m.r) continue;
      sx += m.x * m.w;
      sy += m.y * m.w;
      sw += m.w;
    }
    if (!sw) break;
    [cx, cy] = fit(sx / sw, sy / sw);
    const q = worth(ms, cx, cy, r);
    if (q >= n) {
      n = q;
      at = [cx, cy];
    } else break;
  }
  return { at, n };
}

/** the circle of radius r, its middle within reach of (ox, oy), that catches the most */
export function bestSpot(run: Run, ms: Mark[], ox: number, oy: number, reach: number, r: number, inView: boolean): { at: Pt; n: number } | null {
  if (!ms.length) return null;
  const g = run.g, pad = 12;
  const fit = (x: number, y: number): Pt => {
    const d = hypot(x - ox, y - oy);
    if (d > reach) {
      x = ox + ((x - ox) / d) * reach;
      y = oy + ((y - oy) / d) * reach;
    }
    return inView ? [clamp(x, pad - g.ox, g.w - pad - g.ox), clamp(y, pad - g.oy, g.h - pad - g.oy)] : [x, y];
  };
  // on each of them and between each two that one circle could hold; the best few are then settled
  const few = ms.length > 70 ? [...ms].sort((a, b) => hypot(a.x - ox, a.y - oy) - hypot(b.x - ox, b.y - oy)).slice(0, 70) : ms;
  const tries: { x: number; y: number; n: number }[] = [];
  const attempt = (x: number, y: number) => {
    const [a, b] = fit(x, y);
    tries.push({ x: a, y: b, n: worth(ms, a, b, r) });
  };
  for (const m of few) attempt(m.x, m.y);
  if (few.length < 26) for (let i = 0; i < few.length; i++) for (let j = 0; j < i; j++) if (hypot(few[i].x - few[j].x, few[i].y - few[j].y) < r * 2) attempt((few[i].x + few[j].x) / 2, (few[i].y + few[j].y) / 2);
  tries.sort((a, b) => b.n - a.n);
  let best: { at: Pt; n: number } | null = null;
  for (const t of tries.slice(0, 6)) {
    const q = settle(ms, t.x, t.y, r, fit);
    if (!best || q.n > best.n) best = q;
  }
  return best && best.n > 0 ? best : null;
}

// ---------------- the best direction ----------------
const along = (ms: Mark[], ox: number, oy: number, a: number, shape: Shape) => {
  const c = cos(a), s = sin(a);
  let n = 0;
  for (const m of ms) {
    const dx = m.x - ox, dy = m.y - oy;
    n += m.w * shape(dx * c + dy * s, dy * c - dx * s, m.r);
  }
  return n;
};
/** the angle that catches the most; near ties go to `prefer`, and `free` keeps it within that much of it */
export function bestWay(ms: Mark[], ox: number, oy: number, shape: Shape, prefer: number, free = PI): { a: number; n: number } | null {
  let a = prefer, n = 0, best = 0;
  const attempt = (b: number) => {
    const off = Math.abs(angDiff(prefer, b));
    if (off > free) return;
    const q = along(ms, ox, oy, b, shape), v = q * (1 - 0.03 * (off / PI));
    if (v > best) {
      best = v;
      n = q;
      a = b;
    }
  };
  for (let i = 0; i < 60; i++) attempt((i / 60) * TAU);
  attempt(prefer);
  for (const m of ms.slice(0, 80)) attempt(Math.atan2(m.y - oy, m.x - ox));
  if (!n) return null;
  for (const step of [0.05, 0.02]) for (const d of [-2, -1, 1, 2]) attempt(a + d * step);
  return { a, n };
}
export { along };
