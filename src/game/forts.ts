// World Legacy, stage 3: the orc fortress. What its foes do, their warnings on the floor, what each screen shows and plays
// for them, and when the blows of the smith and of the warchief fall. They live by the same rules as the folk of the open country
// (legacy.ts hands them on to here); forges.ts holds the blows, fortsArt.ts how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, go, string } from './blows';
import { ANVIL, BRAND, BRAND_AT, CAST, HAUL, DRAG_RUN, DROP_AT, FETCH, GUST, KNOCK, KNOCK_AIM, LUNGE, POLE, POLE_D, POLE_L, REAP, RIP, RUSH, RUSH_D, SLAG, SMELT, SPLIT, STEAM, clodT, poleAt } from './forges';
import { standBack } from './heavens';
import type { Run } from './run';

type Foe = 'bulwark' | 'axer' | 'bolter' | 'founder' | 'direwolf' | 'flail';
const FOES: EType[] = ['bulwark', 'axer', 'bolter', 'founder', 'direwolf', 'flail'];
export const isForts = (t: EType) => FOES.includes(t);
export const FORTS: Record<Foe, number> = { bulwark: 0x7ab0e8, axer: 0xff6a5a, bolter: 0xffd060, founder: 0xff9a3a, direwolf: 0xa8b4d0, flail: 0xc89ae8 };

const REST: Record<Foe, [number, number]> = { bulwark: [1.2, 2], axer: [1.6, 2.4], bolter: [1.5, 2.3], founder: [1.9, 2.8], direwolf: [1.3, 2.1], flail: [1.7, 2.5] };
const KEEP: Record<Foe, number> = { bulwark: 40, axer: 62, bolter: 132, founder: 116, direwolf: 70, flail: 66 };
export const fortsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the shield is driven forward, then the blade comes over it */
export const RAM_L = 54, RAM_T = 0.3, CHOP = 0.66, CHOP_R = 34, BULWARK_END = 0.95;
/** two axes, and the orc goes round with them */
export const WHIRL_R = 25, WHIRL_T = 1.25, WHIRL_V = 118;
/** two bolts, the second a breath after the first */
export const SHOTS = [0.02, 0.34], BOLT_V = 200;
/** the wolf: two leaps, where each begins, how long it flies */
export const LEAPS = [0, 0.62], LEAP_T = 0.4, LEAP_L = 82, LEAP_R = 16, WOLF_END = 1.15;
/** the ball: when it lands, how far out, how wide; when it is dragged home and how long that takes */
export const BALL_AT = 0.15, BALL_L = 80, BALL_R = 20, DRAG = 0.55, DRAG_T = 0.4, FLAIL_END = 1.1;
/** where the ball is, as a share of the chain */
export const ballOut = (t: number) => (t < BALL_AT ? ease.inQuad(clamp(t / BALL_AT, 0, 1)) : t < DRAG ? 1 : 1 - ease.inOutCubic(clamp((t - DRAG) / DRAG_T, 0, 1)) * 0.86);

