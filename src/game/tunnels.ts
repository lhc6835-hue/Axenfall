// World Apocalypse, stage 2: the drowned station. What its mutants do, their warnings on the floor, what each screen shows and
// plays for them, and when the blows of the hermit and of the moray fall (floods.ts holds those). tunnelsArt.ts draws the
// lesser ones, tunnelsBoss.ts the great ones.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, go, stalk, string } from './blows';
import { standBack } from './heavens';
import { BITE, BREACH, CARFALL, FOOT, HANDS, LENGTH_T, NET, NET_BEAT, POKE, RAIL, SNAP, TAIL } from './floods';
import type { Run } from './run';

type Foe = 'gulper' | 'pincer' | 'elver' | 'urchin' | 'medusa' | 'gill';
const FOES: EType[] = ['gulper', 'pincer', 'elver', 'urchin', 'medusa', 'gill'];
export const isTunnels = (t: EType) => FOES.includes(t);
export const TUNNELS: Record<Foe, number> = { gulper: 0xffb04a, pincer: 0xff6a5a, elver: 0x8af05a, urchin: 0xb07aff, medusa: 0x6ad8ff, gill: 0xff8ac8 };

const REST: Record<Foe, [number, number]> = { gulper: [1.6, 2.4], pincer: [1.3, 2], elver: [2.2, 3.1], urchin: [2.6, 3.5], medusa: [1.6, 2.4], gill: [2.3, 3.2] };
const KEEP: Record<Foe, number> = { gulper: 46, pincer: 34, elver: 92, urchin: 100, medusa: 26, gill: 118 };
export const tunnelsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the gulper leaps with its mouth open: how far, how long, when it shuts */
export const GULP_L = 64, GULP_T = 0.3, GULP_END = 0.62;
/** the pincer cuts twice, once from either side */
export const CUTS = [0.1, 0.66], CUT_R = 47, CUT_A = 0.72, CUT_END = 0.9;
/** the elver swims a winding course: how far, how long, how wide it swings */
export const SWIM_L = 190, SWIM_T = 1.05, SWIM_W = 30;
/** where it is, f of the way along */
export const swimAt = (e: Enemy, f: number, x = e.homeX, y = e.homeY): [number, number] => { const u = f * SWIM_L, v = Math.sin(f * Math.PI * 3) * SWIM_W * (e.id & 1 ? 1 : -1) * Math.min(1, f * 5), c = Math.cos(e.atk), s = Math.sin(e.atk); return [x + c * u - s * v, y + s * u + c * v]; };
/** the medusa's field, twice */
export const FIELD_R = 41, FIELDS = [0.08, 0.68], FIELD_END = 0.95;
/** three jets of water, and the recoil */
export const JETS = [0, 0.17, 0.34], JET_V = 178, SPINE_V = 118;

