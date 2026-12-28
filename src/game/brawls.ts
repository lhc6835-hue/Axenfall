// The blows of the goblin chief and of the hero, in the open country of World Legacy. The chief fights with a cleaver, with
// his weight and with whoever happens to stand next to him; the hero with sword, shield and friends. brawlsArt.ts draws
// what is not in their hands, folkArt.ts moves their bodies, legacy.ts says when each blow falls.
import { TAU, angDiff, clamp, hash2 } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge, turned, type P2 } from './blows';
import type { Run } from './run';
import type { Zone } from './zones';

/** the chief: chop (and the rip that follows), a goblin thrown, the low sweep, the cleaver that comes back, turf turned over */
export const CHOP = 180, TOSS = 181, LOW = 182, LOOP = 183, SOD = 184;
/** the hero: the shield that bounces, thrusts, the shield's edge, a slash, a friend, lightning along the ground */
export const RICO = 185, STABS = 186, BASH = 187, SLASH = 188, ALLY = 189, BOLT = 190;
export const brawlsFor = (z: Zone) => z.d + 0.3;

// ---------------- where things are ----------------
/** chop: x, y his feet, a the way, v how far. n: the blade sticks, and is torn out again with half the field on it */
export const CHOP_W = 13, RIP = 0.66, RIP_HALF = 0.72, RIP_MORE = 26;
/** toss: it lands at x, y; n, v where it was thrown from. Then it leaps, whichever way its prey stands */
export const TOSS_R = 25, POUNCE = 0.92, AIMED = 0.42, LEAP_L = 92, LEAP_D = 0.2, HELD = 0.42;
/** low: a full round, n which way, v how far. It begins behind him */
export const LOW_D = 0.26;
export const lowAt = (z: Zone, t = z.t - z.w) => turned(z.a - Math.sign(z.n) * Math.PI, z.n * TAU, t, LOW_D);
/** the cleaver: out in a wide curve on one side (n) of whoever stands v away, round behind, and straight home */
export const LOOP_R = 14, LOOP_BACK = 0.55;
export function loopAt(z: Zone, f: number): P2 {
  const c = Math.cos(z.a), s = Math.sin(z.a), L = z.v + 62, out = f < LOOP_BACK, u = out ? Math.sin((f / LOOP_BACK) * (Math.PI / 2)) : 1 - ((f - LOOP_BACK) / (1 - LOOP_BACK)) ** 1.35, h = out ? Math.sin((f / LOOP_BACK) * Math.PI) * 66 : -Math.sin(((f - LOOP_BACK) / (1 - LOOP_BACK)) * Math.PI) * 9;
  return [z.x + c * L * u - s * h * z.n, z.y + s * L * u + c * h * z.n];
}
/** turf: n times over, each time one length (v) further, every c-th of a second it comes down */
export const SOD_W = 32, SOD_FROM = 26, SOD_STEP = 0.36;
export const sodAt = (z: Zone, i: number) => SOD_FROM + i * z.v;

/** the shield: legs of its way, how long each takes, and how long it hangs in the air before it turns on its prey again */
export const LEG = 0.44, HANG = 0.3, RICO_R = 12;
/** thrusts: n of them (its sign: which side first), v how far, one every GAP */
export const STAB_GAP = 0.1, STAB_W = 8, STAB_FAN = 1.5;
export const stabA = (z: Zone, i: number) => { const n = Math.abs(z.n); return n < 2 ? z.a : z.a + Math.sign(z.n) * (i / (n - 1) - 0.5) * STAB_FAN; };
/** the shield's edge: how far, how broad */
export const BASH_L = 84, BASH_W = 25;
export const SLASH_HALF = 1.15;
/** a friend: n who (0 bow, 1 staff, 2 axe), v how far off they stand, a the way from them to their mark */
export const ICE_R = 33, RUSH_D = 0.36, SHOT_D = 0.32;
/** lightning: n steps, v long, one every BOLT_T; a new kink at each */
export const BOLT_T = 0.075, BOLT_R = 18;
export const boltAt = (z: Zone, i: number): P2 => { const u = 24 + i * z.v, o = i && i < z.n - 1 ? (hash2(i, Math.round(z.a * 100)) - 0.5) * 20 : 0; return [z.x + Math.cos(z.a) * u - Math.sin(z.a) * o, z.y + Math.sin(z.a) * u + Math.cos(z.a) * o]; };