export function fortsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  const touch = (R: number, k = 1) => { if (e.struck || Math.hypot(p.x - e.x, p.y - e.y) > e.r + R) return; e.struck = true; strike(k); };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.75 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'direwolf' ? 1.1 : t === 'bolter' || t === 'founder' ? 0.6 : 0.3);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      if (t === 'founder') run.zone({ k: SLAG, x: Math.round(p.x + p.vx * 0.35), y: Math.round(p.y + p.vy * 0.35), a: toP, n: e.elite ? 3 : 1, v: 0, w: fortsWind(e) + 0.5, d: 2.2, dmg: e.dmg, c: FORTS.founder });
      break;
    }
    case 'windup':
      if (e.t < fortsWind(e) * (t === 'bolter' ? 0.8 : 0.68)) { e.atk = toP; e.face = toP; }
      if (e.t < fortsWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'bulwark') {
        if (e.t < RAM_T) { const v = (RAM_L / RAM_T) * 1.5 * (1 - (e.t / RAM_T) ** 2); e.x += Math.cos(e.atk) * v * dt; e.y += Math.sin(e.atk) * v * dt; touch(7, 0.7); }
        else if (e.t < CHOP - 0.16) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9); e.face = e.atk; }
        if (e.state === 'strike' && !i && e.t >= CHOP) { e.sub = 1; if (d < CHOP_R + 5 && Math.abs(angDiff(e.atk, toP)) < 1) strike(); }
        if (e.state === 'strike' && e.t > BULWARK_END) e.toRecover(0.7);
      } else if (t === 'axer') {
        // round and round, slower and slower
        const f = clamp(e.t / WHIRL_T, 0, 1), v = WHIRL_V * (1 - f * f), turn = 1.7 * dt;
        e.atk += clamp(angDiff(e.atk, toP), -turn, turn);
        e.x += Math.cos(e.atk) * v * dt;
        e.y += Math.sin(e.atk) * v * dt;
        const n = Math.floor(e.t / 0.36);
        if (n > i) { e.sub = n; e.struck = false; }
        if (f < 0.88 && !e.struck && d < WHIRL_R + 6) { e.struck = true; strike(0.75); }
        if (e.state === 'strike' && f >= 1) e.toRecover(1.1);
      } else if (t === 'bolter') {
        if (i === 1 && e.t < SHOTS[1] - 0.1) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9); e.face = e.atk; }
        if (i < SHOTS.length && e.t >= SHOTS[i]) {
          e.sub = i + 1;
          for (const o of e.elite ? [-0.16, 0, 0.16] : [0]) run.enemyShot(e.x + Math.cos(e.atk) * 16, e.y + Math.sin(e.atk) * 16 - 2, Math.cos(e.atk + o) * BOLT_V, Math.sin(e.atk + o) * BOLT_V, e.dmg, 4, FORTS.bolter, undefined, true);
        }
        if (e.t > 0.6) e.toRecover(0.6);
      } else if (t === 'direwolf') {
        if (i + 1 < LEAPS.length && e.t >= LEAPS[i + 1] - 0.18) { e.sub = i + 1; e.struck = false; e.atk = toP; e.face = toP; e.homeX = e.x; e.homeY = e.y; }
        const j = Math.floor(e.sub), u = clamp((e.t - LEAPS[j]) / LEAP_T, 0, 1);
        if (u > 0) { const f = ease.inOutSine(u); e.x = e.homeX + Math.cos(e.atk) * LEAP_L * f; e.y = e.homeY + Math.sin(e.atk) * LEAP_L * f; if (u > 0.72 && u < 1) touch(LEAP_R - 8); }
        if (e.state === 'strike' && e.t > WOLF_END) e.toRecover(0.6);
      } else if (t === 'flail') {
        const o = ballOut(e.t), x = e.x + Math.cos(e.atk) * BALL_L * o, y = e.y + Math.sin(e.atk) * BALL_L * o, D = Math.hypot(p.x - x, p.y - y);
        if (!i && e.t >= BALL_AT) { e.sub = 1; if (D < BALL_R + 4) strike(); }
        // on its way home it takes along whoever stands in the way
        if (e.state === 'strike' && i && e.t > DRAG + 0.04 && e.t < DRAG + DRAG_T && !e.struck && D < 13) { e.struck = true; strike(0.6); }
        if (e.state === 'strike' && e.t > FLAIL_END) e.toRecover(0.9);
      } else if (e.t > 0.55) e.toRecover(0.6);
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' games: q is 0 as they come, 1 once they have woken ----------------
const FIRE = 0xffa04a, HORDE = 0xff6a5a;
export const MELTS = { at: [[0, 0.95, 1.9], [0, 0.78, 1.56, 2.34]], end: [4.1, 4.4] };
export const BRANDS = { at: [[0, 0.62, 1.24, 1.86], [0, 0.52, 1.04, 1.56, 2.08, 2.6]], end: [4.3, 4.9] };
/** steam, then out of it: once, awake twice */
export const VENTS = { at: [[0, 0.72, 2.2, 2.92], [0, 0.6, 1.24, 2.7, 3.3, 3.94]], end: [4.3, 5.2] };
export const ANVILS = { at: [[0, 2.5], [0, 2.15, 4.3]], end: [5.1, 6.7] };
export const CASTS = { at: [[0, 2.3], [0, 1.95, 3.9]], end: [4.6, 6] };
export function durganStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg, p = run.player, i = e.sub - 1;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  const lunge = (T: number, w: number) => { const o = ahead(e, run, T, 215), L = clamp(o.d - 44, 4, 175); e.guardCd = 0; e.tx = x + Math.cos(o.a) * L; e.ty = y + Math.sin(o.a) * L; run.zone({ k: LUNGE, x, y, a: o.a, n: 0, v: o.d, w, d: 0.35, dmg: dmg * 0.8, c: FIRE }); };
  switch (e.pattern) {
    // every swing spills some of it, and the floor goes on burning
    case 0: return string(e, q, MELTS.at[q], MELTS.end[q], (j) => run.zone({ k: SMELT, ...close(e, run, j & 1 ? 0.15 : 0.7, 66, 110), n: flip(j), v: 106, w: [0.74, 0.6][q], d: [2.1, 1.9][q], dmg: dmg * 0.68, c: FIRE }));
    // hammer, hammer, hammer; and each print goes off when it has had time enough
    case 1: return string(e, q, BRANDS.at[q], BRANDS.end[q], (j) => {
      const o = close(e, run, j & 1 ? 0.15 : 0.6, 52, 80), d = clamp(Math.hypot(p.x - o.x, p.y - o.y), 40, 64);
      run.zone({ k: BRAND, x: Math.round(o.x + Math.cos(o.a) * d), y: Math.round(o.y + Math.sin(o.a) * d), a: o.a, n: o.x, v: o.y, w: [0.68, 0.58][q], d: BRAND_AT + 0.15, dmg: dmg * 0.66, c: FIRE });
    });
    // nobody stays close; and then he comes himself
    case 2: {
      const step = [2, 3][q], w = [0.6, 0.54][q];
      if (i >= 0 && i % step) go(e, e.t - VENTS.at[q][i] - w, -0.12, 0.12, dt);
      return string(e, q, VENTS.at[q], VENTS.end[q], (j) => (j % step ? lunge(j % step === 1 ? 0.6 : 0.15, w) : run.zone({ k: STEAM, ...close(e, run, 0.3, 40, 120), n: 0, v: 0, w: [0.95, 0.82][q], d: 0.5, dmg: dmg * 0.55, c: 0xc88aff })));
    }
    // the anvil comes down, and he after it
    case 3: {
      const w = [1, 0.86][q], T = i >= 0 ? e.t - ANVILS.at[q][i] - w : -9;
      if (T > 0.1 && T < KNOCK - KNOCK_AIM) { const a = Math.atan2(p.y + p.vy * 0.3 - e.homeY, p.x + p.vx * 0.3 - e.homeX); e.tx = e.homeX - Math.cos(a) * 46; e.ty = e.homeY - Math.sin(a) * 46; }
      go(e, T, 0.1, KNOCK - KNOCK_AIM - 0.1, dt);
      return string(e, q, ANVILS.at[q], ANVILS.end[q], (j) => { const o = ahead(e, run, j & 1 ? 0.3 : 0.9, 200); e.guardCd = 0; e.homeX = o.x; e.homeY = o.y; run.zone({ k: ANVIL, x: o.x, y: o.y, a: o.a, n: x, v: y, w, d: KNOCK + 0.95, dmg: dmg * 0.72, c: FIRE }); });
    }
    // he lets it run over the hammer until it is as big as he is
    default: return string(e, q, CASTS.at[q], CASTS.end[q], (j) => {
      const o = close(e, run, j & 1 ? 0.4 : 1, 74, 110), d = clamp(Math.hypot(p.x - o.x, p.y - o.y), 58, 92);
      run.zone({ k: CAST, x: Math.round(o.x + Math.cos(o.a) * d), y: Math.round(o.y + Math.sin(o.a) * d), a: o.a, n: o.x, v: o.y, w: [1.1, 0.94][q], d: DROP_AT + 0.35, dmg: dmg * 0.84, c: FIRE });
    });
  }
}

