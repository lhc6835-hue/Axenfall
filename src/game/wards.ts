// World Apocalypse, stage 3: the quarantine ward. What its patients and its keepers do, their warnings on the floor, what each
// screen shows and plays for them, and when the blows of the surgeon and of the last experiment fall (surgery.ts holds those).
// wardsArt.ts draws the lesser ones, wardsBoss.ts the great ones.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, go, idle, stalk, string, type P2 } from './blows';
import { standBack } from './heavens';
import { CAGE, CLEAVE, DRAG_T, DRUM, FALL_T, GULP, HALVES, HAMMER, KNIFE, LANCE, RAKE, SHUT_T, SPIKES, STAB, STING, YANK } from './surgery';
import type { Run } from './run';

type Foe = 'sleeve' | 'sprayer' | 'lancet' | 'glower' | 'hound' | 'ridger';
const FOES: EType[] = ['sleeve', 'sprayer', 'lancet', 'glower', 'hound', 'ridger'];
export const isWards = (t: EType) => FOES.includes(t);
export const WARDS: Record<Foe, number> = { sleeve: 0xffd8a0, sprayer: 0xffd040, lancet: 0x5af0d8, glower: 0x7aff9a, hound: 0xff8a6a, ridger: 0xc8a0ff };
const REST: Record<Foe, [number, number]> = { sleeve: [2, 3], sprayer: [2.6, 3.6], lancet: [2.8, 3.9], glower: [3.6, 5], hound: [3.2, 4.4], ridger: [3, 4.1] };
const KEEP: Record<Foe, number> = { sleeve: 38, sprayer: 62, lancet: 74, glower: 124, hound: 84, ridger: 58 };
export const wardsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** both sleeves cross in front, then all the way round */
export const LASHES = [0.08, 0.66], LASH_R = 56, LASH_A = 0.78, WHIRL_R = 46, LASH_END = 0.95;
/** the hose goes from one side to the other */
export const SPRAY_T = 0.62, SPRAY_R = 88, SPRAY_A = 0.8;
export const sprayAt = (e: Enemy, t: number) => e.atk + (e.id & 1 ? 1 : -1) * lerp(-SPRAY_A, SPRAY_A, clamp(t / SPRAY_T, 0, 1));
/** three darts, each aimed afresh */
export const DARTS = [0, 0.46, 0.92], DART_T = 0.13, DART_L = 52, DART_END = 1.2;
/** the light goes right through */
export const RAY_L = 230, RAY_W = 6, RAY_T = 0.06, RAY_END = 0.42;
/** a leap to one side, a leap to the other, and the bite */
export const LEAPT = 0.27, LEAP_GAP = 0.1, PAW_R = 21;
/** ridges of bone that come up one after another */
export const RIDGE = [0.05, 0.15, 0.25, 0.35, 0.45], RIDGE_D = 25, RIDGE_R = 15, RIDGE_END = 0.8;

