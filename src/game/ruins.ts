// World Apocalypse, stage 1: the fallen city. What its mutants do, their warnings on the floor, what each screen shows and
// plays for them, and when the blows of the patchwork giant and the brood mother fall. They live by the same rules as the folk
// of World Legacy (legacy.ts hands them on to here); strains.ts holds those blows, ruinsArt.ts how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { spent, standBack } from './heavens';
import { BILE, BURST, CAR, GRAB, LIES, PUDDLE, RIBS, SHEARS, SLAM, SPLIT_R, SPORE, STAB, SWING, TENTACLE } from './strains';
import type { Run } from './run';

type Foe = 'husk' | 'lurker' | 'spitter' | 'fused' | 'tendril' | 'brood';
const FOES: EType[] = ['husk', 'lurker', 'spitter', 'fused', 'tendril', 'brood'];
export const isRuins = (t: EType) => FOES.includes(t);
export const RUINS: Record<Foe, number> = { husk: 0xff8a6a, lurker: 0xd86aff, spitter: 0xb8f04a, fused: 0x6ad8ff, tendril: 0xff6ab0, brood: 0xffb0e0 };

const REST: Record<Foe, [number, number]> = { husk: [1.1, 1.8], lurker: [1.6, 2.4], spitter: [1.8, 2.6], fused: [1.4, 2.2], tendril: [1.5, 2.3], brood: [2.6, 3.6] };
const KEEP: Record<Foe, number> = { husk: 32, lurker: 84, spitter: 112, fused: 30, tendril: 62, brood: 120 };
export const ruinsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the husk's great fist: twice, where it lands and how wide */
export const FISTS = [0.12, 0.72], FIST_AT = 33, FIST_R = 21, HUSK_END = 0.95;
/** the lurker goes under: how long, how fast, when it settles on a spot, how wide it bursts */
export const UNDER = 1.15, UNDER_V = 132, SETTLE = 0.72, BURST_R = 23, LURK_END = 1.4;
/** the pair strikes both ways at once, then across */
export const PAIR = [0.1, 0.62], PAIR_L = 46, PAIR_W = 10, PAIR_END = 0.85;
/** the long tentacle sweeps from one side to the other */
export const LASH_L = 86, LASH_A = 1.45, LASH_T = 0.62, LASH_END = 0.85;
export const lashAt = (e: Enemy, t: number) => e.atk + (e.id & 1 ? 1 : -1) * (LASH_A - ease.inOutSine(clamp(t / LASH_T, 0, 1)) * LASH_A * 2);