/** across, back across, and straight down */
export const REAPS = { at: [[0, 0.92, 1.9], [0, 0.76, 1.52, 2.7, 3.46]], end: [3.6, 5.1] };
export const FETCHES = { at: [[0, 2.7], [0, 2.4, 4.8]], end: [5.5, 7.5] };
export const GUSTS = { at: [[0, 0.62, 1.24, 2.3, 2.92], [0, 0.52, 1.04, 1.56, 2.5, 3.02, 3.54]], end: [4.6, 5.1] };
export const POLES = { at: [[0, 2.15], [0, 1.9, 3.8]], end: [4.6, 6.1] };
export const DRAGS = { at: [[0, 1.75, 3.5], [0, 1.45, 2.9, 4.35]], end: [5.3, 6] };
export function kromStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg, i = e.sub - 1, p = run.player;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  switch (e.pattern) {
    // an axe that long needs no second try, and gets one
    case 0: {
      const down = [[2], [2, 4]][q], w = [0.8, 0.66][q];
      return string(e, q, REAPS.at[q], REAPS.end[q], (j) => run.zone(down.includes(j) ? { k: SPLIT, ...close(e, run, 0.5, 80, 60), n: 0, v: 178, w: w + 0.06, d: 0.5, dmg: dmg * 0.74, c: HORDE } : { k: REAP, ...close(e, run, j & 1 ? 0.15 : w, 76, 110), n: flip(j), v: 124, w, d: 0.35, dmg: dmg * 0.66, c: HORDE }));
    }
    // thrown past its prey, and he runs to get it back
    case 1: {
      const w = [0.82, 0.7][q], T = i >= 0 ? e.t - FETCHES.at[q][i] - w : -9;
      go(e, T, RUSH - 0.03, RUSH_D, dt);
      return string(e, q, FETCHES.at[q], FETCHES.end[q], (j) => { const o = ahead(e, run, j & 1 ? 0.25 : w, 175), v = clamp(o.d + 50, 100, 215); e.guardCd = 0; e.tx = x + Math.cos(o.a) * (v - 26); e.ty = y + Math.sin(o.a) * (v - 26); run.zone({ k: FETCH, x, y, a: o.a, n: 0, v, w, d: RIP + 0.25, dmg: dmg * 0.68, c: HORDE }); });
    }
    // even the wind of it cuts
    case 2: return string(e, q, GUSTS.at[q], GUSTS.end[q], (j) => run.zone({ k: GUST, x, y, a: ahead(e, run, j & 1 ? 0.2 : 0.85, 999).a, n: flip(j), v: 330, w: [0.66, 0.56][q], d: 1.35, dmg: dmg * 0.58, c: HORDE }));
    // the axe in the ground, and he round it with both feet: its prey stands right on his way
    case 3: {
      const w = [0.95, 0.82][q], T = i >= 0 ? e.t - POLES.at[q][i] - w : -9;
      if (T > 0 && T < POLE_D + dt) { const [X, Y] = poleAt({ x: e.homeX, y: e.homeY, a: e.atk, n: flip(i + e.id) } as Parameters<typeof poleAt>[0], T); e.x = X; e.y = Y; }
      return string(e, q, POLES.at[q], POLES.end[q], (j) => { const L = j & 1 ? 0.3 : 0.8, o = close(e, run, L, 96, 110), D = Math.hypot(p.x + p.vx * L - o.x, p.y + p.vy * L - o.y), a = o.a + flip(j + e.id) * Math.acos(clamp(D / (POLE_L * 2), 0, 1)); e.atk = a; e.homeX = Math.round(o.x + Math.cos(a) * POLE_L); e.homeY = Math.round(o.y + Math.sin(a) * POLE_L); run.zone({ k: POLE, x: e.homeX, y: e.homeY, a, n: flip(j + e.id), v: 0, w, d: POLE_D + 0.1, dmg: dmg * 0.7, c: HORDE }); });
    }
    // it scrapes along behind him, and then it comes up
    default: {
      const w = [0.95, 0.8][q], T = i >= 0 ? e.t - DRAGS.at[q][i] - w : -9;
      go(e, T, -DRAG_RUN, DRAG_RUN, dt);
      return string(e, q, DRAGS.at[q], DRAGS.end[q], (j) => { const o = ahead(e, run, j & 1 ? 0.3 : w, 230), v = clamp(o.d - 50, 6, 180); e.guardCd = 0; e.tx = x + Math.cos(o.a) * v; e.ty = y + Math.sin(o.a) * v; run.zone({ k: HAUL, x, y, a: o.a, n: flip(j), v: Math.round(v), w, d: clodT(3) + 0.12, dmg: dmg * 0.74, c: HORDE }); });
    }
  }
}

