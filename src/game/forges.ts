// The blows of the smith and of the warchief, in the orc fortress of World Legacy. He fights with his hammer and what runs out
// of the forge on his back; the warchief with an axe as long as he is tall. forgesArt.ts draws what is not in their hands,
// fortsArt.ts moves their bodies, forts.ts says when each blow falls. (One of the lesser foes' is here too.)
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge, turned, type P2 } from './blows';
import { smite as blow } from './counts';
import type { Run } from './run';
import type { Zone } from './zones';

/** the smith: a sweep that leaves the floor alight, a brand that goes off later, steam, a lunge out of it, the anvil, a cast head */
export const SMELT = 205, BRAND = 206, STEAM = 207, LUNGE = 208, ANVIL = 209, CAST = 210;
/** the warchief: a sweep held back, straight down, the axe thrown and fetched, the wind of it, round the haft, dragged and up */
export const REAP = 211, SPLIT = 212, FETCH = 213, GUST = 214, POLE = 215, HAUL = 216;
/** the founder's ladleful */
export const SLAG = 217;
export const forgesFor = (z: Zone) => z.d + (z.k === SLAG ? 0 : 0.3);

// ---------------- where things are ----------------
/** v how far it reaches, n which way it goes; what it leaves behind burns until d */
export const SMELT_D = 0.2, SMELT_HALF = 1.15, SMELT_W = 27;
export const smeltAt = (z: Zone, t = z.t - z.w) => turned(z.a - z.n * SMELT_HALF, z.n * SMELT_HALF * 2, t, SMELT_D);
export const BRAND_R = 25, BRAND_AT = 1, BLAST_R = 34;
export const STEAM_R = 92, LUNGE_W = 15, LUNGE_R = 29;
/** the anvil: lands at x, y (thrown from n, v), is struck at KNOCK and flies off towards its prey */
export const ANVIL_R = 25, KNOCK = 0.98, KNOCK_AIM = 0.3, ANVIL_V = 520, ANVIL_W = 14;
/** the cast head: how wide it lands, then drops of it all round */
export const CAST_R = 47, DROPS = 7, DROP_AT = 0.62, DROP_D = 84, DROP_R = 20;
export const dropAt = (z: Zone, i: number): P2 => { const a = z.a + (i * TAU) / DROPS; return [z.x + Math.cos(a) * DROP_D, z.y + Math.sin(a) * DROP_D * 0.9]; };

export const REAP_D = 0.22, REAP_HALF = 1.4;
export const reapAt = (z: Zone, t = z.t - z.w) => turned(z.a - z.n * REAP_HALF, z.n * REAP_HALF * 2, t, REAP_D);
export const SPLIT_W = 16;
/** thrown v far; he goes after it, shoulder first, and rips it out all the way round */
export const FETCH_W = 19, RUSH = 0.82, RUSH_D = 0.16, RUSH_W = 27, RIP = 1.42, RIP_R = 74;
export const axeAt = (z: Zone): P2 => [z.x + Math.cos(z.a) * z.v, z.y + Math.sin(z.a) * z.v];
/** a crescent of wind, v fast */
export const GUST_HALF = 0.42, GUST_FROM = 40;
export const gustAt = (z: Zone, t = z.t - z.w) => GUST_FROM + z.v * Math.max(0, t);
/** round the haft, which stands at x, y: from the side he came from, once and a little more */
export const POLE_L = 62, POLE_D = 0.92, POLE_W = 27, POLE_N = 1.15;
export const poleA = (z: Zone, t = z.t - z.w) => { const f = clamp(t / POLE_D, 0, 1); return z.a + Math.PI + z.n * TAU * POLE_N * (f * f * (1.5 - 0.5 * f)); };
export const poleAt = (z: Zone, t = z.t - z.w): P2 => { const a = poleA(z, t); return [z.x + Math.cos(a) * POLE_L, z.y + Math.sin(a) * POLE_L]; };
/** the axe dragged v far and brought up; what it throws up comes down further on */
export const DRAG_RUN = 0.4, DRAG_R = 82, DRAG_HALF = 1, CLODS = 4, CLOD_R = 19;
export const clodT = (i: number) => 0.34 + i * 0.13;
export const clodAt = (z: Zone, i: number): P2 => { const u = z.v + 108 + i * 36, o = (i & 1 ? 1 : -1) * z.n * 10; return [z.x + Math.cos(z.a) * u - Math.sin(z.a) * o, z.y + Math.sin(z.a) * u + Math.cos(z.a) * o]; };
export const SLAG_R = 17;
/** one ladleful, or three in a row across the way */
export const slagAt = (z: Zone, i: number): P2 => { const o = (i - (z.n - 1) / 2) * 34; return [z.x - Math.sin(z.a) * o, z.y + Math.cos(z.a) * o]; };

