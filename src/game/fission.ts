// The blows of the three great ones in the reactor. The molten giant: a control rod for a staff, and a vault over it; a lid
// stood on its rim and toppled; a slide on its belly; steam from every crack; a puddle that comes up again as a fist. The
// hand: a flick, knuckles and an uppercut, its edge and then its palm, five fingers that dig in and close, a snap that bursts
// the air. The heart: arteries through the floor, its own two beats, a jet; four fists and an open breast; a rib for a scythe;
// and at the last, faster than the eye, and then a small sun. fissionArt.ts draws what lies on the ground, reactorsBoss.ts and
// kardiaArt.ts the bodies, reactors.ts says when each falls.
import { TAU, angDiff, clamp, lerp, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge } from './blows';
import type { Run } from './run';
import type { Zone } from './zones';

export const STAFF = 259, VAULT = 260, SLAB = 261, SLIDE = 262, VENT = 263, MELT = 264, FLICK = 265, PUNCH = 266, UPPER = 267, CHOP = 268, TOPPLE = 269, CLENCH = 270, SNAPS = 271, SPILL = 272, SPEAR = 273, BEATS = 274, JET = 275, FIST = 276, MAW = 277, SCYTHE = 278, SPLIT = 279, BLINK = 280, NOVA = 281, BEAM = 282;
export const isFission = (k: number) => k >= STAFF && k <= BEAM;
export const fissionFor = (z: Zone) => z.d + (z.k === SPILL ? 0 : 0.3);

export const STAFF_R = 88, STAFF_A = 1.2, VAULT_R = 42;
/** slab: it falls along a from its foot; the last to land is the far rim */
export const SLIDE_T = 0.34, SLIDE_W = 25, PUNCH_T = 0.22, PUNCH_W = 24, UPPER_R = 35;
/** melt: the fist, and then all of it */
export const FIST_R = 31, RISE_T = 0.6, RISE_R = 62;
export const PALM_L = 128, PALM_W = 62, CLENCH_R = 47;
/** beats: the ring runs out from RING_0 to v */
export const RING_0 = 30, RING_T = 1.05;
export const ringAt = (z: Zone, t = z.t - z.w) => lerp(RING_0, z.v, clamp(t / RING_T, 0, 1));
/** jet, beam, scythe: where they point just now */
export const turnAt = (z: Zone, t = z.t - z.w) => { const f = clamp(t / z.d, 0, 1); return z.a + z.n * (z.k === SCYTHE ? f * f * (3 - 2 * f) : f); };
export const JET_W = 9, BEAM_W = 15, SCY_0 = 14, BLINK_W = 13;

/** where a blade had better point, for whoever has no mouse */
export function fissionFacing(z: Zone, x: number, y: number): number | null {
  if (!isFission(z.k) || z.k === VENT || z.k === CLENCH || z.k === SPILL || z.k === MAW) return null;
  const t = z.t - z.w, to = (T: number) => t > T - 0.4 && t < T + 0.1, d = Math.hypot(x - z.x, y - z.y), c = Math.cos(z.a), s = Math.sin(z.a), u = (x - z.x) * c + (y - z.y) * s, v = (y - z.y) * c - (x - z.x) * s, back = Math.atan2(z.y - y, z.x - x);
  switch (z.k) {
    case STAFF: return to(0) && d < STAFF_R + 10 ? back : null;
    case VAULT: return to(0) && d < VAULT_R + 12 ? back : null;
    case SLAB: case FLICK: case CHOP: case SPLIT: return to(0) && u > 0 && u < z.n + 10 && Math.abs(v) < z.v + 12 ? z.a + Math.PI : null;
    case SLIDE: case PUNCH: return t > -0.4 && t < SLIDE_T && segDist(x, y, z.n, z.v, z.x, z.y) < 36 ? z.a + Math.PI : null;
    case MELT: return (to(0) && d < FIST_R + 12) || (to(RISE_T) && d < RISE_R + 12) ? back : null;
    case UPPER: return to(0) && d < UPPER_R + 12 ? back : null;
    case TOPPLE: return to(0) && u > 0 && u < PALM_L + 10 && v * z.n > -10 && v * z.n < PALM_W + 12 ? z.a - (Math.PI / 2) * z.n : null;
    case SNAPS: case FIST: return to(0) && d < z.v + 12 ? back : null;
    case SPEAR: return to(0) && u > 0 && u < z.n + 10 && Math.abs(v) < z.v + 12 ? z.a + Math.PI : null;
    case BEATS: { const r = ringAt(z); return t > -0.3 && d > r - 4 && d - r < 80 ? back : null; }
    case JET: case BEAM: case SCYTHE: { const g = Math.sign(z.n), left = angDiff(turnAt(z), Math.atan2(y - z.y, x - z.x)) * g; return t > -0.35 && t < z.d && d < z.v + 10 && left > -0.15 ? back : null; }
    case BLINK: return to(0) && segDist(x, y, z.n, z.v, z.x, z.y) < BLINK_W + 14 ? z.a + Math.PI : null;
    case NOVA: return to(0) ? back : null;
  }
  return null;
}