// ---------------- warnings on the floor ----------------
export function fortsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk), live = e.state === 'strike', i = Math.floor(e.sub), w = fortsWind(e), k = live ? 1 : clamp(e.t / w, 0, 1), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  const lane = (a: number, L: number, wd: number, q: number) => {
    const u = Math.cos(a), v = Math.sin(a), h = q > 0.7 && blink ? 0xffffff : 0xff5464;
    g.quad(e.x, e.y, a, 0, -wd, L, wd * 2, 0xff3040, 0.12 + q * 0.2, 1, true);
    for (const o of [-wd, wd]) g.line(e.x - v * o, e.y + u * o, e.x + u * L - v * o, e.y + v * L + u * o, h, 0.8);
  };
  const spot = (x: number, y: number, R: number, q: number) => { g.ellipse(x, y, R, R * 0.86, 0xff3040, 0.12 + q * 0.2, true); g.ring(x, y, R, 1.4, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.9, 0.86); g.ring(x, y, R * q, 1, 0xffffff, 0.55, 0.86); };
  if (live) {
    if (e.type === 'bulwark' && !i && e.t > RAM_T * 0.6) spot(e.x + c * 18, e.y + s * 18, CHOP_R * 0.62, clamp((e.t - 0.2) / (CHOP - 0.2), 0, 1));
    if (e.type === 'bolter' && i === 1) lane(e.atk, 150, 2, clamp(e.t / SHOTS[1], 0, 1));
    if (e.type === 'direwolf' && e.t < LEAPS[i] + LEAP_T) spot(e.homeX + c * LEAP_L, e.homeY + s * LEAP_L, LEAP_R, clamp((e.t - LEAPS[i] + 0.18) / (LEAP_T + 0.18), 0, 1));
    if (e.type === 'axer') g.ring(e.x, e.y + 2, WHIRL_R + 4, 1.4, blink ? 0xffffff : 0xff5464, 0.7 * (1 - clamp(e.t / WHIRL_T, 0, 1) ** 3), 0.86);
    if (e.type === 'flail' && e.t > BALL_AT && e.t < DRAG) lane(e.atk, BALL_L, 7, clamp((e.t - BALL_AT) / (DRAG - BALL_AT), 0, 1) * 0.8);
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'bulwark') lane(e.atk, RAM_L + 10, 9, k);
  else if (e.type === 'axer') { spot(e.x, e.y + 2, WHIRL_R + 4, k); lane(e.atk, 78, 5, k * 0.7); }
  else if (e.type === 'bolter') { lane(e.atk, 170, 2, k); if (e.elite) for (const o of [-0.16, 0.16]) g.line(e.x, e.y, e.x + Math.cos(e.atk + o) * 170, e.y + Math.sin(e.atk + o) * 170, hot, 0.5); }
  else if (e.type === 'direwolf') { spot(e.x + c * LEAP_L, e.y + s * LEAP_L, LEAP_R, k); g.line(e.x, e.y, e.x + c * (LEAP_L - LEAP_R), e.y + s * (LEAP_L - LEAP_R), hot, 0.6); }
  else if (e.type === 'flail') { spot(e.x + c * BALL_L, e.y + s * BALL_L, BALL_R, k); lane(e.atk, BALL_L - BALL_R, 4, k * 0.6); }
}

