// World Legacy, stage 3: the orc fortress. What its foes do, their warnings on the floor, what each screen shows and plays
// for them, and which games the smith and the warchief play. They live by the same rules as the folk of the open country
// (legacy.ts hands them on to here); sieges.ts holds the games, fortsArt.ts how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { play, standBack } from './heavens';
import { ALLOY, BALLISTA, FIRES, FLIP, HURL, LEAD, PIPES, SLAG, SUMO, TAIL, TRACE, TRIAD } from './sieges';
import { aside, awake, enter } from './woods';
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
export function durganStrike(e: Enemy, run: Run, q: number) {
  enter(e);
  switch (e.pattern) {
    // turn the pipes before the metal runs
    case 0: { const v = [1.05, 0.85][q]; play(e, run, q, { k: PIPES, a: q, v, w: 0.9, d: LEAD[q] + (4 + q) * 3 * v + 1.2 }, 0.8); if (e.state === 'strike') aside(e, 0, -96, 0.9); return awake(e, run, 2, 0xffb060); }
    // every fire has two neighbours
    case 1: play(e, run, q, { k: FIRES, a: q, w: 0.9, d: [10, 11.5][q] }, 0.85); if (e.state === 'strike') aside(e, 0, -112, 0.9); return awake(e, run, 1.8, 0xffb060);
    // two metals make a third
    case 2: { const n = [4, 5][q], v = [3, 2.7][q]; play(e, run, q, { k: ALLOY, a: q, n, v, w: 0.9, d: n * v + 0.05 }, 0.8); if (e.state === 'strike') aside(e, 0, -108, 0.9); return; }
    // a plate bears a foot once
    case 3: play(e, run, q, { k: TRACE, a: q, w: 1, d: [9, 10.5][q] }, 0.8); if (e.state === 'strike') aside(e, 0, [-90, -104][q], 0.9); return awake(e, run, 2, 0xffb060);
    // stand behind it and let go
    default: { const n = [6, 9][q], v = [1.35, 1.05][q]; play(e, run, q, { k: BALLISTA, a: q, n, v, w: 0.9, d: (n - 1) * v + [4.4, 3.9][q] + 0.9 }, 0.85); if (e.state === 'strike') aside(e, -92, -74, 0.9); }
  }
}

export function kromStrike(e: Enemy, run: Run, q: number) {
  enter(e);
  switch (e.pattern) {
    // sword, axe, spear
    case 0: { const n = [4, 5][q], v = [2.6, 2.2][q]; play(e, run, q, { k: TRIAD, a: q, n, v, w: 0.9, d: n * v + 0.05 }, 0.85); if (e.state === 'strike') aside(e, 0, -112, 0.9); return awake(e, run, 1.6, 0xff8a70); }
    // so many axes, and one wheel
    case 1: play(e, run, q, { k: HURL, a: q, n: [6, 8][q], w: 0.9, d: [10, 11.5][q] }, 0.8); if (e.state === 'strike') aside(e, 0, -112, 0.9); return awake(e, run, 1.6, 0xff8a70);
    // out of the ring with them
    case 2: { const n = [3, 5][q], v = [2.6, 1.9][q]; play(e, run, q, { k: SUMO, a: q, n, v, w: 0.8, d: [11, 13.5][q] }, 0.85); if (e.state === 'strike') aside(e, 0, -108, 0.9); return; }
    // whose floor is it?
    case 3: play(e, run, q, { k: FLIP, a: q, w: 0.9, d: [9.2, 10.2][q] }, 0.85); if (e.state === 'strike') aside(e, 0, -98, 0.9); return;
    // never the head
    default: play(e, run, q, { k: TAIL, a: q, n: [5, 7][q], w: 0.9, d: [10.5, 12.5][q] }, 0.8); if (e.state === 'strike') aside(e, 0, -132, 0.9);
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