/** where a blade had better point, for whoever has no mouse */
export function brawlFacing(z: Zone, x: number, y: number): number | null {
  if (z.k < CHOP || z.k > BOLT) return null;
  const t = z.t - z.w, m = z.mem, near = (T: number) => t > T - 0.4 && t < T + 0.1, dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy), c = Math.cos(z.a), s = Math.sin(z.a), u = dx * c + dy * s, v = Math.abs(dy * c - dx * s);
  const at = (X: number, Y: number) => Math.atan2(Y - y, X - x);
  switch (z.k) {
    case CHOP: return (near(0) && u > 0 && u < z.v + 10 && v < CHOP_W + 10) || (z.n && near(RIP) && d < z.v + RIP_MORE + 10) ? at(z.x, z.y) : null;
    case TOSS: if (m?.[0]) return null; return near(0) && d < TOSS_R + 14 ? at(z.x, z.y) : m && t > POUNCE - AIMED && t < POUNCE + LEAP_D ? m[1] + Math.PI : null;
    case LOOP: { if (t < 0 || t > z.d || m?.[0]) return null; const [X, Y] = loopAt(z, t / z.d); return Math.hypot(X - x, Y - y) < 74 ? at(X, Y) : null; }
    case SOD: { const i = Math.max(0, Math.ceil((t - 0.06) / SOD_STEP)); return !m?.[0] && t > -0.4 && i < z.n && u > sodAt(z, i) - 12 && u < sodAt(z, i + 1) + 8 && v < SOD_W + 10 ? z.a + Math.PI : null; }
    case RICO: return m && !m[6] && t > 0 && Math.hypot(m[0] - x, m[1] - y) < 84 ? at(m[0], m[1]) : null;
    case STABS: return t > -0.4 && t < Math.abs(z.n) * STAB_GAP && d < z.v + 12 ? at(z.x, z.y) : null;
    case SLASH: return near(0) && d < z.v + 14 ? at(z.x, z.y) : null;
    case ALLY: return z.n !== 1 && t > -0.4 && t < 0.2 && v < 26 ? z.a + Math.PI : null;
    case BOLT: return t > -0.3 && t < z.n * BOLT_T && u > 0 && v < 34 ? z.a + Math.PI : null;
  }
  return null;
}

