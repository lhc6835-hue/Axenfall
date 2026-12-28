// The blows of the two great ones of the quarantine ward. The surgeon that hangs among its own arms: fingers that drum down
// one after another, a rake that comes from behind, a needle that stitches after its prey and pulls the thread tight, knives
// that come back to the hand, a cage of arms with the body falling into it. The last experiment: two halves that slam shut, an
// arm that is never the same weapon twice, a sting that drags the whole body after it, spikes near and far, one great gulp.
// surgeryArt.ts draws what lies on the ground, wardsBoss.ts the bodies, wards.ts says when each falls.
import { TAU, angDiff, clamp, lerp, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge, type P2 } from './blows';
import type { Run } from './run';
import type { Zone } from './zones';

export const DRUM = 246, RAKE = 247, STAB = 248, YANK = 249, KNIFE = 250, CAGE = 251, HALVES = 252, HAMMER = 253, CLEAVE = 254, LANCE = 255, STING = 256, SPIKES = 257, GULP = 258;
export const isSurgery = (k: number) => k >= DRUM && k <= GULP;
export const surgeryFor = (z: Zone) => z.d + 0.3;

/** drum: one arm, n long, v wide. (its turn in the row is in w) */
/** rake: lands n off, and is drawn home */
export const RAKE_T = 0.36, RAKE_IN = 24;
export const rakeAt = (z: Zone, t = z.t - z.w) => (t < 0 ? z.n : lerp(z.n, RAKE_IN, clamp(t / RAKE_T, 0, 1) ** 1.5));
/** stab: n, v is where the arm hangs from. yank: a thread from x, y to n, v */
/** knife: it sticks at n, v and flies home to x, y */
export const HOME_T = 0.3;
export const knifeAt = (z: Zone, t = z.t - z.w): P2 => { const f = clamp(t / HOME_T, 0, 1) ** 1.4; return [lerp(z.n, z.x, f), lerp(z.v, z.y, f)]; };
/** cage: six arms come down n round x, y; the body falls in the middle; the arms close */
export const FALL_T = 0.62, SHUT_T = 1.32, FALL_R = 40, FOOT_R = 13;
export const footAt = (z: Zone, i: number): P2 => { const a = z.a + (i / 6) * TAU; return [z.x + Math.cos(a) * z.n, z.y + Math.sin(a) * z.n * 0.82]; };
/** halves: they come in along a from n either side of x, y */
export const HALF_L = 50, HALF_W = 27;
export const halfAt = (z: Zone, d: number, t = z.t - z.w): P2 => { const k = t < 0 ? (t > -0.2 ? 1 - ((t + 0.2) / 0.2) ** 2 : 1) : 0, o = 19 + (z.n - 19) * k; return [z.x + Math.cos(z.a) * o * d, z.y + Math.sin(z.a) * o * d]; };
/** the three shapes of the arm */
export const HAM_R = 42, CLV_R = 106, CLV_A = 1.12, LAN_L = 250, LAN_W = 10;
/** sting: from n, v to x, y; then the body follows it */
export const DRAG_T = 0.62, STING_R = 22, DRAG_W = 20;
/** spikes: from n to v round the body */
/** gulp: the pull, and where the teeth meet */
export const GULP_R = 72, GULP_A = 0.95, PULL_R = 170;