export function ruinsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.75 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'lurker' ? 1.2 : t === 'spitter' || t === 'brood' ? 0.6 : 0.3);
      // (the tendril drags itself on by jerks)
      const jerk = t === 'tendril' ? 0.35 + 1.3 * Math.max(0, Math.sin(e.bob * 0.4 + e.id)) : 1;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * jerk * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * jerk * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      const w = ruinsWind(e);
      if (t === 'spitter') {
        const n = e.elite ? 3 : 1, x = p.x + p.vx * 0.4, y = p.y + p.vy * 0.4;
        for (let i = 0; i < n; i++) { const a = toP + Math.PI / 2, o = (i - (n - 1) / 2) * 44; run.zone({ k: PUDDLE, x: Math.round(x + Math.cos(a) * o), y: Math.round(y + Math.sin(a) * o), a: toP, n: Math.round(e.x), v: Math.round(e.y), w: w + 0.55, d: 3.4, dmg: e.dmg, c: RUINS.spitter }); }
      } else if (t === 'brood') {
        const n = e.elite ? 4 : 2;
        for (let i = 0; i < n; i++) run.zone({ k: SPORE, x: Math.round(e.x), y: Math.round(e.y - 6), a: toP + (i - (n - 1) / 2) * 1.5, n: 0, v: 0, w: w + 0.3, d: 4.4, dmg: Math.round(e.dmg * 0.7), c: RUINS.brood });
      }
      break;
    }
    case 'windup':
      if (e.t < ruinsWind(e) * 0.68) { e.atk = toP; e.face = toP; }
      if (e.t < ruinsWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'husk') {
        if (i === 1 && e.t < FISTS[1] - 0.22) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8); e.face = e.atk; e.x += Math.cos(e.atk) * 34 * dt; e.y += Math.sin(e.atk) * 34 * dt; }
        if (i < FISTS.length && e.t >= FISTS[i]) { e.sub = i + 1; if (Math.hypot(p.x - e.x - Math.cos(e.atk) * FIST_AT, p.y - e.y - Math.sin(e.atk) * FIST_AT) < FIST_R + 4) strike(i ? 0.8 : 1); }
        if (e.state === 'strike' && e.t > HUSK_END) e.toRecover(0.8);
      } else if (t === 'lurker') {
        if (e.t < SETTLE) { const v = UNDER_V * Math.min(1, e.t / 0.25) * dt; if (d > 6) { e.x += Math.cos(toP) * v; e.y += Math.sin(toP) * v; } }
        if (!i && e.t >= UNDER) { e.sub = 1; if (d < BURST_R + 4) strike(); }
        if (e.state === 'strike' && e.t > LURK_END) e.toRecover(0.9);
      } else if (t === 'fused') {
        if (i < PAIR.length && e.t >= PAIR[i]) {
          e.sub = i + 1;
          const a = e.atk + (i ? Math.PI / 2 : 0), dx = p.x - e.x, dy = p.y - e.y, u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)), v = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
          if (u < PAIR_L + 5 && v < PAIR_W + 3) strike(0.9);
        }
        if (e.state === 'strike' && e.t > PAIR_END) e.toRecover(0.8);
      } else if (t === 'tendril') {
        if (!e.struck && e.t < LASH_T && d < LASH_L + 4 && Math.abs(angDiff(lashAt(e, e.t), toP)) < 0.2 + 5 / Math.max(12, d)) { e.struck = true; strike(); }
        if (e.state === 'strike' && e.t > LASH_END) e.toRecover(0.9);
      } else if (e.t > 0.5) e.toRecover(0.6);
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' blows: q is 0 as they come, 1 once they have woken ----------------
/** a string of blows that fall at set times. `sub` counts those already dealt; `end` is when it has spent itself */
function string(e: Enemy, q: number, at: number[], end: number, deal: (i: number) => void) {
  while (e.sub < at.length && e.t >= at[e.sub]) deal(e.sub++);
  if (e.t > end) spent(e, q);
}
/** it keeps after its prey between blows, as far as `keep` */
function stalk(e: Enemy, run: Run, dt: number, v: number, keep: number) {
  const p = run.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  if (d <= keep) return;
  const u = v * (d > 150 ? 2 : 1) * dt;
  e.x += ((p.x - e.x) / d) * u; e.y += ((p.y - e.y) / d) * u;
}
/** right under where its prey is going */
function hunt(e: Enemy, run: Run, dt: number, v: number, T: number) {
  const p = run.player, dx = p.x + p.vx * T - e.x, dy = p.y + p.vy * T - e.y, d = Math.hypot(dx, dy), u = Math.min(d, v * dt);
  if (d > 1) { e.x += (dx / d) * u; e.y += (dy / d) * u; }
}
/** where its prey will be in a moment, no further than L from it */
function ahead(e: Enemy, run: Run, T: number, L: number) {
  const p = run.player, x = p.x + p.vx * T, y = p.y + p.vy * T, a = Math.atan2(y - e.y, x - e.x), d = clamp(Math.hypot(x - e.x, y - e.y), 26, L);
  return { a, d, x: Math.round(e.x + Math.cos(a) * d), y: Math.round(e.y + Math.sin(a) * d) };
}
const flip = (i: number) => (i & 1 ? -1 : 1);

