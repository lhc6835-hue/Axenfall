// The blows of the two great mutants of the fallen city. Every one of them is dealt with the body: a fist, an arm, a car
// torn off the street, claws, tentacles, bile. A blade can meet most of them; what is marked in violet can only be dashed
// through. Like the dangers in zones.ts they have no body of their own, and every screen judges its own cube against them.
// strainsArt.ts draws them, ruinsBoss.ts reaches out for them, ruins.ts says when each one falls.
import { TAU, angDiff, clamp, ease } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

/** the giant: fist, sweep, car, grab, cage of ribs. The mother: shears, tentacle, bile, burst from below, stab */
export const SLAM = 160, SWING = 161, CAR = 162, GRAB = 163, RIBS = 164, SHEARS = 165, TENTACLE = 166, BILE = 167, BURST = 168, STAB = 169;
/** the lesser mutants' own: a spreading puddle, a spore that follows */
export const PUDDLE = 170, SPORE = 171;
export const strainsFor = (z: Zone) => z.d + 0.3;
type P2 = [number, number];

// ---------------- where things are ----------------
/** slam: a is the way from the boss, n how far it stands from there, v how wide the fist lands. One this wide splits the road */
export const SPLIT_R = 52, SPLIT_T = 0.5, SPLIT_L = 150, SPLIT_W = 9;
export const splitAt = (z: Zone, i: number) => z.a + (i - 1) * 0.72;
export const from = (z: Zone): P2 => [z.x - Math.cos(z.a) * z.n, z.y - Math.sin(z.a) * z.n];
/** swing: the arm lies on the ground and goes round, a where it starts, n how far (and which way), v how long it is */
export const armAt = (z: Zone, t = z.t - z.w) => { const f = clamp(t / z.d, 0, 1); return z.a + z.n * (f * f * (1.6 - 0.6 * f)); };
/** car: it leaves her hands at t = 0. n is half its length */
export const carAt = (z: Zone, t = z.t - z.w): P2 => [z.x + Math.cos(z.a) * z.v * Math.max(0, t), z.y + Math.sin(z.a) * z.v * Math.max(0, t)];
/** grab: how far the hand is out (0..1), and how long it holds what it caught */
export const GRAB_T = 0.2, HOLD_T = 0.42;
export const handOut = (z: Zone, t = z.t - z.w) => (t < 0 ? 0 : t < GRAB_T ? ease.outCubic(t / GRAB_T) : 1 - ease.inOutSine(clamp((t - GRAB_T - 0.06) / 0.4, 0, 1)));
/** ribs: a is the way they snap, v how far from the middle they stand, HALF how long the row is */
export const RIB_IN = 27, RIB_L = 34;
/** shears: how far open they begin, when they are flung open again and how far */
export const WIDE = 1.2, SHUT = 0.16, FLING = 0.62, FLUNG = 0.2, WIDER = 1.5;
export const shearAt = (z: Zone, t = z.t - z.w) => (t < 0 ? WIDE : t < SHUT ? WIDE * (1 - (t / SHUT) ** 2) : t < FLING ? 0 : WIDER * ease.outCubic(clamp((t - FLING) / FLUNG, 0, 1)));
/** tentacle: rooted at x, y, it falls along a */
export const TENT_W = 11, LIES = 0.95;
/** bile: it lands at x, y (n, v: where her sacs were as she let go) and boils for a while */
export const BILE_R = 14;
/** burst: v how wide, n roots that shoot out after it, a the way of the first */
export const ROOTS_T = 0.52, ROOTS_L = 104, ROOTS_W = 7;
/** stab: a is the side it comes from; n of them at once, all round */
export const STAB_FROM = 74, STAB_W = 12;
export const stabSide = (z: Zone, i: number) => z.a + (i / Math.max(1, z.n)) * TAU;

export const PUD_R = [13, 27];
export const puddleR = (z: Zone) => { const t = z.t - z.w; return PUD_R[0] + (PUD_R[1] - PUD_R[0]) * clamp(t / 0.9, 0, 1) - clamp((t - z.d + 0.5) / 0.5, 0, 1) * 14; };
export const SPORE_V = 43, SPORE_R = 21;

