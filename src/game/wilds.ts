// The blows of the great shaman and of the goblin king, in the goblin wood of World Legacy. She fights with what grows, flies
// and crawls at her staff's bidding; he with his club, his treasure and whatever tree stands nearest. wildsArt.ts draws what is
// not in their hands, woodsArt.ts moves their bodies, woods.ts says when each blow falls. (Two of the lesser foes' are here too.)
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import { judge, turned, type P2 } from './blows';
import { smite as blow } from './counts';
import type { Run } from './run';
import type { Zone } from './zones';

/** the shaman: the vine, the cauldron, the crows, needles on a thread, the staff that is a snake */
export const WHIP = 192, BREW = 193, CROWS = 194, PINS = 195, SERPENT = 196;
/** the king: his treasure on a rope, the club that falls from the sky, stones, a tree, his mantle, the club from above */
export const SACK = 197, TOPPLE = 198, BAT = 199, TREE = 200, CAPE = 201, POUND = 202;
/** the lesser ones: green fire at a mark, a cloud of spores */
export const HEX = 203, SPORE = 204;
export const wildsFor = (z: Zone) => z.d + (z.k === SPORE ? 0 : 0.3);

// ---------------- where things are ----------------
/** the vine: n which way it lashes (0: straight down in front of her), v how far */
export const WHIP_D = 0.2, WHIP_HALF = 1.15, CRACK_W = 12;
export const whipAt = (z: Zone, t = z.t - z.w) => turned(z.a - Math.sign(z.n) * WHIP_HALF, Math.sign(z.n) * WHIP_HALF * 2, t, WHIP_D);
/** the brew runs v a second, within BREW_HALF of where it was tipped */
export const BREW_FROM = 30, BREW_HALF = 0.95, BREW_W = 13;
export const brewAt = (z: Zone, t = z.t - z.w) => BREW_FROM + z.v * Math.max(0, t);
/** crows: x, y the middle of their way, a the way they fly there, n / 100 how it bends. They reach the middle at 0 */
export const CROW_V = 400, CROW_L = 330, CROW_W = 17;
export const crowAt = (z: Zone, u: number): P2 => { const v = (z.n / 100) * u * u * 0.0021, c = Math.cos(z.a), s = Math.sin(z.a); return [z.x + c * u - s * v, z.y + s * u + c * v]; };
/** needles: they stick at x, y, and are pulled home to n, v */
export const PIN_R = 19, PULL = 1.05, PULL_D = 0.2, PULL_W = 9;
/** the snake: v how far it strikes; then it throws itself round its prey, wherever that stands now */
export const BITE_W = 13, COIL = 0.66, COIL_FROM = 0.14, COIL_R = 40;

/** the treasure: three rounds, each wider than the last */
export const SACK_R = 17, SACK_N = 3;
export const sackAt = (z: Zone, f: number): P2 => { const a = z.a + z.n * TAU * SACK_N * f, r = 46 + 112 * f; return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.92]; };
/** the club: it lands on its head, stands, and falls the way its prey is */
export const CLUB_R = 30, FALL = 0.95, FALL_AIM = 0.34, FALL_L = 74, FALL_W = 15;
/** stones: n of them, spread over BAT_FAN */
export const BAT_FAN = 1.35, STONE_V = 330, STONE_R = 10;
export const stoneA = (z: Zone, i: number) => z.a + (i / (z.n - 1) - 0.5) * BAT_FAN;
/** the tree: out wide with the crown first (whoever is close is safe), then back low with the trunk */
export const TREE_D = 0.24, TREE_HALF = 1.35, CROWN = [66, 158], BACK = 0.9, TRUNK = 82;
export const treeAt = (z: Zone, t = z.t - z.w) => (t < BACK - 0.3 ? turned(z.a - z.n * TREE_HALF, z.n * TREE_HALF * 2, t, TREE_D) : turned(z.a + z.n * TREE_HALF, -z.n * TREE_HALF * 2, t - BACK, TREE_D));
export const CAPE_R = 100, CAPE_HALF = 1.05, POUND_AT = 60, POUND_R = 33;
export const HEX_R = 17, SPORE_R = 30;
export const hexAt = (z: Zone, i: number): P2 => (i ? [z.x + Math.cos(z.a + ((i - 1) * TAU) / (z.n - 1)) * 38, z.y + Math.sin(z.a + ((i - 1) * TAU) / (z.n - 1)) * 32] : [z.x, z.y]);

