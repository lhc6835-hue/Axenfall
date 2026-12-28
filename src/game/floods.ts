// The blows of the two great mutants of the drowned station. The hermit under its railway car: a snapping claw, soft-bodied
// thrusts while the car is in the air, feet that walk over its prey, a rail torn loose, the hands of everyone who was aboard.
// The moray: two jaws one behind the other, a leap that brings its whole length down, beads that pass current to each other,
// a tail from behind. floodsArt.ts draws what lies on the ground, tunnelsBoss.ts the bodies, tunnels.ts says when each falls.
import { TAU, angDiff, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge, turned, type P2 } from './blows';
import type { Run } from './run';
import type { Zone } from './zones';

export const SNAP = 236, CARFALL = 237, POKE = 238, FOOT = 239, RAIL = 240, HANDS = 241, BITE = 242, BREACH = 243, NET = 244, TAIL = 245;
export const isFlood = (k: number) => k >= SNAP && k <= TAIL;
export const floodsFor = (z: Zone) => z.d + 0.3;

/** snap: the shock is there at once, all along the line; n off lies the bubble it left (v wide), which falls in on itself */
export const SHOCK_L = 340, SHOCK_W = 7, POP_T = 0.64;
export const bubbleAt = (z: Zone): P2 => [z.x + Math.cos(z.a) * z.n, z.y + Math.sin(z.a) * z.n];
/** the car: a is the way it lies, n half its length, v half its breadth */
/** the rail: n long. A hump runs out along it, and back */
export const OUT_T = 0.6, STILL_T = 0.42, BACK_T = 0.5, RAIL_W = 11;
export const humpAt = (z: Zone, t = z.t - z.w) => (t < 0 ? 0 : t < OUT_T ? (t / OUT_T) * z.n : t < OUT_T + STILL_T ? z.n + 40 : z.n * (1 - (t - OUT_T - STILL_T) / BACK_T));
/** hands: n how far they reach, v how wide a door is */
/** bite: the outer jaw shuts, then the one in its throat shoots out (n: how far, 0 when it does not) */
export const JAW_R = 66, JAW_A = 0.62, INNER_T = 0.58, INNER_W = 11;
/** breach: from n, v to x, y; the head comes down there, then the whole length of it */
export const LAND_R = 42, LENGTH_T = 0.62, LENGTH_W = 15;
/** the net: six beads on a ring, turning; which of them are joined, beat by beat */
export const NET_R = 82, NET_BEAT = 0.86, NET_ON = 0.52, NET_LIVE = 0.24;
export const beadAt = (z: Zone, i: number, t = z.t - z.w): P2 => { const a = z.a + (i / 6) * TAU + Math.max(0, t) * z.v; return [z.x + Math.cos(a) * NET_R, z.y + Math.sin(a) * NET_R * 0.92]; };
/** all across the middle; then a ladder; then a wedge inside the whole ring */
const ACROSS: P2[] = [[0, 3], [1, 4], [2, 5]], LADDER: P2[] = [[0, 1], [5, 2], [4, 3]], WEDGE: P2[] = [[0, 2], [2, 4], [4, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]];
export const joined = (i: number): P2[] => (i % 3 === 0 ? ACROSS : i % 3 === 1 ? LADDER : WEDGE);
/** tail: rooted at x, y; a where it starts, n how far round, v how long */
export const TAIL_T = 0.34;
export const tailAt = (z: Zone, t = z.t - z.w) => turned(z.a, z.n, t, TAIL_T);

const along = (z: Zone, x: number, y: number): P2 => { const c = Math.cos(z.a), s = Math.sin(z.a), dx = x - z.x, dy = y - z.y; return [dx * c + dy * s, dy * c - dx * s]; };
const lengthSide = (z: Zone, x: number, y: number) => { const a = Math.atan2(z.y - z.v, z.x - z.n), v = (y - z.y) * Math.cos(a) - (x - z.x) * Math.sin(a); return a + (v >= 0 ? -1 : 1) * (Math.PI / 2); };