export function wardsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.75 : 0, s = t === 'hound' ? (d < 130 ? (e.id & 1 ? 1 : -1) : 0.3) : Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'sleeve' ? 0.9 : 0.45);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup'; e.t = e.sub = 0; e.struck = false; e.atk = toP;
      break;
    }
    case 'windup':
      if (e.t < wardsWind(e) * 0.68) { e.atk = toP; e.face = toP; }
      if (e.t < wardsWind(e)) break;
      e.state = 'strike'; e.t = e.sub = 0; e.struck = false; e.homeX = e.x; e.homeY = e.y;
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'sleeve') {
        if (i === 1 && e.t < LASHES[1] - 0.2 && d > 20) { e.x += Math.cos(toP) * 52 * dt; e.y += Math.sin(toP) * 52 * dt; }
        if (i < LASHES.length && e.t >= LASHES[i]) { e.sub = i + 1; if (i ? d < WHIRL_R + 3 : d < LASH_R + 4 && Math.abs(angDiff(e.atk, toP)) < LASH_A + 0.1) strike(i ? 0.85 : 1); }
        if (e.state === 'strike' && e.t > LASH_END) e.toRecover(0.85);
      } else if (t === 'sprayer') {
        const a = sprayAt(e, e.t), b = sprayAt(e, Math.max(0, e.t - dt)), g = Math.sign(a - b) || 1, o = angDiff(b, toP) * g;
        if (!e.struck && d < SPRAY_R + 3 && e.t <= SPRAY_T && o > -0.12 && o < Math.abs(a - b) + 0.12) { e.struck = true; strike(); }
        if (e.state === 'strike' && e.t > SPRAY_T + 0.1) e.toRecover(0.8);
      } else if (t === 'lancet') {
        const f = i ? (e.t - DARTS[i - 1]) / DART_T : 1;
        if (f <= 1 + dt / DART_T && i) { const u = Math.min(1, f); e.x = e.homeX + Math.cos(e.atk) * DART_L * u; e.y = e.homeY + Math.sin(e.atk) * DART_L * u; if (!e.struck && d < e.r + 8) { e.struck = true; strike(); } }
        else if (i < DARTS.length && e.t < DARTS[i] - 0.14) { e.atk = toP; e.face = toP; }
        if (e.state === 'strike' && i < DARTS.length && e.t >= DARTS[i]) { e.sub = i + 1; e.struck = false; e.homeX = e.x; e.homeY = e.y; }
        if (e.state === 'strike' && e.t > DART_END) e.toRecover(0.85);
      } else if (t === 'glower') {
        if (!e.struck && e.t >= RAY_T) { e.struck = true; const u = d * Math.cos(angDiff(e.atk, toP)), v = Math.abs(d * Math.sin(angDiff(e.atk, toP))); if (u > 0 && u < RAY_L && v < RAY_W + 4) strike(); }
        if (e.state === 'strike' && e.t > RAY_END) e.toRecover(0.8);
      } else if (t === 'hound') {
        // e.tx, e.ty: where it will come down
        const T = LEAPT + LEAP_GAP;
        if (i < 3 && e.t >= i * T) { e.sub = i + 1; e.homeX = e.x; e.homeY = e.y; const s = i === 2 ? 0 : (i ? -1 : 1) * (e.id & 1 ? 1 : -1), X = p.x + p.vx * 0.2 + Math.cos(toP + Math.PI / 2) * s * 40 - Math.cos(toP) * (i === 2 ? 0 : 12), Y = p.y + p.vy * 0.2 + Math.sin(toP + Math.PI / 2) * s * 40 - Math.sin(toP) * (i === 2 ? 0 : 12), D = Math.hypot(X - e.x, Y - e.y) || 1, u = Math.min(D, 92); e.tx = e.x + ((X - e.x) / D) * u; e.ty = e.y + ((Y - e.y) / D) * u; e.atk = Math.atan2(e.ty - e.y, e.tx - e.x); e.face = e.atk; e.struck = false; }
        const n = Math.floor(e.sub), f = clamp((e.t - (n - 1) * T) / LEAPT, 0, 1);
        e.x = lerp(e.homeX, e.tx, f); e.y = lerp(e.homeY, e.ty, f);
        if (f >= 1 && !e.struck) { e.struck = true; if (d < PAW_R + 4) strike(n === 3 ? 1.1 : 0.8); }
        if (e.state === 'strike' && e.t > 3 * T + 0.1) e.toRecover(0.8);
      } else {
        if (i < RIDGE.length && e.t >= RIDGE[i]) { e.sub = i + 1; const u = 14 + (i + 1) * RIDGE_D, x = e.x + Math.cos(e.atk) * u, y = e.y + Math.sin(e.atk) * u; if (!e.struck && Math.hypot(p.x - x, p.y - y) < RIDGE_R + 4) { e.struck = true; run.meleeStrike(e, e.dmg, x - Math.cos(e.atk) * 8, y - Math.sin(e.atk) * 8); } }
        if (e.state === 'strike' && e.t > RIDGE_END) e.toRecover(1);
      }
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase'; e.t = 0; e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' blows: q is 0 as they come, 1 once they have woken ----------------
export const DRUMS = { at: [[0, 1.75, 3.5], [0, 1.5, 3, 4.5]], end: [5.2, 6.1] };
export const RAKES = { at: [[0, 1.45, 2.9, 2.9], [0, 1.2, 2.4, 3.6, 3.6]], end: [5, 5.5] };
export const SEAM = { at: [[0, 0.56, 1.12, 1.68, 2.24, 2.5], [0, 0.52, 1.04, 1.56, 2.08, 2.6, 2.85]], end: [4.6, 4.8] };
export const KNIVES = { at: [[0, 0.56, 1.12, 1.68, 2.24], [0, 0.52, 1.04, 1.56, 2.08, 2.6, 3.12]], end: [4.5, 5.2] };
export const CAGES = { at: [[0, 2.95], [0, 2.6, 5.2]], end: [6.1, 8] };
export const CAGE_W = [0.95, 0.8];
/** how high it has climbed over its prey, 0..1 */
export function climbed(e: Enemy, q = e.phase ? 1 : 0) {
  if (e.type !== 'serum' || e.state !== 'strike' || e.pattern !== 4) return 0;
  for (const T of CAGES.at[q]) { const t = e.t - T - CAGE_W[q]; if (t < -CAGE_W[q]) return 0; if (t < FALL_T) return t < 0 ? ease.outCubic(clamp(1 + t / 0.5, 0, 1)) : t > FALL_T - 0.12 ? 1 - ((t - FALL_T + 0.12) / 0.12) ** 2 : 1; if (t < SHUT_T + 0.3) return 0; }
  return 0;
}
const seams = new WeakMap<Enemy, P2[]>();
export function serumStrike(e: Enemy, run: Run, q: number, dt: number) {
  const c = 0x7affd8, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // its arms come down one after the other, like fingers on a table: across, and back
    case 0: {
      const at = DRUMS.at[q]; if (idle(e, at, 1.2)) stalk(e, run, dt, 70, 58);
      return string(e, q, at, DRUMS.end[q], (i) => {
        const o = ahead(e, run, 0.3, 999), last = i === at.length - 1, g = flip(i + e.id);
        for (let j = -3; j <= 3; j++) run.zone({ k: DRUM, x: X(), y: Y(), a: o.a + j * 0.27, n: 128, v: 11, w: [0.86, 0.72][q] + (last ? (3 - Math.abs(j)) * 0.1 : (j * g + 3) * 0.085), d: j ? 0.3 : 0.52, dmg: e.dmg * 0.56, c });
      });
    }
    // arms that reach out past its prey, and are drawn home
    case 1: {
      const at = RAKES.at[q], n = at.length;
      return string(e, q, at, RAKES.end[q], (i) => { const o = ahead(e, run, 0.35, 150), two = i >= n - 2 ? (i === n - 1 ? 0.27 : -0.27) : 0; run.zone({ k: RAKE, x: X(), y: Y(), a: o.a + two, n: Math.round(clamp(o.d + 58, 96, 190)), v: 21, w: [0.95, 0.8][q], d: 0.5, dmg: e.dmg * 0.62, c }); });
    }
    // the needle runs after its prey, stitch by stitch; then the thread is pulled
    case 2: {
      const at = SEAM.at[q], n = at.length, L = seams.get(e) ?? [];
      return string(e, q, at, SEAM.end[q], (i) => {
        if (!i) { L.length = 0; L.push([X(), Y()]); seams.set(e, L); }
        if (i === n - 1) { for (let j = 0; j + 1 < L.length; j++) run.zone({ k: YANK, x: L[j][0], y: L[j][1], a: 0, n: L[j + 1][0], v: L[j + 1][1], w: [0.95, 0.8][q], d: 0.3, dmg: e.dmg * 0.62, c }); return; }
        const p = run.player, [lx, ly] = L[L.length - 1], gx = p.x + p.vx * 0.32, gy = p.y + p.vy * 0.32, D = Math.hypot(gx - lx, gy - ly) || 1, u = Math.min(D, i ? 74 : 96), b: P2 = [Math.round(lx + ((gx - lx) / D) * u), Math.round(ly + ((gy - ly) / D) * u)];
        L.push(b); run.zone({ k: STAB, x: b[0], y: b[1], a: Math.atan2(gy - ly, gx - lx), n: X(), v: Y(), w: 0.52, d: 0.24, dmg: e.dmg * 0.54, c });
      });
    }
    // knives thrown past its prey, and called back
    case 3: {
      const at = KNIVES.at[q];
      return string(e, q, at, KNIVES.end[q], (i) => { const o = ahead(e, run, i & 1 ? 0.5 : 0.2, 999), D = o.d + 56, a = o.a + (i % 3 === 2 ? 0 : flip(i) * 0.05); run.zone({ k: KNIFE, x: X(), y: Y(), a, n: Math.round(e.x + Math.cos(a) * D), v: Math.round(e.y + Math.sin(a) * D), w: [1.3, 1.15][q], d: 0.4, dmg: e.dmg * 0.58, c }); });
    }
    // over the top of its prey: six arms round it, then the body, then the arms close
    default: {
      const at = CAGES.at[q], last = at[Math.max(0, e.sub - 1)]; go(e, e.t, last + 0.12, CAGE_W[q] - 0.16, dt);
      return string(e, q, at, CAGES.end[q], (i) => { const o = ahead(e, run, 0.5, 230); e.tx = o.x; e.ty = o.y; run.zone({ k: CAGE, x: o.x, y: o.y, a: 0.26 + i * 0.5, n: 74, v: 0, w: CAGE_W[q], d: SHUT_T + 0.26, dmg: e.dmg * 0.68, c }); });
    }
  }
}