/** where a blade had better point, for whoever has no mouse */
export function strainFacing(z: Zone, x: number, y: number): number | null {
  if (z.k < SLAM || z.k > SPORE) return null;
  const t = z.t - z.w, m = z.mem, soon = t > -0.4 && t < 0.1, d = Math.hypot(x - z.x, y - z.y);
  if (z.k === SLAM) return soon && d < z.v + 14 ? z.a + Math.PI : null;
  if (z.k === SWING) { if (t < -0.3 || t > z.d || d > z.v + 12) return null; const a = Math.atan2(y - z.y, x - z.x), o = angDiff(armAt(z), a) * Math.sign(z.n); return o > -0.15 && o < 1.1 ? a - (Math.sign(z.n) * Math.PI) / 2 : null; }
  if (z.k === CAR) { const [u, v] = carAt(z), L = Math.hypot(u - x, v - y); return t > -0.1 && !m?.[0] && L < 90 ? Math.atan2(v - y, u - x) : null; }
  if (z.k === RIBS) return soon && d < 46 ? ribSide(z, x, y) : null;
  if (z.k === SHEARS) { if (t < -0.35 || t > FLING + FLUNG || d > z.v + 10) return null; const o = angDiff(z.a, Math.atan2(y - z.y, x - z.x)); return Math.atan2(y - z.y, x - z.x) + (Math.sign(o) || 1) * (t < SHUT ? 1 : -1) * (Math.PI / 2); }
  if (z.k === TENTACLE) return soon && onTentacle(z, x, y, 8) ? z.a + Math.PI : null;
  if (z.k === BURST) return soon && d < z.v + 10 ? Math.atan2(z.y - y, z.x - x) : null;
  if (z.k === STAB) return soon && d < 30 ? z.a : null;
  if (z.k === SPORE && m && !m[2] && t >= 0 && Math.hypot(m[0] - x, m[1] - y) < 46) return Math.atan2(m[1] - y, m[0] - x);
  return null;
}
const ribSide = (z: Zone, x: number, y: number) => ((x - z.x) * Math.cos(z.a) + (y - z.y) * Math.sin(z.a) >= 0 ? z.a : z.a + Math.PI);
export function onTentacle(z: Zone, x: number, y: number, more = 0) {
  const u = (x - z.x) * Math.cos(z.a) + (y - z.y) * Math.sin(z.a), v = Math.abs((y - z.y) * Math.cos(z.a) - (x - z.x) * Math.sin(z.a));
  return u > 6 && u < z.v + 4 && v < TENT_W + 2 + more;
}