/** where a blade had better point, for whoever has no mouse */
export function floodFacing(z: Zone, x: number, y: number): number | null {
  if (!isFlood(z.k) || z.k === NET) return null;
  const t = z.t - z.w, to = (T: number) => t > T - 0.4 && t < T + 0.1, d = Math.hypot(x - z.x, y - z.y), [u, v] = along(z, x, y), av = Math.abs(v);
  switch (z.k) {
    case SNAP: { if (to(0) && u > 0 && av < SHOCK_W + 14) return z.a + Math.PI; const [bx, by] = bubbleAt(z); return to(POP_T) && Math.hypot(bx - x, by - y) < z.v + 12 ? Math.atan2(by - y, bx - x) : null; }
    case CARFALL: return to(0) && Math.abs(u) < z.n + 10 && av < z.v + 10 ? Math.atan2(z.y - y, z.x - x) : null;
    case POKE: return to(0) && u > -10 && u < z.n + 10 && av < z.v + 12 ? z.a + Math.PI : null;
    case FOOT: return to(0) && d < z.v + 12 ? Math.atan2(z.y - y, z.x - x) : null;
    case RAIL: { if (u < 0 || u > z.n || av > RAIL_W + 8 || t < -0.3) return null; const h = humpAt(z); return t < OUT_T ? (h < u + 6 ? z.a + Math.PI : null) : t > OUT_T && h > u - 6 ? z.a : null; }
    case HANDS: return to(0) && u > 0 && u < z.n + 8 && av < z.v + 8 ? z.a + Math.PI : null;
    case BITE: return (to(0) && d < JAW_R + 10) || (z.n && to(INNER_T) && u > 0 && u < z.n + 10 && av < INNER_W + 12) ? z.a + Math.PI : null;
    case BREACH: return to(0) && d < LAND_R + 10 ? Math.atan2(z.y - y, z.x - x) : to(LENGTH_T) && segDist(x, y, z.n, z.v, z.x, z.y) < LENGTH_W + 12 ? lengthSide(z, x, y) : null;
    case TAIL: { if (t < -0.35 || t > TAIL_T || d > z.v + 14) return null; const a = Math.atan2(y - z.y, x - z.x), o = angDiff(tailAt(z), a) * Math.sign(z.n); return o > -0.2 ? a - (Math.sign(z.n) * Math.PI) / 2 : null; }
  }
  return null;
}