/** where a blade had better point, for whoever has no mouse */
export function surgeryFacing(z: Zone, x: number, y: number): number | null {
  if (!isSurgery(z.k) || z.k === YANK || z.k === GULP) return null;
  const t = z.t - z.w, to = (T: number) => t > T - 0.4 && t < T + 0.1, d = Math.hypot(x - z.x, y - z.y), c = Math.cos(z.a), s = Math.sin(z.a), u = (x - z.x) * c + (y - z.y) * s, v = Math.abs((y - z.y) * c - (x - z.x) * s), back = Math.atan2(z.y - y, z.x - x);
  switch (z.k) {
    case DRUM: return to(0) && u > 0 && u < z.n + 8 && v < z.v + 8 ? z.a + Math.PI : null;
    case RAKE: return t > -0.4 && t < RAKE_T && u > 10 && u < z.n + 6 && v < z.v + 10 && rakeAt(z) > u - 6 ? z.a : null;
    case STAB: return to(0) && d < 30 ? back : null;
    case KNIFE: { if (t < -0.4 || t > HOME_T || segDist(x, y, z.x, z.y, z.n, z.v) > 16) return null; const a = Math.atan2(z.v - z.y, z.n - z.x), [kx, ky] = knifeAt(z); return Math.hypot(kx - z.x, ky - z.y) > d - 6 ? a : null; }
    case CAGE: { if (to(FALL_T) && d < FALL_R + 10) return back; if (to(SHUT_T) && d < z.n + 6) { let best = 0, m = 1e9; for (let i = 0; i < 6; i++) { const [fx, fy] = footAt(z, i), q = Math.hypot(fx - x, fy - y); if (q < m) { m = q; best = Math.atan2(fy - y, fx - x); } } return best; } return null; }
    case HALVES: return to(0) && Math.abs(u) < HALF_L + 10 && v < HALF_W + 10 ? (u >= 0 ? z.a : z.a + Math.PI) : null;
    case HAMMER: return to(0) && d < HAM_R + 12 ? back : null;
    case CLEAVE: return to(0) && d < CLV_R + 10 ? back : null;
    case LANCE: return to(0) && u > 0 && u < LAN_L && v < LAN_W + 12 ? z.a + Math.PI : null;
    case STING: { if (to(0) && d < STING_R + 12) return back; const a = Math.atan2(z.y - z.v, z.x - z.n); return to(DRAG_T) && segDist(x, y, z.n, z.v, z.x, z.y) < DRAG_W + 12 ? a + Math.PI : null; }
    case SPIKES: return to(0) && d < z.v + 8 && d > z.n - 8 ? back : null;
  }
  return null;
}