// ---------------- a step ----------------
export function stepBrawl(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first, pass, strike, smite } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  switch (z.k) {
    case CHOP: {
      if (first) { z.mem = [0]; sfx.cue('lg_throw', 0.5, z.n ? 0.8 : 0.95); }
      if (on) {
        const x = z.x + c * z.v * 0.72, y = z.y + s * z.v * 0.72;
        sfx.cue('lg_chop', 1, z.n ? 0.75 : 0.9); sfx.cue('lg_heavy', 0.7, 0.9); run.shake(z.n ? 6 : 4, true); run.hitstop(0.03);
        for (let i = 2; i < 6; i++) J.clods(z.x + c * z.v * (i / 5), z.y + s * z.v * (i / 5), 3, 0.8);
        fx.ring(x, y, 5, 28, 0.22, 0xf4ffd8, 3, 0.7);
        if (can && J.lane(z.x, z.y, z.a, 4, z.v + 4, CHOP_W)) strike(z.dmg, z.a + Math.PI);
      }
      if (!z.n) return;
      const x = z.x + c * 58, y = z.y + s * 58;
      if (t > 0.15 && t < RIP && Math.random() < 0.6) { fx.dust(x, y + 3, 1); if (t > RIP - 0.3) run.shake(1, true); }
      if (pass(RIP)) {
        sfx.cue('lg_crash', 0.9, 1.1); sfx.cue('lg_dig', 1, 1.1); run.shake(7, true); run.hitstop(0.04);
        for (let i = 0; i < 11; i++) { const a = z.a + (i / 10 - 0.5) * RIP_HALF * 2; J.clods(z.x + Math.cos(a) * 62, z.y + Math.sin(a) * 62, 3, 2, undefined, (a + TAU) % TAU); }
        if (can && J.fan(z.x, z.y, z.a, z.v + RIP_MORE, RIP_HALF)) strike(z.dmg * 0.9, Math.atan2(z.y - p.y, z.x - p.x), 2.2);
      }
      return;
    }
    case TOSS: {
      // turned away (when), which way it leaps, where from
      const m = (z.mem ??= [0, z.a, z.x, z.y]);
      if (first) sfx.cue('lg_peep', 0.9, 1.1);
      if (was < -z.w * (1 - HELD) && t >= -z.w * (1 - HELD)) sfx.cue('lg_throw', 1, 1);
      const away = () => { m[0] = t; sfx.cue('lg_bonk'); J.burst(m[2], m[3], 0xc4ec6a, 8); };
      if (on) {
        sfx.cue('lg_spear', 1, 1.1); run.shake(2.5, true); J.clods(z.x, z.y, 6, 0.7);
        if (can && J.round(z.x, z.y, TOSS_R) && strike(z.dmg, J.toward(z.n, z.v)) === 'parry') return away();
      }
      if (t < 0 || m[0]) return;
      if (t < POUNCE - AIMED + dt && can) m[1] = Math.atan2(p.y + p.vy * 0.4 - z.y, p.x + p.vx * 0.4 - z.x);
      if (pass(POUNCE - AIMED)) sfx.cue('foe_goblin', 0.8, 1.2);
      if (t < POUNCE || t > POUNCE + LEAP_D + dt) return;
      if (pass(POUNCE)) { sfx.cue('lg_slash', 0.9, 1.25); m[4] = 0; }
      const f = clamp((t - POUNCE) / LEAP_D, 0, 1), C = Math.cos(m[1]), S = Math.sin(m[1]);
      m[2] = z.x + C * LEAP_L * f; m[3] = z.y + S * LEAP_L * f;
      if (m[4] || !can || Math.hypot(p.x - m[2], p.y - m[3]) > 15) return;
      m[4] = 1;
      if (strike(z.dmg * 0.7, m[1] + Math.PI) === 'parry') away();
      return;
    }
    case LOW: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('lg_charge', 0.7, 0.7);
      if (on) { sfx.cue('lg_scythe', 1, 0.7); sfx.cue('lg_heavy', 0.8, 0.85); run.shake(4, true); fx.ring(z.x, z.y + 4, z.v - 20, z.v + 8, 0.24, 0xe0b0ff, 3, 0.85); }
      if (t < 0 || t > LOW_D + dt) return;
      const a = lowAt(z), b = lowAt(z, was), g = Math.sign(z.n);
      fx.dust(z.x + Math.cos(a) * z.v * 0.8, z.y + Math.sin(a) * z.v * 0.8 + 4, 1);
      if (m[0] || !can) return;
      const pa = Math.atan2(p.y - z.y, p.x - z.x), o = angDiff(b, pa) * g;
      if (Math.hypot(p.x - z.x, p.y - z.y) < z.v + 3 && o > -0.2 && o < Math.abs(a - b) + 0.2) { m[0] = 1; if (smite(z.dmg, pa + Math.PI)) run.shake(3, true); }
      return;
    }
    case LOOP: {
      // struck home (when), and from where; the last touch
      const m = (z.mem ??= [0, 0, 0, -9]);
      if (on) { sfx.cue('lg_throw', 1, 0.7); sfx.cue('lg_scythe', 0.8, 0.8); run.shake(2, true); }
      if (t < 0 || t > z.d || m[0]) return;
      const [x, y] = loopAt(z, t / z.d);
      if (Math.floor(t / 0.16) !== Math.floor(was / 0.16)) sfx.cue('lg_slash', 0.45, 0.75);
      if (Math.random() < 0.4) fx.dust(x, y + 8, 1);
      if (!can || t - m[3] < 0.5 || Math.hypot(p.x - x, p.y - y) > LOOP_R + 4) return;
      m[3] = t;
      if (strike(z.dmg, J.toward(x, y), 2.2) !== 'parry') return;
      m[0] = t; m[1] = x; m[2] = y; sfx.cue('lg_guard', 1, 0.85); fx.sparks(x, y, J.toward(z.x, z.y), 0.8, 12, 200, 0xffffff, 0xffe890, 0.3);
      return;
    }
    case SOD: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('lg_dig', 0.9, 0.8);
      if (t < 0 && Math.random() < 0.5) fx.dust(z.x + c * 34 + Math.random() * 20 - 10, z.y + s * 34 + 4, 1);
      if (m[0]) return;
      for (let i = 0; i < z.n; i++) if (pass(i * SOD_STEP)) {
        const u = sodAt(z, i) + z.v / 2, x = z.x + c * u, y = z.y + s * u;
        sfx.cue('lg_timber', 0.55, 1.2 - i * 0.05); sfx.cue('lg_crash', 0.7, 1.15 - i * 0.06); run.shake(3.5, true); J.clods(x, y, 9, 1);
        if (can && J.lane(z.x, z.y, z.a, sodAt(z, i) - 3, sodAt(z, i + 1) + 3, SOD_W)) {
          // split down the middle by the blade, it falls to bits
          if (strike(z.dmg, z.a + Math.PI) === 'parry') { m[0] = t; m[1] = i; J.clods(x, y, 26, 1.5); z.d = t + 0.1; return; }
        }
      }
      return;
    }
    case RICO: {
      // the shield, where this leg started, its way, when it left, knocked off course, legs done
      if (first) { z.mem = [z.x, z.y, z.x, z.y, z.a, 0, 0, 0]; sfx.cue('lg_barrier', 0.7, 1.2); }
      const m = z.mem!;
      if (on) { sfx.cue('lg_throw', 1, 1.1); m[5] = 0; }
      if (t < 0 || m[6]) return;
      const e = run.boss, bx = e?.x ?? z.x, by = e?.y ?? z.y, home = m[7] >= z.n;
      // it hangs a moment, spinning, and picks its way anew (each screen for its own cube)
      if (t < m[5]) { if (t < m[5] - 0.14) { const tx = home ? bx : p.x + p.vx * 0.24, ty = home ? by : p.y + p.vy * 0.24; m[4] = Math.atan2(ty - m[1], tx - m[0]); m[8] = home ? Math.hypot(tx - m[0], ty - m[1]) : clamp(Math.hypot(tx - m[0], ty - m[1]) + 66, 96, 190); } return; }
      const L = m[8] ?? 150, f = clamp((t - m[5]) / LEG, 0, 1), q = f * (1.5 - 0.5 * f);
      if (t - dt < m[5] && m[7]) sfx.cue('lg_throw', 0.8, 1.2);
      m[0] = m[2] + Math.cos(m[4]) * L * q; m[1] = m[3] + Math.sin(m[4]) * L * q;
      if (Math.random() < 0.6) fx.spawn(PK.Spark, m[0], m[1], 0, 0, 0.2, 0xffe890, { s: 2 });
      if (can && !home && t - (m[9] ?? -9) > 0.4 && Math.hypot(p.x - m[0], p.y - m[1]) < RICO_R + 5) { m[9] = t; if (strike(z.dmg, m[4] + Math.PI, 1.4) !== 'dash') { sfx.cue('lg_guard', 0.9, 1.1); } }
      if (f < 1) return;
      if (home) { m[6] = 1; sfx.cue('lg_guard', 0.6, 1.3); z.d = Math.min(z.d, t); return; }
      // it rings against nothing, and comes about
      m[7]++; m[2] = m[0]; m[3] = m[1]; m[5] = t + HANG; sfx.cue('lg_guard', 0.7, 1.25); fx.sparks(m[0], m[1], m[4] + Math.PI, 1, 7, 150, 0xffe890, 0xffffff, 0.25); fx.ring(m[0], m[1], 4, 18, 0.18, 0xffe890, 2);
      return;
    }
    case STABS: {
      const m = (z.mem ??= [-9]), n = Math.abs(z.n), deep = n < 2;
      if (first) sfx.cue('lg_charge', deep ? 0.9 : 0.6, deep ? 0.9 : 1.2);
      for (let i = 0; i < n; i++) if (pass(i * STAB_GAP)) {
        const a = stabA(z, i), C = Math.cos(a), S = Math.sin(a);
        sfx.cue(deep ? 'lg_beam' : 'lg_slash', deep ? 1 : 0.7, deep ? 0.9 : 1.2 + i * 0.03); if (deep) run.shake(5, true);
        fx.tracer(z.x + C * 22, z.y + S * 22, z.x + C * z.v, z.y + S * z.v, 0xfff4c0, deep ? 7 : 3, deep ? 0.16 : 0.1); fx.sparks(z.x + C * z.v, z.y + S * z.v, a, 0.4, deep ? 12 : 3, 170, 0xffe890);
        if (!can || t - m[0] < 0.55 || !J.lane(z.x, z.y, a, 4, z.v + 4, deep ? 13 : STAB_W)) continue;
        m[0] = t; strike(z.dmg, a + Math.PI, deep ? 2.6 : 1.7);
      }
      return;
    }
    case BASH: {
      if (first) { z.mem = [0]; sfx.cue('lg_barrier', 0.8, 0.9); }
      if (!on) return;
      sfx.cue('lg_guard', 1, 0.75); run.shake(5, true); fx.ring(z.x + c * BASH_L * 0.8, z.y + s * BASH_L * 0.8, 6, 32, 0.22, 0xe0c0ff, 4);
      if (can && J.lane(z.x, z.y, z.a, -6, BASH_L, BASH_W) && smite(z.dmg, z.a + Math.PI)) { p.vx += c * 260; p.vy += s * 260; run.shake(4, true); }
      return;
    }
    case SLASH: {
      if (first) z.mem = [0];
      if (!on) return;
      sfx.cue('lg_beam', 0.9, 0.95 + Math.random() * 0.1); run.shake(3, true);
      if (can && J.fan(z.x, z.y, z.a, z.v, SLASH_HALF)) strike(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return;
    }
    case ALLY: {
      const m = (z.mem ??= [0]), x = z.x - c * z.v, y = z.y - s * z.v;
      if (first) { sfx.cue('lg_step', 0.9, 1 + z.n * 0.12); fx.dust(x, y + 8, 6); fx.ring(x, y, 4, 22, 0.25, 0xffe890, 2); }
      if (z.n === 1) {
        if (first) sfx.cue('lg_charge', 0.7, 1.35);
        if (t < 0 && Math.random() < 0.5) { const a = Math.random() * TAU; fx.spawn(PK.Spark, z.x + Math.cos(a) * ICE_R, z.y + Math.sin(a) * ICE_R * 0.9, -Math.cos(a) * 60, -Math.sin(a) * 60, 0.35, 0xc8ecff, { s: 2 }); }
        if (!on) return;
        sfx.cue('lgc_ice', 1, 0.9); sfx.cue('lg_glass', 0.8, 0.8); run.shake(5, true); fx.shards(z.x, z.y, 18, 0xb8e8ff, 0xffffff, 1.3); fx.light(z.x, z.y, 70, 0xa0dcff, 0.7, 0.25);
        if (can && J.round(z.x, z.y, ICE_R)) smite(z.dmg, J.toward(z.x, z.y));
        return;
      }
      if (on) sfx.cue(z.n ? 'lg_step' : 'lg_sling', 1, z.n ? 0.8 : 0.8);
      const D = z.n ? RUSH_D : SHOT_D, L = z.v * (z.n ? 1.75 : 2.6);
      if (t < 0 || t > D + dt || m[0]) return;
      const u = L * clamp(t / D, 0, 1), X = x + c * u, Y = y + s * u;
      if (z.n) { fx.dust(X, Y + 8, 1); if (pass(D * 0.45)) sfx.cue('lg_heavy', 0.9, 1.1); }
      const [k, w] = J.seen(X, Y, z.a);
      if (!can || k < -L * (dt / D) - 14 || k > (z.n ? 16 : 6) || Math.abs(w) > (z.n ? 17 : 9)) return;
      m[0] = t;
      if (strike(z.dmg, z.a + Math.PI) === 'parry') { m[1] = 1; sfx.cue('lg_guard', 0.8, 1.2); }
      return;
    }
    case BOLT: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('lg_charge', 0.6, 1.1);
      for (let i = 0; i < z.n; i++) if (pass(i * BOLT_T)) {
        const [x, y] = boltAt(z, i);
        if (!(i % 3)) sfx.cue('lgc_bolt', 0.75, 1.1 + i * 0.03);
        fx.sparks(x, y, -Math.PI / 2, 1.2, 4, 150, 0xffe890, 0xffffff, 0.25); fx.light(x, y, 34, 0xffe070, 0.6, 0.14); J.clods(x, y, 2, 0.7); run.shake(1.5, true);

        if (m[0] || !can || !J.round(x, y, BOLT_R)) continue;
        m[0] = 1; strike(z.dmg, z.a + Math.PI);
      }
      return;
    }
  }
}