const WET: [number, number] = [0x8ae0e8, 0x3a8aa8], TILES: [number, number] = [0x8a9aa8, 0x5a6a80];
export function stepFlood(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  /** right in the middle of it any side will do */
  const at = (x: number, y: number) => (Math.hypot(x - p.x, y - p.y) < 9 && p.sword.guards(p.sword.aim) ? p.sword.aim : J.toward(x, y));
  const spray = (x: number, y: number, n: number, f = 1, a = -1) => { for (let i = 0; i < n; i++) { const b = a < 0 ? Math.random() * TAU : a + (Math.random() - 0.5) * 1.2, v = (30 + Math.random() * 90) * f; fx.spawn(PK.Chunk, x + Math.cos(b) * 5, y + Math.sin(b) * 4, Math.cos(b) * v, Math.sin(b) * v * 0.7 - 60 * f, 0.4 + Math.random() * 0.25, i % 3 ? WET[i & 1] : 0xe8ffff, { s: 1 + (i % 3) }); } };
  switch (z.k) {
    case SNAP: {
      const [bx, by] = bubbleAt(z), m = (z.mem ??= [0]);
      if (first) sfx.cue('tn_cock', 0.8, 1 + Math.random() * 0.08);
      if (on) {
        sfx.cue('tn_snap'); run.shake(4, true); run.hitstop(0.03);
        fx.flare(z.x + c * 34, z.y + s * 34, 16, 0xffffff, 0.09); fx.sparks(z.x + c * 34, z.y + s * 34, z.a, 0.5, 12, 260, 0xd0ffff);
        for (let i = 1; i < 9; i++) spray(z.x + c * i * 34, z.y + s * i * 34, 2, 0.8);
        fx.ring(bx, by, 4, 20, 0.16, 0xd0ffff, 2);
        if (can && J.lane(z.x, z.y, z.a, 14, SHOCK_L, SHOCK_W)) J.strike(z.dmg, z.a + Math.PI);
      }
      if (t > 0.05 && t < POP_T) {
        // everything is drawn in towards it
        const d = Math.hypot(bx - p.x, by - p.y);
        if (can && d < z.v + 42 && d > 3 && p.dashT <= 0) { const v = 34 * dt; p.x += ((bx - p.x) / d) * v; p.y += ((by - p.y) / d) * v; }
        if (Math.random() < 0.7) { const a = Math.random() * TAU, R = z.v + 16; fx.spawn(PK.Spark, bx + Math.cos(a) * R, by + Math.sin(a) * R, -Math.cos(a) * 80, -Math.sin(a) * 80, 0.35, 0xb0f8ff, { s: 1 }); }
      }
      if (J.pass(POP_T) && !m[0]) {
        m[0] = 1; sfx.cue('tn_burst', 0.9); run.shake(4.5, true); fx.ring(bx, by, 4, z.v + 14, 0.24, 0xe0ffff, 4); spray(bx, by, 16, 1.2); fx.light(bx, by, 60, 0x8af0ff, 1, 0.2);
        if (can && Math.hypot(p.x - bx, p.y - by) < z.v + 3) J.strike(z.dmg * 0.75, at(bx, by));
      }
      return;
    }
    case CARFALL: {
      if (first) { z.mem = [0]; sfx.cue('tn_groan', 0.8, 0.9); }
      if (!on) return;
      sfx.cue('tn_wreck'); run.shake(10, true); run.hitstop(0.07);
      for (let i = -3; i <= 3; i++) { const x = z.x + c * z.n * (i / 3), y = z.y + s * z.n * (i / 3); J.clods(x, y + 6, 4, 1.2, TILES); spray(x, y + 8, 4, 1.2); }
      fx.ring(z.x, z.y, 14, z.n + 34, 0.3, 0xfff0d8, 5, 0.7); fx.sparks(z.x, z.y, 0, Math.PI, 18, 210, 0xffd890);
      const [u, v] = along(z, p.x, p.y);
      if (can && Math.abs(u) < z.n + 3 && Math.abs(v) < z.v + 3) J.strike(z.dmg, at(z.x, z.y), 3.2);
      return;
    }
    case POKE: {
      if (first) { z.mem = [0]; sfx.cue('tn_scuttle', 0.6, 1.1); }
      if (t > -0.12 && t < 0.05) spray(z.x + c * z.n * (t + 0.12) * 5, z.y + 8 + s * z.n * (t + 0.12) * 5, 2, 0.6);
      if (!on) return;
      sfx.cue('tn_jab', 0.9, 1 + Math.random() * 0.1); run.shake(2.5, true); fx.sparks(z.x + c * z.n, z.y + s * z.n, z.a, 0.6, 7, 170, 0xffe0c8);
      if (can && J.lane(z.x, z.y, z.a, -12, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 1.6);
      return;
    }
    case FOOT: {
      const big = z.v > 30;
      if (first) { z.mem = [0]; sfx.cue(big ? 'tn_groan' : 'tn_scuttle', big ? 0.7 : 0.35, big ? 1.2 : 0.8); }
      if (!on) return;
      sfx.cue(big ? 'tn_wreck' : 'tn_foot', big ? 0.8 : 0.85, big ? 1.15 : 0.95 + Math.random() * 0.12); run.shake(big ? 8 : 3.2, true);
      if (big) run.hitstop(0.06);
      fx.ring(z.x, z.y, 4, z.v + 12, 0.22, 0xffe8d8, big ? 5 : 2.5, 0.8); J.clods(z.x, z.y, big ? 18 : 6, big ? 1.3 : 0.9, TILES); spray(z.x, z.y, big ? 16 : 5);
      if (can && J.round(z.x, z.y, z.v)) J.strike(z.dmg, at(z.x, z.y), big ? 3 : 1.4);
      return;
    }
    case RAIL: {
      if (first) { z.mem = [0]; sfx.cue('tn_pry', 0.9); }
      if (t < 0) { if (Math.random() < 0.6) { const u = Math.random() * z.n; spray(z.x + c * u, z.y + s * u, 1, 0.5); } return; }
      if (on) { sfx.cue('tn_rail'); run.shake(4, true); }
      if (J.pass(OUT_T + STILL_T)) { sfx.cue('tn_rail', 0.9, 1.2); run.shake(3, true); }
      const h = humpAt(z), b = humpAt(z, Math.max(0, was)), out = t < OUT_T;
      if (t > OUT_T && t < OUT_T + STILL_T) return;
      if (h < 0) return;
      for (let i = 0; i < 2; i++) spray(z.x + c * h, z.y + s * h, 1, 0.9); if (Math.random() < 0.5) fx.sparks(z.x + c * h, z.y + s * h, -Math.PI / 2, 1, 2, 130, 0xffd890);
      const [u, v] = along(z, p.x, p.y);
      // (it can only take one out, and one back)
      const go = out ? 1 : 2;
      if (can && z.mem![0] < go && Math.abs(v) < RAIL_W + 2 && u > 6 && u < z.n + 4 && u >= Math.min(h, b) - 5 && u <= Math.max(h, b) + 5) { z.mem![0] = go; J.strike(z.dmg * (out ? 1 : 0.85), out ? z.a + Math.PI : z.a, 1.6); }
      return;
    }
    case HANDS: {
      if (first) { z.mem = [0]; if (z.dmg > 0) sfx.cue('tn_door', 0.5, 0.95 + Math.random() * 0.1); }
      if (!on) return;
      sfx.cue('tn_hands', 0.75, 0.92 + Math.random() * 0.16); run.shake(2, true); spray(z.x + c * z.n, z.y + s * z.n, 4);
      if (can && J.lane(z.x, z.y, z.a, 10, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 1.6);
      return;
    }
    case BITE: {
      if (first) { z.mem = [0]; sfx.cue('tn_gape', 0.8); }
      if (on) {
        sfx.cue('tn_bite'); run.shake(4.5, true); spray(z.x + c * 44, z.y + s * 44, 10, 1, z.a); fx.sparks(z.x + c * 50, z.y + s * 50, z.a, 1, 8, 170, 0xfff4d8);
        if (can && J.fan(z.x, z.y, z.a, JAW_R, JAW_A)) J.strike(z.dmg, z.a + Math.PI, 1.6);
      }
      if (z.n && J.pass(INNER_T)) {
        sfx.cue('tn_inner'); run.shake(4, true); for (let i = 2; i < 8; i++) spray(z.x + c * z.n * (i / 7), z.y + s * z.n * (i / 7), 2, 0.8);
        if (can && J.lane(z.x, z.y, z.a, 8, z.n, INNER_W)) J.strike(z.dmg * 0.9, z.a + Math.PI);
      }
      return;
    }
    case BREACH: {
      if (first) { z.mem = [0]; sfx.cue('tn_under', 0.9); }
      if (t < -0.42) { if (Math.random() < 0.8) spray(z.n, z.v, 2, 0.7); return; }
      if (was < -0.42) { sfx.cue('tn_leap'); spray(z.n, z.v, 24, 1.5); fx.ring(z.n, z.v, 6, 44, 0.3, 0xc0f8ff, 4, 0.7); run.shake(3, true); }
      if (on) { sfx.cue('tn_splash'); sfx.cue('ap_smash', 0.7, 0.8); run.shake(8, true); run.hitstop(0.05); spray(z.x, z.y, 26, 1.6); J.clods(z.x, z.y, 10, 1.2, TILES); fx.ring(z.x, z.y, 8, LAND_R + 24, 0.3, 0xd8ffff, 5, 0.8); if (can && J.round(z.x, z.y, LAND_R)) J.strike(z.dmg, at(z.x, z.y), 2.2); }
      if (J.pass(LENGTH_T)) {
        sfx.cue('tn_slap'); run.shake(6, true);
        for (let i = 0; i < 9; i++) { const f = i / 8, x = z.n + (z.x - z.n) * f, y = z.v + (z.y - z.v) * f; spray(x, y, 4, 1.2); fx.dust(x, y, 1); }
        if (can && segDist(p.x, p.y, z.n, z.v, z.x, z.y) < LENGTH_W + 3) J.strike(z.dmg * 0.75, lengthSide(z, p.x, p.y));
      }
      return;
    }
    case NET: {
      const m = (z.mem ??= [-9]);
      if (first) sfx.cue('tn_beads', 0.9);
      if (on) for (let i = 0; i < 6; i++) spray(...beadAt(z, i), 4, 0.8);
      if (t < 0 || t > z.d - 0.2) return;
      const i = Math.floor(t / NET_BEAT), f = t - i * NET_BEAT, w = f - dt;
      if (i >= z.n) return;
      if (w < 0 && f >= 0) sfx.cue('tn_hum', 0.5, 1 + i * 0.06);
      if (f < NET_ON || f > NET_ON + NET_LIVE) return;
      if (w < NET_ON) { sfx.cue('tn_shock', 0.9, 0.95 + i * 0.05); run.shake(4, true); for (let k = 0; k < 6; k++) { const [x, y] = beadAt(z, k); fx.light(x, y, 40, 0x7af0ff, 1, 0.2); fx.sparks(x, y, 0, Math.PI, 4, 120, 0xb0ffff); } }
      if (!can || t - m[0] < 0.6 || p.dashT > 0) return;
      for (const [q, r] of joined(i)) { const A = beadAt(z, q), B = beadAt(z, r); if (segDist(p.x, p.y, ...A, ...B) < 7) { m[0] = t; const a = Math.atan2(B[1] - A[1], B[0] - A[0]) + Math.PI / 2; if (J.smite(z.dmg, a)) fx.sparks(p.x, p.y, 0, Math.PI, 14, 170, 0x9af8ff); break; } }
      return;
    }
    case TAIL: {
      const m = (z.mem ??= [0]), g = Math.sign(z.n);
      if (first) sfx.cue('tn_under', 0.6, 1.2);
      if (t < 0) { if (Math.random() < 0.6) spray(z.x, z.y, 1, 0.8); return; }
      if (on) { sfx.cue('tn_slap', 1, 0.9); sfx.cue('ap_whip', 0.7, 0.75); run.shake(4, true); }
      if (t > TAIL_T + dt) return;
      const a = tailAt(z), b = tailAt(z, Math.max(0, was));
      spray(z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, 3, 1.1, a);
      if (can && !m[0] && J.crossed(z.x, z.y, a, b, 14, z.v)) { m[0] = 1; J.strike(z.dmg, Math.atan2(p.y - z.y, p.x - z.x) - (g * Math.PI) / 2, 2); }
    }
  }
}