export const CLAPS = { at: [[0, 1.7, 3.4], [0, 1.4, 2.8, 4.2]], end: [5.2, 6] };
export const CLAP_W = [1.05, 0.9];
export const SHAPES = { at: [[0, 0.95, 1.9, 3.05], [0, 0.82, 1.64, 2.46, 3.28, 4.3]], end: [4.9, 6] };
export const STINGS = { at: [[0, 2.05, 4.1], [0, 1.75, 3.5, 5.25]], end: [6.2, 7.2] };
export const STING_W = [0.85, 0.7];
export const QUILLS = { at: [[0, 0.8, 1.6, 2.6], [0, 0.72, 1.44, 2.16, 2.88, 3.8]], end: [4.6, 5.8] };
export const MEALS = { at: [[0, 2.05, 2.6, 3.15], [0, 1.85, 2.37, 2.89, 3.5, 5.35, 5.87]], end: [4.8, 7.4] };
export const NEAR_R = 62, FAR_R = 132;
export function omegaStrike(e: Enemy, run: Run, q: number, dt: number) {
  const p = run.player, c = 0xc07aff, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // it comes apart down the middle, and shuts again with its prey in between
    case 0: {
      const at = CLAPS.at[q], last = at[Math.max(0, e.sub - 1)]; go(e, e.t, last + CLAP_W[q] - 0.2, 0.2, dt);
      return string(e, q, at, CLAPS.end[q], (i) => { const o = ahead(e, run, 0.45, 260); e.tx = o.x; e.ty = o.y; run.zone({ k: HALVES, x: o.x, y: o.y, a: (i * 1.05 + (e.id % 3)) % Math.PI, n: 104, v: 0, w: CLAP_W[q], d: 0.36, dmg: e.dmg * 0.66, c }); });
    }
    // one arm, and every time it is something else
    case 1: {
      const at = SHAPES.at[q], n = at.length;
      glide(e, dt);
      return string(e, q, at, SHAPES.end[q], (i) => {
        const k = i === n - 1 ? HAMMER : (i + e.id) % 3 === 0 ? CLEAVE : (i + e.id) % 3 === 1 ? LANCE : HAMMER, w = [0.76, 0.66][q] + (i === n - 1 ? 0.2 : 0);
        if (k === HAMMER) { const o = ahead(e, run, 0.4, 130); run.zone({ k, x: o.x, y: o.y, a: o.a, n: X(), v: Y(), w, d: 0.3, dmg: e.dmg * (i === n - 1 ? 0.66 : 0.58), c }); return; }
        const o = close(e, run, 0.3, k === LANCE ? 92 : 64, 80); run.zone({ k, x: o.x, y: o.y, a: o.a, n: i & 1 ? 1 : -1, v: 0, w, d: 0.26, dmg: e.dmg * 0.58, c });
      });
    }
    // the sting goes in, and the body is dragged after it
    case 2: {
      const at = STINGS.at[q], last = at[Math.max(0, e.sub - 1)]; go(e, e.t, last + STING_W[q] + DRAG_T - 0.16, 0.16, dt);
      return string(e, q, at, STINGS.end[q], () => { const o = ahead(e, run, 0.4, 190); e.tx = o.x; e.ty = o.y; run.zone({ k: STING, x: o.x, y: o.y, a: o.a, n: X(), v: Y(), w: STING_W[q], d: DRAG_T + 0.2, dmg: e.dmg * 0.62, c }); });
    }
    // spikes: close round it, then farther out
    case 3: {
      const at = QUILLS.at[q], n = at.length; if (e.t < 0.2 || idle(e, at, 0.6)) stalk(e, run, dt, 40, 50);
      return string(e, q, at, QUILLS.end[q], (i) => { const last = i === n - 1, far = i & 1; run.zone({ k: SPIKES, x: X(), y: Y(), a: i * 0.4, n: last || !far ? 0 : NEAR_R, v: last ? FAR_R : far ? FAR_R : NEAR_R, w: last ? 1 : [0.72, 0.64][q], d: 0.3, dmg: e.dmg * (last ? 0.66 : 0.56), c }); });
    }
    // it opens from top to bottom and breathes in; whatever it got it spits out again
    default: {
      const at = MEALS.at[q];
      return string(e, q, at, MEALS.end[q], (i) => {
        if (i === 0 || i === 4) { const o = ahead(e, run, 0.2, 999); e.homeX = o.a; run.zone({ k: GULP, x: X(), y: Y(), a: o.a, n: 0, v: 0, w: i ? 1.35 : [1.65, 1.45][q], d: 0.3, dmg: e.dmg * 0.66, c }); return; }
        const o = ahead(e, run, 0.25, 999), m = [5, 6][q] - (i & 1), v = [142, 162][q];
        for (let j = 0; j < m; j++) { const a = o.a + (j - (m - 1) / 2) * 0.2; run.enemyShot(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, Math.cos(a) * v, Math.sin(a) * v, e.dmg * 0.42, 4.2, j & 1 ? 0xc07aff : 0x7affa0, undefined, true); }
      });
    }
  }
  void p;
}
/** it lies in two pieces, or it is dragged along: nobody is pushed by it */
export const apart = (e: Enemy) => e.state === 'strike' && ((e.type === 'omega' && (e.pattern === 0 || e.pattern === 2)) || (e.type === 'serum' && e.pattern === 4));