export function tunnelsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.75 : 0;
      // the pincer goes round its prey sideways; the others only sway; the medusa comes on in pulses
      const s = t === 'pincer' ? (d < 110 ? (e.id & 1 ? 1.25 : -1.25) : 0.4) : Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'elver' ? 1 : 0.45), beat = t === 'medusa' ? 0.45 + 1.1 * Math.max(0, Math.sin(e.bob * 0.36 + e.id)) : 1;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * beat * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * beat * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      break;
    }
    case 'windup':
      if (e.t < tunnelsWind(e) * 0.68) { e.atk = toP; e.face = toP; }
      if (t === 'medusa' && d > 14) { e.x += Math.cos(toP) * 30 * dt; e.y += Math.sin(toP) * 30 * dt; }
      if (e.t < tunnelsWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'gulper') {
        const f = ease.outQuad(clamp(e.t / GULP_T, 0, 1));
        if (e.t < GULP_T + dt) { e.x = e.homeX + Math.cos(e.atk) * GULP_L * f; e.y = e.homeY + Math.sin(e.atk) * GULP_L * f; }
        if (!e.struck && e.t < GULP_T + 0.04 && d < e.r + 11) { e.struck = true; strike(); }
        if (e.state === 'strike' && e.t > GULP_END) e.toRecover(0.75);
      } else if (t === 'pincer') {
        if (i === 1 && e.t < CUTS[1] - 0.24) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8); e.face = e.atk; e.x += Math.cos(e.atk + 0.9) * 46 * dt; e.y += Math.sin(e.atk + 0.9) * 46 * dt; }
        if (i < CUTS.length && e.t >= CUTS[i]) { e.sub = i + 1; if (d < CUT_R + 4 && Math.abs(angDiff(e.atk, toP)) < CUT_A + 0.12) strike(i ? 0.85 : 1); }
        if (e.state === 'strike' && e.t > CUT_END) e.toRecover(0.8);
      } else if (t === 'elver') {
        [e.x, e.y] = swimAt(e, clamp(e.t / SWIM_T, 0, 1));
        if (!e.struck && d < e.r + 7) { e.struck = true; strike(); }
        if (e.state === 'strike' && e.t > SWIM_T) e.toRecover(0.7);
      } else if (t === 'urchin') {
        if (!i) { e.sub = 1; const n = e.elite ? 12 : 8; for (let q = 0; q < n; q++) { const a = e.atk + (q / n) * TAU; run.enemyShot(e.x + Math.cos(a) * 9, e.y + Math.sin(a) * 9, Math.cos(a) * SPINE_V, Math.sin(a) * SPINE_V, e.dmg, 2.8, TUNNELS.urchin, 'blade'); } }
        if (e.t > 0.55) e.toRecover(0.7);
      } else if (t === 'medusa') {
        if (i < FIELDS.length && e.t >= FIELDS[i]) { e.sub = i + 1; if (d < FIELD_R + 3) strike(i ? 0.8 : 1); }
        if (e.state === 'strike' && e.t > FIELD_END) e.toRecover(0.9);
      } else {
        const n = e.elite ? 5 : 3;
        if (i < n && e.t >= i * JETS[1]) { e.sub = i + 1; const a = e.atk + angDiff(e.atk, toP) * 0.6; run.enemyShot(e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12 - 3, Math.cos(a) * JET_V, Math.sin(a) * JET_V, e.dmg, 3, TUNNELS.gill); }
        e.x -= Math.cos(e.atk) * 40 * dt * Math.max(0, 1 - e.t * 2); e.y -= Math.sin(e.atk) * 40 * dt * Math.max(0, 1 - e.t * 2);
        if (e.t > n * JETS[1] + 0.2) e.toRecover(0.6);
      }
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
export const SNAPS = { at: [[0, 1.3, 2.6], [0, 1.05, 2.1, 3.15, 4.2]], end: [4.6, 6.2] };
/** out of the car: when it is thrown up, the thrusts, when it comes down again (it is on its way for DROP_W) */
export const SHED = { at: [[0.55, 1.25, 1.95, 2.55], [0.5, 1.08, 1.66, 2.24, 2.75]], end: [5, 5.2] };
export const TOSS = 0.32, DROP_W = 1.15, POKE_W = 0.5;
export const STEPS = { at: [[0, 0.62, 1.24, 1.86, 2.48, 3.4], [0, 0.54, 1.08, 1.62, 2.16, 2.7, 3.24, 4.1]], end: [5.4, 6] };
export const RAILS = { at: [[0, 2.35], [0, 2, 4]], end: [5.2, 6.6] };
export const DOORS = { at: [[0, 0.62, 1.24, 1.86, 2.8], [0, 0.55, 1.1, 1.65, 2.2, 3.05]], end: [4.8, 5] };
/** is the car off its back? 0 on it, 1 high above; and is it naked meanwhile */
export function shedK(e: Enemy, q = e.phase ? 1 : 0) {
  if (e.type !== 'karka' || e.state !== 'strike' || e.pattern !== 1) return 0;
  const at = SHED.at[q], down = at[at.length - 1] + DROP_W;
  return e.t < TOSS ? 0 : e.t < TOSS + 0.4 ? ease.outCubic((e.t - TOSS) / 0.4) : e.t < down ? 1 : 0;
}
export function karkaStrike(e: Enemy, run: Run, q: number, dt: number) {
  const c = 0xff8a6a, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // the great claw snaps: a crack along the whole hall, and a bubble that falls in on itself
    case 0: {
      if (e.sub && e.t < SNAPS.at[q][SNAPS.at[q].length - 1]) stalk(e, run, dt, 40, 100);
      return string(e, q, SNAPS.at[q], SNAPS.end[q], (i) => { const o = ahead(e, run, 0.3, 190), two = i > 2 ? flip(i) * 0.1 : 0; run.zone({ k: SNAP, x: X(), y: Y(), a: o.a + two, n: Math.round(clamp(o.d, 62, 190)), v: [32, 37][q], w: [0.8, 0.68][q], d: 0.8, dmg: e.dmg * 0.64, c }); });
    }
    // it throws the car up, comes for its prey bare, and the car comes down where that prey has run to
    case 1: {
      const at = SHED.at[q], n = at.length;
      if (e.t > at[n - 1] + 0.5 && e.t < at[n - 1] + DROP_W + 0.25) go(e, e.t, at[n - 1] + 0.6, 0.55, dt); else go(e, e.t, at[Math.max(0, Math.min(n - 2, e.sub - 1))] + POKE_W - 0.16, 0.16, dt);
      return string(e, q, at, SHED.end[q], (i) => {
        if (i === n - 1) { const o = ahead(e, run, 0.7, 999); e.tx = o.x; e.ty = o.y - 10; run.zone({ k: CARFALL, x: o.x, y: o.y, a: (e.id & 1 ? 1 : -1) * 0.12, n: 58, v: 26, w: DROP_W, d: 0.5, dmg: e.dmg * 0.78, c }); return; }
        const o = ahead(e, run, i & 1 ? 0.42 : 0.12, 230), L = Math.max(20, o.d - 24);
        e.tx = Math.round(e.x + Math.cos(o.a) * L); e.ty = Math.round(e.y + Math.sin(o.a) * L);
        run.zone({ k: POKE, x: X(), y: Y(), a: o.a, n: Math.round(o.d + 34), v: 12, w: POKE_W, d: 0.2, dmg: e.dmg * 0.58, c });
      });
    }
    // up on the tips of its legs, and over the top of whoever stands there
    case 2: {
      const at = STEPS.at[q], n = at.length;
      stalk(e, run, dt, [78, 96][q], 6);
      return string(e, q, at, STEPS.end[q], (i) => {
        const last = i === n - 1, o = ahead(e, run, last ? 0.55 : i & 1 ? 0.45 : 0.2, 170), a = o.a + Math.PI / 2, v = last ? 0 : flip(i) * 9;
        run.zone({ k: FOOT, x: Math.round(o.x + Math.cos(a) * v), y: Math.round(o.y + Math.sin(a) * v), a: o.a, n: i, v: last ? 48 : 21, w: last ? 1 : [0.6, 0.52][q], d: last ? 0.5 : 0.24, dmg: e.dmg * (last ? 0.76 : 0.55), c });
      });
    }
    // a rail torn half out of its bed: the hump runs away along it, and comes home
    case 3:
      return string(e, q, RAILS.at[q], RAILS.end[q], (i) => { const o = ahead(e, run, 0.2, 999), two = i === RAILS.at[q].length - 1; for (const f of two ? [-0.2, 0.2] : [0]) run.zone({ k: RAIL, x: X(), y: Y(), a: o.a + f, n: 270, v: 0, w: [0.85, 0.72][q], d: 1.56, dmg: e.dmg * 0.6, c }); });
    // the doors of the car fly open, and everyone inside reaches out
    default: {
      const n = DOORS.at[q].length;
      if (!e.sub || (q && e.sub < n)) { const o = ahead(e, run, 0.15, 999); e.homeX = o.a; }
      return string(e, q, DOORS.at[q], DOORS.end[q], (i) => {
        const last = i === n - 1, a = e.homeX, s = Math.sin(a), k = Math.cos(a);
        for (const f of last ? [-2, -1, 0, 1, 2] : i & 1 ? [-1, 1] : [-2, 0, 2]) run.zone({ k: HANDS, x: Math.round(e.x - s * f * 25), y: Math.round(e.y + k * f * 25), a, n: last ? 176 : 156, v: 12, w: last ? 1 : [0.68, 0.58][q], d: 0.36, dmg: e.dmg * (last ? 0.68 : 0.56), c });
      });
    }
  }
}