// ---------------- a step ----------------
export function stepStrain(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const burst = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Chunk, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  /** stone and tar thrown up where something heavy came down */
  const rubble = (x: number, y: number, n: number, f = 1) => { fx.dust(x, y + 3, n); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (30 + Math.random() * 80) * f; fx.spawn(PK.Chunk, x + Math.cos(a) * 8, y + Math.sin(a) * 6, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 70 * f, 0.55, [0x5a5670, 0x8a869c, 0x3c3852][i % 3], { s: i % 4 ? 2 : 3 }); } };
  const toward = (x: number, y: number) => Math.atan2(y - p.y, x - p.x);
  const reaches = (a: number | null, x: number, y: number, R = 44 * Math.max(1, run.mods.reach)) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 16 || Math.abs(angDiff(a, toward(x, y))) < 1.15); };
  /** a blow that can be met with the blade: turning it hurts the one it came from */
  const strike = (dmg: number, a: number, worth = 1.7) => {
    const best = run.perfects, how = run.hazard(dmg, a);
    if (how === 'parry') { run.shake(3, true); reward(run, run.perfects > best ? worth * 1.6 : worth); }
    return how;
  };
  switch (z.k) {
    case SLAM: {
      if (first) { z.mem = [0]; sfx.cue('ap_gape', 0.55, z.v > 45 ? 0.75 : 1); }
      const big = z.v > 45;
      if (on) {
        sfx.cue('ap_smash', 1, big ? 0.78 : 1 + Math.random() * 0.08);
        run.shake(big ? 9 : 4.5, true); run.hitstop(big ? 0.07 : 0.03);
        fx.ring(z.x, z.y, 6, z.v + 16, 0.28, 0xffe0cc, big ? 5 : 3, 0.8); rubble(z.x, z.y, big ? 22 : 11, big ? 1.4 : 1);
        if (can && Math.hypot(p.x - z.x, (p.y - z.y) * 1.1) < z.v + 3) strike(z.dmg, z.a + Math.PI, big ? 3 : 1.7);
      }
      // the road splits ahead of the great one
      if (z.v === SPLIT_R && pass(SPLIT_T)) {
        sfx.cue('ap_burst', 1, 0.8); run.shake(6, true);
        for (let i = 0; i < 3; i++) {
          const a = splitAt(z, i), c = Math.cos(a), s = Math.sin(a), u = (p.x - z.x) * c + (p.y - z.y) * s, v = Math.abs((p.y - z.y) * c - (p.x - z.x) * s);
          for (let k = 1; k < 7; k++) rubble(z.x + c * (SPLIT_L / 6.5) * k, z.y + s * (SPLIT_L / 6.5) * k, 3);
          if (can && u > 10 && u < SPLIT_L && v < SPLIT_W + 3) strike(z.dmg * 0.6, a + Math.PI);
        }
      }
      return;
    }
    case SWING: {
      const m = (z.mem ??= [-9]);
      if (on) sfx.cue('ap_whip', 1, 0.7);
      if (t < 0 || t > z.d) return;
      const a = armAt(z), b = armAt(z, was), c = Math.cos(a), s = Math.sin(a), g = Math.sign(z.n);
      if (Math.random() < 0.9) { const u = 40 + Math.random() * (z.v - 36); fx.dust(z.x + c * u, z.y + s * u + 4, 1); fx.sparks(z.x + c * z.v, z.y + s * z.v, a - (g * Math.PI) / 2, 0.6, 1, 120, 0xffb070, 0xffffff, 0.2); }
      if (!can || t - m[0] < 0.6) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), pa = Math.atan2(p.y - z.y, p.x - z.x), wide = 9 / Math.max(20, d);
      // (between where it was a moment ago and where it is now)
      const o = angDiff(b, pa) * g, L = Math.abs(a - b);
      if (d < z.v + 14 && o > -wide && o < L + wide) { m[0] = t; if (strike(z.dmg, pa - (g * Math.PI) / 2, 2) !== 'dash') run.shake(4, true); }
      return;
    }
    case CAR: {
      // cut in two (when), done with this cube
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('ap_crush', 0.6, 0.8);
      if (on) { sfx.cue('ap_whip', 0.9, 0.85); run.shake(2.5, true); }
      if (t < 0 || t > z.d) return;
      const [x, y] = carAt(z);
      if (!m[0] && Math.random() < 0.7) { fx.dust(x - Math.cos(z.a) * z.n, y - Math.sin(z.a) * z.n + 5, 1); if (Math.random() < 0.4) fx.sparks(x, y + 5, z.a + Math.PI, 0.7, 1, 110, 0xffc070, 0xffffff, 0.22); }
      if (m[1] || !can) return;
      const c = Math.cos(z.a), s = Math.sin(z.a), u = (p.x - x) * c + (p.y - y) * s, v = Math.abs((p.y - y) * c - (p.x - x) * s);
      if (u > -z.n && u < z.n + 5 && v < z.n * 0.72 + 4) {
        const how = strike(z.dmg, z.a + Math.PI, z.n > 16 ? 3.2 : 2);
        if (how === 'dash') return;
        m[1] = 1; sfx.cue('ap_crush'); run.shake(5, true);
        if (how === 'parry') { m[0] = t; fx.shards(x, y, 14, z.c, 0xffffff, 1.4); fx.fireball(x, y, z.n * 0.8); fx.sparks(x, y, z.a, 1.4, 14, 200, 0xffd080, 0xffffff, 0.35); }
      }
      return;
    }
    case GRAB: {
      // caught (when), where from
      const m = (z.mem ??= [0, 0, 0]);
      if (first) sfx.cue('ap_gape', 0.7, 0.85);
      if (on) sfx.cue('ap_whip', 1, 1.1);
      const c = Math.cos(z.a), s = Math.sin(z.a);
      if (!m[0]) {
        if (t < 0 || t > GRAB_T + 0.06 || !can) return;
        const L = z.v * handOut(z), u = (p.x - z.x) * c + (p.y - z.y) * s, v = Math.abs((p.y - z.y) * c - (p.x - z.x) * s);
        // no blade stops it: it closes round whatever is there
        if (u > 8 && u < L + 12 && v < 13 && p.inv <= 0) { m[0] = Math.max(0.001, t); m[1] = p.x; m[2] = p.y; sfx.cue('ap_bite'); run.shake(4, true); run.hitstop(0.06); fx.ring(p.x, p.y, 20, 5, 0.18, 0xe0a0ff, 3); fx.pop(p.x, p.y - 20, '붙잡혔습니다!', '#f0c8ff', 1.4, true); }
        return;
      }
      if (m[0] < 0 || !can) return;
      const f = clamp((t - m[0]) / HOLD_T, 0, 1), e = run.boss, bx = e?.x ?? z.x, by = e?.y ?? z.y;
      // swung up over its head, then into the ground at its feet
      p.x = m[1] + (bx + c * 44 - m[1]) * ease.inOutSine(f); p.y = m[2] + (by + s * 44 - m[2]) * ease.inOutSine(f) - Math.sin(f * Math.PI) * 34 * (1 - f * 0.4);
      p.vx = p.vy = 0;
      if (f >= 1) { m[0] = -1; sfx.cue('ap_smash', 1, 0.85); run.shake(8, true); rubble(p.x, p.y, 14, 1.2); fx.ring(p.x, p.y, 6, 44, 0.26, 0xffd8f0, 4, 0.8); p.inv = 0; smite(z.dmg, z.a + Math.PI); }
      return;
    }
    case RIBS: {
      if (first) { z.mem = [0]; sfx.cue('ap_dig', 0.8, 1.1); }
      if (t < 0 && Math.random() < 0.6) { const q = Math.random() < 0.5 ? 1 : -1, w = (Math.random() * 2 - 1) * RIB_L; fx.dust(z.x + Math.cos(z.a) * z.v * q - Math.sin(z.a) * w, z.y + Math.sin(z.a) * z.v * q + Math.cos(z.a) * w, 1); }
      if (!on) return;
      sfx.cue('ap_bite', 1, 0.8); sfx.cue('ap_spike', 0.8); run.shake(4.5, true);
      fx.sparks(z.x, z.y, z.a + Math.PI / 2, 0.5, 8, 150, 0xfff0d0); fx.sparks(z.x, z.y, z.a - Math.PI / 2, 0.5, 8, 150, 0xfff0d0);
      if (!can) return;
      const u = (p.x - z.x) * Math.cos(z.a) + (p.y - z.y) * Math.sin(z.a), v = Math.abs((p.y - z.y) * Math.cos(z.a) - (p.x - z.x) * Math.sin(z.a));
      if (Math.abs(u) < RIB_IN + 3 && v < RIB_L + 3) { const a = ribSide(z, p.x, p.y); strike(z.dmg, p.sword.guards(a) ? a : a + Math.PI); }
      return;
    }
    case SHEARS: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('ap_gape', 0.6, 1.2);
      if (on) sfx.cue('ap_whip', 0.9, 1.15);
      if (pass(SHUT)) { sfx.cue('ap_spike', 1, 1.15); run.shake(4, true); fx.sparks(z.x + Math.cos(z.a) * z.v * 0.7, z.y + Math.sin(z.a) * z.v * 0.7, z.a, 1.2, 14, 190, 0xfff4d8); }
      if (pass(FLING)) sfx.cue('ap_whip', 0.9, 0.95);
      const k = t >= 0 && t <= SHUT + dt ? 0 : t >= FLING && t <= FLING + FLUNG + dt ? 1 : -1;
      if (k < 0 || m[k] || !can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), pa = Math.atan2(p.y - z.y, p.x - z.x), o = angDiff(z.a, pa), A = Math.abs(o), hi = Math.max(shearAt(z), shearAt(z, was)), lo = Math.min(shearAt(z), shearAt(z, was)), wide = 6 / Math.max(20, d);
      if (d < 16 || d > z.v + 5 || A < lo - wide || A > hi + wide) return;
      m[k] = 1;
      // (in the very middle both of them meet: either side will do)
      const side = pa + (Math.sign(o) || 1) * (k ? -1 : 1) * (Math.PI / 2);
      strike(z.dmg * (k ? 0.8 : 1), A < 0.14 && !p.sword.guards(side) ? side + Math.PI : side, 2);
      return;
    }
    case TENTACLE: {
      // cut through, sword
      const m = (z.mem ??= [0, p.sword.combo]);
      if (first) sfx.cue('ap_dig', 0.6, 0.95 + Math.random() * 0.1);
      if (t < 0 && Math.random() < 0.5) fx.dust(z.x + Math.random() * 14 - 7, z.y + 4, 1);
      if (on) {
        m[1] = p.sword.combo;
        sfx.cue('ap_whip', 0.85, 0.9 + Math.random() * 0.12); sfx.cue('ap_smash', 0.55, 1.2); run.shake(3.5, true);
        for (let i = 1; i < 6; i++) rubble(z.x + Math.cos(z.a) * z.v * (i / 5.5), z.y + Math.sin(z.a) * z.v * (i / 5.5), 3, 0.7);
        if (can && onTentacle(z, p.x, p.y)) strike(z.dmg, z.a + Math.PI, 1);
        return;
      }
      // it lies there a moment: cut it, and she feels it
      if (t < 0.06 || t > LIES || m[0] || !can) return;
      const a = cut(p, m, 1);
      if (a === null) return;
      const u = clamp((p.x - z.x) * Math.cos(z.a) + (p.y - z.y) * Math.sin(z.a), 10, z.v), x = z.x + Math.cos(z.a) * u, y = z.y + Math.sin(z.a) * u;
      if (!reaches(a, x, y)) return;
      m[0] = u; z.d = Math.min(z.d, t + 0.5);
      sfx.cue('ap_pop'); burst(x, y, 0xff7ac0, 12); reward(run, 1.3);
      return;
    }
    case BILE: {
      const m = (z.mem ??= [-9]);
      if (on && z.a < 0.6) sfx.cue('ap_splat', 0.45, 0.9 + Math.random() * 0.25);
      if (on) for (let i = 0; i < 3; i++) fx.spawn(PK.Chunk, z.x, z.y, Math.random() * 90 - 45, -40 - Math.random() * 40, 0.35, i ? 0xd8ff7a : 0xffffff, { s: 2 });
      if (t < 0 || t > z.d - 0.25 || !can || t - m[0] < 0.6 || p.dashT > 0) return;
      if (Math.hypot(p.x - z.x, (p.y + 4 - z.y) * 1.3) < BILE_R) { m[0] = t; if (smite(on || t < 0.2 ? z.dmg : z.dmg * 0.55, toward(z.x, z.y))) sfx.cue('ap_sizzle', 0.8); }
      return;
    }
    case BURST: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('ap_dig', 1, 0.75);
      if (t < 0) { run.shake(1.2 + (z.t / z.w) * 1.4, true); if (Math.random() < 0.8) { const a = Math.random() * TAU; fx.dust(z.x + Math.cos(a) * z.v * 0.7, z.y + Math.sin(a) * z.v * 0.6, 1); } }
      if (on) {
        sfx.cue('ap_burst', 1, 0.75); sfx.cue('ap_smash', 0.8, 0.9); run.shake(9, true); run.hitstop(0.05);
        rubble(z.x, z.y, 26, 1.5); fx.ring(z.x, z.y, 10, z.v + 22, 0.3, 0xffd0e8, 5, 0.8);
        if (can && Math.hypot(p.x - z.x, (p.y - z.y) * 1.1) < z.v + 3) { m[0] = 1; strike(z.dmg, toward(z.x, z.y), 2.6); }
      }
      // then the roots, straight out on every side
      if (z.n && pass(ROOTS_T)) {
        sfx.cue('ap_spike', 1, 0.85); run.shake(4, true);
        for (let i = 0; i < z.n; i++) {
          const a = z.a + (i / z.n) * TAU, c = Math.cos(a), s = Math.sin(a), u = (p.x - z.x) * c + (p.y - z.y) * s, v = Math.abs((p.y - z.y) * c - (p.x - z.x) * s);
          for (let k = 1; k < 4; k++) fx.dust(z.x + c * k * 30, z.y + s * k * 30, 1);
          if (can && u > 16 && u < ROOTS_L && v < ROOTS_W + 2) strike(z.dmg * 0.6, a + Math.PI);
        }
      }
      return;
    }
    case STAB: {
      if (first) { z.mem = [0]; sfx.cue('ap_dig', 0.5, 1.2); }
      if (!on) return;
      sfx.cue('ap_spike', z.n > 1 ? 1 : 0.8, z.n > 1 ? 0.8 : 1 + Math.random() * 0.12); run.shake(z.n > 1 ? 6 : 2.5, true);
      fx.sparks(z.x, z.y, z.a + Math.PI, 0.6, 7, 150, 0xfff4e0); rubble(z.x, z.y, z.n > 1 ? 12 : 4, 0.8);
      if (!can) return;
      if (z.n > 1) { if (Math.hypot(p.x - z.x, p.y - z.y) < 40) strike(z.dmg, p.sword.guards(p.sword.aim) ? p.sword.aim : z.a, 3); return; }
      const c = Math.cos(z.a), s = Math.sin(z.a), u = (p.x - z.x) * c + (p.y - z.y) * s, v = Math.abs((p.y - z.y) * c - (p.x - z.x) * s);
      if (u > -22 && u < STAB_FROM - 6 && v < STAB_W) strike(z.dmg, z.a);
      return;
    }
    case PUDDLE: {
      const m = (z.mem ??= [-9]);
      if (on) { sfx.cue('ap_splat', 0.8); burst(z.x, z.y, 0xb8f04a, 8); fx.ring(z.x, z.y, 5, 26, 0.25, 0xd8ff7a, 2, 0.7); }
      if (t < 0 || t > z.d || !can || t - m[0] < 0.7 || p.dashT > 0) return;
      const R = puddleR(z);
      if (Math.hypot(p.x - z.x, (p.y + 4 - z.y) * 1.3) < R) { m[0] = t; if (smite(on ? z.dmg : z.dmg * 0.5, toward(z.x, z.y))) sfx.cue('ap_sizzle', 0.7); }
      return;
    }
    case SPORE: {
      // where it hangs, gone, sword
      const m = (z.mem ??= [z.x, z.y, 0, p.sword.combo]);
      if (m[2] || t > z.d) return;
      const u = clamp(z.t / Math.max(0.01, z.w), 0, 1);
      if (t < 0) { m[0] = z.x + Math.cos(z.a) * 26 * u; m[1] = z.y + Math.sin(z.a) * 22 * u; m[3] = p.sword.combo; return; }
      const a = can ? cut(p, m, 3) : null, w = toward(m[0], m[1]), d = Math.hypot(m[0] - p.x, m[1] - p.y);
      const go = (hit: boolean) => { m[2] = 1; z.d = Math.min(z.d, t); burst(m[0], m[1], hit ? 0xff8ad0 : 0xffc0e4, hit ? 12 : 6); fx.ring(m[0], m[1], 4, hit ? SPORE_R + 6 : 14, 0.22, 0xff9ad8, 2); sfx.cue('ap_puff', hit ? 0.8 : 0.5, hit ? 0.9 : 1.15); };
      if (reaches(a, m[0], m[1])) return go(false);
      if (can) { m[0] -= Math.cos(w) * SPORE_V * dt; m[1] -= Math.sin(w) * SPORE_V * dt; }
      if (can && d < 9) { go(true); smite(z.dmg, w); return; }
      if (pass(z.d - 0.02)) { go(true); if (can && d < SPORE_R) smite(z.dmg, w); }
      return;
    }
  }
}
