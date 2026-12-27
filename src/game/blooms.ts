// What the garden of stars asks of a player. The flower: a daisy whose last petal decides, buds that only falling stars
// burn away, the other half of a garden laid out in mirror, fruit to be cut while it is ripe, soil that blooms where it is
// trodden. The moon: the star that is missing from a figure, a world turned round, stars that stand still while they are
// walked towards, room to be kept inside a halo, a star that cannot be seen. The lesser foes' own (a drop that splits, a
// creeper, two stars on a thread, a gnomon's shadow, a hedge on the march) are here as well. Like the dangers in zones.ts
// they have no body, and every screen judges its own cube against them. bloomsArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, ROSE, SKY, at, pillar, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const DAISY = 75, LURE = 76, MIRROR = 77, RIPE = 78, BLOOM = 79, FIGURE = 80, INVERT = 81, GAZE = 82, ROOM = 83, SEEK = 84, DEW = 85, CREEP = 86, BOLAS = 87, SWEEP = 88, HEDGE = 89;
const Q = Math.PI / 2;
export const bloomsFor = (z: Zone) => z.d + (z.k === DAISY || z.k === MIRROR || z.k === FIGURE || z.k === SEEK ? 0.4 : z.k === CREEP ? 0.3 : z.k >= DEW ? 0.25 : 0.35);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
type P2 = [number, number];

// ---------------- the flower ----------------
/** the daisy: how far its heart reaches, how many petals round r has, when petal i falls (the last leaves a moment to run) */
export const RIM = 66;
export const petals = (z: Zone, r: number) => 5 + Math.floor(at(z, r * 3 + 1) * 5);
export const petalAt = (z: Zone, r: number, i: number) => 0.45 + ((i + 1) * (z.v - 1.05)) / petals(z, r);
/** what petal i of round r says: 1 inside, 0 outside */
export const says = (z: Zone, r: number, i: number) => (Math.floor(at(z, r * 3 + 2) * 2) + i) & 1;

/** the buds, and the stars that fall on whoever stands still */
export const FALL = 0.78, BLAST = 21, BUD = 9;
export const budAt = (z: Zone, i: number): P2 => {
  const a = at(z, 1) * TAU + (i * TAU) / z.n + (at(z, 5 + i) - 0.5) * 0.35, R = 66 + at(z, 15 + i) * 16;
  return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
};
export const drops = (z: Zone) => Math.floor((z.d - 0.45 - FALL) / z.v) + 1;

/** the garden in two halves: which way the path between them runs, the flower, and the place that answers it */
export const TWIN_R = 20;
export const pathWay = (z: Zone, r: number) => (Math.floor(at(z, 30 + r) * (z.a > 0 ? 8 : 4)) * Math.PI) / (z.a > 0 ? 8 : 4);
export function twins(z: Zone, r: number): [number, number, number, number] {
  const a = pathWay(z, r), u = (at(z, r * 5 + 1) - 0.5) * 112, w = (Math.abs(u) > 34 ? 34 : 48) + at(z, r * 5 + 2) * 16, s = at(z, r * 5 + 3) < 0.5 ? 1 : -1, c = Math.cos(a), n = Math.sin(a), f = 0.6 + 0.4 * Math.abs(c);
  const X = (q: number) => Math.round(z.x + (c * u - n * w * s * q) * f), Y = (q: number) => Math.round(z.y + (n * u + c * w * s * q) * f);
  return [X(1), Y(1), X(-1), Y(-1)];
}
export const turns = (z: Zone) => Math.round((z.d - 0.05) / z.v);

/** fruit: where it hangs, when it turns gold, how long it stays so */
export const RIPE_T = 0.95, PICK = 50;
export const fruitAt = (z: Zone, i: number): P2 => {
  // (the next one always hangs across from the last)
  const o = ((i * 2) % z.n) + (z.n % 2 === 0 && i * 2 >= z.n ? 1 : 0), a = at(z, 1) * TAU + (o * TAU) / z.n + (at(z, 5 + i) - 0.5) * 0.3, R = 72 + at(z, 15 + i) * 12;
  return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
};
export const ripeAt = (z: Zone, i: number) => 1.3 + i * z.v;
/** 0 green .. 1 about to turn, 2 ripe, 3 gone off */
export const ripeness = (z: Zone, i: number, t = z.t - z.w) => { const f = t - ripeAt(z, i); return f < 0 ? clamp(1 + f / 1.3, 0, 1) * 0.99 : f < RIPE_T ? 2 : 3; };