/** where a blade had better point, for whoever has no mouse */
export function forgeFacing(z: Zone, x: number, y: number): number | null {
  if (z.k < SMELT || z.k > HAUL) return null;
  const t = z.t - z.w, m = z.mem, near = (T: number) => t > T - 0.4 && t < T + 0.12, dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy), u = dx * Math.cos(z.a) + dy * Math.sin(z.a), v = Math.abs(dy * Math.cos(z.a) - dx * Math.sin(z.a)), at = (X: number, Y: number) => Math.atan2(Y - y, X - x);
  switch (z.k) {
    case SMELT: return t > -0.4 && t < SMELT_D && d < z.v + 12 ? at(z.x, z.y) : null;
    case BRAND: case CAST: return near(0) && d < (z.k === CAST ? CAST_R : BRAND_R) + 14 ? at(z.n, z.v) : null;
    case LUNGE: return near(0) && u < z.v + LUNGE_R + 10 && v < LUNGE_R + 10 ? at(z.x, z.y) : null;
    case ANVIL: { if (near(0) && d < ANVIL_R + 14) return at(z.n, z.v); return t > KNOCK - 0.35 && !m?.[1] && t < KNOCK + d / ANVIL_V + 0.05 ? at(z.x, z.y) : null; }
    case REAP: return t > -0.4 && t < REAP_D && d < z.v + 12 ? at(z.x, z.y) : null;
    case SPLIT: return near(0) && v < SPLIT_W + 12 && u < z.v + 12 ? at(z.x, z.y) : null;
    case FETCH: { const [X, Y] = axeAt(z); return near(0) && v < FETCH_W + 12 ? at(z.x, z.y) : near(RIP) && Math.hypot(X - x, Y - y) < RIP_R + 12 ? at(X, Y) : null; }
    case GUST: return !m?.[0] && t > -0.3 && t < (d - GUST_FROM) / z.v + 0.06 && t > (d - GUST_FROM) / z.v - 0.4 ? at(z.x, z.y) : null;
    case POLE: { if (t < -0.2 || t > POLE_D) return null; const [X, Y] = poleAt(z), D = Math.hypot(X - x, Y - y); return D < 80 ? at(X, Y) : null; }
    case HAUL: return near(0) && Math.hypot(z.x + Math.cos(z.a) * z.v - x, z.y + Math.sin(z.a) * z.v - y) < DRAG_R + 12 ? at(z.x + Math.cos(z.a) * z.v, z.y + Math.sin(z.a) * z.v) : null;
  }
  return null;
}