/** where a blade had better point, for whoever has no mouse */
export function wildFacing(z: Zone, x: number, y: number): number | null {
  if (z.k < WHIP || z.k > POUND) return null;
  const t = z.t - z.w, m = z.mem, near = (T: number) => t > T - 0.4 && t < T + 0.12, dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy), v = Math.abs(dy * Math.cos(z.a) - dx * Math.sin(z.a)), at = (X: number, Y: number) => Math.atan2(Y - y, X - x);
  switch (z.k) {
    case WHIP: return t > -0.4 && t < WHIP_D && d < z.v + 12 && (z.n || v < CRACK_W + 12) ? at(z.x, z.y) : null;
    case CROWS: { const u = CROW_V * t; if (m?.[0]) return null; const [X, Y] = crowAt(z, u), D = Math.hypot(X - x, Y - y); return D < 150 && t < 0.5 ? at(X, Y) : null; }
    case PINS: if (near(0) && d < PIN_R + 12) return at(z.n, z.v); return !m?.[0] && t > PULL - 0.4 && t < PULL + PULL_D ? at(z.x, z.y) : null;
    case SERPENT: return near(0) && v < BITE_W + 10 && d < z.v + 12 ? at(z.x, z.y) : null;
    case SACK: { if (t < 0 || t > z.d) return null; const [X, Y] = sackAt(z, t / z.d); return Math.hypot(X - x, Y - y) < 70 ? at(X, Y) : null; }
    case TOPPLE: return near(0) && d < CLUB_R + 12 ? at(z.n, z.v) : near(FALL) && d < FALL_L + 10 ? (m?.[0] ?? 0) + Math.PI : null;
    case BAT: return t > -0.35 && t < d / STONE_V + 0.05 && d < 240 ? at(z.x, z.y) : null;
    case TREE: return (t > -0.4 && t < TREE_D && d > CROWN[0] - 10 && d < CROWN[1] + 12) || (t > BACK - 0.4 && t < BACK + TREE_D && d < TRUNK + 12) ? at(z.x, z.y) : null;
    case POUND: return near(0) && d < POUND_AT + POUND_R + 10 ? at(z.x, z.y) : null;
  }
  return null;
}