/** beds: seven by five, without the middle where the flower itself stands */
export const PLOT = 27, PC = 7, PR = 5;
export const plotAt = (z: Zone, i: number): P2 => [z.x + ((i % PC) - 3) * PLOT, z.y + (Math.floor(i / PC) - 2) * PLOT];
export const isBed = (i: number) => Math.abs((i % PC) - 3) > 1 || Math.abs(Math.floor(i / PC) - 2) > 1;

// ---------------- the moon ----------------
/** a figure of stars: where star i of round r stands, and which of them is missing */
export const FIG_R = 19;
export const figure = (z: Zone, r: number): P2[] => {
  const n = z.n, a0 = at(z, r * 20 + 1) * TAU;
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + ((i + (at(z, r * 20 + 2 + i) - 0.5) * 0.85) * TAU) / n, R = 60 + at(z, r * 20 + 10 + i) * 24;
    return [Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R * 0.8)] as P2;
  });
};
export const missingOne = (z: Zone, r: number) => Math.floor(at(z, r * 20 + 19) * z.n);

export const TUMBLE = 20, TUMBLE_LEAD = 1;

/** stars that creep up: how wide the look is that holds them */
export const CONE = 1.15;

/** the drifting stars, and how far the halo reaches at beat i */
export const driftAt = (z: Zone, i: number, t = z.t - z.w): P2 => {
  const fold = (v: number, L: number) => { const q = ((v % (4 * L)) + 4 * L) % (4 * L); return q < 2 * L ? q - L : 3 * L - q; }, a = at(z, i * 5 + 1) * TAU, v = 17 + at(z, i * 5 + 2) * 15;
  return [z.x + fold(at(z, i * 5 + 3) * 420 + Math.cos(a) * v * t, 104), z.y + fold(at(z, i * 5 + 4) * 300 + Math.sin(a) * v * t, 74)];
};
export const beats = (z: Zone) => Math.round((z.d - 0.1) / z.v);
export const haloAt = (z: Zone, i: number) => 24 + (i * 16) / Math.max(1, beats(z) - 1);

/** the star nobody sees */
export const FOUND = 16;
export const hidden = (z: Zone, r: number): P2 => {
  const a = at(z, 50) * TAU + r * (1.9 + at(z, 51) * 1.4), R = 58 + at(z, 52 + r) * 30;
  return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
};
export const warmer = (d: number) => clamp(1 - (d - FOUND) / 125, 0, 1);

// ---------------- the lesser foes' ----------------
/** the two stars on their thread: x, y of either */
export const SPAN = 17;
export const bolasAt = (z: Zone, t = z.t - z.w): [number, number, number, number] => {
  const f = Math.max(0, t) * z.v, x = z.x + Math.cos(z.a) * f, y = z.y + Math.sin(z.a) * f, w = z.t * 6.5, s = SPAN * clamp(z.t / z.w, 0.2, 1);
  return [x + Math.cos(w) * s, y + Math.sin(w) * s, x - Math.cos(w) * s, y - Math.sin(w) * s];
};
/** a bead of the drop rolls out, slows and sinks into the ground: how far it is (v: all the way), how big still */
export const beadAt = (z: Zone, t = z.t - z.w) => { const q = 1 - clamp(t / z.d, 0, 1); return z.v * (1 - q * q); };
export const beadK = (z: Zone, t = z.t - z.w) => clamp((z.d - t) / (z.d * 0.4), 0, 1);
/** how far ahead the way of the two stars is marked; they fly on out of sight */
export const BOLAS_SEEN = 175;
export const REACH = 82;
export const shadowAt = (z: Zone, t = z.t - z.w) => z.a + (z.n < 0 ? -1 : 1) * 1.9 * (clamp(t / z.d, 0, 1) - 0.5);
export const hedgeAt = (z: Zone, t = z.t - z.w): P2 => [z.x + Math.cos(z.a) * z.v * Math.max(0, t), z.y + Math.sin(z.a) * z.v * Math.max(0, t)];
const toLine = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, f = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(ax + dx * f - x, ay + dy * f - y);
};