// ---------------- a step ----------------
const DIRT: [number, number] = [0x7a6a5a, 0x4a4450], EMBER: [number, number] = [0xff9a3a, 0xfff0a0];
export function stepForge(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first, pass, strike, smite } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  const home = () => Math.atan2(z.y - p.y, z.x - p.x);
  const glow = (x: number, y: number, n: number, up = 60) => { for (let i = 0; i < n; i++) fx.spawn(PK.Spark, x + Math.random() * 16 - 8, y + Math.random() * 10 - 5, Math.random() * 120 - 60, -Math.random() * up - 20, 0.5, EMBER[i & 1], { s: 2 }); };
  switch (z.k) {
    case SMELT: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('of_sizzle', 0.8, 0.9);
      if (on) { sfx.cue('of_swing', 1, 0.8); sfx.cue('of_pour', 0.8, 1.2); run.shake(3.5, true); }
      if (t < 0) return;
      if (t < SMELT_D + dt) {
        const a = smeltAt(z), b = smeltAt(z, was); glow(z.x + Math.cos(a) * z.v * 0.9, z.y + Math.sin(a) * z.v * 0.9, 3, 90);
        if (!m[0] && can && J.crossed(z.x, z.y, a, b, 0, z.v)) { m[0] = 1; m[1] = 0.7; strike(z.dmg, home()); }
        return;
      }
      // the floor goes on burning where it ran out
      m[1] -= dt; const f = z.d - 0.45 - t;
      if (f > 0 && Math.random() < 0.35) { const a = z.a + (Math.random() - 0.5) * SMELT_HALF * 2; glow(z.x + Math.cos(a) * (z.v - SMELT_W / 2), z.y + Math.sin(a) * (z.v - SMELT_W / 2), 1, 40); }
      if (f < 0 || m[1] > 0 || !can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y); if (d < z.v - SMELT_W + 2 || d > z.v || Math.abs(angDiff(z.a, Math.atan2(p.y - z.y, p.x - z.x))) > SMELT_HALF) return;
      if (blow(run, z.dmg * 0.32, home())) { m[1] = 0.75; sfx.cue('of_sizzle', 0.8); }
      return;
    }
    case BRAND: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('of_toss', 0.6, 0.8);
      if (on) { m[0] = 1; sfx.cue('of_clang', 1, 0.9); sfx.cue('lg_heavy', 0.6, 1.1); run.shake(4, true); J.clods(z.x, z.y, 6, 0.8, DIRT); glow(z.x, z.y, 8, 110); if (can && J.round(z.x, z.y, BRAND_R)) strike(z.dmg, J.toward(z.n, z.v)); }
      if (t > 0 && t < BRAND_AT && Math.random() < 0.3 + t * 0.5) glow(z.x, z.y, 1, 70);
      if (!pass(BRAND_AT)) return;
      sfx.cue('of_spill', 0.9, 1.1); sfx.cue('lg_crash', 0.6, 1.2); run.shake(4, true); glow(z.x, z.y, 12, 170); fx.ring(z.x, z.y, 6, BLAST_R + 12, 0.24, 0xffa050, 5); fx.light(z.x, z.y, 70, 0xff9a40, 1, 0.3);
      if (can && J.round(z.x, z.y, BLAST_R)) smite(z.dmg * 0.8, J.toward(z.x, z.y));
      return;
    }
    case STEAM: {
      if (first) { z.mem = [0]; sfx.cue('of_quench', 0.9, 0.9); }
      if (t < 0 && Math.random() < 0.7) { const a = Math.random() * TAU; fx.spawn(PK.Smoke, z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 18, Math.cos(a) * 20, -30, 0.5, 0xf0f4ff, { s: 3 }); }
      if (!on) return;
      sfx.cue('of_quench', 1, 0.6); sfx.cue('lg_heavy', 0.8, 0.8); run.shake(5, true);
      if (can && J.round(z.x, z.y, STEAM_R)) { const a = home() + Math.PI; if (smite(z.dmg, home())) { p.vx += Math.cos(a) * 200; p.vy += Math.sin(a) * 200; } }
      return;
    }
    case LUNGE: {
      if (first) { z.mem = [0]; sfx.cue('of_rush', 0.6, 1.2); }
      if (!on) return;
      const x = z.x + c * z.v, y = z.y + s * z.v;
      sfx.cue('of_clang', 1, 0.75); sfx.cue('lg_crash', 0.9, 1); run.shake(6, true); run.hitstop(0.035); J.clods(x, y, 12, 1.1, DIRT); glow(x, y, 12, 130); fx.ring(x, y, 8, LUNGE_R + 14, 0.22, 0xffc070, 4);
      if (can && (J.round(x, y, LUNGE_R) || J.lane(z.x, z.y, z.a, 10, z.v, LUNGE_W))) strike(z.dmg, home(), 2);
      return;
    }
    case ANVIL: {
      // which way it will go, whether it has been turned back
      const m = (z.mem ??= [z.a, 0, 0]);
      if (first) sfx.cue('lg_throw', 1, 0.6);
      if (on) { sfx.cue('of_clang', 1, 0.55); sfx.cue('lg_crash', 1, 0.8); run.shake(6, true); run.hitstop(0.035); J.clods(z.x, z.y, 14, 1.1, DIRT); fx.ring(z.x, z.y, 8, ANVIL_R + 12, 0.22, 0xffe0b0, 4); if (can && J.round(z.x, z.y, ANVIL_R)) strike(z.dmg, J.toward(z.n, z.v), 1.6); }
      if (t > 0 && t < KNOCK - KNOCK_AIM + dt && can) m[0] = Math.atan2(p.y + p.vy * 0.3 - z.y, p.x + p.vx * 0.3 - z.x);
      if (pass(KNOCK - KNOCK_AIM)) sfx.cue('of_wind', 0.8, 1.2);
      if (pass(KNOCK)) { sfx.cue('of_clang', 1, 1); sfx.cue('lg_bonk', 0.8, 0.7); run.shake(6, true); run.hitstop(0.04); glow(z.x, z.y, 16, 120); fx.light(z.x, z.y, 60, 0xffd090, 1, 0.2); }
      const T = t - KNOCK; if (T < 0 || m[1] || !can) return;
      const r = ANVIL_V * T, [k, w] = J.seen(z.x + Math.cos(m[0]) * r, z.y + Math.sin(m[0]) * r, m[0]);
      if (Math.random() < 0.8) glow(z.x + Math.cos(m[0]) * r, z.y + Math.sin(m[0]) * r, 1, 30);
      if (k > 12 || k < -ANVIL_V * dt - 12 || Math.abs(w) > ANVIL_W + 3) return;
      m[1] = 1; if (strike(z.dmg, m[0] + Math.PI, 2.2) === 'parry') { m[1] = t; m[2] = r; sfx.cue('of_clang', 1, 1.25); }
      return;
    }
    case CAST: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('of_pour', 1, 0.7);
      if (t < -0.2 && Math.random() < 0.7) glow(z.n, z.v - 60, 1, 30);
      if (on) { m[0] = 1; sfx.cue('of_spill', 1, 0.7); sfx.cue('lg_crash', 1, 0.7); sfx.cue('lg_heavy', 1, 0.7); run.shake(8, true); run.hitstop(0.05); J.clods(z.x, z.y, 18, 1.4, EMBER); fx.ring(z.x, z.y, 10, CAST_R + 18, 0.28, 0xffb060, 6); fx.light(z.x, z.y, 110, 0xffa040, 1, 0.3); if (can && J.round(z.x, z.y, CAST_R)) strike(z.dmg, J.toward(z.n, z.v), 2.2); }
      if (!pass(DROP_AT)) return;
      sfx.cue('of_splash', 1, 0.9); run.shake(3, true);
      for (let i = 0; i < DROPS; i++) { const [x, y] = dropAt(z, i); glow(x, y, 4, 90); fx.light(x, y, 36, 0xffa040, 0.8, 0.2); }
      if (can) for (let i = 0; i < DROPS; i++) { const [x, y] = dropAt(z, i); if (J.round(x, y, DROP_R)) { smite(z.dmg * 0.6, J.toward(x, y)); break; } }
      return;
    }
    case REAP: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('of_wind', 0.8, 0.8);
      if (on) { sfx.cue('of_whirl', 1, 0.8); sfx.cue('lg_scythe', 1, 0.7); run.shake(4.5, true); }
      if (t < 0 || t > REAP_D + dt) return;
      const a = reapAt(z), b = reapAt(z, was); fx.dust(z.x + Math.cos(a) * z.v * 0.85, z.y + Math.sin(a) * z.v * 0.85, 1);
      if (m[0] || !can || !J.crossed(z.x, z.y, a, b, 0, z.v)) return;
      m[0] = 1; strike(z.dmg, home(), 1.8);
      return;
    }
    case SPLIT: {
      if (first) { z.mem = [0]; sfx.cue('of_toss', 0.8, 0.7); }
      if (!on) return;
      sfx.cue('lg_chop', 1, 0.6); sfx.cue('lg_crash', 1, 0.75); run.shake(8, true); run.hitstop(0.05); for (let i = 2; i < 9; i++) J.clods(z.x + c * z.v * (i / 8), z.y + s * z.v * (i / 8), 3, 1, DIRT);
      if (can && J.lane(z.x, z.y, z.a, 0, z.v + 4, SPLIT_W)) strike(z.dmg, home(), 2);
      return;
    }
    case FETCH: {
      if (first) { z.mem = [0]; sfx.cue('of_wind', 0.8, 1); }
      const [x, y] = axeAt(z);
      if (on) { sfx.cue('lg_throw', 1, 0.6); sfx.cue('lg_chop', 1, 0.8); run.shake(4.5, true); J.clods(x, y, 9, 1, DIRT); if (can && J.lane(z.x, z.y, z.a, 14, z.v + 8, FETCH_W)) strike(z.dmg, home(), 1.8); }
      if (pass(RUSH - 0.4)) sfx.cue('foe_flail', 0.9, 0.7);
      if (pass(RUSH)) { sfx.cue('of_rush', 1, 0.8); sfx.cue('of_bash', 0.8, 0.8); run.shake(5, true); for (let i = 1; i < 6; i++) fx.dust(z.x + c * z.v * (i / 6), z.y + s * z.v * (i / 6) + 10, 3); if (can && J.lane(z.x, z.y, z.a, -6, z.v + 10, RUSH_W) && smite(z.dmg * 0.8, home())) { p.vx += c * 220; p.vy += s * 220; } }
      if (!pass(RIP)) return;
      sfx.cue('of_whirl', 1, 0.9); sfx.cue('lg_scythe', 1, 0.8); run.shake(6, true); J.clods(x, y, 16, 1.4, DIRT); fx.ring(x, y, 14, RIP_R + 8, 0.2, 0xffd0c0, 5);
      if (can && J.round(x, y, RIP_R)) strike(z.dmg, J.toward(x, y), 1.8);
      return;
    }
    case GUST: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('of_toss', 0.5, 1.1);
      if (on) { sfx.cue('gw_wind', 0.8, 0.9); sfx.cue('of_swing', 1, 0.75); run.shake(3, true); }
      if (t < 0 || m[0]) return;
      const r = gustAt(z), a = z.a + (Math.random() - 0.5) * GUST_HALF * 2; if (r < 340) fx.dust(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, 1);
      if (!can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), pa = Math.atan2(p.y - z.y, p.x - z.x);
      if (d > r + 8 || d < r - z.v * dt - 10 || Math.abs(angDiff(z.a, pa)) > GUST_HALF + 5 / Math.max(20, d)) return;
      m[0] = 1; if (strike(z.dmg, pa + Math.PI) === 'parry') { m[0] = t; m[1] = r; }
      return;
    }
    case POLE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('of_toss', 0.8, 0.8);
      if (pass(-0.28)) { sfx.cue('lg_chop', 1, 0.8); run.shake(3.5, true); J.clods(z.x, z.y, 8, 0.9, DIRT); }
      if (on) { sfx.cue('of_whirl', 1, 0.7); sfx.cue('of_rush', 0.8, 1); }
      if (t < 0 || t > POLE_D + dt) return;
      const [x, y] = poleAt(z); fx.dust(x, y + 16, 1); if (Math.floor(t / 0.2) !== Math.floor(was / 0.2)) { run.shake(2, true); sfx.cue('of_swing', 0.5, 0.8 + t * 0.4); }
      if (m[0] || !can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y); if (Math.abs(d - POLE_L) > POLE_W || !(Math.hypot(p.x - x, p.y - y) < POLE_W + 3 || J.crossed(z.x, z.y, poleA(z), poleA(z, was), 0, 200))) return;
      m[0] = 1; if (strike(z.dmg, J.toward(x, y), 2) !== 'parry') { const a = poleA(z); p.vx += Math.cos(a) * 160; p.vy += Math.sin(a) * 160; }
      return;
    }
    case HAUL: {
      const m = (z.mem ??= [0]), x = z.x + c * z.v, y = z.y + s * z.v;
      if (first) sfx.cue('of_wind', 0.8, 0.7);
      if (pass(-DRAG_RUN)) sfx.cue('of_rush', 1, 0.9);
      if (t > -DRAG_RUN && t < 0) { const f = 1 + t / DRAG_RUN; for (let i = 0; i < 2; i++) fx.spawn(PK.Spark, z.x + c * (z.v * f - 34), z.y + s * (z.v * f - 34) + 12, -c * 80 + Math.random() * 60 - 30, -s * 80 - Math.random() * 70, 0.4, 0xffd890, { s: 2 }); }
      if (on) { sfx.cue('lg_scythe', 1, 0.75); sfx.cue('lg_crash', 0.9, 0.9); run.shake(7, true); run.hitstop(0.045); J.clods(x + c * 40, y + s * 40, 20, 1.5, DIRT, z.a); if (can && J.fan(x, y, z.a, DRAG_R, DRAG_HALF)) { m[0] = 1; strike(z.dmg, J.toward(x, y), 2); } }
      for (let i = 0; i < CLODS; i++) if (pass(clodT(i))) { const [X, Y] = clodAt(z, i); sfx.cue('lg_dig', 0.8, 0.9 + i * 0.06); run.shake(2.5, true); J.clods(X, Y, 7, 0.9, DIRT); if (can && !m[0] && J.round(X, Y, CLOD_R)) { m[0] = 1; strike(z.dmg * 0.75, z.a + Math.PI, 1.4); } }
      return;
    }
    case SLAG: {
      if (first) { z.mem = [0]; sfx.cue('of_toss', 0.8); }
      const m = z.mem!;
      if (on) {
        sfx.cue('of_splash', 0.9);
        for (let i = 0; i < z.n; i++) { const [x, y] = slagAt(z, i); J.burst(x, y, 0xff9a3a, 8); fx.ring(x, y, 4, SLAG_R + 8, 0.22, 0xffd080, 3); }
        for (let i = 0; i < z.n && can; i++) { const [x, y] = slagAt(z, i); if (Math.hypot(x - p.x, y - p.y) < SLAG_R + 2 && smite(z.dmg, J.toward(x, y))) { m[0] = 0.8; break; } }
      }
      m[0] -= dt;
      if (t < 0.15 || t > z.d * 0.72 || m[0] > 0 || !can) return;
      for (let i = 0; i < z.n; i++) { const [x, y] = slagAt(z, i); if (Math.hypot(x - p.x, (y - p.y) / 0.8) < SLAG_R - 1 && blow(run, z.dmg * 0.5, J.toward(x, y))) { m[0] = 0.8; sfx.cue('of_sizzle', 0.7); break; } }
    }
  }
}