export const FIST = { at: [[0, 1.05, 1.85, 3], [0, 0.85, 1.4, 1.95, 3.05]], end: [4.9, 5.2] };
export const SWINGS2 = { at: [[0, 1.75], [0, 1.35, 2.45]], end: [3.2, 4.7] };
export const CARS = { at: [[0, 0.95, 1.9, 2.75, 3.9], [0, 0.75, 1.5, 2.35, 3.1, 4.2]], end: [5.9, 6.2] };
export const GRABS = { at: [[0, 1.35, 2.6, 3.95], [0, 0.85, 1.95, 3.1, 4.05]], end: [5.4, 5.7] };
export const CAGES = { at: [[0, 1.05, 2.1, 2.95, 3.8], [0, 0.8, 1.6, 2.2, 2.8, 3.4, 4.4]], end: [5, 5.9] };
export function goliathStrike(e: Enemy, run: Run, q: number, dt: number) {
  const c = 0xff8a7a;
  switch (e.pattern) {
    // the fist comes down, again and again, and the last time with all its weight behind it
    case 0: {
      const n = FIST.at[q].length;
      if (e.t < FIST.at[q][n - 1] - 0.1) stalk(e, run, dt, 62, 84);
      return string(e, q, FIST.at[q], FIST.end[q], (i) => {
        const last = i === n - 1, o = ahead(e, run, last ? 0.6 : i & 1 ? 0.5 : 0.2, 170);
        run.zone({ k: SLAM, x: o.x, y: o.y, a: o.a, n: Math.round(o.d), v: last ? (q ? SPLIT_R : 50) : 30, w: last ? 1.1 : [0.66, 0.54][q], d: last ? 1 : 0.22, dmg: e.dmg * (last ? 0.76 : 0.62), c });
      });
    }
    // the arm goes round along the ground, and back; awake, right round
    case 1: {
      const s = e.id & 1 ? 1 : -1;
      return string(e, q, SWINGS2.at[q], SWINGS2.end[q], (i) => {
        const o = ahead(e, run, 0, 999), all = i === 2, n = s * flip(i) * (all ? 8.6 : 4.3);
        run.zone({ k: SWING, x: Math.round(e.x), y: Math.round(e.y), a: o.a - n * (all ? 0.3 : 0.5), n, v: 142, w: i ? [0.5, 0.42][q] : 0.8, d: all ? 1.35 : [0.72, 0.58][q], dmg: e.dmg * 0.74, c });
      });
    }
    // whatever stands in the street
    case 2: {
      const n = CARS.at[q].length, w = [0.78, 0.64][q];
      return string(e, q, CARS.at[q], CARS.end[q], (i) => {
        const last = i === n - 1, two = q && i === n - 2, o = ahead(e, run, last || i & 1 ? 0.45 : 0.1, 999), v = last ? 235 : [265, 300][q];
        for (const f of two ? [-1, 1] : [0]) run.zone({ k: CAR, x: Math.round(e.x), y: Math.round(e.y - 6), a: o.a + f * 0.3, n: last ? 21 : 13, v, w: last ? 1 : w, d: 1.35, dmg: e.dmg * (last ? 0.76 : 0.6), c: last ? 0xe0a040 : [0xd05a5a, 0x5a9ad0, 0xd0d4e0, 0x6ab88a][(e.id + i + (f > 0 ? 1 : 0)) % 4] });
      });
    }
    // it takes hold of its prey, and beats the ground with it
    case 3: {
      const plan = [[1, 0, 1, 0], [1, 1, 0, 1, 2]][q];
      if (e.t < GRABS.end[q] - 1.6) stalk(e, run, dt, 58, 78);
      return string(e, q, GRABS.at[q], GRABS.end[q], (i) => {
        const o = ahead(e, run, plan[i] === 1 ? 0.45 : 0.4, 165);
        if (plan[i] === 1) run.zone({ k: GRAB, x: Math.round(e.x), y: Math.round(e.y), a: o.a, n: i, v: 158, w: [0.8, 0.62][q], d: 0.75, dmg: e.dmg * 0.7, c: 0xc88aff });
        else run.zone({ k: SLAM, x: o.x, y: o.y, a: o.a, n: Math.round(o.d), v: plan[i] === 2 ? SPLIT_R : 34, w: plan[i] === 2 ? 1 : 0.6, d: plan[i] === 2 ? 1 : 0.4, dmg: e.dmg * (plan[i] === 2 ? 0.76 : 0.65), c });
      });
    }
    // its ribs come up out of the road on both sides, and shut
    default: {
      const n = CAGES.at[q].length;
      stalk(e, run, dt, 40, 96);
      return string(e, q, CAGES.at[q], CAGES.end[q], (i) => {
        const last = i === n - 1, o = ahead(e, run, i & 1 ? 0.2 : 0.55, 999), a = o.a + (i & 1 ? Math.PI / 2 : 0);
        for (const f of last ? [0, 1] : [0]) run.zone({ k: RIBS, x: o.x, y: o.y, a: a + (f * Math.PI) / 2, n: i, v: 46, w: (last ? 0.95 : [0.72, 0.56][q]) + f * 0.45, d: 0.5, dmg: e.dmg * 0.65, c: 0xf4e6cc });
      });
    }
  }
}