export const JAWS = { at: [[0, 1.85, 3.7], [0, 1.55, 3.1, 4.5]], end: [5.6, 6.3] };
/** the leaps: when each is announced (it is in the air for the last 0.42 s of LEAP_W), and how long it then lies there */
export const LEAPS = { at: [[0.95, 3.4, 5.85], [0.85, 2.85, 4.85, 6.85]], end: [8.4, 9.2] };
export const LEAP_W = [0.95, 0.82], LIES = 0.98, AIR = 0.42;
/** how deep it is, 0..1 */
export function submerged(e: Enemy, q = e.phase ? 1 : 0) {
  if (e.type !== 'moray' || e.state !== 'strike' || e.pattern !== 1) return 0;
  for (const T of LEAPS.at[q]) { const up = T + LEAP_W[q] - AIR; if (e.t < up) return ease.inCubic(clamp((e.t - (up - (T === LEAPS.at[q][0] ? 1.2 : 1))) / 0.3, 0, 1)); if (e.t < T + LEAP_W[q] + LIES) return 0; }
  return 0;
}
export const NETS = { at: [[0], [0, 3.7]], end: [4.6, 7.4] };
export const FLANKS = { at: [[0, 2, 4], [0, 1.65, 3.3, 4.95]], end: [5.9, 6.5] };
export const COMBS = { at: [[0.5, 1.05, 1.6, 2.15, 2.7, 3.7], [0.45, 0.93, 1.41, 1.89, 2.37, 2.85, 3.33, 4.2]], end: [5.6, 6.1] };
export function morayStrike(e: Enemy, run: Run, q: number, dt: number) {
  const p = run.player, c = 0x7af0ff, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // its jaws shut, and the jaws in its throat shoot out after whoever has stepped back
    case 0:
      glide(e, dt);
      return string(e, q, JAWS.at[q], JAWS.end[q], () => { const o = close(e, run, 0.35, 46, 96); run.zone({ k: BITE, x: o.x, y: o.y, a: o.a, n: 176, v: 0, w: [0.78, 0.64][q], d: 1, dmg: e.dmg * 0.62, c }); });
    // it goes under, and leaps right over its prey
    case 1: {
      const at = LEAPS.at[q], w = LEAP_W[q], i = Math.min(at.length - 1, Math.floor(e.sub)), T = at[i], last = at[Math.max(0, Math.floor(e.sub) - 1)];
      // in the air (homeX, homeY: from where)
      if (e.sub && e.t >= last + w - AIR && e.t < last + w + 0.03) { const f = clamp((e.t - last - w + AIR) / AIR, 0, 1); e.x = e.homeX + (e.tx - e.homeX) * f; e.y = e.homeY + (e.ty - e.homeY) * f; }
      // below: round to one side of it
      else if (submerged(e, q) >= 1) {
        if (e.sub < at.length && e.t < T) { const a = (e.id + i) * 2.4 + e.id, gx = p.x + Math.cos(a) * 96, gy = p.y + Math.sin(a) * 72, D = Math.hypot(gx - e.x, gy - e.y), u = Math.min(D, 330 * dt); if (D > 1) { e.x += ((gx - e.x) / D) * u; e.y += ((gy - e.y) / D) * u; } }
      }
      return string(e, q, at, LEAPS.end[q], () => { e.homeX = X(); e.homeY = Y(); const a = Math.atan2(p.y + p.vy * 0.4 - e.y, p.x + p.vx * 0.4 - e.x), D = clamp(Math.hypot(p.x + p.vx * 0.4 - e.x, p.y + p.vy * 0.4 - e.y), 70, 150); e.tx = Math.round(e.x + Math.cos(a) * D); e.ty = Math.round(e.y + Math.sin(a) * D); run.zone({ k: BREACH, x: e.tx, y: e.ty, a, n: e.homeX, v: e.homeY, w, d: LENGTH_T + 0.3, dmg: e.dmg * 0.68, c }); });
    }
    // beads of light all round its prey, and current from one to the other
    case 2: {
      const n = [4, 3][q];
      return string(e, q, NETS.at[q], NETS.end[q], (i) => run.zone({ k: NET, x: Math.round(p.x + p.vx * 0.3), y: Math.round(p.y + p.vy * 0.3), a: rand(0, 1), n, v: flip(i + e.id) * [0.42, 0.62][q], w: 0.75, d: n * NET_BEAT + 0.1, dmg: e.dmg * 0.55, c }));
    }
    // it snaps from in front, and its tail comes round from behind
    case 3:
      glide(e, dt);
      return string(e, q, FLANKS.at[q], FLANKS.end[q], (i) => {
        const o = close(e, run, 0.3, 48, 90), w = [0.76, 0.62][q], s = flip(i + e.id), bx = p.x + p.vx * 0.3 + Math.cos(o.a) * 62, by = p.y + p.vy * 0.3 + Math.sin(o.a) * 54;
        run.zone({ k: BITE, x: o.x, y: o.y, a: o.a, n: 0, v: 0, w, d: 0.3, dmg: e.dmg * 0.6, c });
        run.zone({ k: TAIL, x: Math.round(bx), y: Math.round(by), a: o.a + Math.PI - s * 1.5, n: s * 3, v: 118, w: w + 0.62, d: 0.62, dmg: e.dmg * 0.66, c });
      });
    // the fin along its back stands up, and lets go its rays, row after row
    default: {
      const n = COMBS.at[q].length;
      return string(e, q, COMBS.at[q], COMBS.end[q], (i) => {
        if (i === n - 1) { const o = close(e, run, 0.3, 46, 96); run.zone({ k: BITE, x: o.x, y: o.y, a: o.a, n: 176, v: 0, w: 0.75, d: 1, dmg: e.dmg * 0.62, c }); return; }
        const o = ahead(e, run, q && i & 1 ? 0.3 : 0, 999), m = [7, 9][q] - (i & 1), v = [150, 172][q];
        for (let j = 0; j < m; j++) { const f = (j - (m - 1) / 2) * 25; run.enemyShot(e.x + Math.cos(o.a) * 20 - Math.sin(o.a) * f, e.y + Math.sin(o.a) * 20 + Math.cos(o.a) * f, Math.cos(o.a) * v, Math.sin(o.a) * v, e.dmg * 0.42, 3.2, 0xffa040, 'blade', true); }
      });
    }
  }
}