const PANEL: [number, number] = [0x8a9ac0, 0x545e88], GOO: [number, number] = [0x6affa0, 0x2a9a7a], MEAT: [number, number] = [0xc07aff, 0x7a3ab0];
export function stepSurgery(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  const at = (x: number, y: number) => (Math.hypot(x - p.x, y - p.y) < 9 && p.sword.guards(p.sword.aim) ? p.sword.aim : J.toward(x, y));
  const drops = (x: number, y: number, n: number, cs = GOO, f = 1) => { for (let i = 0; i < n; i++) { const b = Math.random() * TAU, v = (30 + Math.random() * 90) * f; fx.spawn(PK.Chunk, x + Math.cos(b) * 5, y + Math.sin(b) * 4, Math.cos(b) * v, Math.sin(b) * v * 0.7 - 55 * f, 0.4 + Math.random() * 0.25, cs[i & 1], { s: 1 + (i % 3) }); } };
  switch (z.k) {
    case DRUM: {
      if (first) { z.mem = [0]; if (z.d > 0.5) sfx.cue('qz_raise', 0.8); }
      if (!on) return;
      sfx.cue('qz_tap', 0.9, 0.9 + Math.random() * 0.2); run.shake(2.6, true);
      const x = z.x + c * (z.n - 12), y = z.y + s * (z.n - 12); fx.sparks(x, y, z.a, 1.4, 5, 150, 0xfff0d0); J.clods(x, y, 4, 0.8, PANEL);
      if (can && J.lane(z.x, z.y, z.a, 12, z.n, z.v)) J.strike(z.dmg, z.a + Math.PI, 1.5);
      return;
    }
    case RAKE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('qz_reach', 0.8);
      if (J.pass(-0.16)) { sfx.cue('qz_tap', 0.8, 0.7); run.shake(2.5, true); J.clods(z.x + c * z.n, z.y + s * z.n, 8, 0.9, PANEL); }
      if (t < 0 || t > RAKE_T + dt) return;
      if (on) { sfx.cue('qz_rake'); run.shake(4, true); }
      const h = rakeAt(z), b = rakeAt(z, Math.max(0, was)), [u, v] = J.seen(z.x, z.y, z.a);
      for (const o of [-1, 0, 1]) { const x = z.x + c * h - s * o * z.v * 0.7, y = z.y + s * h + c * o * z.v * 0.7; fx.sparks(x, y, z.a, 0.8, 1, 120, 0xffe0a0); fx.dust(x, y, 1); }
      if (can && !m[0] && Math.abs(v) < z.v + 3 && u >= h - 6 && u <= b + 6) { m[0] = 1; J.strike(z.dmg, z.a, 2.1); }
      return;
    }
    case STAB: {
      if (first) { z.mem = [0]; sfx.cue('qz_thread', 0.45, 1 + Math.random() * 0.1); }
      if (!on) return;
      sfx.cue('qz_needle', 0.9, 0.95 + Math.random() * 0.12); run.shake(2.4, true); fx.ring(z.x, z.y, 3, 24, 0.18, 0xffe8b0, 2.4, 0.85); fx.sparks(z.x, z.y, 0, Math.PI, 6, 130, 0xffe8b0); drops(z.x, z.y, 4, [0xffc060, 0xb06a30], 0.7);
      if (can && J.round(z.x, z.y, 17)) J.strike(z.dmg, at(z.x, z.y), 1.5);
      return;
    }
    case YANK: {
      if (first) { z.mem = [0]; sfx.cue('qz_thread', 0.8, 0.8); }
      if (!on) return;
      sfx.cue('qz_yank'); run.shake(3, true);
      for (let i = 0; i < 5; i++) { const f = Math.random(); fx.sparks(lerp(z.x, z.n, f), lerp(z.y, z.v, f), 0, Math.PI, 2, 110, 0xe0b0ff); }
      if (can && segDist(p.x, p.y, z.x, z.y, z.n, z.v) < 8 && p.dashT <= 0) J.smite(z.dmg, Math.atan2(z.v - z.y, z.n - z.x) + Math.PI / 2);
      return;
    }
    case KNIFE: {
      const m = (z.mem ??= [0]), out = z.t / 0.24;
      if (first) sfx.cue('qz_throw', 0.8, 1 + Math.random() * 0.1);
      if (out >= 1 && (z.t - dt) / 0.24 < 1) { sfx.cue('qz_stick', 0.7); fx.sparks(z.n, z.v, 0, Math.PI, 5, 110, 0xffffff); J.clods(z.n, z.v, 3, 0.6, PANEL); }
      if (t < 0 || t > HOME_T + dt) return;
      if (on) sfx.cue('qz_recall', 0.8, 1 + Math.random() * 0.1);
      const [kx, ky] = knifeAt(z), [bx, by] = knifeAt(z, Math.max(0, was)); fx.spawn(PK.Spark, kx, ky, 0, 0, 0.2, 0xc8ffe0, { s: 1 });
      if (can && !m[0] && segDist(p.x, p.y, kx, ky, bx, by) < 11) { m[0] = 1; J.strike(z.dmg, Math.atan2(z.v - z.y, z.n - z.x), 1.7); }
      return;
    }
    case CAGE: {
      if (first) { z.mem = [0]; sfx.cue('qz_climb'); }
      if (on) { sfx.cue('qz_cage'); run.shake(5, true); for (let i = 0; i < 6; i++) { const [x, y] = footAt(z, i); J.clods(x, y, 4, 0.9, PANEL); fx.sparks(x, y, 0, Math.PI, 4, 120, 0xfff0d0); if (can && J.round(x, y, FOOT_R) && !z.mem![0]) { z.mem![0] = 1; J.strike(z.dmg * 0.7, at(x, y), 1.4); } } }
      if (J.pass(FALL_T)) { sfx.cue('qz_drop'); run.shake(7, true); run.hitstop(0.05); fx.ring(z.x, z.y, 8, FALL_R + 18, 0.26, 0xd8fff0, 4, 0.82); J.clods(z.x, z.y, 14, 1.2, PANEL); if (can && J.round(z.x, z.y, FALL_R)) J.strike(z.dmg, at(z.x, z.y), 2); }
      if (J.pass(SHUT_T)) { sfx.cue('qz_shut'); run.shake(6, true); for (let i = 0; i < 6; i++) { const [x, y] = footAt(z, i); fx.sparks(lerp(x, z.x, 0.6), lerp(y, z.y, 0.6), Math.atan2(z.y - y, z.x - x), 0.8, 6, 180, 0xffffff); }
        const r = Math.hypot(p.x - z.x, (p.y - z.y) / 0.82); if (can && r < z.n + 5) { let a = 0, m = 1e9; for (let i = 0; i < 6; i++) { const [x, y] = footAt(z, i), q = Math.hypot(x - p.x, y - p.y); if (q < m) { m = q; a = Math.atan2(y - p.y, x - p.x); } } J.strike(z.dmg * 0.85, p.sword.guards(p.sword.aim) && r < 30 ? p.sword.aim : a, 2); } }
      return;
    }
    case HALVES: {
      if (first) { z.mem = [0]; sfx.cue('qz_tear', 0.9); }
      if (t < 0 && Math.random() < 0.6) for (const d of [-1, 1]) { const [x, y] = halfAt(z, d); drops(x, y + 14, 1, GOO, 0.6); }
      if (!on) return;
      sfx.cue('qz_clap'); run.shake(8, true); run.hitstop(0.05); fx.ring(z.x, z.y, 10, 66, 0.28, 0xe0c0ff, 5, 0.85); drops(z.x, z.y, 24, GOO, 1.5); drops(z.x, z.y, 12, MEAT, 1.2);
      const [u, v] = J.seen(z.x, z.y, z.a);
      if (can && Math.abs(u) < HALF_L && Math.abs(v) < HALF_W + 3) J.strike(z.dmg, Math.abs(u) < 10 && p.sword.guards(p.sword.aim) ? p.sword.aim : u >= 0 ? z.a : z.a + Math.PI, 2.4);
      return;
    }
    case HAMMER: {
      if (first) { z.mem = [0]; sfx.cue('qz_morph', 0.8, 0.8); }
      if (!on) return;
      sfx.cue('qz_hammer'); run.shake(8, true); run.hitstop(0.05); fx.ring(z.x, z.y, 8, HAM_R + 26, 0.28, 0xf0d8ff, 5, 0.85); J.clods(z.x, z.y, 16, 1.3, PANEL); drops(z.x, z.y, 8, MEAT);
      if (can && J.round(z.x, z.y, HAM_R)) J.strike(z.dmg, at(z.x, z.y), 2.2);
      return;
    }
    case CLEAVE: {
      if (first) { z.mem = [0]; sfx.cue('qz_morph', 0.8, 1.05); }
      if (!on) return;
      sfx.cue('qz_cleave'); run.shake(4.5, true); for (let i = -3; i <= 3; i++) { const a = z.a + (i / 3) * CLV_A; fx.sparks(z.x + Math.cos(a) * CLV_R * 0.9, z.y + Math.sin(a) * CLV_R * 0.9, a, 0.6, 3, 150, 0xe8c8ff); }
      if (can && J.fan(z.x, z.y, z.a, CLV_R, CLV_A)) J.strike(z.dmg, J.toward(z.x, z.y), 1.8);
      return;
    }
    case LANCE: {
      if (first) { z.mem = [0]; sfx.cue('qz_morph', 0.8, 1.3); }
      if (!on) return;
      sfx.cue('qz_lance'); run.shake(4, true); fx.sparks(z.x + c * 200, z.y + s * 200, z.a, 0.5, 12, 260, 0xf0e0ff);
      if (can && J.lane(z.x, z.y, z.a, 10, LAN_L, LAN_W)) J.strike(z.dmg, z.a + Math.PI, 1.8);
      return;
    }
    case STING: {
      const a = Math.atan2(z.y - z.v, z.x - z.n);
      if (first) { z.mem = [0]; sfx.cue('qz_rattle', 0.8); }
      if (on) { sfx.cue('qz_sting'); run.shake(4, true); fx.ring(z.x, z.y, 4, 32, 0.2, 0xb0ffc0, 3, 0.85); J.clods(z.x, z.y, 8, 1, PANEL); drops(z.x, z.y, 8); if (can && J.round(z.x, z.y, STING_R)) J.strike(z.dmg * 0.85, at(z.x, z.y), 1.6); }
      if (t > DRAG_T - 0.14 && t < DRAG_T) { const f = Math.random(); fx.dust(lerp(z.n, z.x, f), lerp(z.v, z.y, f) + 8, 1); }
      if (J.pass(DRAG_T)) { sfx.cue('qz_crash'); run.shake(8, true); run.hitstop(0.04); J.clods(z.x, z.y, 16, 1.3, PANEL); fx.ring(z.x, z.y, 10, 60, 0.26, 0xe8d0ff, 4, 0.85); if (can && (segDist(p.x, p.y, z.n, z.v, z.x, z.y) < DRAG_W + 3 || J.round(z.x, z.y, 32))) J.strike(z.dmg, a + Math.PI, 2.2); }
      return;
    }
    case SPIKES: {
      if (first) { z.mem = [0]; sfx.cue('qz_swell', 0.8, z.n ? 0.85 : 1.1); }
      if (!on) return;
      sfx.cue('qz_spikes', 1, z.n ? 0.9 : 1.1); run.shake(5.5, true); const R = (z.n + z.v) / 2; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; J.clods(z.x + Math.cos(a) * R, z.y + Math.sin(a) * R, 1, 0.9, PANEL); fx.sparks(z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, a, 0.5, 2, 130, 0xe8d0ff); }
      { const d = Math.hypot(p.x - z.x, p.y - z.y); if (can && d < z.v + 3 && d > z.n - 3) J.strike(z.dmg, J.toward(z.x, z.y), 1.7); }
      return;
    }
    case GULP: {
      if (first) { z.mem = [0]; sfx.cue('qz_inhale'); }
      const d = Math.hypot(z.x - p.x, z.y - p.y), a = Math.atan2(p.y - z.y, p.x - z.x);
      if (t < 0) {
        const near = Math.abs(angDiff(z.a, a)) < 1.25 && d < PULL_R && d > 16, k = clamp(z.t / 0.4, 0, 1);
        if (can && near && p.dashT <= 0) { const v = 62 * k * dt; p.x += ((z.x - p.x) / d) * v; p.y += ((z.y - p.y) / d) * v; }
        if (Math.random() < 0.9) { const b = z.a + (Math.random() - 0.5) * 2.2, R = 70 + Math.random() * 90; fx.spawn(PK.Spark, z.x + Math.cos(b) * R, z.y + Math.sin(b) * R, -Math.cos(b) * 220, -Math.sin(b) * 220, 0.36, Math.random() < 0.5 ? 0xd0b0ff : 0xb0ffd0, { s: 1 }); }
        return;
      }
      if (!on) return;
      sfx.cue('qz_gulp'); run.shake(8, true); drops(z.x + c * 40, z.y + s * 40, 18, GOO, 1.3); fx.ring(z.x + c * 26, z.y + s * 26, 10, 56, 0.24, 0xd0a0ff, 5, 0.85);
      if (can && J.fan(z.x, z.y, z.a, GULP_R, GULP_A) && p.dashT <= 0) J.smite(z.dmg, z.a + Math.PI);
    }
  }
}