export const SNIPS = { at: [[0, 1.65, 3.3], [0, 1.4, 2.8, 4.2]], end: [4.9, 5.6] };
export const LASHES = { at: [[0, 0.5, 1, 1.5, 2, 2.5, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3.4, 3.4, 3.4, 3.4]], end: [5, 5.6] };
/** under the road: when she goes down and when she breaks out again */
export const DIVES = { down: [[0.15, 2.35, 4.55], [0.1, 1.9, 3.7, 5.1]], up: [[1.55, 3.75, 5.95], [1.35, 3.15, 4.65, 6.05]], end: [7, 7.1] };
const DIVE_W = 0.6;
/** how deep she is, 0..1 */
export function depth(e: Enemy, q = e.phase ? 1 : 0) {
  if (e.type !== 'matron' || e.state !== 'strike' || e.pattern !== 3) return 0;
  for (let i = 0; i < DIVES.up[q].length; i++) { const a = DIVES.down[q][i], b = DIVES.up[q][i]; if (e.t < a) return 0; if (e.t < b) return ease.inCubic(clamp((e.t - a) / 0.32, 0, 1)); if (e.t < b + 0.12) return 1 - (e.t - b) / 0.12; }
  return 0;
}
export const PRICKS = { at: [[0, 0.62, 1.24, 1.86, 2.4, 2.94, 3.95], [0, 0.54, 1.08, 1.62, 2.14, 2.66, 3.18, 3.86, 4.38, 5.3]], end: [5.5, 6.8] };
export const SPEW = [3.6, 4.4], SPEW_GAP = 0.13;
export function matronStrike(e: Enemy, run: Run, q: number, dt: number) {
  const p = run.player, c = q ? 0xffa050 : 0xc8f07a;
  switch (e.pattern) {
    // two scythes shut like shears, and are flung wide again
    case 0: {
      const f = SNIPS.at[q].filter((T) => e.t >= T).length - 1, since = e.t - (SNIPS.at[q][f] ?? 0);
      if (since > 1.35 && f < SNIPS.at[q].length - 1) stalk(e, run, dt, 170, 62);
      return string(e, q, SNIPS.at[q], SNIPS.end[q], () => { const o = ahead(e, run, 0.4, 999); run.zone({ k: SHEARS, x: Math.round(e.x), y: Math.round(e.y), a: o.a, n: 0, v: 138, w: [0.72, 0.56][q], d: 0.95, dmg: e.dmg * 0.62, c }); });
    }
    // tentacles rise all round and fall across, one after another
    case 1: {
      const n = LASHES.at[q].length;
      return string(e, q, LASHES.at[q], LASHES.end[q], (i) => {
        const star = q && i >= n - 4, o = ahead(e, run, 0.2, 999), a = star ? ((i - n) / 4) * TAU + 0.4 : i * 2.4 + e.id, x = o.x + Math.cos(a) * 92, y = o.y + Math.sin(a) * 78;
        run.zone({ k: TENTACLE, x: Math.round(x), y: Math.round(y), a: Math.atan2(o.y - y, o.x - x), n: i, v: 150, w: star ? 0.9 : [0.85, 0.7][q], d: LIES + 0.3, dmg: e.dmg * 0.6, c });
      });
    }
    // a stream of bile that runs after its prey (homeX, homeY: where it is falling)
    case 2: {
      if (!e.sub) { const o = ahead(e, run, 0, 999), L = Math.min(o.d - 10, 44); e.homeX = e.x + Math.cos(o.a) * L; e.homeY = e.y + Math.sin(o.a) * L; }
      const v = [86, 102][q] * (0.7 + 0.3 * Math.min(1, e.t)), dx = p.x - e.homeX, dy = p.y - e.homeY, d = Math.hypot(dx, dy) || 1;
      if (d > 4) { e.homeX += (dx / d) * v * dt; e.homeY += (dy / d) * v * dt; }
      while (e.sub * SPEW_GAP < SPEW[q] && e.t >= e.sub * SPEW_GAP) {
        const i = e.sub++;
        run.zone({ k: BILE, x: Math.round(e.homeX), y: Math.round(e.homeY), a: (i * 0.37) % 1, n: Math.round(e.x), v: Math.round(e.y + 14), w: 0.34, d: [2.1, 2.7][q], dmg: e.dmg * 0.5, c: 0xb8f04a });
        // and while everyone runs from it, a tentacle bars the way
        if (i % [9, 7][q] === 8 - q * 2) { const o = ahead(e, run, 0.5, 999), a = Math.atan2(p.vy, p.vx) || o.a, x = o.x + Math.cos(a) * 70, y = o.y + Math.sin(a) * 60; run.zone({ k: TENTACLE, x: Math.round(x), y: Math.round(y), a: Math.atan2(o.y - y, o.x - x), n: i, v: 135, w: 0.8, d: LIES + 0.3, dmg: e.dmg * 0.55, c }); }
      }
      if (e.t > SPEW[q] + 1.3) spent(e, q);
      return;
    }
    // she goes under, and comes up beneath whoever stands there
    case 3: {
      const at = DIVES.up[q].map((T) => T - DIVE_W), k = depth(e, q), i = Math.floor(e.sub), last = at.length - 1;
      if (k >= 1 && i <= last && e.t > DIVES.down[q][i] && e.t < at[i]) hunt(e, run, dt, [190, 220][q], 0.42);
      return string(e, q, at, DIVES.end[q], (j) => run.zone({ k: BURST, x: Math.round(e.x), y: Math.round(e.y), a: Math.atan2(p.y - e.y, p.x - e.x) + (j & 1 ? 0.39 : 0), n: q || j === last ? 8 : 0, v: j === last ? 54 : 44, w: DIVE_W, d: 0.8, dmg: e.dmg * 0.66, c }));
    }
    // claws come up out of the ground and stab from every side in turn, then all at once
    default: {
      const n = PRICKS.at[q].length, side = [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.8, Math.PI + 0.8, -0.8, Math.PI - 0.8, 0][e.sub % 9];
      return string(e, q, PRICKS.at[q], PRICKS.end[q], (i) => {
        const last = i === n - 1, o = ahead(e, run, i & 1 ? 0.12 : 0.4, 999);
        // (never out of its own belly: then from the other side)
        let a = o.a + Math.PI + side;
        if (!last && Math.hypot(o.x + Math.cos(a) * 74 - e.x, o.y + Math.sin(a) * 74 - e.y) < 84) a += Math.PI;
        run.zone({ k: STAB, x: o.x, y: o.y, a, n: last ? 6 : 1, v: 0, w: last ? 0.95 : [0.62, 0.52][q], d: last ? 0.6 : 0.3, dmg: e.dmg * (last ? 0.67 : 0.5), c });
      });
    }
  }
}