// ---------------- warnings on the floor ----------------
export function wardsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, live = e.state === 'strike', i = Math.floor(e.sub), k = live ? 1 : clamp(e.t / wardsWind(e), 0, 1), c = Math.cos(e.atk), s = Math.sin(e.atk);
  const hot = (q: number) => (q > 0.7 && blink ? 0xffffff : 0xff5464);
  const fan = (R: number, A: number, q: number) => { g.arc(e.x, e.y, R / 2 + 4, R - 8, e.atk - A, e.atk + A, 0xff3040, 0.12 + q * 0.2); g.arc(e.x, e.y, R, 1.4, e.atk - A, e.atk + A, hot(q), 0.9); };
  const lane = (L: number, w: number, q: number) => { g.quad(e.x, e.y, e.atk, 0, -w, L, w * 2, 0xff3040, 0.12 + q * 0.2, 1, true); for (const o of [-w, w]) g.line(e.x - s * o, e.y + c * o, e.x + c * L - s * o, e.y + s * L + c * o, hot(q), 0.8); };
  const spot = (x: number, y: number, r: number, q: number) => { g.ellipse(x, y, r, r * 0.86, 0xff3040, 0.12 + q * 0.2, true); g.ring(x, y, r, 1.4, hot(q), 0.9, 0.86); };
  if (live) {
    if (e.type === 'sleeve' && i === 1) { const q = clamp((e.t - LASHES[0]) / (LASHES[1] - LASHES[0]), 0, 1); spot(e.x, e.y + 2, WHIRL_R, q); }
    else if (e.type === 'lancet' && i < 3 && i && e.t > DARTS[i - 1] + DART_T) lane(DART_L + 8, 8, clamp((e.t - DARTS[i - 1] - DART_T) / 0.3, 0, 1));
    else if (e.type === 'hound' && !e.struck) spot(e.tx, e.ty + 3, PAW_R, clamp((e.t - (i - 1) * (LEAPT + LEAP_GAP)) / LEAPT, 0, 1));
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'sleeve') fan(LASH_R, LASH_A, k);
  else if (e.type === 'sprayer') { fan(SPRAY_R, SPRAY_A, k); const a = sprayAt(e, ((time * 0.9) % 1) * SPRAY_T); g.beam(e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, e.x + Math.cos(a) * SPRAY_R, e.y + Math.sin(a) * SPRAY_R, 2, 0xffd0d8, 0.6); }
  else if (e.type === 'lancet') lane(DART_L + 8, 8, k);
  else if (e.type === 'glower') { lane(RAY_L, 1.5 + RAY_W * k, k); }
  else if (e.type === 'hound') { const q = clamp(k, 0, 1); g.ring(e.x, e.y + 4, 13 + (1 - q) * 14, 1.6, hot(q), 0.8, 0.8); lane(38, 6, k); }
  else for (let j = 0; j < RIDGE.length; j++) { const u = 14 + (j + 1) * RIDGE_D; spot(e.x + c * u, e.y + s * u, RIDGE_R, clamp(k * 1.6 - j * 0.12, 0, 1)); }
}

