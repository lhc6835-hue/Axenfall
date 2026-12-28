// World Legacy, stage 4: the demon lord's castle. What its foes do, their warnings on the floor, what each screen shows
// and plays for them, and which blows the black knight, the keeper of forbidden books and the demon lord deal. They live
// by the same rules as the folk of the open country (legacy.ts hands them on to here); reigns.ts holds the
// blows, keepArt.ts how everybody looks and moves, climb.ts how the castle is taken floor by floor.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, go, string } from './blows';
import { standBack } from './heavens';
import { BREW, BURST, CURTAIN, DOMINO, DRAKE, ECHO, ECHO_AT, EMBER, FLIPS, HAND, HARVEST, HEAVE, HEAVE_D, HELL, JUDGE, PIKE, PRESS, PRESS_D, REEL, RIDE, RIDE_D, RIP, SCOOP, STROKE, SUN, SURGE_D, TOME, VEIL_FROM, rideAt, shelfT } from './reigns';
import { HUES } from './valzer';
import type { Run } from './run';

type Foe = 'bones' | 'imp' | 'garg' | 'dread' | 'witch' | 'mimic' | 'gate';
const FOES: EType[] = ['bones', 'imp', 'garg', 'dread', 'witch', 'mimic', 'gate'];
export const isKeep = (t: EType) => FOES.includes(t);
export const KEEP_C: Record<Foe, number> = { bones: 0xf0e6d4, imp: 0xff7a5a, garg: 0x9ab0d8, dread: 0xb07aff, witch: 0xa8f05a, mimic: 0xffc850, gate: 0xc070ff };

const REST: Record<Foe, [number, number]> = { bones: [1.1, 1.8], imp: [1.6, 2.4], garg: [1.7, 2.5], dread: [1.6, 2.4], witch: [2, 2.9], mimic: [1.7, 2.5], gate: [9, 9] };
const KEEP: Record<Foe, number> = { bones: 32, imp: 104, garg: 88, dread: 50, witch: 122, mimic: 60, gate: 0 };
export const keepWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the bones: two cuts, a step into each */
export const HACKS = [0.05, 0.46], HACK_R = 30, BONES_END = 0.85;
/** the imp: a fork of fire, thrown; it leaps back as it lets go */
export const FORK_V = 215, IMP_END = 0.5;
/** stone: it goes up, its shadow follows its prey, stops, and down it comes */
export const UP_T = 0.45, OVER_T = 1.05, DOWN_T = 0.2, STONE_R = 25, GARG_END = UP_T + OVER_T + DOWN_T + 0.35, HIGH = 74, FIX = 0.42;
export const stoneZ = (t: number) => (t < UP_T ? HIGH * ease.outCubic(t / UP_T) : t < UP_T + OVER_T ? HIGH + Math.sin(t * 7) * 2 : HIGH * (1 - ease.inQuad(clamp((t - UP_T - OVER_T) / DOWN_T, 0, 1))));
/** the knight: across, back across, then straight through */
export const EDGES = [0.05, 0.5, 1.04], EDGE_R = 38, LUNGE_T = 0.24, LUNGE_L = 74, DREAD_END = 1.5;
/** the chest: three hops, and it bursts with coins */
export const HOPS = [0, 0.4, 0.8], HOP_T = 0.32, HOP_L = 34, MIMIC_END = 1.6, SPILL = 1.2;

