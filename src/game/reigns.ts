// The blows of the three who hold the demon lord's castle in World Legacy: the black knight and what is left of his order,
// the keeper of forbidden books, and the lord himself. reignsArt.ts draws what is not in their hands, keepArt.ts moves
// their bodies, keep.ts says when each blow falls. (The witch's vial is here too.)
import { TAU, angDiff, clamp, ease, hash2, lerp } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { flip, judge, turned, type P2 } from './blows';
import { smite as blow } from './counts';
import type { Run } from './run';
import type { Zone } from './zones';

/** the knight: a cut his shade repeats, a ride in a bow, the banner spear, cold fire called home */
export const ECHO = 220, RIDE = 221, PIKE = 222, HARVEST = 223;
/** the keeper: strokes of a brush, a hand of ink, a tome that falls and opens, shelves that fall like dominoes */
export const STROKE = 224, HAND = 225, TOME = 226, DOMINO = 227;
/** the lord: a curtain of fire, embers that wait, a blade of flame, a black sun, the weight of him, a floor of fire, drakes */
export const CURTAIN = 228, EMBER = 229, JUDGE = 230, SUN = 231, PRESS = 232, HELL = 233, DRAKE = 234;
export const BREW = 235;
export const reignsFor = (z: Zone) => z.d + (z.k === BREW ? 0 : 0.3);

// ---------------- where things are ----------------
/** v how far it reaches; n which way it goes, times how often it comes again */
export const ECHO_AT = 0.52, ECHO_D = 0.18, ECHO_HALF = 1.2;
export const echoDir = (z: Zone, i: number) => Math.sign(z.n) * flip(i);
export const echoAt = (z: Zone, i: number, t = z.t - z.w) => turned(z.a - echoDir(z, i) * ECHO_HALF, echoDir(z, i) * ECHO_HALF * 2, t - i * ECHO_AT, ECHO_D);
/** round x, y at v, from a, n round */
export const RIDE_D = 0.62, RIDE_W = 22;
export const rideA = (z: Pick<Zone, 'a' | 'n'>, t: number) => { const f = clamp(t / RIDE_D, 0, 1); return z.a + z.n * f * (0.55 + 0.45 * f); };
export const rideAt = (z: Pick<Zone, 'x' | 'y' | 'a' | 'n' | 'v'>, t: number): P2 => { const a = rideA(z, t); return [z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v]; };
/** the spear goes v deep, and is then heaved round to the side n */
export const PIKE_W = 12, HEAVE = 0.58, HEAVE_D = 0.2, HEAVE_A = 1.8, HEAVE_R = 140;
export const heaveAt = (z: Zone, t = z.t - z.w) => turned(z.a - z.n * 0.3, z.n * (HEAVE_A + 0.3), t - HEAVE, HEAVE_D);
/** fire comes in from v to him; then he lets go of it, all round */
export const HOME_D = 0.72, REEL = 1.1, REEL_R = 94;
export const homeAt = (z: Zone, t = z.t - z.w) => lerp(z.v, 14, ease.inQuad(clamp(t / HOME_D, 0, 1)));

/** a stroke runs v to either side of x, y; the full stop (v = 0) is DOT_R across */
export const STROKE_W = 13, DOT_R = 40, STROKE_D = 0.12;
export const HAND_R = 36, SCOOP = 0.64, SCOOP_L = 150, SCOOP_W = 30;
/** a tome: half its breadth and height; its cover falls to the side n, the leaves after it to the other */
export const TOME_W = 46, TOME_H = 36, FLIPS = [0.62, 1.14];
export const flipSide = (z: Zone, i: number) => z.n * flip(i);
/** n shelves, v apart */
export const FALL_GAP = 0.13, SHELF_W = 36;
export const shelfT = (i: number) => i * FALL_GAP;