const CAPS: [number, number] = [0x8a90b0, 0x4a5078], LAVA: [number, number] = [0xffd060, 0xff6a2a], BLOOD: [number, number] = [0xff5a6a, 0x9a2048], LIGHT: [number, number] = [0xffffff, 0x8ae8ff];
export function stepFission(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  const at = (x: number, y: number) => (Math.hypot(x - p.x, y - p.y) < 9 && p.sword.guards(p.sword.aim) ? p.sword.aim : J.toward(x, y));
  const drops = (x: number, y: number, n: number, cs = LAVA, f = 1) => { for (let i = 0; i < n; i++) { const b = Math.random() * TAU, v = (30 + Math.random() * 90) * f; fx.spawn(PK.Chunk, x + Math.cos(b) * 5, y + Math.sin(b) * 4, Math.cos(b) * v, Math.sin(b) * v * 0.7 - 55 * f, 0.4 + Math.random() * 0.25, cs[i & 1], { s: 1 + (i % 3) }); } };
  /** a turning thing: hits once, as it goes over */
  const turning = (r0: number, r1: number, w: number, worth: number) => {
    const m = (z.mem ??= [0]); if (t < 0 || was > z.d) return;
    const a = turnAt(z), b = turnAt(z, Math.max(0, was)), d = Math.hypot(p.x - z.x, p.y - z.y), pad = (w / Math.max(24, d)) * Math.sign(z.n);
    if (can && !m[0] && J.crossed(z.x, z.y, a + pad, b, r0, r1)) { m[0] = 1; J.strike(z.dmg, J.toward(z.x, z.y), worth); }
  };
  switch (z.k) {
    case STAFF: {
      if (first) { z.mem = [0]; sfx.cue('nu_twirl', 0.8, 0.95 + Math.random() * 0.1); }
      if (!on) return;
      sfx.cue('nu_staff', 1, 0.95 + Math.random() * 0.1); run.shake(4, true); for (let i = -3; i <= 3; i++) { const a = z.a + (i / 3) * STAFF_A; fx.sparks(z.x + Math.cos(a) * STAFF_R * 0.92, z.y + Math.sin(a) * STAFF_R * 0.92, a, 0.6, 3, 150, 0xffe0a0); }
      if (can && J.fan(z.x, z.y, z.a, STAFF_R, STAFF_A)) J.strike(z.dmg, J.toward(z.x, z.y), 1.7);
      return;
    }
    case VAULT: {
      if (first) { z.mem = [0]; sfx.cue('nu_twirl', 0.8, 0.75); }
      if (J.pass(-0.42)) sfx.cue('nu_vault');
      if (!on) return;
      sfx.cue('nu_stomp'); run.shake(9, true); run.hitstop(0.05); fx.ring(z.x, z.y, 8, VAULT_R + 28, 0.28, 0xffd8a0, 5, 0.86); J.clods(z.x, z.y, 18, 1.3, CAPS); drops(z.x, z.y, 14);
      if (can && J.round(z.x, z.y, VAULT_R)) J.strike(z.dmg, at(z.x, z.y), 2.2);
      return;
    }
    case SLAB: {
      if (first) { z.mem = [0]; sfx.cue('nu_lift'); run.shake(3, true); }
      if (J.pass(-0.3)) sfx.cue('nu_tip', 0.8);
      if (t < -z.w * 0.4 && Math.random() < 0.5) drops(z.x + c * 24, z.y + s * 24, 1, LAVA, 0.6);
      if (!on) return;
      sfx.cue('nu_slab'); run.shake(10, true); run.hitstop(0.05); for (let i = 1; i < 6; i++) { const x = z.x + c * (z.n * i) / 5.5, y = z.y + s * (z.n * i) / 5.5; J.clods(x, y, 5, 1.2, CAPS); for (const g of [-1, 1]) fx.dust(x - s * g * z.v, y + c * g * z.v, 2); }
      fx.light(z.x + c * z.n * 0.6, z.y + s * z.n * 0.6, 90, 0xffb060, 1, 0.2);
      if (can && J.lane(z.x, z.y, z.a, 12, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 2.1);
      return;
    }
    case SLIDE: case PUNCH: {
      const m = (z.mem ??= [0]), slide = z.k === SLIDE, T = slide ? SLIDE_T : PUNCH_T, W = slide ? SLIDE_W : PUNCH_W;
      if (first) sfx.cue(slide ? 'nu_crouch' : 'nu_clench', 0.8);
      if (t < 0 || was > T) return;
      if (on) { sfx.cue(slide ? 'nu_slide' : 'nu_punch'); run.shake(5, true); }
      const f = clamp(t / T, 0, 1), b = clamp(was / T, 0, 1), x = lerp(z.n, z.x, f), y = lerp(z.v, z.y, f), ox = lerp(z.n, z.x, b), oy = lerp(z.v, z.y, b);
      if (slide) drops(x, y + 14, 3); else J.clods(x, y + 14, 2, 1, CAPS);
      if (can && !m[0] && segDist(p.x, p.y, ox, oy, x + c * 16, y + s * 16) < W + 4) { m[0] = 1; J.strike(z.dmg, z.a + Math.PI, 2); }
      if (J.pass(T)) { run.shake(6, true); J.clods(z.x, z.y, 12, 1.2, CAPS); fx.ring(z.x, z.y, 8, 46, 0.24, 0xffe0c0, 4, 0.86); if (!slide) sfx.cue('nu_knock'); }
      return;
    }
    case VENT: {
      if (first) { z.mem = [0]; sfx.cue('nu_hiss', 0.8); }
      if (t < 0) { if (Math.random() < 0.7) { const a = z.a + Math.floor(Math.random() * 3) * (TAU / 3) + (Math.random() - 0.5) * 0.5; fx.spawn(PK.Smoke, z.x + Math.cos(a) * 24, z.y + Math.sin(a) * 24, Math.cos(a) * 60, Math.sin(a) * 60, 0.4, 0xe8d8ff, { s: 2 }); } return; }
      if (on) { sfx.cue('nu_vent'); run.shake(7, true); }
      if (t > 0.42) return;
      for (let i = 0; i < 6; i++) { const a = z.a + (i % 3) * (TAU / 3) + (Math.random() - 0.5) * z.v * 1.6, v = 260 + Math.random() * 160; fx.spawn(PK.Smoke, z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 26, Math.cos(a) * v, Math.sin(a) * v, 0.36, i & 1 ? 0xffffff : 0xd8c0ff, { s: 2 + (i % 2) }); }
      if (can && !z.mem![0] && p.dashT <= 0) for (let i = 0; i < 3; i++) { const a = z.a + i * (TAU / 3), d = Math.hypot(p.x - z.x, p.y - z.y); if (d < z.n && Math.abs(angDiff(a, Math.atan2(p.y - z.y, p.x - z.x))) < z.v) { z.mem![0] = 1; J.smite(z.dmg, a + Math.PI); break; } }
      return;
    }
    case MELT: {
      if (first) { z.mem = [0]; sfx.cue('nu_bubble'); }
      if (t < 0 && Math.random() < 0.6) drops(z.x + (Math.random() - 0.5) * 30, z.y + (Math.random() - 0.5) * 20, 1, LAVA, 0.7);
      if (on) { sfx.cue('nu_erupt'); run.shake(7, true); run.hitstop(0.04); drops(z.x, z.y, 22, LAVA, 1.6); fx.ring(z.x, z.y, 6, FIST_R + 22, 0.24, 0xffd080, 4, 0.86); fx.light(z.x, z.y, 90, 0xff9a40, 1.2, 0.25); if (can && J.round(z.x, z.y, FIST_R)) J.strike(z.dmg * 0.9, at(z.x, z.y), 1.7); }
      if (J.pass(RISE_T)) { sfx.cue('nu_stomp', 1, 0.85); run.shake(9, true); drops(z.x, z.y, 26, LAVA, 1.9); fx.ring(z.x, z.y, 12, RISE_R + 26, 0.3, 0xffc070, 6, 0.86); J.clods(z.x, z.y, 14, 1.4, CAPS); if (can && J.round(z.x, z.y, RISE_R)) J.strike(z.dmg, at(z.x, z.y), 2); }
      return;
    }
    case FLICK: {
      if (first) { z.mem = [0]; sfx.cue('nu_creak', 0.8, z.v > 20 ? 0.7 : 1); }
      if (!on) return;
      sfx.cue(z.v > 20 ? 'nu_flick2' : 'nu_flick', 1, 0.95 + Math.random() * 0.1); run.shake(z.v > 20 ? 7 : 4, true); for (let i = 1; i < 6; i++) fx.sparks(z.x + c * i * 36, z.y + s * i * 36, z.a, 0.7, 2, 200, 0xffe8d8); fx.ring(z.x + c * z.n, z.y + s * z.n, 4, 30, 0.22, 0xffe0d0, 3);
      if (can && J.lane(z.x, z.y, z.a, 12, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, z.v > 20 ? 2.1 : 1.6);
      return;
    }
    case UPPER: {
      if (first) { z.mem = [0]; sfx.cue('nu_clench', 0.7, 1.2); }
      if (!on) return;
      sfx.cue('nu_upper'); run.shake(8, true); run.hitstop(0.05); fx.ring(z.x, z.y, 6, UPPER_R + 26, 0.26, 0xffe0d0, 5, 0.86); J.clods(z.x, z.y, 18, 1.7, CAPS); fx.sparks(z.x, z.y, -Math.PI / 2, 0.8, 14, 260, 0xffe8d0);
      if (can && J.round(z.x, z.y, UPPER_R)) J.strike(z.dmg, at(z.x, z.y), 2);
      return;
    }
    case CHOP: {
      if (first) { z.mem = [0]; sfx.cue('nu_raise', 0.8); }
      if (!on) return;
      sfx.cue('nu_chop'); run.shake(7, true); for (let i = 1; i < 6; i++) J.clods(z.x + c * i * 26, z.y + s * i * 26, 3, 1.1, CAPS);
      if (can && J.lane(z.x, z.y, z.a, 10, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 1.8);
      return;
    }
    case TOPPLE: {
      if (first) z.mem = [0];
      if (J.pass(-0.24)) sfx.cue('nu_tip', 0.8, 1.15);
      if (!on) return;
      sfx.cue('nu_slap'); run.shake(9, true); run.hitstop(0.05); const x = z.x + c * 72 - s * z.n * 32, y = z.y + s * 72 + c * z.n * 32; fx.ring(x, y, 16, 84, 0.26, 0xffe0d0, 5, 0.8); J.clods(x, y, 18, 1.4, CAPS);
      { const [u, v] = J.seen(z.x, z.y, z.a); if (can && u > 8 && u < PALM_L + 3 && v * z.n > -4 && v * z.n < PALM_W + 3) J.strike(z.dmg, z.a - (Math.PI / 2) * z.n, 2); }
      return;
    }
    case CLENCH: {
      if (first) { z.mem = [0]; sfx.cue('nu_dig'); }
      if (J.pass(-z.w + 0.42)) { run.shake(4, true); for (let i = 0; i < 5; i++) { const a = z.a + (i / 5) * TAU; J.clods(z.x + Math.cos(a) * z.n, z.y + Math.sin(a) * z.n * 0.86, 4, 0.9, CAPS); } }
      if (!on) return;
      sfx.cue('nu_crush'); run.shake(9, true); run.hitstop(0.04); fx.ring(z.x, z.y, 58, 8, 0.2, 0xd8a0ff, 5, 0.86); J.clods(z.x, z.y, 14, 1.2, CAPS);
      if (can && J.round(z.x, z.y, CLENCH_R) && p.dashT <= 0) J.smite(z.dmg, at(z.x, z.y));
      return;
    }
    case SNAPS: {
      if (first) { z.mem = [0]; sfx.cue('nu_snap', 1, 0.95 + Math.random() * 0.12); }
      if (!on) return;
      sfx.cue(z.v > 40 ? 'nu_blast2' : 'nu_blast', 1, 0.94 + Math.random() * 0.12); run.shake(z.v > 40 ? 8 : 3.5, true); fx.ring(z.x, z.y, 5, z.v + 14, 0.24, 0xfff0c0, 4, 0.9); fx.light(z.x, z.y, z.v * 2, 0xffa070, 1.1, 0.2); fx.sparks(z.x, z.y, 0, Math.PI, z.v > 40 ? 22 : 10, 220, 0xffd0a0, 0xffffff); drops(z.x, z.y, 6);
      if (can && J.round(z.x, z.y, z.v)) J.strike(z.dmg, at(z.x, z.y), z.v > 40 ? 2.1 : 1.5);
      return;
    }
    case SPILL: {
      if (first) z.mem = [0];
      if (t < 0 || t > z.d - 0.3) return;
      if (Math.random() < dt * 9) { const a = Math.random() * TAU, r = Math.random() * z.n * 0.8; fx.spawn(PK.Spark, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8, 0, -26, 0.5, 0xffc060, { s: 1 }); }
      z.mem![0] -= dt;
      if (can && z.mem![0] <= 0 && p.dashT <= 0 && Math.hypot(p.x - z.x, (p.y - z.y) * 1.2) < z.n - 3) { z.mem![0] = 0.7; J.smite(z.dmg, Math.atan2(p.y - z.y, p.x - z.x) + Math.PI); }
      return;
    }
    case SPEAR: {
      if (first) { z.mem = [0]; sfx.cue('nu_root', 0.6, 0.9 + Math.random() * 0.2); }
      if (t < 0 && Math.random() < 0.3) drops(z.x, z.y, 1, BLOOD, 0.6);
      if (!on) return;
      sfx.cue('nu_spear', 0.9, 0.95 + Math.random() * 0.12); run.shake(3.5, true); J.clods(z.x, z.y, 6, 1, CAPS); fx.sparks(z.x + c * z.n * 0.8, z.y + s * z.n * 0.8, z.a, 0.5, 8, 200, 0xffb0b0);
      if (can && J.lane(z.x, z.y, z.a, 4, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 1.6);
      return;
    }
    case BEATS: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('nu_swell', 0.7, z.n ? 1.2 : 1);
      if (t < 0 || was > RING_T) return;
      if (on) { sfx.cue(z.n ? 'nu_dub' : 'nu_lub'); run.shake(z.n ? 5 : 7, true); fx.light(z.x, z.y, 130, 0xff5a6a, 1, 0.25); }
      const r = ringAt(z), b = ringAt(z, Math.max(0, was)), d = Math.hypot(p.x - z.x, p.y - z.y);
      if (can && !m[0] && d <= r + 4 && d >= b - 4) { m[0] = 1; J.strike(z.dmg, J.toward(z.x, z.y), 1.6); }
      return;
    }
    case JET: case BEAM: {
      const beam = z.k === BEAM;
      if (first) { z.mem = [0]; sfx.cue(beam ? 'nu_charge' : 'nu_wring', 0.9); }
      if (t < 0 && beam && Math.random() < 0.8) { const a = Math.random() * TAU, R = 60 + Math.random() * 50; fx.spawn(PK.Star, z.x + Math.cos(a) * R, z.y - 8 + Math.sin(a) * R, -Math.cos(a) * R * 2.4, -Math.sin(a) * R * 2.4, 0.4, 0xbff4ff, { s: 2 }); }
      if (on) { sfx.cue(beam ? 'nu_beam' : 'nu_jet'); run.shake(beam ? 7 : 4, true); }
      if (t >= 0 && was < z.d) { const a = turnAt(z), R = beam ? 60 + Math.random() * 190 : z.v * (0.4 + Math.random() * 0.6), x = z.x + Math.cos(a) * R, y = z.y + Math.sin(a) * R; drops(x, y, 2, beam ? LIGHT : BLOOD, 0.9); if (beam) run.shake(2, true); }
      return turning(12, z.v, beam ? BEAM_W : JET_W, beam ? 2.4 : 1.8);
    }
    case SCYTHE: {
      if (first) { z.mem = [0]; sfx.cue('nu_rib', 0.7, 0.9 + Math.random() * 0.2); }
      if (on) { sfx.cue('nu_scythe'); run.shake(5, true); }
      if (t >= 0 && was < z.d) { const a = turnAt(z); fx.sparks(z.x + Math.cos(a) * z.v * 0.94, z.y + Math.sin(a) * z.v * 0.94, a + Math.PI / 2 * Math.sign(z.n), 0.5, 2, 170, 0xfff0d0); }
      return turning(SCY_0, z.v, 7, 1.8);
    }
    case FIST: {
      if (first) { z.mem = [0]; sfx.cue('nu_raise', 0.7, z.n === 4 ? 0.8 : 1 + z.n * 0.05); }
      if (!on) return;
      sfx.cue(z.n === 4 ? 'nu_fists' : 'nu_fist', 1, 0.94 + z.n * 0.04); run.shake(z.n === 4 ? 11 : 5, true); if (z.n === 4) run.hitstop(0.06); fx.ring(z.x, z.y, 6, z.v + 22, 0.26, 0xffd8c0, 5, 0.86); J.clods(z.x, z.y, z.n === 4 ? 22 : 9, 1.3, CAPS);
      if (can && J.round(z.x, z.y, z.v)) J.strike(z.dmg, at(z.x, z.y), z.n === 4 ? 2.1 : 1.6);
      return;
    }
    case MAW: {
      if (first) { z.mem = [0]; sfx.cue('nu_open'); }
      if (!on) return;
      sfx.cue('nu_shut'); run.shake(8, true); fx.ring(z.x + c * 36, z.y + s * 36, 46, 8, 0.2, 0xd8a0ff, 5); drops(z.x + c * 40, z.y + s * 40, 14, BLOOD, 1.2);
      if (can && J.fan(z.x, z.y, z.a, z.n, z.v) && p.dashT <= 0) J.smite(z.dmg, z.a + Math.PI);
      return;
    }
    case SPLIT: {
      if (first) { z.mem = [0]; sfx.cue('nu_rib', 0.9, 0.8); }
      if (!on) return;
      sfx.cue('nu_split'); run.shake(9, true); run.hitstop(0.05); for (let i = 1; i < 8; i++) J.clods(z.x + c * i * 26, z.y + s * i * 26, 4, 1.2, CAPS);
      if (can && J.lane(z.x, z.y, z.a, 10, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 2.1);
      return;
    }
    case BLINK: {
      if (first) { z.mem = [0]; sfx.cue('nu_flash', 0.6, 0.95 + Math.random() * 0.15); }
      if (!on) return;
      sfx.cue('nu_cut', 1, 0.94 + Math.random() * 0.12); run.shake(4, true); fx.sparks(p.x, p.y, z.a, 0.5, 8, 260, 0xc8f8ff, 0xffffff);
      if (can && segDist(p.x, p.y, z.n, z.v, z.x, z.y) < BLINK_W + 3) J.strike(z.dmg, z.a + Math.PI, 1.6);
      return;
    }
    case NOVA: {
      if (first) { z.mem = [0]; sfx.cue('nu_collapse'); }
      if (t < 0) { const k = clamp(z.t / z.w, 0, 1); if (Math.random() < 0.4 + k) { const a = Math.random() * TAU, R = 90 + Math.random() * 110; fx.spawn(PK.Star, z.x + Math.cos(a) * R, z.y + Math.sin(a) * R, -Math.cos(a) * R * 2, -Math.sin(a) * R * 2, 0.48, Math.random() < 0.5 ? 0xffffff : 0x8ae8ff, { s: 2 }); }
        // it draws everything in, but not so hard that one cannot stand
        const d = Math.hypot(z.x - p.x, z.y - p.y); if (can && d > 60 && p.dashT <= 0) { p.x += ((z.x - p.x) / d) * 26 * k * dt; p.y += ((z.y - p.y) / d) * 26 * k * dt; } if (k > 0.6) run.shake(2.4 * k, true); return; }
      if (!on) return;
      sfx.cue('nu_nova'); run.flash(0.6, 0xd8f8ff); run.shake(14, true); run.hitstop(0.08); for (let i = 0; i < 4; i++) fx.ring(z.x, z.y, 14 + i * 8, 190 + i * 50, 0.5 + i * 0.12, [0xffffff, 0x8ae8ff, 0xffd8a0, 0x6aa8ff][i], 6 - i); fx.light(z.x, z.y, 260, 0xbff4ff, 1.4, 0.5);
      if (can && Math.hypot(p.x - z.x, p.y - z.y) < z.n) J.strike(z.dmg, at(z.x, z.y), 4);
    }
  }
}