// ---------------- warnings on the floor ----------------
export function tunnelsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, live = e.state === 'strike', i = Math.floor(e.sub), k = live ? 1 : clamp(e.t / tunnelsWind(e), 0, 1);
  const hot = (q: number) => (q > 0.7 && blink ? 0xffffff : 0xff5464);
  const fan = (q: number) => { g.arc(e.x, e.y, CUT_R / 2 + 4, CUT_R - 8, e.atk - CUT_A, e.atk + CUT_A, 0xff3040, 0.12 + q * 0.2); g.arc(e.x, e.y, CUT_R, 1.4, e.atk - CUT_A, e.atk + CUT_A, hot(q), 0.9); };
  const field = (q: number) => { g.ellipse(e.x, e.y + 4, FIELD_R, FIELD_R * 0.9, 0xff3040, 0.1 + q * 0.18, true); g.ring(e.x, e.y + 4, FIELD_R, 1.4, hot(q), 0.9, 0.9); g.ring(e.x, e.y + 4, FIELD_R * q, 1, 0xffffff, 0.5, 0.9); };
  if (live) {
    if (e.type === 'pincer' && i === 1) fan(clamp((e.t - CUTS[0]) / (CUTS[1] - CUTS[0]), 0, 1));
    else if (e.type === 'medusa' && i === 1) field(clamp((e.t - FIELDS[0]) / (FIELDS[1] - FIELDS[0]), 0, 1));
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'gulper') { const c = Math.cos(e.atk), s = Math.sin(e.atk), L = GULP_L + 10; g.quad(e.x, e.y, e.atk, 0, -10, L, 20, 0xff3040, 0.12 + k * 0.2, 1, true); for (const o of [-10, 10]) g.line(e.x - s * o, e.y + c * o, e.x + c * L - s * o, e.y + s * L + c * o, hot(k), 0.8); }
  else if (e.type === 'pincer') fan(k);
  else if (e.type === 'medusa') field(k);
  else if (e.type === 'elver') { const n = 26; for (let j = 0; j < n; j++) { const [ax, ay] = swimAt(e, j / n, e.x, e.y), [bx, by] = swimAt(e, (j + 1) / n, e.x, e.y); g.beam(ax, ay, bx, by, 13, 0xff3040, 0.1 + k * 0.16); if (j / n < k) g.beam(ax, ay, bx, by, 3, hot(k), 0.8); } }
  else if (e.type === 'gill') { const c = Math.cos(e.atk), s = Math.sin(e.atk); for (let j = 1; j < 11; j++) if (j / 11 < k + 0.1) g.beam(e.x + c * j * 13, e.y + s * j * 13, e.x + c * (j * 13 + 7), e.y + s * (j * 13 + 7), 2, hot(k), 0.55); }
  else { const n = e.elite ? 12 : 8; for (let q = 0; q < n; q++) { const a = e.atk + (q / n) * TAU; g.beam(e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, e.x + Math.cos(a) * (14 + 22 * k), e.y + Math.sin(a) * (14 + 22 * k), 1.6, hot(k), 0.7); } }
}