/** the curtain goes v a second until he comes through it */
export const VEIL_W = 125, VEIL_FROM = 34, RIP = 1.15, RIP_R = 100, RIP_HALF = 1.25;
export const veilAt = (z: Zone, t = z.t - z.w) => VEIL_FROM + z.v * clamp(t, 0, RIP);
/** three embers at a time, n times, v apart; they set off DIVE before they arrive */
export const DIVE = 0.17, LOCK = 0.3;
export const emberAt = (z: Zone, g: number, j: number): P2 => { const a = z.a + g * 2.4 + (j - 1) * 0.42, r = 104 + hash2(g * 3 + j, 7) * 26; return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.86]; };
/** the blade of flame, v long; what it splits rolls away to both sides */
export const JUDGE_W = 19, SURGE_V = 175, SURGE_D = 0.86;
/** the sun at x, y: he comes from n, v and cuts it */
export const SUN_R = 27, SUN_W = 24, BURST = 0.56, BURST_R = 86, SUN_PULL = 84;
export const PRESS_D = 0.15, PRESS_HALF = 1, PRESS_R = 200;
export const pressAt = (z: Zone, t = z.t - z.w) => turned(z.a - z.n * PRESS_HALF, z.n * PRESS_HALF * 2, t, PRESS_D);
/** the floor: eight parts, four at a time, n times, v apart; and he tears the blade out */
export const PARTS = 8, HELL_R0 = 26, HELL_R = 205, TEAR_R = 92;
export const tearT = (z: Zone) => (z.n - 1) * z.v + 0.62;
export const burning = (z: Zone, i: number, x: number, y: number) => { const w = TAU / PARTS, b = angDiff(z.a, Math.atan2(y - z.y, x - z.x)) + TAU; return Math.floor(b / w + 0.5 + i) % 2 === 0; };
/** a drake: out of his blade at n, v, round in a bow, through x, y along a, and away */
export const DRAKE_T = 0.86, DRAKE_V = 430, DRAKE_W = 17;
export function drakeAt(z: Pick<Zone, 'x' | 'y' | 'a' | 'n' | 'v'>, t: number): P2 {
  const c = Math.cos(z.a), s = Math.sin(z.a);
  if (t >= 0) return [z.x + c * DRAKE_V * t, z.y + s * DRAKE_V * t];
  const f = clamp(1 + t / DRAKE_T, 0, 1), q = 1 - f, d0 = Math.atan2(z.y - z.v, z.x - z.n), o = Math.sign(Math.sin(z.a - d0)) || 1, b = d0 - o * 1.5, L = 190;
  const C1: P2 = [z.n + Math.cos(b) * L, z.v + Math.sin(b) * L], C2: P2 = [z.x - c * DRAKE_V * DRAKE_T / 3, z.y - s * DRAKE_V * DRAKE_T / 3];
  return [q * q * q * z.n + 3 * q * q * f * C1[0] + 3 * q * f * f * C2[0] + f * f * f * z.x, q * q * q * z.v + 3 * q * q * f * C1[1] + 3 * q * f * f * C2[1] + f * f * f * z.y];
}
export const BREW_R = 19;
export const brewAt = (z: Zone, i: number): P2 => (z.n === 1 ? [z.x, z.y] : [Math.round(z.x + Math.cos(z.a + (i * TAU) / z.n) * 30), Math.round(z.y + Math.sin(z.a + (i * TAU) / z.n) * 26)]);