/** which way a blade should face for the sake of this, or null */
export function bloomFacing(z: Zone, x: number, y: number): number | null {
  if (z.t < z.w || !z.mem) return null;
  if (z.k === RIPE) {
    for (let i = 0; i < z.n; i++) {
      if (z.mem[2 + i] || ripeness(z, i) !== 2) continue;
      const [u, v] = fruitAt(z, i);
      if (Math.hypot(u - x, v - y) < 84) return Math.atan2(v - y, u - x);
    }
    return null;
  }
  if (z.k !== BOLAS) return null;
  const [ax, ay, bx, by] = bolasAt(z), cx = (ax + bx) / 2, cy = (ay + by) / 2;
  return Math.hypot(cx - x, cy - y) < 72 ? Math.atan2(cy - y, cx - x) : null;
}

// ---------------- a step ----------------
export function stepBloom(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  /** (each hit of one game weighs less than the last: see graces.ts) */
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  /** petals fly */
  const scatter = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Star, x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  switch (z.k) {
    case DAISY: {
      if (first) { z.mem = [0]; sfx.cue('gd_open'); }
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= turns(z)) return;
      const n = petals(z, r);
      for (let i = 0; i < n; i++) if (pass(r * z.v + petalAt(z, r, i))) {
        const a = (i * TAU) / n - Q, inn = says(z, r, i), last = i === n - 1;
        sfx.cue('gd_petal', last ? 1 : 0.85, inn ? 1.15 : 0.9);
        fx.pop(p.x, p.y - 24, inn ? '안' : '밖', last ? '#ffffff' : inn ? '#ffe08a' : '#a8c8ff', last ? 1.9 : 1.25, true);
        for (let q = 0; q < 5; q++) fx.spawn(PK.Star, z.x + Math.cos(a) * (RIM + 8 + q * 3), z.y + Math.sin(a) * (RIM + 8 + q * 3), Math.cos(a) * 30, 20 + q * 8, 0.55, 0xffffff, { s: 1 });
      }
      if (!pass((r + 1) * z.v - 0.08)) return;
      const inn = !!says(z, r, n - 1), d = Math.hypot(p.x - z.x, p.y - z.y);
      sfx.cue('gd_burst');
      run.shake(6, true);
      run.flash(0.25, 0xffe8c0);
      if (inn) for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; pillar(run, z.x + Math.cos(a) * 112, z.y + Math.sin(a) * 96, ROSE); }
      else for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; pillar(run, z.x + Math.cos(a) * 44, z.y + Math.sin(a) * 44, ROSE); }
      if (!can || !near(z, p.x, p.y)) return;
      if (inn ? d < RIM + 4 : d > RIM - 4) { say(z.mem![0]++ ? '좋습니다!' : '꽃잎 점이 맞았습니다!'); reward(run, 4.5); }
      else smite(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return;
    }
    case LURE: {
      // for each bud whether it is burnt, then where each star falls
      const N = drops(z), m = (z.mem ??= [0, ...Array(z.n).fill(0), ...Array(N * 2).fill(NaN)]), o = 1 + z.n;
      if (first) sfx.cue('gd_sprout');
      if (t < 0) return;
      for (let i = 0; i < N; i++) {
        const T = 0.45 + i * z.v;
        if (pass(T)) { m[o + i * 2] = p.x; m[o + 1 + i * 2] = p.y; sfx.cue('gd_streak', 0.9, 1 + (i % 3) * 0.05); }
        if (!pass(T + FALL)) continue;
        const x = m[o + i * 2], y = m[o + 1 + i * 2];
        fx.tracer(x + 60, y - 170, x, y, GOLD, 6, 0.16);
        fx.tracer(x + 60, y - 170, x, y, 0xffffff, 3, 0.12);
        fx.ring(x, y, 5, BLAST + 6, 0.26, GOLD, 3);
        fx.shards(x, y, 7, GOLD, 0xffffff, 1.1);
        run.shake(4, true);
        sfx.cue('gd_impact');
        if (can && Math.hypot(p.x - x, p.y - y) < BLAST + 3) smite(z.dmg * 0.8, Math.atan2(y - p.y, x - p.x));
        for (let b = 0; b < z.n; b++) {
          const [u, v] = budAt(z, b);
          if (m[1 + b] || Math.hypot(u - x, v - y) > BLAST + BUD) continue;
          m[1 + b] = 1;
          m[0]++;
          scatter(u, v, 0xff8a4a, 10);
          sfx.cue('gd_burn');
          fx.pop(u, v - 14, `${m[0]}/${z.n}`, '#ffd8a0', 1.2, true);
        }
        if (m[0] >= z.n) { if (can) { say('봉오리를 모두 태웠습니다!'); reward(run, 8); } return over(z); }
      }
      if (!pass(z.d - 0.02)) return;
      for (let b = 0; b < z.n; b++) if (!m[1 + b]) { const [u, v] = budAt(z, b); pillar(run, u, v, RED, true); scatter(u, v, ROSE, 12); }
      sfx.cue('gd_burst');
      run.shake(8, true);
      run.flash(0.25, ROSE);
      if (can && near(z, p.x, p.y)) smite(z.dmg * (0.6 + 0.4 * (1 - m[0] / z.n)), p.sword.aim);
      return;
    }
    case MIRROR: {
      if (first) { z.mem = [0]; sfx.cue('gd_path'); }
      for (let r = 0; r < turns(z); r++) {
        if (pass(r * z.v + 0.02)) { const [x, y] = twins(z, r); scatter(x, y, ROSE, 6); sfx.cue('gd_flower', 0.9, 1 + r * 0.06); }
        if (!pass((r + 1) * z.v - 0.06)) continue;
        const [x, y, u, v] = twins(z, r);
        sfx.cue('gd_burst');
        run.shake(6, true);
        run.flash(0.25, 0xffd8f0);
        scatter(x, y, ROSE, 10);
        scatter(u, v, GREEN, 10);
        for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9 + r, R = 52 + (i % 3) * 30; if (Math.hypot(z.x + Math.cos(a) * R - u, z.y + Math.sin(a) * R - v) > 30) pillar(run, z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * 0.8, ROSE); }
        if (!can || !near(z, p.x, p.y)) continue;
        if (Math.hypot(p.x - u, p.y - v) < TWIN_R + 3) { say(z.mem![0]++ ? '좋습니다!' : '정원의 짝을 맞췄습니다!'); reward(run, 4.5); }
        else smite(z.dmg, Math.atan2(v - p.y, u - p.x));
      }
      return;
    }
    case RIPE: {
      // well cut so far, the blade's last cut, then for each fruit whether it is spent
      const m = (z.mem ??= [0, p.sword.combo, ...Array(z.n).fill(0)]);
      if (first) sfx.cue('gd_sprout');
      if (t < 0 || !can) return;
      const a = cut(p, m, 1);
      const gone = (i: number, x: number, y: number) => {
        m[2 + i] = 1;
        scatter(x, y, 0xb0304a, 12);
        fx.ring(x, y, 6, 60, 0.3, RED, 4);
        fx.tracer(x, y, p.x, p.y, RED, 3, 0.16);
        sfx.cue('gd_rot');
        run.shake(6, true);
        if (near(z, p.x, p.y)) smite(z.dmg, Math.atan2(y - p.y, x - p.x));
      };
      for (let i = 0; i < z.n; i++) {
        if (m[2 + i]) continue;
        const [x, y] = fruitAt(z, i), k = ripeness(z, i), d = Math.hypot(x - p.x, y - p.y);
        if (pass(ripeAt(z, i))) { sfx.cue('gd_ripe', 1, 1 + (i % 4) * 0.06); fx.ring(x, y, 4, 30, 0.3, GOLD, 3); fx.light(x, y, 60, GOLD, 0.9, 0.3); }
        if (k === 3) { gone(i, x, y); continue; }
        if (a === null || d > PICK || (d > 18 && Math.abs(angDiff(a, Math.atan2(y - p.y, x - p.x))) > (k === 2 ? 1.25 : 0.8))) continue;
        if (k !== 2) { fx.pop(x, y - 16, '아직 덜 익었습니다', '#ff9aa4', 1.2, true); gone(i, x, y); continue; }
        m[2 + i] = 2;
        m[0]++;
        scatter(x, y, GOLD, 12);
        run.hitstop(0.06, true);
        sfx.cue('gd_pick', 1, 0.95 + m[0] * 0.06);
        reward(run, 2.6);
        if (m[0] === z.n) say('모두 거두었습니다!');
      }
      return;
    }
    case BLOOM: {
      // in bloom so far, the bed it stands in, then every bed
      const m = (z.mem ??= [0, -1, ...Array(PC * PR).fill(0)]);
      if (first) sfx.cue('gd_soil');
      if (t < 0 || t > z.d || !can) return;
      const c = Math.round((p.x - z.x) / PLOT) + 3, r = Math.round((p.y - z.y) / PLOT) + 2, i = c < 0 || c >= PC || r < 0 || r >= PR ? -1 : r * PC + c;
      if (i !== m[1]) {
        m[1] = i;
        if (i >= 0 && isBed(i)) {
          const [x, y] = plotAt(z, i);
          m[2 + i] = 1 - m[2 + i];
          m[0] += m[2 + i] ? 1 : -1;
          if (m[2 + i]) { sfx.cue('gd_bloom', 0.9, 0.85 + Math.min(1, m[0] / z.n) * 0.5); fx.light(x, y, 26, ROSE, 0.7, 0.2); }
          else { sfx.cue('gd_wither', 0.9); fx.dust(x, y, 5); fx.pop(x, y - 10, '시들었습니다', '#a8a0c8', 1, true); }
          if (m[0] >= z.n) {
            for (let q = 0; q < PC * PR; q++) if (m[2 + q]) { const [u, v] = plotAt(z, q); fx.spawn(PK.Star, u, v, 0, -50, 0.6, q & 1 ? ROSE : 0xffffff, { s: 2 }); }
            sfx.cue('gd_full');
            say('꽃밭이 활짝 피었습니다!');
            reward(run, 9);
            return over(z);
          }
        }
      }
      if (!pass(z.d - 0.02) || !near(z, p.x, p.y)) return;
      for (let q = 0; q < PC * PR; q++) if (isBed(q) && !m[2 + q] && q % 3 === 0) { const [u, v] = plotAt(z, q); pillar(run, u, v, RED); }
      sfx.cue('gd_burst');
      run.shake(8, true);
      smite(z.dmg, p.sword.aim);
      return;
    }
    case FIGURE: {
      if (first) { z.mem = [0]; sfx.cue('gd_night'); }
      for (let r = 0; r < turns(z); r++) {
        if (pass(r * z.v + 0.02)) sfx.cue('gd_figure', 0.9, 1 + r * 0.06);
        if (!pass((r + 1) * z.v - 0.06)) continue;
        const f = figure(z, r), q = missingOne(z, r), [u, v] = [z.x + f[q][0], z.y + f[q][1]];
        sfx.cue('gd_burst');
        run.shake(6, true);
        run.flash(0.25, 0xc8d8ff);
        f.forEach(([x, y], i) => { const [a, b] = f[(i + 1) % f.length]; if (i < f.length - 1) fx.tracer(z.x + x, z.y + y, z.x + a, z.y + b, i === q || i + 1 === q ? GREEN : SKY, 3, 0.25); scatter(z.x + x, z.y + y, i === q ? GREEN : SKY, 5); });
        if (!can || !near(z, p.x, p.y)) continue;
        if (Math.hypot(p.x - u, p.y - v) < FIG_R + 3) { say(z.mem![0]++ ? '좋습니다!' : '별자리가 이어졌습니다!'); reward(run, 4.5); }
        else smite(z.dmg, Math.atan2(v - p.y, u - p.x));
      }
      return;
    }
    case INVERT: {
      // caught in it or not, hits taken, then where each star comes down (two of them)
      const n = z.n, m = (z.mem ??= [0, 0, ...Array(n * 4).fill(NaN)]);
      if (first) sfx.cue('gd_flip');
      if (on) { m[0] = +near(z, p.x, p.y); if (m[0]) { fx.ring(p.x, p.y, 60, 8, 0.35, SKY, 3); run.flash(0.2, SKY); } }
      if (t < 0 || t > z.d || !can || !m[0]) return;
      // every step it took goes the other way
      p.x -= p.vx * dt * 2;
      p.y -= p.vy * dt * 2;
      for (let i = 0; i < n; i++) {
        const T = 0.5 + i * z.v;
        if (pass(T)) {
          // where it is, and beside the way it is going
          const b = at(z, i) * TAU;
          m[2 + i * 4] = p.x; m[3 + i * 4] = p.y;
          m[4 + i * 4] = p.x + Math.cos(b) * 46; m[5 + i * 4] = p.y + Math.sin(b) * 40;
          sfx.cue('gd_streak', 0.8, 1.1);
        }
        if (!pass(T + TUMBLE_LEAD)) continue;
        sfx.cue('gd_impact');
        run.shake(4, true);
        let hurt = false;
        for (const o of [0, 2]) { const x = m[2 + i * 4 + o], y = m[3 + i * 4 + o]; pillar(run, x, y, SKY); if (Math.hypot(p.x - x, p.y - y) < TUMBLE + 2) hurt = true; }
        if (hurt) { m[1]++; smite(z.dmg * 0.85, p.sword.aim); }
      }
      if (pass(z.d - 0.02)) { sfx.cue('gd_flip', 0.8, 1.3); fx.ring(p.x, p.y, 8, 50, 0.3, SKY, 3); if (!m[1]) { say('뒤집힌 하늘을 견뎠습니다!'); reward(run, 8); } }
      return;
    }
    case GAZE: {
      // hits taken, then for each star x, y, how long it is still stunned, whether it is held
      const m = (z.mem ??= [0, ...Array(z.n * 4).fill(0)]);
      if (first) {
        sfx.cue('gd_night');
        const a0 = Math.atan2(p.y - z.y, p.x - z.x);
        for (let i = 0; i < z.n; i++) { const a = a0 + (i * TAU) / z.n + 0.5; m[1 + i * 4] = p.x + Math.cos(a) * 118; m[2 + i * 4] = p.y + Math.sin(a) * 96; m[3 + i * 4] = i * 0.35; }
      }
      if (t < 0 || t > z.d || !can || !near(z, p.x, p.y)) return;
      for (let i = 0; i < z.n; i++) {
        const o = 1 + i * 4, dx = p.x - m[o], dy = p.y - m[o + 1], d = Math.hypot(dx, dy) || 1, held = Math.abs(angDiff(p.moveAng, Math.atan2(-dy, -dx))) < CONE;
        if (held && !m[o + 3]) sfx.cue('gd_held', 0.6, 1 + i * 0.07);
        m[o + 3] = +held;
        m[o + 2] -= dt;
        if (held || m[o + 2] > 0) continue;
        let vx = dx / d, vy = dy / d;
        // they keep a little apart from each other
        for (let j = 0; j < z.n; j++) if (j !== i) { const u = m[o] - m[1 + j * 4], v = m[o + 1] - m[2 + j * 4], q = Math.hypot(u, v) || 1; if (q < 34) { vx += (u / q) * 0.7; vy += (v / q) * 0.7; } }
        m[o] += vx * z.v * dt;
        m[o + 1] += vy * z.v * dt;
        if (Math.random() < 0.3) fx.spawn(PK.Spark, m[o], m[o + 1], 0, 0, 0.3, SKY, { s: 1 });
        if (d > 13 || p.inv > 0) continue;
        m[0]++;
        fx.shards(m[o], m[o + 1], 8, SKY, 0xffffff, 1.2);
        sfx.cue('gd_impact');
        smite(z.dmg * 0.9, Math.atan2(-dy, -dx));
        m[o] -= (dx / d) * 92;
        m[o + 1] -= (dy / d) * 92;
        m[o + 2] = 0.7;
      }
      if (pass(z.d - 0.02)) { for (let i = 0; i < z.n; i++) scatter(m[1 + i * 4], m[2 + i * 4], SKY, 6); if (!m[0]) { say('별을 모두 잠재웠습니다!'); reward(run, 8.5); } }
      return;
    }
    case ROOM: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('gd_halo');
      for (let i = 0; i < beats(z); i++) {
        if (!pass((i + 1) * z.v)) continue;
        const R = haloAt(z, i);
        let n = 0;
        for (let j = 0; j < z.n; j++) {
          const [x, y] = driftAt(z, j);
          if (Math.hypot(x - p.x, y - p.y) > R) continue;
          n++;
          fx.tracer(x, y, p.x, p.y, RED, 3, 0.18);
          scatter(x, y, RED, 5);
        }
        sfx.cue(n ? 'gd_rot' : 'gd_pulse', 0.9, 1 + i * 0.06);
        fx.ring(p.x, p.y, R, n ? 6 : R + 16, 0.3, n ? RED : GREEN, 3);
        if (!can || !near(z, p.x, p.y)) continue;
        if (n) { m[0]++; run.shake(5, true); smite(z.dmg * 0.9, p.sword.aim); }
      }
      if (pass(z.d - 0.02) && can && !m[0] && near(z, p.x, p.y)) { say('달무리를 지켰습니다!'); reward(run, 8); }
      return;
    }
    case SEEK: {
      // found so far, the round last found, when it last chimed, how far it was then
      const m = (z.mem ??= [0, -1, 0, 0]);
      if (first) sfx.cue('gd_night');
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= turns(z)) return;
      const [x, y] = hidden(z, r), d = Math.hypot(p.x - x, p.y - y), live = can && near(z, p.x, p.y);
      if (live && m[1] !== r) {
        const w = warmer(d);
        if (t - m[2] > 0.42 - w * 0.32 || t < m[2]) { m[2] = t; sfx.cue('gd_sonar', 0.5 + w * 0.5, 0.7 + w * 0.9); }
        if (d < FOUND) {
          m[1] = r;
          m[0]++;
          scatter(x, y, GOLD, 14);
          fx.ring(x, y, 4, 44, 0.35, GOLD, 4);
          sfx.cue('gd_found');
          say('찾았습니다!');
          reward(run, 5);
        }
      }
      if (!pass((r + 1) * z.v - 0.08) || m[1] === r) return;
      sfx.cue('gd_burst');
      run.shake(7, true);
      run.flash(0.3, 0xc8d8ff);
      pillar(run, x, y, GOLD, true);
      if (live) smite(z.dmg, Math.atan2(y - p.y, x - p.x));
      return;
    }
    // ---- the lesser foes' ----
    case DEW: {
      // one flag for the drop itself, then one for each bead
      const m = (z.mem ??= [0, 0, 0, 0, 0]);
      if (first) sfx.cue('gd_drip', 0.8);
      if (on) {
        sfx.cue('gd_splash', 0.8);
        fx.ring(z.x, z.y, 3, 18, 0.22, z.c, 2);
        if (can && Math.hypot(p.x - z.x, p.y - z.y) < 15) { m[0] = 1; if (run.hazard(z.dmg, Math.atan2(z.y - p.y, z.x - p.x)) === 'hit') m.fill(1); }
      }
      if (t < 0 || t > z.d || !can) return;
      for (let i = 0; i < 4; i++) {
        if (m[1 + i]) continue;
        const a = Q / 2 + i * Q, x = z.x + Math.cos(a) * beadAt(z), y = z.y + Math.sin(a) * beadAt(z);
        if (beadK(z) < 0.5 || Math.hypot(p.x - x, p.y - y) > 9) continue;
        const got = run.hazard(z.dmg * 0.8, Math.atan2(y - p.y, x - p.x));
        if (got === 'dash') continue;
        m[1 + i] = 1;
        if (got === 'hit') m.fill(1);
      }
      return;
    }
    case CREEP: {
      // done or not, where it is heading, then every point it has grown through
      const m = (z.mem ??= [0, z.a, z.x, z.y]);
      if (first) sfx.cue('gd_creep', 0.8);
      if (z.t < z.w - 0.3) {
        const n = m.length, x = m[n - 2], y = m[n - 1], step = z.v * dt;
        m[1] += clamp(angDiff(m[1], Math.atan2(p.y - y, p.x - x)), -2.4 * dt, 2.4 * dt);
        // (its tip runs on in the last two numbers; a new point is set every nine paces)
        const ax = n > 4 ? m[n - 4] : z.x, ay = n > 4 ? m[n - 3] : z.y, u = x + Math.cos(m[1]) * step, v = y + Math.sin(m[1]) * step;
        if (Math.hypot(x - ax, y - ay) > 9 || n === 4) m.push(u, v);
        else { m[n - 2] = u; m[n - 1] = v; }
      }
      if (!on) return;
      sfx.cue('gd_thorn', 0.8);
      let near2 = 1e9, bx = 0, by = 0;
      for (let i = 2; i + 3 < m.length; i += 2) {
        const d = toLine(p.x, p.y, m[i], m[i + 1], m[i + 2], m[i + 3]);
        if (d < near2) { near2 = d; bx = m[i]; by = m[i + 1]; }
      }
      if (can && near2 < 12) run.hazard(z.dmg, Math.atan2(by - p.y, bx - p.x));
      return;
    }
    case BOLAS: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('gd_whirl', 0.7);
      if (on) sfx.cue('gd_throw', 0.8);
      if (t < 0 || t > z.d || m[0] || !can) return;
      const [ax, ay, bx, by] = bolasAt(z);
      if (Math.random() < 0.7) fx.spawn(PK.Spark, Math.random() < 0.5 ? ax : bx, Math.random() < 0.5 ? ay : by, 0, 0, 0.2, z.c, { s: 1 });
      if (toLine(p.x, p.y, ax, ay, bx, by) > 8.5) return;
      const x = (ax + bx) / 2, y = (ay + by) / 2;
      if (run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x)) === 'dash') return;
      m[0] = 1;
      fx.sparks(ax, ay, 0, 3, 5, 110, z.c, 0xffffff, 0.25);
      fx.sparks(bx, by, 0, 3, 5, 110, z.c, 0xffffff, 0.25);
      return over(z);
    }
    case SWEEP: {
      const m = (z.mem ??= [0]);
      if (on) sfx.cue('gd_sweep', 0.8);
      if (t < 0 || t > z.d + dt || m[0] || !can) return;
      const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), A = shadowAt(z, Math.max(0, was)), B = shadowAt(z, t), mid = (A + B) / 2;
      if (d > REACH + 5 || d < 5 || Math.abs(angDiff(mid, a)) > Math.abs(B - A) / 2 + 7 / d) return;
      m[0] = 1;
      run.hazard(z.dmg, a + Math.PI);
      return;
    }
    case HEDGE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('gd_creep', 0.6, 0.8);
      if (on) sfx.cue('gd_hedge', 0.9);
      if (t < 0 || t > z.d || m[0]) return;
      const [x, y] = hedgeAt(z), c = Math.cos(z.a), s = Math.sin(z.a);
      if (Math.random() < 0.5) fx.dust(x - s * (Math.random() - 0.5) * z.n * 2, y + c * (Math.random() - 0.5) * z.n * 2, 1);
      if (!can || Math.abs((p.x - x) * c + (p.y - y) * s) > 11 || Math.abs((p.y - y) * c - (p.x - x) * s) > z.n + 4) return;
      const got = run.hazard(z.dmg, z.a + Math.PI);
      if (got === 'dash') return;
      m[0] = 1;
      if (got === 'parry') { fx.shards(x, y, 10, 0x4ac89a, 0xffffff, 1.2); over(z); }
    }
  }
}