// ---------------- seen and heard ----------------
export function tunnelsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk), hue = TUNNELS[t];
  const drops = (x: number, y: number, n: number) => { for (let i = 0; i < n; i++) fx.spawn(PK.Chunk, x, y, rand(-50, 50), rand(-80, -20), 0.4, i & 1 ? 0xc8ffff : 0x5ab8d0, { s: 1 + (i % 2) }); };
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'gulper') {
    if (at(0)) { sfx.cue('tn_jab', 0.5, 1.2); drops(e.x, e.y + 5, 6); }
    if (at(GULP_T * 0.7)) { sfx.cue('ap_bite', 0.7, 1.15); fx.sparks(e.x + c * 8, e.y + s * 8, e.atk, 0.8, 5, 110, 0xfff0d0); }
  } else if (t === 'pincer') {
    for (let i = 0; i < CUTS.length; i++) if (at(CUTS[i])) { sfx.cue('tn_clip', 0.8, 1 + i * 0.1); fx.crescent(e.x, e.y, CUT_R - 9, e.atk - CUT_A * (i ? -1 : 1), e.atk + CUT_A * (i ? -1 : 1), 9, 0xffd0c0, 0.16); fx.sparks(e.x + c * 34, e.y + s * 34, e.atk, 0.8, 5, 120, hue); }
  } else if (t === 'elver') {
    if (at(0)) sfx.cue('tn_leap', 0.5, 1.5);
    if (e.t < SWIM_T && Math.random() < 0.7) { drops(e.x, e.y + 4, 1); fx.spawn(PK.Spark, e.x, e.y, rand(-30, 30), rand(-30, 30), 0.25, hue, { s: 1 }); }
  } else if (t === 'urchin') {
    if (at(0)) { sfx.cue('ap_spike', 0.7, 1.2); fx.ring(e.x, e.y, 6, 26, 0.2, hue, 2); }
  } else if (t === 'medusa') {
    for (let i = 0; i < FIELDS.length; i++) if (at(FIELDS[i])) { sfx.cue('tn_shock', 0.6, 1.2 + i * 0.08); fx.ring(e.x, e.y + 4, 8, FIELD_R + 6, 0.22, hue, 3, 0.9); for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU + e.id; fx.sparks(e.x + Math.cos(a) * FIELD_R * 0.8, e.y + 4 + Math.sin(a) * FIELD_R * 0.7, a, 0.8, 2, 90, 0xc0ffff); } }
  } else for (let i = 0; i < 5; i++) if (i < e.sub && at(i * JETS[1])) { sfx.cue('tn_jet', 0.7, 1 + i * 0.05); drops(e.x + c * 12, e.y + s * 12 - 3, 4); }
}