/** where a blade had better point, for whoever has no mouse */
export function reignFacing(z: Zone, x: number, y: number): number | null {
  if (z.k < ECHO || z.k > DRAKE) return null;
  const t = z.t - z.w, m = z.mem, near = (T: number, D = 0.12) => t > T - 0.4 && t < T + D, dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy), u = dx * Math.cos(z.a) + dy * Math.sin(z.a), v = Math.abs(dy * Math.cos(z.a) - dx * Math.sin(z.a)), at = (X: number, Y: number) => Math.atan2(Y - y, X - x);
  switch (z.k) {
    case ECHO: { for (let i = 0; i <= Math.abs(z.n); i++) if (near(i * ECHO_AT, ECHO_D) && d < z.v + 12) return at(z.x, z.y); return null; }
    case RIDE: { if (t < -0.2 || t > RIDE_D) return null; const [X, Y] = rideAt(z, t); return Math.hypot(X - x, Y - y) < 130 && Math.abs(d - z.v) < RIDE_W + 14 ? at(X, Y) : null; }
    case PIKE: return (near(0) && u < z.v + 12 && v < PIKE_W + 14) || (near(HEAVE, HEAVE_D) && d < HEAVE_R + 12) ? at(z.x, z.y) : null;
    case HARVEST: return near(REEL) && d < REEL_R + 12 ? at(z.x, z.y) : null;
    case STROKE: return near(0) && (z.v ? v < STROKE_W + 12 : d < DOT_R + 12) ? (z.v ? z.a + Math.PI : -Math.PI / 2) : null;
    case HAND: return near(0) && d < HAND_R + 14 ? at(z.n, z.v) : null;
    case TOME: return near(0) && Math.abs(dx) < TOME_W + 12 && Math.abs(dy) < TOME_H + 12 ? z.a + Math.PI : null;
    case DOMINO: { const i = Math.floor(u / z.v); return i >= 0 && i < z.n && v < SHELF_W + 12 && near(shelfT(i)) ? at(z.x, z.y) : null; }
    case CURTAIN: { const R = veilAt(z, RIP) - 24, X = z.x + Math.cos(z.a) * R, Y = z.y + Math.sin(z.a) * R; return near(RIP) && Math.hypot(X - x, Y - y) < RIP_R + 14 ? at(X, Y) : null; }
    case EMBER: { const g = Math.floor((t + 0.35) / z.v); if (g < 0 || g >= z.n || !near(g * z.v, 0.05)) return null; return at(...emberAt(z, g, 1)); }
    case SUN: return near(0) && v < SUN_W + 14 ? at(z.n, z.v) : null;
    case PRESS: return near(0, PRESS_D) && d < z.v + 14 ? at(z.x, z.y) : null;
    case HELL: return near(tearT(z)) && d < TEAR_R + 12 ? at(z.x, z.y) : null;
    case DRAKE: { if (m?.[0] || !near(0, 0.1) || v > DRAKE_W + 26) return null; const [X, Y] = drakeAt(z, t); return Math.hypot(X - x, Y - y) < 150 ? at(X, Y) : null; }
  }
  return null;
}