export function keepUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  if (t === 'gate') { e.state = 'chase'; e.kx = e.ky = e.stun = 0; return; }
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  const touch = (R: number, k = 1) => { if (e.struck || Math.hypot(p.x - e.x, p.y - e.y) > e.r + R) return; e.struck = true; strike(k); };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      // a chest is a chest until somebody comes near
      if (t === 'mimic' && !e.chain) { if (d < 74 || e.hp < e.max) { e.chain = 1; e.cd = 0.25; } else if (d < 210) break; }
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'imp' ? 1.2 : t === 'witch' || t === 'garg' ? 0.7 : 0.3);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      if (t === 'witch') run.zone({ k: BREW, x: Math.round(p.x + p.vx * 0.4), y: Math.round(p.y + p.vy * 0.4), a: toP, n: e.elite ? 3 : 1, v: 0, w: keepWind(e) + 0.55, d: 2.6, dmg: e.dmg, c: KEEP_C.witch });
      break;
    }
    case 'windup':
      if (e.t < keepWind(e) * 0.72) { e.atk = toP; e.face = toP; }
      if (e.t < keepWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'bones') {
        if (i < HACKS.length) {
          if (e.t < HACKS[i] - 0.1) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9); e.face = e.atk; if (d > 20) { e.x += Math.cos(e.atk) * 70 * dt; e.y += Math.sin(e.atk) * 70 * dt; } }
          if (e.t >= HACKS[i]) { e.sub = i + 1; if (d < HACK_R + 6 && Math.abs(angDiff(e.atk, toP)) < 1.05) strike(i ? 1 : 0.8); }
        }
        if (e.state === 'strike' && e.t > BONES_END) e.toRecover(0.55);
      } else if (t === 'imp') {
        if (!i) { e.sub = 1; for (const o of e.elite ? [-0.22, 0, 0.22] : [0]) run.enemyShot(e.x + Math.cos(e.atk) * 14, e.y + Math.sin(e.atk) * 14 - 2, Math.cos(e.atk + o) * FORK_V, Math.sin(e.atk + o) * FORK_V, e.dmg, 4.5, KEEP_C.imp, undefined, true); }
        const v = 130 * (1 - clamp(e.t / 0.3, 0, 1)); e.x -= Math.cos(e.atk) * v * dt; e.y -= Math.sin(e.atk) * v * dt;
        if (e.t > IMP_END) e.toRecover(0.45);
      } else if (t === 'garg') {
        e.z = stoneZ(e.t);
        const T = UP_T + OVER_T;
        if (e.t < T - FIX) { const f = Math.min(1, dt * (e.t < UP_T ? 2 : 4.6)); e.x += (p.x - e.x) * f; e.y += (p.y - e.y) * f; }
        if (!i && e.t >= T + DOWN_T) { e.sub = 1; e.z = 0; if (Math.hypot(p.x - e.x, p.y - e.y) < STONE_R + 3) strike(); }
        if (e.state === 'strike' && e.t > GARG_END) { e.z = 0; e.toRecover(1.2); }
      } else if (t === 'dread') {
        if (i < 2) {
          if (e.t < EDGES[i] - 0.12) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 7); e.face = e.atk; if (d > 26) { e.x += Math.cos(e.atk) * 66 * dt; e.y += Math.sin(e.atk) * 66 * dt; } }
          if (e.t >= EDGES[i]) { e.sub = i + 1; if (d < EDGE_R + 8 && Math.abs(angDiff(e.atk, toP)) < 1.15) strike(0.8); }
        } else if (e.t < EDGES[2]) { if (e.t < EDGES[2] - 0.2) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9); e.face = e.atk; } e.homeX = e.x; e.homeY = e.y; e.struck = false; }
        else { const f = ease.outCubic(clamp((e.t - EDGES[2]) / LUNGE_T, 0, 1)); if (f < 1) { e.x = e.homeX + Math.cos(e.atk) * LUNGE_L * f; e.y = e.homeY + Math.sin(e.atk) * LUNGE_L * f; touch(11); } }
        if (e.state === 'strike' && e.t > DREAD_END) e.toRecover(1);
      } else if (t === 'mimic') {
        if (i + 1 < HOPS.length && e.t >= HOPS[i + 1]) { e.sub = i + 1; e.struck = false; e.atk = toP; e.face = toP; e.homeX = e.x; e.homeY = e.y; }
        const j = Math.floor(e.sub), u = clamp((e.t - HOPS[j]) / HOP_T, 0, 1);
        if (e.sub < 5 && e.t < SPILL) { e.x = e.homeX + Math.cos(e.atk) * HOP_L * ease.inOutSine(u); e.y = e.homeY + Math.sin(e.atk) * HOP_L * ease.inOutSine(u); if (u > 0.7 && u < 1) touch(8, 0.8); }
        if (e.state === 'strike' && e.sub < 5 && e.t >= SPILL) { e.sub = 5; const n = e.elite ? 10 : 7; for (let q = 0; q < n; q++) { const a = toP + ((q + 0.5) * TAU) / n; run.enemyShot(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8 - 3, Math.cos(a) * 128, Math.sin(a) * 128, e.dmg * 0.8, 3.5, KEEP_C.mimic); } }
        if (e.state === 'strike' && e.t > MIMIC_END) e.toRecover(0.9);
      } else if (e.t > 0.5) e.toRecover(0.6);
      break;
    }
    case 'recover':
      e.z = 0;
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' games: q is 0 as they come, 1 once they have woken ----------------
const STEEL = 0xc8a0ff, PAGE = 0x8affd8, FIRE = 0xff5a7a;
const JADE = 0x5af0c8;
export const ECHOES = { at: [[0, 1.1, 2.2], [0, 1.62, 3.24]], end: [4, 5.3] };
export const RIDES = { at: [[0, 1.7, 3.1], [0, 1.45, 2.7, 3.95]], end: [4.8, 5.5] };
export const PIKES = { at: [[0, 1.75], [0, 1.5, 3]], end: [3.7, 4.8] };
export const HOMES = { at: [[0, 2.6], [0, 2.3, 4.6]], end: [5, 6.9] };
export function mortisStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg, p = run.player, i = e.sub - 1;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  switch (e.pattern) {
    // his shade stays where he stood and does as he did; awake, twice
    case 0: return string(e, q, ECHOES.at[q], ECHOES.end[q], (j) => run.zone({ k: ECHO, ...close(e, run, j & 1 ? 0.2 : 0.6, 70, 110), n: flip(j) * [1, 2][q], v: 116, w: [0.72, 0.62][q], d: ECHO_AT * [1, 2][q] + 0.3, dmg: dmg * 0.62, c: STEEL }));
    // up on his dead horse, and past his prey in a bow
    case 1: {
      const wind = (j: number) => (j ? [0.66, 0.58][q] : [0.95, 0.82][q]);
      if (i >= 0) { const T = e.t - RIDES.at[q][i] - wind(i); if (T > 0 && T < RIDE_D + dt) [e.x, e.y] = rideAt({ x: e.homeX, y: e.homeY, a: e.atk, n: e.tx, v: e.ty }, T); }
      return string(e, q, RIDES.at[q], RIDES.end[q], (j) => {
        const L = j & 1 ? 0.25 : wind(j) + 0.2, X = p.x + p.vx * L, Y = p.y + p.vy * L, D = Math.max(40, Math.hypot(X - x, Y - y)), b = Math.atan2(Y - y, X - x), o = flip(j + e.id), v = Math.max(112, D * 0.62), h = Math.sqrt(v * v - (D * D) / 4);
        // the middle of the bow lies to one side of the line between them
        const cx = Math.round((x + X) / 2 - Math.sin(b) * h * o), cy = Math.round((y + Y) / 2 + Math.cos(b) * h * o), a = Math.atan2(y - cy, x - cx), n = angDiff(a, Math.atan2(Y - cy, X - cx)), way = Math.sign(n) || 1;
        e.guardCd = 0; e.homeX = cx; e.homeY = cy; e.atk = a; e.tx = n + way * 0.85; e.ty = Math.hypot(x - cx, y - cy);
        run.zone({ k: RIDE, x: cx, y: cy, a, n: e.tx, v: e.ty, w: wind(j), d: RIDE_D + 0.1, dmg: dmg * 0.68, c: STEEL });
      });
    }
    // the spear off his back: in, and round
    case 2: return string(e, q, PIKES.at[q], PIKES.end[q], (j) => run.zone({ k: PIKE, ...close(e, run, j & 1 ? 0.2 : 0.7, 84, 90), n: flip(j + e.id), v: 178, w: [0.76, 0.64][q], d: HEAVE + HEAVE_D + 0.15, dmg: dmg * 0.62, c: STEEL }));
    // every candle in the hall burns for him
    default: return string(e, q, HOMES.at[q], HOMES.end[q], (j) => run.zone({ k: HARVEST, ...close(e, run, 0.4, 52, 110), n: flip(j), v: 205, w: [0.85, 0.72][q], d: REEL + 0.25, dmg: dmg * 0.7, c: STEEL }));
  }
}
export const STROKES = { at: [[0, 0.55, 1.1, 1.65, 2.45], [0, 0.55, 1.1, 1.65, 2.2, 2.75, 3.55]], end: [4.1, 5.1] };
export const HANDS = { at: [[0, 1.6, 3.2], [0, 1.35, 2.7, 4.05]], end: [5.2, 6] };
export const TOMES = { at: [[0, 2.1], [0, 1.85, 3.7]], end: [4.7, 6.2] };
export const DOMINOS = { at: [[0, 1.9], [0, 1.5, 3]], end: [4.2, 5.2] };
export function izakStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg, p = run.player;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  switch (e.pattern) {
    // he writes it across the floor, stroke by stroke, and then the full stop
    case 0: return string(e, q, STROKES.at[q], STROKES.end[q], (j) => {
      const end = j === STROKES.at[q].length - 1, L = j & 1 ? 0.2 : 0.65;
      run.zone({ k: STROKE, x: Math.round(p.x + p.vx * L), y: Math.round(p.y + p.vy * L), a: end ? 0 : [-0.35, 1.2, 0.5, -1.1, 0.05, 1.75][j % 6] + rand(-0.12, 0.12), n: flip(j), v: end ? 0 : 165, w: end ? [0.95, 0.84][q] : [0.76, 0.66][q], d: end ? 0.9 : 1.1, dmg: dmg * 0.56, c: JADE });
    });
    // something in the ink has fingers
    case 1: return string(e, q, HANDS.at[q], HANDS.end[q], (j) => { const o = ahead(e, run, j & 1 ? 0.25 : 0.8, 260), a = o.a + (j ? flip(j) * rand(0.5, 1.1) : 0); run.zone({ k: HAND, x: o.x, y: o.y, a, n: Math.round(o.x - Math.cos(a) * 60), v: Math.round(o.y - Math.sin(a) * 60), w: [0.84, 0.72][q], d: SCOOP + 0.45, dmg: dmg * 0.6, c: JADE }); });
    // the heaviest of them all, and it opens to both sides
    case 2: return string(e, q, TOMES.at[q], TOMES.end[q], (j) => { const o = ahead(e, run, j & 1 ? 0.3 : 0.85, 260); run.zone({ k: TOME, x: o.x, y: o.y, a: o.a, n: p.x > x === !(j & 1) ? 1 : -1, v: 0, w: [0.92, 0.8][q], d: FLIPS[1] + 0.35, dmg: dmg * 0.66, c: JADE }); });
    // one shelf knocks over the next
    default: return string(e, q, DOMINOS.at[q], DOMINOS.end[q], (j) => { const a = ahead(e, run, j & 1 ? 0.4 : 1, 999).a; run.zone({ k: DOMINO, x: Math.round(x + Math.cos(a) * 26), y: Math.round(y + Math.sin(a) * 26), a, n: 7, v: 34, w: [0.86, 0.74][q], d: shelfT(6) + 0.5, dmg: dmg * 0.62, c: JADE }); });
  }
}
export const CURTAINS = { at: [[0, 2.5], [0, 2.2, 4.4]], end: [5, 6.9] };
export const EMBERS = { n: [5, 7], v: [0.56, 0.5], w: [1, 0.86], end: [4.2, 4.7] };
export const JUDGES = { at: [[0, 2.5], [0, 2.2, 4.4]], end: [5, 6.7] };
export const SUNS = { at: [0, 3], w: 1.45, end: 5.8 };
export const PRESSES = { at: [0, 1.55, 2.6, 4.1, 5.15], w: [1.15, 0.64, 1.05, 0.64, 1.25], end: 7 };
export const HELLS = { w: 0.95, n: 5, v: 0.74, end: 5.4 };
export const DRAKES = { at: [0, 0.8, 1.6, 2.7, 3.3, 3.9], w: 1.08, end: 5.9 };
export function valzerStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg, p = run.player, i = e.sub - 1, c = HUES[e.phase];
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  switch (e.pattern) {
    // a wall of fire goes before him, and he comes through it
    case 0: {
      const w = [0.8, 0.68][q], T = i >= 0 ? e.t - CURTAINS.at[q][i] - w : -9;
      go(e, T, 0.45, RIP - 0.45, dt);
      return string(e, q, CURTAINS.at[q], CURTAINS.end[q], (j) => { const o = ahead(e, run, 0.5, 999), v = [92, 104][q], R = VEIL_FROM + v * RIP - 24; e.guardCd = 0; e.tx = x + Math.cos(o.a) * R; e.ty = y + Math.sin(o.a) * R; run.zone({ k: CURTAIN, x, y, a: o.a, n: flip(j), v, w, d: RIP + 0.3, dmg: dmg * 0.7, c }); });
    }
    // sparks from the hem of his cloak hang in the air until he shuts his hand
    case 1: {
      const n = EMBERS.n[q], v = EMBERS.v[q];
      return string(e, q, [0], EMBERS.end[q], () => run.zone({ k: EMBER, x: Math.round(p.x + p.vx * 0.5), y: Math.round(p.y + p.vy * 0.5), a: rand(0, TAU), n, v, w: EMBERS.w[q], d: (n - 1) * v + 0.3, dmg: dmg * 0.52, c }));
    }
    // all the fire there is, in one blade
    case 2: return string(e, q, JUDGES.at[q], JUDGES.end[q], (j) => run.zone({ k: JUDGE, ...close(e, run, j & 1 ? 0.3 : 0.9, 70, 60), n: flip(j), v: 300, w: [1.12, 0.96][q], d: SURGE_D + 0.1, dmg: dmg * 0.74, c }));
    // he hangs a sun in the hall, and cuts it in two
    case 3: {
      const T = i >= 0 ? e.t - SUNS.at[i] - SUNS.w : -9;
      go(e, T, -0.05, 0.13, dt);
      return string(e, q, SUNS.at, SUNS.end, () => { const o = ahead(e, run, 0.3, 150), D = clamp(o.d, 84, 150), X = Math.round(x + Math.cos(o.a) * D), Y = Math.round(y + Math.sin(o.a) * D); e.guardCd = 0; e.tx = X + Math.cos(o.a) * 74; e.ty = Y + Math.sin(o.a) * 74; run.zone({ k: SUN, x: X, y: Y, a: o.a, n: x, v: y, w: SUNS.w, d: BURST + 0.3, dmg: dmg * 0.7, c }); });
    }
    // he does not hurry
    case 4: return string(e, q, PRESSES.at, PRESSES.end, (j) => run.zone({ k: PRESS, ...close(e, run, 0.25, 72, 130), n: flip(j), v: 122, w: PRESSES.w[j], d: PRESS_D + 0.2, dmg: dmg * (j === 4 ? 0.74 : 0.62), c }));
    // the blade in the floor, and the floor on fire
    case 6: return string(e, q, [0], HELLS.end, () => run.zone({ k: HELL, ...close(e, run, 0.3, 60, 90), n: HELLS.n, v: HELLS.v, w: HELLS.w, d: (HELLS.n - 1) * HELLS.v + 0.95, dmg: dmg * 0.7, c }));
    // the fire takes wing
    default: return string(e, q, DRAKES.at, DRAKES.end, (j) => { const o = ahead(e, run, j & 1 ? 0.25 : 0.7, 300); run.zone({ k: DRAKE, x: o.x, y: o.y, a: o.a + flip(j) * rand(1, 1.9), n: x, v: y - 20, w: DRAKES.w, d: 0.95, dmg: dmg * 0.6, c }); });
  }
}