// ---------------- warnings on the floor ----------------
export function ruinsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk), live = e.state === 'strike', i = Math.floor(e.sub), k = live ? 1 : clamp(e.t / ruinsWind(e), 0, 1);
  const hot = (q: number) => (q > 0.7 && blink ? 0xffffff : 0xff5464);
  const spot = (x: number, y: number, R: number, q: number) => { g.ellipse(x, y, R, R * 0.86, 0xff3040, 0.12 + q * 0.2, true); g.ring(x, y, R, 1.4, hot(q), 0.9, 0.86); g.ring(x, y, R * q, 1, 0xffffff, 0.55, 0.86); };
  const lane = (a: number, L: number, wd: number, q: number) => { const u = Math.cos(a), v = Math.sin(a); g.quad(e.x, e.y, a, 0, -wd, L, wd * 2, 0xff3040, 0.12 + q * 0.2, 1, true); for (const o of [-wd, wd]) g.line(e.x - v * o, e.y + u * o, e.x + u * L - v * o, e.y + v * L + u * o, hot(q), 0.8); };
  if (live) {
    if (e.type === 'husk' && i === 1) spot(e.x + c * FIST_AT, e.y + s * FIST_AT, FIST_R, clamp((e.t - FISTS[0]) / (FISTS[1] - FISTS[0]), 0, 1));
    else if (e.type === 'lurker' && !i && e.t > SETTLE - 0.25) spot(e.x, e.y + 2, BURST_R, clamp((e.t - SETTLE + 0.25) / (UNDER - SETTLE + 0.25), 0, 1));
    else if (e.type === 'fused' && i === 1) for (const o of [1, -1]) lane(e.atk + (o * Math.PI) / 2, PAIR_L, PAIR_W, clamp((e.t - PAIR[0]) / (PAIR[1] - PAIR[0]), 0, 1));
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'husk') spot(e.x + c * FIST_AT, e.y + s * FIST_AT, FIST_R, k);
  else if (e.type === 'fused') { lane(e.atk, PAIR_L, PAIR_W, k); lane(e.atk + Math.PI, PAIR_L, PAIR_W, k); }
  else if (e.type === 'tendril') {
    const o = e.id & 1 ? 1 : -1, a0 = e.atk - LASH_A, a1 = e.atk + LASH_A;
    g.arc(e.x, e.y, LASH_L / 2 + 6, LASH_L - 12, a0, a1, 0xff3040, 0.1 + k * 0.16);
    g.arc(e.x, e.y, LASH_L, 1.4, a0, a1, hot(k), 0.85);
    // which way it will come round
    for (let j = 0; j < 4; j++) { const u = (time * 1.1 + j / 4) % 1, a = e.atk + o * LASH_A * (1 - u * 2), x = e.x + Math.cos(a) * 58, y = e.y + Math.sin(a) * 58, w = a - (o * Math.PI) / 2; for (const h of [-1, 1]) g.beam(x, y, x - Math.cos(w + h * 0.7) * 8, y - Math.sin(w + h * 0.7) * 8, 2, 0xffd0d8, 0.9 * Math.sin(u * Math.PI)); }
  }
}