// ---------------- a step ----------------
const COLD: [number, number] = [0xb07aff, 0xf0e4ff], INK: [number, number] = [0x1a6a70, 0x5af0c8], STONE: [number, number] = [0x7a6a90, 0x4a3e66];
export function stepReign(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first, pass, strike, smite } = J, c = Math.cos(z.a), s = Math.sin(z.a), FIRE: [number, number] = [z.c, 0xffe0a0];
  const home = () => Math.atan2(z.y - p.y, z.x - p.x);
  const wisp = (x: number, y: number, n: number, cs: [number, number], up = 60, r = 16) => { for (let i = 0; i < n; i++) fx.spawn(PK.Spark, x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r * 0.7, Math.random() * 80 - 40, -Math.random() * up - 14, 0.5, cs[i & 1], { s: 2 }); };
  switch (z.k) {
    case ECHO: {
      const m = (z.mem ??= [0]), N = Math.abs(z.n);
      if (first) sfx.cue('of_wind', 0.7, 0.9);
      for (let i = 0; i <= N; i++) {
        const T = i * ECHO_AT, w = echoAt(z, i);
        if (pass(T)) { sfx.cue('of_swing', i ? 0.7 : 1, i ? 1.2 : 0.8); sfx.cue(i ? 'gw_vanish' : 'dc_edge', i ? 0.8 : 1, i ? 1.1 : 0.8); run.shake(i ? 2.5 : 4, true); }
        if (t < T || t > T + ECHO_D + dt) continue;
        wisp(z.x + Math.cos(w) * z.v * 0.85, z.y + Math.sin(w) * z.v * 0.85, 1, COLD);
        if (m[0] > i || !can || !J.crossed(z.x, z.y, w, echoAt(z, i, was), 0, z.v)) continue;
        m[0] = i + 1; strike(z.dmg * (i ? 0.8 : 1), home(), i ? 1.2 : 1.6);
      }
      return;
    }
    case RIDE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('foe_rider', 0.8, 0.7);
      if (on) { sfx.cue('gw_gallop', 1, 0.8); sfx.cue('of_rush', 0.9, 0.9); run.shake(4, true); }
      if (t < 0 || t > RIDE_D + dt) return;
      const [x, y] = rideAt(z, t); fx.dust(x, y + 16, 2); wisp(x, y + 8, 2, COLD, 40, 30);
      if (Math.floor(t / 0.15) !== Math.floor(was / 0.15)) run.shake(2, true);
      if (m[0] || !can) return;
      // what comes first is the horse, not the man on it
      const nose = (Math.sign(z.n) * 27) / z.v, d = Math.hypot(p.x - z.x, p.y - z.y); if (Math.abs(d - z.v) > RIDE_W + 3 || !J.crossed(z.x, z.y, rideA(z, t) + nose, was < 0 ? z.a : rideA(z, was) + nose, 0, 999)) return;
      m[0] = 1; const [X, Y] = rideAt(z, was); sfx.cue('dc_edge', 1, 0.9);
      if (strike(z.dmg, J.toward(X, Y), 1.9) !== 'parry') { p.vx += Math.cos(rideA(z, t) + (Math.sign(z.n) * Math.PI) / 2) * 170; p.vy += Math.sin(rideA(z, t) + (Math.sign(z.n) * Math.PI) / 2) * 170; }
      return;
    }
    case PIKE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_flag', 0.8, 0.8);
      if (on) { sfx.cue('lg_spear', 1, 0.7); sfx.cue('of_bash', 0.6, 1); run.shake(4.5, true); wisp(z.x + c * z.v, z.y + s * z.v, 10, COLD, 90, 24); if (can && J.lane(z.x, z.y, z.a, 0, z.v + 8, PIKE_W)) strike(z.dmg, home(), 1.6); }
      if (pass(HEAVE - 0.3)) sfx.cue('of_wind', 0.8, 1.1);
      if (pass(HEAVE)) { sfx.cue('of_whirl', 1, 0.9); sfx.cue('dc_flag', 0.8, 1.2); run.shake(4, true); }
      const T = t - HEAVE; if (T < 0 || T > HEAVE_D + dt) return;
      const a = heaveAt(z); fx.dust(z.x + Math.cos(a) * HEAVE_R * 0.8, z.y + Math.sin(a) * HEAVE_R * 0.8, 1); wisp(z.x + Math.cos(a) * HEAVE_R * 0.9, z.y + Math.sin(a) * HEAVE_R * 0.9, 2, COLD);
      if (m[0] || !can || !J.crossed(z.x, z.y, a, heaveAt(z, was), 0, HEAVE_R)) return;
      m[0] = 1; strike(z.dmg, home(), 1.7);
      return;
    }
    case HARVEST: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_gather', 0.9, 1);
      if (on) sfx.cue('dc_souls', 1, 0.9);
      if (t >= 0 && t < HOME_D + dt) {
        const r = homeAt(z), q = homeAt(z, was), d = Math.hypot(p.x - z.x, (p.y - z.y) / 0.9);
        for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; wisp(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.9, 1, COLD, 30); }
        if (!m[0] && can && r > 24 && d > r - 7 && d < q + 9) { m[0] = 1; if (smite(z.dmg * 0.8, home() + Math.PI)) { const a = home(); p.vx += Math.cos(a) * 190; p.vy += Math.sin(a) * 190; } }
      }
      if (pass(HOME_D)) { sfx.cue('dc_burn', 0.8, 1.3); fx.light(z.x, z.y, 90, 0xb07aff, 1.1, 0.4); }
      if (!pass(REEL)) return;
      sfx.cue('of_whirl', 1, 0.75); sfx.cue('dc_edge', 1, 0.7); run.shake(6, true); run.hitstop(0.035); fx.ring(z.x, z.y, 16, REEL_R + 10, 0.22, 0xe0c8ff, 5); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; wisp(z.x + Math.cos(a) * REEL_R * 0.9, z.y + Math.sin(a) * REEL_R * 0.8, 1, COLD, 90); }
      if (can && J.round(z.x, z.y, REEL_R)) strike(z.dmg, home(), 1.9);
      return;
    }
    case STROKE: {
      if (first) { z.mem = [0]; sfx.cue('dc_swap', 0.5, z.v ? 1.2 : 0.8); }
      if (!on) return;
      if (z.v) {
        sfx.cue('dc_blot', 1, 1.1); sfx.cue('dc_past', 0.8, 0.8); run.shake(3, true);
        for (let i = -4; i <= 4; i++) wisp(z.x + c * z.v * (i / 4.4), z.y + s * z.v * (i / 4.4), 2, INK, 80);
        if (can && J.lane(z.x, z.y, z.a, -z.v, z.v, STROKE_W)) strike(z.dmg, z.a + Math.PI, 1.3);
      } else {
        sfx.cue('dc_ink', 1, 0.7); sfx.cue('lg_crash', 0.8, 0.9); run.shake(6, true); run.hitstop(0.035); fx.ring(z.x, z.y, 8, DOT_R + 16, 0.24, 0x8affe0, 5); J.clods(z.x, z.y, 16, 1.3, INK);
        if (can && J.round(z.x, z.y, DOT_R)) strike(z.dmg * 1.15, -Math.PI / 2, 2);
      }
      return;
    }
    case HAND: {
      if (first) { z.mem = [0]; sfx.cue('dc_ink', 1, 0.8); }
      if (t < -0.3 && Math.random() < 0.5) wisp(z.x - c * 40, z.y - s * 40, 1, INK, 70);
      if (on) { sfx.cue('dc_blot', 1, 0.7); sfx.cue('lg_heavy', 1, 0.8); run.shake(6, true); run.hitstop(0.035); J.clods(z.x, z.y, 14, 1.2, INK); fx.ring(z.x, z.y, 10, HAND_R + 12, 0.22, 0x8affe0, 4); if (can && J.round(z.x, z.y, HAND_R)) strike(z.dmg, J.toward(z.n, z.v), 1.7); }
      if (!pass(SCOOP)) return;
      sfx.cue('dc_past', 1, 0.7); sfx.cue('dc_ink', 0.9, 1.1); run.shake(4, true); for (let i = 0; i < 7; i++) wisp(z.x + c * SCOOP_L * (i / 6), z.y + s * SCOOP_L * (i / 6), 3, INK, 90, 40);
      if (can && J.lane(z.x, z.y, z.a, -26, SCOOP_L, SCOOP_W) && smite(z.dmg * 0.75, z.a + Math.PI)) { p.vx += c * 260; p.vy += s * 260; }
      return;
    }
    case TOME: {
      if (first) { z.mem = [0]; sfx.cue('dc_swap', 0.7, 0.6); }
      if (on) { sfx.cue('dc_shelf', 1, 0.7); sfx.cue('dc_drop', 1, 0.9); run.shake(7, true); run.hitstop(0.045); fx.dust(z.x, z.y + TOME_H, 24); for (const o of [-1, 1]) wisp(z.x + o * TOME_W, z.y + 10, 5, INK, 80, 40); if (can && Math.abs(p.x - z.x) < TOME_W + 3 && Math.abs(p.y - z.y) < TOME_H + 3) strike(z.dmg, z.a + Math.PI, 2); }
      FLIPS.forEach((T, i) => {
        if (pass(T - 0.16)) sfx.cue('dc_swap', 0.9, 0.7 + i * 0.1);
        if (!pass(T)) return;
        const o = flipSide(z, i), x = z.x + o * TOME_W * 2; sfx.cue('dc_shelf', 0.9, 0.9); sfx.cue('lg_heavy', 0.6, 0.9); run.shake(5, true); fx.dust(x, z.y + TOME_H, 16); wisp(x, z.y, 8, INK, 90, 70);
        if (can && Math.abs(p.x - x) < TOME_W + 2 && Math.abs(p.y - z.y) < TOME_H + 3) smite(z.dmg * 0.75, J.toward(z.x, z.y));
      });
      return;
    }
    case DOMINO: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_rise', 0.7, 0.8);
      if (on) sfx.cue('of_bash', 0.9, 0.9);
      for (let i = 0; i < z.n; i++) {
        if (!pass(shelfT(i))) continue;
        const u = (i + 0.6) * z.v, x = z.x + c * u, y = z.y + s * u; sfx.cue('dc_shelf', 0.9, 0.8 + i * 0.05); run.shake(3.5, true); fx.dust(x, y, 8); J.clods(x + c * 14, y + s * 14, 5, 1.1, [0xe8605a, 0xf0d890], z.a);
        if (m[0] || !can || !J.lane(z.x, z.y, z.a, i * z.v - 4, (i + 1) * z.v + (i === z.n - 1 ? 22 : 6), SHELF_W)) continue;
        m[0] = 1; strike(z.dmg, home(), 1.8);
      }
      return;
    }
    case CURTAIN: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_burn', 0.8, 1.1);
      if (on) { sfx.cue('dc_burn', 1, 0.9); run.shake(3.5, true); }
      if (t >= 0 && t < RIP) {
        const r = veilAt(z), [u, v] = J.seen(z.x, z.y, z.a); if (Math.random() < 0.8) { const o = (Math.random() - 0.5) * 2 * VEIL_W; wisp(z.x + c * r - s * o, z.y + s * r + c * o, 1, FIRE, 120); }
        if (!m[0] && can && Math.abs(u - r) < 9 + z.v * dt && Math.abs(v) < VEIL_W) { m[0] = 1; if (smite(z.dmg * 0.75, z.a + Math.PI)) { p.vx += c * 230; p.vy += s * 230; } }
      }
      if (!pass(RIP)) return;
      const R = veilAt(z, RIP) - 24, x = z.x + c * R, y = z.y + s * R;
      sfx.cue('dc_edge', 1, 0.7); sfx.cue('lg_crash', 0.7, 1.1); run.shake(7, true); run.hitstop(0.045); for (let i = -5; i <= 5; i++) wisp(x + c * 24 - s * i * 22, y + s * 24 + c * i * 22, 3, FIRE, 150, 26); fx.light(x, y, 130, z.c, 1.1, 0.3);
      if (can && J.fan(x, y, z.a, RIP_R, RIP_HALF)) strike(z.dmg, J.toward(x, y), 2);
      return;
    }
    case EMBER: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('gw_spark', 0.9, 0.7);
      for (let g = 0; g < z.n; g++) {
        const T = g * z.v;
        if (t > T - LOCK - dt && t < T - DIVE + dt && can) { m[0] = p.x + p.vx * 0.1; m[1] = p.y + p.vy * 0.1; }
        if (pass(T - DIVE)) sfx.cue('dc_past', 0.8, 0.9 + g * 0.05);
        if (!pass(T)) continue;
        sfx.cue('gw_flame', 0.8, 1.1); run.shake(3.5, true); wisp(m[0], m[1], 9, FIRE, 130, 26); fx.ring(m[0], m[1], 5, 30, 0.2, z.c, 4); fx.light(m[0], m[1], 56, z.c, 1, 0.22);
        if (can && J.round(m[0], m[1], 21)) strike(z.dmg, J.toward(...emberAt(z, g, 1)), 1.2);
      }
      return;
    }
    case JUDGE: {
      const m = (z.mem ??= [0]);
      if (first) { sfx.cue('dc_call', 0.9, 0.8); sfx.cue('dc_gather', 0.6, 1); }
      if (on) {
        sfx.cue('dc_drop', 1, 0.7); sfx.cue('dc_burn', 1, 0.7); sfx.cue('dc_edge', 1, 0.6); run.shake(10, true); run.hitstop(0.06); run.flash(0.14, z.c);
        for (let i = 1; i < 12; i++) { wisp(z.x + c * z.v * (i / 12), z.y + s * z.v * (i / 12), 3, FIRE, 170, 26); J.clods(z.x + c * z.v * (i / 12), z.y + s * z.v * (i / 12), 2, 1.2, STONE); }
        if (can && J.lane(z.x, z.y, z.a, -4, z.v, JUDGE_W)) smite(z.dmg, home());
      }
      if (t < 0.12 || t > SURGE_D || m[0] || !can) return;
      const r = JUDGE_W * 0.4 + SURGE_V * t, [u, v] = J.seen(z.x, z.y, z.a); if (u < 10 || u > z.v || Math.abs(Math.abs(v) - r) > 7 + SURGE_V * dt) return;
      m[0] = 1; smite(z.dmg * 0.6, z.a - Math.sign(v) * (Math.PI / 2));
      return;
    }
    case SUN: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_gather', 1, 0.7);
      if (t < 0) {
        // it draws everything in
        const f = clamp(z.t / z.w, 0, 1), d = Math.hypot(z.x - p.x, z.y - p.y) || 1, a = Math.random() * TAU, R = 80 + Math.random() * 60;
        fx.spawn(PK.Star, z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * 0.86, -Math.cos(a) * R * 1.8, -Math.sin(a) * R * 1.6, 0.5, Math.random() < 0.5 ? z.c : 0xffd8a0, { s: 2 });
        if (can && d > 14 && d < 230 && p.dashT <= 0) { p.x += ((z.x - p.x) / d) * SUN_PULL * f * dt; p.y += ((z.y - p.y) / d) * SUN_PULL * f * dt; }
        return;
      }
      if (on) { sfx.cue('dc_edge', 1, 0.6); sfx.cue('of_rush', 1, 0.8); run.shake(6, true); run.hitstop(0.05); fx.shards(z.x, z.y, 16, 0x5a2a70, z.c, 1.8); const D = Math.hypot(z.x - z.n, z.y - z.v); if (can && J.lane(z.n, z.v, z.a, -6, D * 2 + 10, SUN_W)) { m[0] = 1; strike(z.dmg, J.toward(z.n, z.v), 2); } }
      if (!pass(BURST)) return;
      sfx.cue('gw_boom', 1, 0.7); sfx.cue('dc_drop', 0.8, 0.8); run.shake(8, true); run.flash(0.12, z.c); fx.ring(z.x, z.y, 14, BURST_R + 22, 0.3, z.c, 6); fx.light(z.x, z.y, 170, z.c, 1.3, 0.4); wisp(z.x, z.y, 26, FIRE, 190, 120);
      if (can && J.round(z.x, z.y, BURST_R) && smite(z.dmg * 0.8, home())) { const a = home() + Math.PI; p.vx += Math.cos(a) * 240; p.vy += Math.sin(a) * 240; }
      return;
    }
    case PRESS: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('dc_charge', 0.9, 0.7);
      const d = Math.hypot(p.x - z.x, p.y - z.y);
      // nobody walks lightly before him
      if (t < 0.05 && can && d < PRESS_R && p.dashT <= 0) { const f = Math.exp(-dt * 5.5); p.vx *= f; p.vy *= f; if (Math.random() < 0.35) fx.spawn(PK.Spark, p.x + Math.random() * 30 - 15, p.y - 34, 0, 90, 0.35, z.c, { s: 2 }); }
      if (on) { sfx.cue('of_swing', 1, 0.6); sfx.cue('dc_edge', 1, 0.65); sfx.cue('lg_heavy', 0.7, 0.8); run.shake(6, true); }
      if (t < 0 || t > PRESS_D + dt) return;
      const a = pressAt(z); wisp(z.x + Math.cos(a) * z.v * 0.85, z.y + Math.sin(a) * z.v * 0.85, 2, FIRE, 90);
      if (m[0] || !can || !J.crossed(z.x, z.y, a, pressAt(z, was), 0, z.v)) return;
      m[0] = 1; if (strike(z.dmg, home(), 1.9) !== 'parry') { const b = home() + Math.PI; p.vx += Math.cos(b) * 260; p.vy += Math.sin(b) * 260; }
      return;
    }
    case HELL: {
      if (first) { z.mem = [0]; sfx.cue('dc_call', 0.8, 0.7); }
      if (pass(-0.55)) { sfx.cue('dc_plant', 1, 0.8); run.shake(6, true); J.clods(z.x, z.y + 10, 12, 1.1, STONE); }
      for (let i = 0; i < z.n; i++) {
        if (!pass(i * z.v)) continue;
        sfx.cue('gw_flame', 1, 0.7 + i * 0.05); sfx.cue('gw_boom', 0.6, 1.1); run.shake(5, true);
        for (let j = 0; j < PARTS; j += 2) { const b = z.a + ((j + (i & 1)) * TAU) / PARTS; for (let q = 1; q < 6; q++) { const r = lerp(HELL_R0, HELL_R, q / 6), o = b + (Math.random() - 0.5) * 0.5; wisp(z.x + Math.cos(o) * r, z.y + Math.sin(o) * r, 1, FIRE, 190); } }
        const d = Math.hypot(p.x - z.x, p.y - z.y); if (can && d > HELL_R0 - 8 && d < HELL_R && burning(z, i, p.x, p.y)) smite(z.dmg * 0.7, home());
      }
      if (!pass(tearT(z))) return;
      sfx.cue('of_whirl', 1, 0.7); sfx.cue('dc_edge', 1, 0.6); run.shake(7, true); run.hitstop(0.04); fx.ring(z.x, z.y, 16, TEAR_R + 10, 0.22, z.c, 6); J.clods(z.x, z.y + 8, 14, 1.4, STONE);
      if (can && J.round(z.x, z.y, TEAR_R)) strike(z.dmg, home(), 2);
      return;
    }
    case DRAKE: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('dc_burn', 0.7, 1.3);
      if (pass(-0.42)) sfx.cue('dc_dive', 0.9, 0.8);
      if (t > -DRAKE_T && t < 0.6) { const [x, y] = drakeAt(z, t - 0.3); if (t > 0.3 - DRAKE_T) wisp(x, y, 1, FIRE, 60, 14); }
      if (m[0] || !can || t < -0.12 || t > 0.3) return;
      const [k, w] = J.seen(...drakeAt(z, t), z.a); if (k > 10 || k < -DRAKE_V * dt - 14 || Math.abs(w) > DRAKE_W + 3) return;
      m[0] = 1; sfx.cue('gw_flame', 1, 0.9); if (strike(z.dmg, z.a + Math.PI, 1.6) === 'parry') { m[0] = 2; m[1] = t; wisp(p.x, p.y, 18, FIRE, 160, 40); }
      return;
    }
    case BREW: {
      if (first) { z.mem = [0]; sfx.cue('of_toss', 0.7, 1.2); }
      const m = z.mem!;
      if (on) {
        sfx.cue('dc_brew', 0.8);
        for (let i = 0; i < z.n; i++) { const [x, y] = brewAt(z, i); fx.light(x, y, 38, 0xb0ff6a, 0.9, 0.25); J.burst(x, y, 0x9aff5a, 7); fx.ring(x, y, 4, BREW_R + 8, 0.22, 0xd0ff9a, 3); }
        for (let i = 0; i < z.n && can; i++) { const [x, y] = brewAt(z, i); if (Math.hypot(x - p.x, y - p.y) < BREW_R + 2 && smite(z.dmg, J.toward(x, y))) { m[0] = 0.8; break; } }
      }
      m[0] -= dt;
      if (t < 0.15 || t > z.d * 0.72 || m[0] > 0 || !can) return;
      for (let i = 0; i < z.n; i++) { const [x, y] = brewAt(z, i); if (Math.hypot(x - p.x, (y - p.y) / 0.8) < BREW_R - 1 && blow(run, z.dmg * 0.5, J.toward(x, y))) { m[0] = 0.8; break; } }
    }
  }
}