// ---------------- warnings on the floor ----------------
export function keepFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk), live = e.state === 'strike', i = Math.floor(e.sub), k = live ? 1 : clamp(e.t / keepWind(e), 0, 1);
  const lane = (a: number, L: number, wd: number, q: number) => {
    const u = Math.cos(a), v = Math.sin(a), h = q > 0.7 && blink ? 0xffffff : 0xff5464;
    g.quad(e.x, e.y, a, 0, -wd, L, wd * 2, 0xff3040, 0.12 + q * 0.2, 1, true);
    for (const o of [-wd, wd]) g.line(e.x - v * o, e.y + u * o, e.x + u * L - v * o, e.y + v * L + u * o, h, 0.8);
  };
  const spot = (x: number, y: number, R: number, q: number) => { g.ellipse(x, y, R, R * 0.86, 0xff3040, 0.12 + q * 0.2, true); g.ring(x, y, R, 1.4, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.9, 0.86); g.ring(x, y, R * q, 1, 0xffffff, 0.55, 0.86); };
  const ahead = (R: number, q: number) => spot(e.x + c * R * 0.56, e.y + s * R * 0.56, R * 0.66, q);
  if (live) {
    if (e.type === 'bones' && i === 1) ahead(HACK_R, clamp((e.t - HACKS[0]) / (HACKS[1] - HACKS[0]), 0, 1));
    if (e.type === 'garg' && e.t > UP_T * 0.6 && e.t < UP_T + OVER_T + DOWN_T) { const q = clamp((e.t - UP_T) / (OVER_T + DOWN_T), 0, 1); spot(e.x, e.y + 3, STONE_R, q); }
    if (e.type === 'dread') { if (i === 1) ahead(EDGE_R, clamp((e.t - EDGES[0]) / (EDGES[1] - EDGES[0]), 0, 1)); if (i === 2 && e.t < EDGES[2] + LUNGE_T) lane(e.atk, LUNGE_L + 14, 9, clamp((e.t - EDGES[1]) / (EDGES[2] - EDGES[1]), 0, 1)); }
    if (e.type === 'mimic' && e.t > HOPS[2] + HOP_T * 0.6 && e.t < SPILL) g.ring(e.x, e.y, 16 + (SPILL - e.t) * 40, 1.4, blink ? 0xffffff : 0xffc850, 0.9, 0.86);
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'bones') ahead(HACK_R, k);
  else if (e.type === 'imp') { lane(e.atk, 160, 2.5, k); if (e.elite) for (const o of [-0.22, 0.22]) g.line(e.x, e.y, e.x + Math.cos(e.atk + o) * 160, e.y + Math.sin(e.atk + o) * 160, 0xff5464, 0.6); }
  else if (e.type === 'garg') g.ring(e.x, e.y + 4, 12 + (1 - k) * 12, 1.4, blink ? 0xffffff : 0xff5464, 0.8, 0.8);
  else if (e.type === 'dread') ahead(EDGE_R, k);
  else if (e.type === 'mimic') lane(e.atk, HOP_L * 1.8, 7, k);
}