// ---------------- seen and heard ----------------
export function ruinsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk);
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'husk') {
    for (let i = 0; i < FISTS.length; i++) if (at(FISTS[i])) { const x = e.x + c * FIST_AT, y = e.y + s * FIST_AT; sfx.cue('ap_smash', 0.85, 1 - i * 0.08); fx.ring(x, y, 5, FIST_R + 9, 0.22, 0xffd8c0, 3, 0.8); fx.dust(x, y, 9); fx.sparks(x, y, -Math.PI / 2, 2.6, 5, 90, 0xb8a8b0); run.shake(2.5); }
  } else if (t === 'lurker') {
    if (at(0)) { sfx.cue('ap_dig', 0.8); fx.dust(e.x, e.y + 5, 10); }
    if (e.t < UNDER && Math.random() < 0.55) fx.spawn(PK.Chunk, e.x + rand(-7, 7), e.y + rand(-2, 5), rand(-26, 26), rand(-60, -25), 0.4, Math.random() < 0.5 ? 0x8a8498 : 0x5a5468, { s: 2 });
    if (at(UNDER)) { sfx.cue('ap_burst', 0.9); fx.ring(e.x, e.y + 2, 6, BURST_R + 12, 0.25, RUINS.lurker, 3, 0.8); fx.dust(e.x, e.y + 4, 12); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; fx.spawn(PK.Chunk, e.x, e.y, Math.cos(a) * rand(50, 110), Math.sin(a) * rand(40, 80) - 50, 0.5, i % 3 ? 0x7a7488 : 0xe0b0ff, { s: rand(2, 3) }); } run.shake(3); }
  } else if (t === 'fused') {
    for (let i = 0; i < PAIR.length; i++) if (at(PAIR[i])) { sfx.cue('ap_spike', 0.8, 1 + i * 0.1); for (const o of [0, Math.PI]) { const a = e.atk + o + (i ? Math.PI / 2 : 0); fx.sparks(e.x + Math.cos(a) * PAIR_L, e.y + Math.sin(a) * PAIR_L, a, 0.7, 4, 90, RUINS.fused); } }
  } else if (t === 'tendril') {
    if (at(0)) sfx.cue('ap_whip', 0.85);
    if (e.t < LASH_T && Math.random() < 0.7) { const a = lashAt(e, e.t); fx.dust(e.x + Math.cos(a) * LASH_L * 0.9, e.y + Math.sin(a) * LASH_L * 0.9 + 3, 1); }
  } else if (at(0)) { sfx.cue(t === 'spitter' ? 'ap_spit' : 'ap_puff', 0.8); fx.light(e.x, e.y - 8, 34, RUINS[t], 0.8, 0.2); }
}