// ---------------- seen and heard ----------------
export function wardsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk), hue = WARDS[t];
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'sleeve') {
    if (at(LASHES[0])) { sfx.cue('qz_lash', 0.8); for (const d of [-1, 1]) fx.crescent(e.x, e.y, LASH_R - 8, e.atk - LASH_A * d, e.atk + LASH_A * d, 8, 0xfff0d0, 0.16); }
    if (at(LASHES[1])) { sfx.cue('qz_lash', 0.9, 0.85); fx.ring(e.x, e.y, 20, WHIRL_R + 4, 0.2, 0xfff0d0, 3, 0.9); fx.dust(e.x, e.y + 6, 4); }
  } else if (t === 'sprayer') {
    if (at(0)) sfx.cue('qz_spray', 0.8);
    if (e.t < SPRAY_T) { const a = sprayAt(e, e.t); for (let i = 0; i < 3; i++) { const b = a + rand(-0.12, 0.12), v = rand(150, 250); fx.spawn(PK.Chunk, e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, Math.cos(b) * v, Math.sin(b) * v, 0.32, i & 1 ? 0xc8ffb0 : 0x7af0a0, { s: 1 + (i % 3) }); } }
  } else if (t === 'lancet') {
    for (let i = 0; i < DARTS.length; i++) if (at(DARTS[i])) { sfx.cue('qz_dart', 0.75, 1 + i * 0.08); fx.sparks(e.x, e.y, e.atk + Math.PI, 0.6, 5, 120, hue); }
  } else if (t === 'glower') {
    if (at(RAY_T)) { sfx.cue('qz_ray', 0.8); fx.sparks(e.x + c * 18, e.y + s * 18, e.atk, 0.5, 8, 200, 0xe0ffe0); for (let i = 1; i < 8; i++) fx.sparks(e.x + c * i * 28, e.y + s * i * 28, e.atk + Math.PI / 2, Math.PI, 1, 60, hue); }
  } else if (t === 'hound') {
    const T = LEAPT + LEAP_GAP;
    for (let i = 0; i < 3; i++) { if (at(i * T)) sfx.cue('qz_pounce', 0.6, 1 + i * 0.1); if (at(i * T + LEAPT)) { sfx.cue(i === 2 ? 'ap_bite' : 'qz_paw', 0.7); fx.dust(e.x, e.y + 6, 4); fx.sparks(e.x, e.y, e.atk, 1.4, 4, 100, hue); } }
  } else for (let i = 0; i < RIDGE.length; i++) if (at(RIDGE[i])) { const u = 14 + (i + 1) * RIDGE_D; sfx.cue('ap_spike', 0.6, 0.85 + i * 0.07); fx.dust(e.x + c * u, e.y + s * u, 3); if (!i) run.shake(2, true); }
  void TAU;
}