// ---------------- seen and heard ----------------
export function fortsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk);
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'bulwark') {
    if (at(0)) { sfx.cue('of_bash', 0.85); fx.dust(e.x, e.y + 6, 6, e.atk + Math.PI, 0.8); }
    if (at(CHOP)) { const x = e.x + c * 24, y = e.y + s * 24; sfx.cue('lg_slash', 0.85, 0.85); fx.ring(x, y, 5, 26, 0.2, 0xfff0d0, 2); fx.dust(x, y, 5); run.shake(2); }
  } else if (t === 'axer') { if (at(0) || at(0.36) || at(0.72)) sfx.cue('of_whirl', 0.75, 1 - e.t * 0.2); if (e.t < WHIRL_T * 0.8 && Math.random() < 0.5) fx.dust(e.x, e.y + 8, 1); }
  else if (t === 'bolter') { for (let i = 0; i < SHOTS.length; i++) if (at(SHOTS[i])) { sfx.cue('of_bolt', 0.6, 1.2 + i * 0.06); fx.light(e.x + c * 16, e.y + s * 16, 30, FORTS.bolter, 0.8, 0.12); } }
  else if (t === 'direwolf') {
    for (let i = 0; i < LEAPS.length; i++) { if (at(LEAPS[i])) { sfx.cue('of_leap', 0.8, 1 + i * 0.08); fx.dust(e.x, e.y + 5, 5, e.atk + Math.PI, 0.7); } if (at(LEAPS[i] + LEAP_T)) { sfx.cue('of_land', 0.8); fx.dust(e.x, e.y + 5, 7); fx.ring(e.x, e.y + 3, 4, LEAP_R + 8, 0.2, 0xd8e4ff, 2, 0.8); } }
  } else if (t === 'flail') {
    if (at(0)) sfx.cue('of_swing', 0.85);
    if (at(BALL_AT)) { const x = e.x + c * BALL_L, y = e.y + s * BALL_L; sfx.cue('lg_heavy', 1, 0.8); fx.ring(x, y, 6, BALL_R + 14, 0.25, 0xffe0c0, 3); fx.dust(x, y, 12); fx.spawn(PK.Chunk, x, y, 0, -50, 0.5, 0xd0b088, { s: 2 }); run.shake(5); }
    if (at(DRAG)) sfx.cue('of_chain', 0.7);
    if (e.t > DRAG && e.t < DRAG + DRAG_T && Math.random() < 0.5) { const o = ballOut(e.t); fx.dust(e.x + c * BALL_L * o, e.y + s * BALL_L * o + 4, 1); }
  } else if (at(0)) fx.light(e.x, e.y - 8, 34, FORTS.founder, 0.8, 0.2);
}