// ---------------- seen and heard ----------------
export function keepShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk);
  if (t === 'gate') { if (Math.random() < 0.16) fx.spawn(PK.Spark, e.x + rand(-13, 13), e.y + rand(-4, 14), 0, rand(-34, -14), rand(0.5, 0.9), Math.random() < 0.3 ? 0xffffff : KEEP_C.gate, { s: 2 }); return; }
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t as Exclude<Foe, 'gate'>}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'bones') { for (let i = 0; i < HACKS.length; i++) if (at(HACKS[i])) { sfx.cue('lg_slash', 0.65, 1.1 + i * 0.1); fx.dust(e.x + c * 14, e.y + s * 14 + 4, 3); } }
  else if (t === 'imp') { if (at(0)) { sfx.cue('dc_fork', 0.8); fx.light(e.x + c * 14, e.y + s * 14, 34, KEEP_C.imp, 0.9, 0.14); fx.sparks(e.x + c * 14, e.y + s * 14, e.atk, 0.5, 6, 130, 0xffb060, 0xffffff, 0.2); } }
  else if (t === 'garg') {
    if (at(0)) { sfx.cue('dc_wings', 0.8); fx.dust(e.x, e.y + 6, 7); }
    if (at(UP_T + OVER_T)) sfx.cue('dc_dive', 0.7);
    if (at(UP_T + OVER_T + DOWN_T)) { sfx.cue('dc_stonefall', 1); run.shake(5); fx.ring(e.x, e.y + 4, 6, STONE_R + 14, 0.25, 0xd0dcf8, 3, 0.86); fx.dust(e.x, e.y + 5, 12); for (let i = 0; i < 6; i++) fx.spawn(PK.Chunk, e.x, e.y, rand(-70, 70), rand(-80, -30), 0.55, 0x8a9cc4, { s: 3 }); }
  } else if (t === 'dread') {
    for (let i = 0; i < 2; i++) if (at(EDGES[i])) { sfx.cue('dc_edge', 0.8, 1 - i * 0.08); fx.dust(e.x + c * 20, e.y + s * 20 + 4, 4); }
    if (at(EDGES[2])) { sfx.cue('dc_edge', 1, 0.8); fx.tracer(e.x, e.y, e.x + c * LUNGE_L, e.y + s * LUNGE_L, KEEP_C.dread, 5, 0.18); run.shake(2.5); }
  } else if (t === 'mimic') {
    for (let i = 0; i < HOPS.length; i++) if (at(HOPS[i] + HOP_T)) { sfx.cue('dc_chest', 0.7, 0.95 + i * 0.07); fx.dust(e.x, e.y + 6, 4); }
    if (at(SPILL)) { sfx.cue('dc_coins', 0.9); fx.light(e.x, e.y - 4, 50, KEEP_C.mimic, 1, 0.2); fx.sparks(e.x, e.y - 6, -Math.PI / 2, 1.4, 12, 150, 0xffd870, 0xffffff, 0.35); }
  } else if (at(0)) fx.light(e.x, e.y - 8, 34, KEEP_C.witch, 0.8, 0.2);
}