// ---------------- a step ----------------
export function stepWild(run: Run, z: Zone, dt: number) {
  const J = judge(run, z, dt), { p, fx, t, was, can, on, first, pass, strike, smite } = J, c = Math.cos(z.a), s = Math.sin(z.a);
  /** has a turning blade gone over the cube in this step? */
  const crossed = (a: number, b: number, r0: number, r1: number) => { const d = Math.hypot(p.x - z.x, p.y - z.y), pa = Math.atan2(p.y - z.y, p.x - z.x), g = Math.sign(a - b), o = angDiff(b, pa) * g, w = 5 / Math.max(20, d); return a !== b && d > r0 - 3 && d < r1 + 3 && o > -w && o < Math.abs(a - b) + w; };
  const home = () => Math.atan2(z.y - p.y, z.x - p.x);
  switch (z.k) {
    case WHIP: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('gw_vine', 0.8, z.n ? 1.1 : 0.85);
      if (on) { sfx.cue('lg_scythe', 0.8, z.n ? 1.3 : 1.1); sfx.cue('gw_thrust', 0.9, 0.8); run.shake(z.n ? 2.5 : 4.5, true); }
      if (!z.n) {
        if (!on) return;
        for (let i = 2; i < 8; i++) J.clods(z.x + c * z.v * (i / 7), z.y + s * z.v * (i / 7), 2, 0.8, [0x5a4a3a, 0x4a9a50]);
        if (can && J.lane(z.x, z.y, z.a, 6, z.v + 4, CRACK_W)) strike(z.dmg, home(), 2);
        return;
      }
      if (t < 0 || t > WHIP_D + dt) return;
      const a = whipAt(z), b = whipAt(z, was); fx.dust(z.x + Math.cos(a) * z.v * 0.92, z.y + Math.sin(a) * z.v * 0.92, 1); fx.spawn(PK.Spark, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, Math.cos(a) * 60, Math.sin(a) * 60, 0.3, 0x9aff7a, { s: 2 });
      if (m[0] || !can || !crossed(a, b, 0, z.v)) return;
      m[0] = 1; strike(z.dmg, home());
      return;
    }
    case BREW: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('gw_bubble', 1, 0.8);
      if (t < 0 && Math.random() < 0.5) fx.spawn(PK.Spark, z.x + c * 30 + Math.random() * 24 - 12, z.y + s * 26 - 14, 0, -40, 0.4, 0xd8a0ff, { s: 2 });
      if (on) { sfx.cue('gw_spill', 1, 0.8); sfx.cue('lg_heavy', 0.7, 0.8); run.shake(4, true); }
      if (t < 0 || t > z.d) return;
      const r = brewAt(z), a = z.a + (Math.random() - 0.5) * BREW_HALF * 2; fx.spawn(PK.Spark, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, Math.cos(a) * 60, Math.sin(a) * 60 - 40, 0.35, Math.random() < 0.5 ? 0xf0c8ff : 0xa050f0, { s: 2 });
      if (m[0] || !can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), pa = Math.atan2(p.y - z.y, p.x - z.x);
      if (Math.abs(d - r + 4) > BREW_W + z.v * dt) return;
      if (Math.abs(angDiff(z.a, pa)) > BREW_HALF) return;
      m[0] = 1; if (smite(z.dmg, pa + Math.PI)) { p.vx += Math.cos(pa) * 120; p.vy += Math.sin(pa) * 120; }
      return;
    }
    case CROWS: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('foe_goblin', 0.4, 1.6);
      if (pass(-0.3)) sfx.cue('gw_wind', 0.9, 1.4);
      const u = CROW_V * t, [x, y] = crowAt(z, u); if (Math.abs(u) < CROW_L && Math.random() < 0.4) fx.spawn(PK.Chunk, x, y, Math.random() * 40 - 20, 20, 0.6, 0x3a2a5a, { s: 2 });
      if (m[0] || !can || Math.abs(u) > CROW_L) return;
      const [qx, qy] = crowAt(z, u + 6), a = Math.atan2(qy - y, qx - x), [k, w] = J.seen(x, y, a);
      if (k > 12 || k < -44 || Math.abs(w) > CROW_W + 3) return;
      m[0] = 1; if (strike(z.dmg, a + Math.PI) === 'parry') { m[1] = t; m[2] = u; for (let i = 0; i < 10; i++) fx.spawn(PK.Chunk, p.x, p.y, Math.random() * 160 - 80, Math.random() * -120, 0.7, i & 1 ? 0x3a2a5a : 0x8a6ac0, { s: 3 }); }
      return;
    }
    case PINS: {
      const m = (z.mem ??= [0, z.n, z.v]);
      if (first) sfx.cue('lg_throw', 0.6, 1.3);
      if (run.boss) { m[1] = run.boss.x; m[2] = run.boss.y - 10; }
      if (on) {
        sfx.cue('lg_spear', 1, 0.8); sfx.cue('gw_blade', 0.7, 1.1); run.shake(2.5, true); J.clods(z.x, z.y, 6, 0.8, [0x5a4a3a, 0x4a9a50]);
        if (can && J.round(z.x, z.y, PIN_R)) strike(z.dmg, J.toward(z.n, z.v));
      }
      if (pass(PULL - 0.3)) sfx.cue('gw_vine', 0.6, 1.4);
      if (t < PULL || t > PULL + PULL_D + dt || m[0]) return;
      if (pass(PULL)) { sfx.cue('lg_slash', 0.8, 1.2); fx.dust(z.x, z.y, 4); }
      const f = clamp((t - PULL) / PULL_D, 0, 1), a = Math.atan2(m[2] - z.y, m[1] - z.x), L = Math.hypot(m[1] - z.x, m[2] - z.y), x = z.x + Math.cos(a) * L * f, y = z.y + Math.sin(a) * L * f, [k, w] = J.seen(x, y, a);
      if (!can || k < -L * (dt / PULL_D) - 8 || k > 12 || Math.abs(w) > PULL_W + 4) return;
      m[0] = t; if (strike(z.dmg * 0.8, a + Math.PI) === 'parry') { m[3] = x; m[4] = y; fx.shards(x, y, 8, 0xfff0d0, 0xffffff, 1); }
      return;
    }
    case SERPENT: {
      // bitten (or turned away), the ring it closes: where
      const m = (z.mem ??= [0, z.x + c * z.v, z.y + s * z.v]);
      if (first) sfx.cue('gw_rattle', 1, 1.2);
      if (on) {
        sfx.cue('gw_dash', 1, 0.8); run.shake(3, true); fx.dust(z.x + c * z.v, z.y + s * z.v, 5);
        if (can && J.lane(z.x, z.y, z.a, 6, z.v + 6, BITE_W) && strike(z.dmg, home(), 2.2) === 'parry') { m[0] = 1; sfx.cue('lg_bonk'); fx.shards(p.x + Math.cos(home()) * 16, p.y + Math.sin(home()) * 16, 9, 0x8affa0, 0xffffff, 1); }
      }
      if (m[0]) return;
      if (pass(COIL_FROM) && can) { const d = Math.hypot(p.x - z.x, p.y - z.y) || 1, L = Math.min(d, 210); m[1] = z.x + ((p.x - z.x) / d) * L; m[2] = z.y + ((p.y - z.y) / d) * L; sfx.cue('gw_rattle', 1, 0.8); }
      if (!pass(COIL_FROM + COIL)) return;
      sfx.cue('gw_vine', 1, 0.7); sfx.cue('lg_heavy', 0.7, 1); run.shake(5, true); fx.ring(m[1], m[2], COIL_R, 10, 0.18, 0xd8a8ff, 4);
      if (can && J.round(m[1], m[2], COIL_R)) smite(z.dmg, J.toward(m[1], m[2]));
      return;
    }
    case SACK: {
      const m = (z.mem ??= [-9]);
      if (first) sfx.cue('gw_rattle', 1, 0.8);
      if (on) { sfx.cue('lg_throw', 1, 0.75); run.shake(2, true); }
      if (t < 0 || t > z.d + dt) return;
      const f = clamp(t / z.d, 0, 1), [x, y] = sackAt(z, f);
      if (Math.floor(t / 0.24) !== Math.floor(was / 0.24)) sfx.cue('lg_slash', 0.5, 0.65 + f * 0.2);
      if (Math.random() < 0.5) fx.spawn(PK.Chunk, x, y, Math.random() * 60 - 30, -40, 0.6, 0xffcc50, { s: 2 });
      if (pass(z.d)) { sfx.cue('gw_pile', 1); sfx.cue('lg_heavy', 0.9, 0.9); run.shake(5, true); J.burst(x, y, 0xffcc50, 18); J.clods(x, y, 8, 1, [0xffcc50, 0xe89a30]); }
      if (!can || t - m[0] < 0.5 || Math.hypot(p.x - x, p.y - y) > SACK_R + 3) return;
      m[0] = t; if (strike(z.dmg, J.toward(x, y)) === 'parry') { sfx.cue('gw_gold', 0.9); J.burst(x, y, 0xffcc50, 10); }
      return;
    }
    case TOPPLE: {
      const m = (z.mem ??= [z.a]);
      if (first) sfx.cue('lg_throw', 1, 0.6);
      if (pass(-0.42)) sfx.cue('gw_wind', 0.9, 0.8);
      if (on) {
        sfx.cue('lg_crash', 1, 0.8); sfx.cue('lg_heavy', 1, 0.75); run.shake(7, true); run.hitstop(0.04); J.clods(z.x, z.y, 16, 1.2, [0x5a4a3a, 0x4a9a50]); fx.ring(z.x, z.y, 8, CLUB_R + 12, 0.24, 0xffe8b0, 4);
        if (can && J.round(z.x, z.y, CLUB_R)) strike(z.dmg, J.toward(z.n, z.v), 2);
      }
      if (t > 0 && t < FALL - FALL_AIM + dt && can) m[0] = Math.atan2(p.y + p.vy * 0.3 - z.y, p.x + p.vx * 0.3 - z.x);
      if (pass(FALL - FALL_AIM)) sfx.cue('lg_timber', 0.8, 0.9);
      if (!pass(FALL)) return;
      sfx.cue('lg_crash', 0.9, 1); run.shake(5, true); for (let i = 1; i < 5; i++) J.clods(z.x + Math.cos(m[0]) * i * 17, z.y + Math.sin(m[0]) * i * 17, 3, 0.9, [0x5a4a3a, 0x4a9a50]);
      if (can && J.lane(z.x, z.y, m[0], -8, FALL_L, FALL_W)) strike(z.dmg * 0.8, m[0] + Math.PI, 2);
      return;
    }
    case BAT: {
      const m = (z.mem ??= [-9, 0]);
      if (first) sfx.cue('gw_dig', 0.8, 0.8);
      if (on) { sfx.cue('lg_bonk', 1, 0.7); sfx.cue('lg_crash', 0.8, 1.2); run.shake(5, true); run.hitstop(0.03); fx.shards(z.x + c * 40, z.y + s * 40, 12, 0xb0b8c8, 0xffffff, 1.1); }
      if (t < 0 || !can || t - m[0] < 0.5) return;
      const r = 40 + STONE_V * t;
      for (let i = 0; i < z.n; i++) {
        const a = stoneA(z, i), [k, w] = J.seen(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, a);
        if (m[1] & (1 << i) || k > 8 || k < -STONE_V * dt - 8 || Math.abs(w) > STONE_R + 3) continue;
        m[0] = t; m[1] |= 1 << i; if (strike(z.dmg, a + Math.PI) === 'parry') { fx.shards(p.x, p.y, 10, 0xb0b8c8, 0xffffff, 1.2); m[2] = t; m[3] = p.x; m[4] = p.y; }
        return;
      }
      return;
    }
    case TREE: {
      const m = (z.mem ??= [0, 0]);
      if (first) { sfx.cue('gw_root', 1, 0.7); fx.dust(z.x, z.y + 10, 8); }
      if (t < -0.3 && Math.random() < 0.6) { run.shake(1, true); fx.dust(z.x + c * 20, z.y + 12, 1); }
      if (on || pass(BACK)) { sfx.cue('lg_timber', 1, on ? 0.9 : 1.1); sfx.cue('lg_scythe', 0.9, 0.65); run.shake(5, true); }
      const back = t > BACK - 0.3, T = back ? t - BACK : t;
      if (T < 0 || T > TREE_D + dt) return;
      const a = treeAt(z), b = treeAt(z, was), r = back ? TRUNK : CROWN[1];
      for (let i = 0; i < 2; i++) fx.spawn(PK.Chunk, z.x + Math.cos(a) * r * 0.85, z.y + Math.sin(a) * r * 0.85, Math.random() * 90 - 45, Math.random() * -60, 0.7, Math.random() < 0.5 ? 0x7ad468 : 0x3a9a52, { s: 3 });
      if (m[+back] || !can || !(back ? crossed(a, b, 0, TRUNK) : crossed(a, b, CROWN[0], CROWN[1]))) return;
      m[+back] = 1; strike(z.dmg * (back ? 0.85 : 1), home(), 1.9);
      return;
    }
    case CAPE: {
      if (first) { z.mem = [0]; sfx.cue('gw_wind', 0.8, 0.9); }
      if (!on) return;
      sfx.cue('lg_scythe', 1, 0.6); run.shake(3, true);
      // whoever it wraps is dragged in, under the club
      if (can && J.fan(z.x, z.y, z.a, CAPE_R, CAPE_HALF) && smite(z.dmg, home())) { const a = home(); p.vx += Math.cos(a) * 240; p.vy += Math.sin(a) * 240; }
      return;
    }
    case POUND: {
      if (first) z.mem = [0];
      if (!on) return;
      const x = z.x + c * POUND_AT, y = z.y + s * POUND_AT;
      sfx.cue('lg_chop', 1, 0.7); sfx.cue('lg_crash', 0.8, 0.85); run.shake(6, true); run.hitstop(0.04); J.clods(x, y, 14, 1.1, [0x5a4a3a, 0x4a9a50]); fx.ring(x, y, 8, POUND_R + 14, 0.24, 0xffe8b0, 4);
      if (can && (J.round(x, y, POUND_R) || J.lane(z.x, z.y, z.a, 0, POUND_AT, 20))) strike(z.dmg, home(), 2);
      return;
    }
    case HEX: {
      if (first) { z.mem = [0]; sfx.cue('gw_hex', 0.8); }
      if (!on) return;
      sfx.cue('gw_flame', 0.8);
      for (let i = 0; i < z.n; i++) { const [x, y] = hexAt(z, i); fx.light(x, y, 40, 0x7aff9a, 0.9, 0.25); fx.ring(x, y, 4, HEX_R + 8, 0.22, 0x7aff9a, 3); if (can && Math.hypot(x - p.x, y - p.y) < HEX_R + 2 && smite(z.dmg, J.toward(x, y))) break; }
      return;
    }
    case SPORE: {
      const m = (z.mem ??= [0.3]);
      m[0] -= dt;
      if (Math.random() < 0.5) { const a = Math.random() * TAU, q = Math.random() * SPORE_R; fx.spawn(PK.Spark, z.x + Math.cos(a) * q, z.y + Math.sin(a) * q * 0.86, 0, -12, 0.6, Math.random() < 0.4 ? 0xffffff : 0xf0b0ff, { s: 1 }); }
      if (can && t < z.d - 0.3 && m[0] <= 0 && Math.hypot(z.x - p.x, (z.y - p.y) / 0.86) < SPORE_R && blow(run, z.dmg, J.toward(z.x, z.y))) m[0] = 0.8;
      return;
    }
  }
}
