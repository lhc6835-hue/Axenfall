// The foes and the three bosses of the Christmas world: what they do, their warnings on the floor, and what each
// screen shows and plays for them, read off their own clocks so that co-op looks the same. yuleArt.ts is how they look.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Cue } from '../engine/sounds';
import { sector } from './boss';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { AWAKE, AWAKE_T, poiseOf } from './kings';
import type { Run } from './run';
import { DROP, LINE, SWEEP } from './zones';

type Foe = 'snow' | 'cookie' | 'cane' | 'box' | 'bell' | 'bulb' | 'sled';
type Boss = 'bigbox' | 'bigbell' | 'xtree';
const FOES: EType[] = ['snow', 'cookie', 'cane', 'box', 'bell', 'bulb', 'sled'];
export const YULE_BOSSES: EType[] = ['bigbox', 'bigbell', 'xtree'];
export const isYule = (t: EType) => FOES.includes(t) || YULE_BOSSES.includes(t);
/** the colours of the lights on the string */
export const LIGHTS = [0xff4a4a, 0xffd04a, 0x5ae07a, 0x5ab8ff, 0xff8ad8];

// ---------------- the lesser foes ----------------
const ROLL = 0.5, HOP = 0.46, CHARGE = 0.5, TOLL = 0.42, STRING = 0.075;
/** how far each likes to stand off; 0 comes right up */
const KEEP: Record<Foe, number> = { snow: 0, cookie: 0, cane: 112, box: 0, bell: 82, bulb: 150, sled: 0 };
const REST: Record<Foe, [number, number]> = { snow: [0.9, 1.6], cookie: [1, 1.7], cane: [1.4, 2.1], box: [0.9, 1.5], bell: [2, 2.9], bulb: [2.4, 3.3], sled: [1.6, 2.4] };
const strung = (e: Enemy) => (e.elite ? 9 : 6);
export const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, keep = KEEP[t];
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      e.sawOut = Math.max(0, e.sawOut - dt);
      const sp = e.spec.spd * (e.elite ? 0.92 : 1), mv = !keep ? 1 : d > keep + 14 ? 1 : d < keep - 16 ? -0.8 : 0, strafe = keep ? Math.sin(e.bob * 0.15 + e.id) * 0.65 : 0;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0 || d > e.spec.range + (keep ? 40 : 0)) break;
      if (run.attackers() >= run.attackCap() || (keep && run.hostileShots() >= run.shotCap() - 2) || (t === 'cane' && e.sawOut > 0)) {
        e.cd = rand(0.25, 0.6);
        break;
      }
      e.state = 'windup';
      e.t = 0;
      e.atk = toP;
      e.chain = t === 'sled' ? (e.elite ? 2 : 1) : t === 'snow' && e.elite ? 2 : 0;
      aimHop(e, run, d, toP);
      break;
    }
    case 'windup': {
      const wu = foeWind(e), lock = t === 'snow' || t === 'sled' ? 0.62 : t === 'bulb' ? 0.8 : 1;
      if (e.t < wu * lock) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (t === 'cookie' ? 3 : 7));
      if (t === 'snow' || t === 'sled') {
        e.x -= Math.cos(e.atk) * 14 * dt;
        e.y -= Math.sin(e.atk) * 14 * dt;
      }
      if (e.t < wu) break;
      e.state = t === 'box' ? 'air' : 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    }
    case 'air': {
      const f = clamp(e.t / HOP, 0, 1);
      e.x = e.homeX + (e.tx - e.homeX) * f;
      e.y = e.homeY + (e.ty - e.homeY) * f;
      e.z = Math.sin(f * Math.PI) * 34;
      if (f < 1) break;
      e.z = 0;
      const n = e.elite ? 10 : 6, off = rand(0, TAU);
      for (let i = 0; i < n; i++) shot(run, e.x, e.y, off + (i / n) * TAU, 78, e.dmg * 0.55, 2.5, LIGHTS[i % 5]);
      if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + 13) run.meleeStrike(e, e.dmg, e.x, e.y);
      if (e.state === 'air') e.toRecover(0.55);
      break;
    }
    case 'strike': {
      if (t === 'snow' || t === 'sled') {
        const v = t === 'snow' ? 205 : 300, dur = t === 'snow' ? ROLL : CHARGE;
        e.x += Math.cos(e.atk) * v * dt;
        e.y += Math.sin(e.atk) * v * dt;
        if (!e.struck && d < e.r + 9) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r);
        }
        if (e.state !== 'strike' || e.t < dur) break;
        if (e.chain-- > 0) {
          // it wheels round and comes again
          e.state = 'windup';
          e.t = foeWind(e) * 0.3;
          e.atk = toP;
        } else e.toRecover(0.6);
      } else if (t === 'cookie') {
        if (!e.struck) {
          e.struck = true;
          const cx = e.x + Math.cos(e.atk) * 13, cy = e.y + Math.sin(e.atk) * 13, n = e.elite ? 12 : 8;
          if (Math.hypot(p.x - cx, p.y - cy) < COOKIE + 5) run.meleeStrike(e, e.dmg, cx, cy);
          for (let i = 0; i < n; i++) shot(run, cx, cy, e.atk + ((i + 0.5) / n) * TAU, 84, e.dmg * 0.45, 2.2, 0xd89850);
        }
        if (e.state === 'strike' && e.t > 0.3) e.toRecover(0.6);
      } else if (t === 'cane') {
        if (!e.struck) {
          e.struck = true;
          for (const o of e.elite ? [-0.36, 0, 0.36] : [0]) run.sawShot(e, e.atk + o);
          e.sawOut = 2.6;
        }
        if (e.t > 0.3) e.toRecover(0.3);
      } else if (t === 'bell') {
        const n = e.elite ? 3 : 2;
        if (e.sub < n && e.t >= e.sub * TOLL) {
          e.sub++;
          run.wave(e.x, e.y, e.r + 2, 96, e.elite ? 120 : 96, e.dmg * 0.8, 0xffd878);
        }
        if (e.sub >= n && e.t > n * TOLL) e.toRecover(0.5);
      } else {
        const n = strung(e);
        while (e.sub < n && e.t >= e.sub * STRING) {
          const a = e.atk + (e.sub / (n - 1) - 0.5) * 0.9 * (e.id & 1 ? 1 : -1);
          shot(run, e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6, a, 138, e.dmg, 2.5, LIGHTS[e.sub % 5]);
          e.sub++;
        }
        if (e.sub >= n && e.t > n * STRING + 0.15) e.toRecover(0.5);
      }
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]);
      break;
    default:
      break;
  }
}
const COOKIE = 25;
const shot = (run: Run, x: number, y: number, a: number, v: number, dmg: number, r: number, c: number) => run.enemyShot(x, y, Math.cos(a) * v, Math.sin(a) * v, dmg, r, c);
/** where a present will come down: on the cube, as far as it can jump */
function aimHop(e: Enemy, run: Run, d: number, toP: number) {
  const reach = Math.min(d + 6, 104), lead = 0.3;
  e.tx = Math.round(e.x + Math.cos(toP) * reach + run.player.vx * lead);
  e.ty = Math.round(e.y + Math.sin(toP) * reach + run.player.vy * lead);
}

// ---------------- the bosses ----------------
const WIND: Record<Boss, number[]> = { bigbox: [0.5, 0.55, 0.6, 0.65, 0.6], bigbell: [0.75, 0.45, 0.6, 0.7, 0.7], xtree: [0.55, 0.65, 0.7, 0.6, 0.45, 0.6] };
// the box: its hops
const HOPS = [3, 5], HOP_T = [0.86, 0.68], HOP_AIR = 0.46, HOP_R = 42;
// the bell and the tree: swings, in seconds from the start of the chain
const SWINGS: Record<string, number[][]> = {
  bigbell: [[0.32, 0.78, 1.5], [0.3, 0.7, 1.1, 1.72, 2.06]],
  xtree: [[0.3, 0.7, 1.36, 1.7], [0.28, 0.62, 0.96, 1.58, 1.88, 2.44]],
};
const SWING_R: Record<string, number> = { bigbell: 54, xtree: 60 }, SWING_W = 1.35, WARN = 0.27;
const TOLLS = [3, 5], TOLL_GAP = 0.58;
const swinging = (e: Enemy) => e.state === 'strike' && ((e.type === 'bigbell' && e.pattern === 1) || (e.type === 'xtree' && e.pattern === 4));
const swingsOf = (e: Enemy) => SWINGS[e.type][e.phase ? 1 : 0];
/** how far the next blow is wound up, 0..1 */
export function yuleWind(e: Enemy) {
  if (e.state === 'windup') return clamp(e.t / (e.boss ? WIND[e.type as Boss][e.pattern] ?? 0.6 : foeWind(e)), 0, 1);
  if (swinging(e)) {
    const rem = (swingsOf(e)[e.sub] ?? Infinity) - e.t;
    return rem < WARN ? 1 - rem / WARN : 0;
  }
  return 0;
}

export function yuleUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, ph = e.phase ? 1 : 0, p = run.player;
  if (e.poise <= 0) e.poise = poiseOf(ph);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const near = t === 'xtree' ? 62 : 40, far = near + 24, mv = d > far ? 1 : d < near ? -0.5 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (ph ? 1.35 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      const k = e.pickPattern(t === 'bigbox' ? (ph ? [0, 0, 1, 2, 3, 4] : [0, 0, 1, 2, 3]) : t === 'bigbell' ? [0, 1, 1, 2, 3, 4] : ph ? [0, 1, 2, 3, 4, 4, 5] : [0, 1, 2, 3, 4, 4]);
      e.startWindup(k, toP, run);
      e.marks = [];
      if (t === 'bigbell' && k === 4) for (let i = 0, a = rand(0, TAU); i < (ph ? 5 : 3); i++, a += TAU / (ph ? 5 : 3)) e.marks.push(p.x + Math.cos(a) * 74, p.y + Math.sin(a) * 62);
      break;
    }
    case 'windup': {
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      const melee = (t === 'bigbell' && e.pattern === 1) || (t === 'xtree' && e.pattern === 4);
      if (melee && d > 38) {
        e.x += Math.cos(toP) * 300 * dt;
        e.y += Math.sin(toP) * 300 * dt;
      }
      if (e.t < WIND[t][e.pattern]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = true;
      break;
    }
    case 'strike':
      if (t === 'bigbox') boxStrike(e, run, d, ph);
      else if (t === 'bigbell') bellStrike(e, run, dt, d, toP, ph);
      else treeStrike(e, run, dt, d, toP, ph);
      break;
    case 'recover':
      e.z = Math.max(0, e.z - dt * 260);
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = ph ? rand(0.25, 0.55) : rand(0.5, 0.9);
      break;
    default:
      break;
  }
}

function boxStrike(e: Enemy, run: Run, d: number, ph: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // from mark to mark: the lid rattles, it leaps, it lands on whoever is slow
    const step = HOP_T[ph], n = HOPS[ph], i = Math.min(n, Math.floor(e.t / step)), q = e.t - i * step, wait = step - HOP_AIR;
    if (i >= n) return e.z = 0, e.toRecover(0.9);
    if (e.struck && (e.sub === 0 ? i === 0 : i >= e.sub)) {
      e.struck = false;
      e.sub = i + 0.5;
      e.homeX = e.x;
      e.homeY = e.y;
      const a = Math.atan2(p.y - e.y, p.x - e.x), L = Math.min(150, d + 4);
      e.tx = Math.round(e.x + Math.cos(a) * L + p.vx * 0.32);
      e.ty = Math.round(e.y + Math.sin(a) * L + p.vy * 0.32);
    }
    if (e.struck || q < wait) return;
    const f = clamp((q - wait) / (HOP_AIR - 0.03), 0, 1);
    e.x = e.homeX + (e.tx - e.homeX) * ease.inOutSine(f);
    e.y = e.homeY + (e.ty - e.homeY) * ease.inOutSine(f);
    e.z = Math.sin(f * Math.PI) * 62;
    if (f < 1) return;
    e.z = 0;
    e.struck = true;
    e.sub = i + 1;
    run.wave(e.x, e.y, e.r + 6, 118, ph ? 150 : 104, e.dmg * 0.6, 0xffd070);
    if (Math.hypot(p.x - e.x, p.y - e.y) < HOP_R) run.meleeStrike(e, e.dmg, e.x, e.y);
  } else if (e.pattern === 1) {
    // the lid opens and out they come
    const n = ph ? 11 : 7;
    while (e.sub < n && e.t >= e.sub * 0.12) {
      const a = rand(0, TAU), R = e.sub ? rand(24, 78) : 0;
      run.lobShot(e.x, e.y - e.r, p.x + p.vx * 0.4 + Math.cos(a) * R, p.y + p.vy * 0.4 + Math.sin(a) * R, e.dmg * 0.5, 0.95 + (e.sub % 3) * 0.12, LIGHTS[e.sub % 5], 6);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.12 + 0.4) e.toRecover(0.6);
  } else if (e.pattern === 2) {
    // ribbons, tied crosswise over the spot where its prey stands
    const n = ph ? 4 : 2, gap = 0.62;
    if (e.sub < n && e.t >= e.sub * gap) {
      const a = e.atk + e.sub * (TAU / 8) * (e.sub & 1 ? 1 : 0.5);
      for (const o of [0, TAU / 4]) run.zone({ k: LINE, x: p.x + p.vx * 0.2, y: p.y + p.vy * 0.2, a: a + o, n: 0, v: 9, w: 0.86, d: 0, dmg: e.dmg * 0.75, c: e.sub & 1 ? 0xffd36a : 0xff5a5a });
      e.sub++;
    }
    if (e.sub >= n && e.t > n * gap + 0.5) e.toRecover(0.6);
  } else if (e.pattern === 3) {
    const n = ph ? 5 : 3, m = ph ? 16 : 13;
    if (e.sub < n && e.t >= e.sub * 0.36) {
      // a gap in every ring, never in the same place
      const hole = Math.floor(rand(0, m));
      for (let i = 0; i < m; i++) if (i !== hole && i !== (hole + 1) % m) shot(run, e.x, e.y, (i / m) * TAU + e.sub * 0.21, 92 + (e.sub & 1) * 24, e.dmg * 0.45, 3, LIGHTS[(i + e.sub) % 5]);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.36 + 0.3) e.toRecover(0.7);
  } else pieces(e, run, 9, 0.2, LIGHTS);
}

/** pieces fall on marked ground, the first right where the cube is going */
function pieces(e: Enemy, run: Run, n: number, gap: number, cs: number[]) {
  const p = run.player;
  while (e.sub < n && e.t >= e.sub * gap) {
    const a = rand(0, TAU), R = e.sub % 3 ? rand(30, 92) : 0;
    run.zone({ k: DROP, x: p.x + p.vx * 0.5 + Math.cos(a) * R, y: p.y + p.vy * 0.5 + Math.sin(a) * R * 0.8, a: Math.floor(rand(0, 28)), n: 0, v: 0, w: 0.86, d: 0, dmg: e.dmg * 0.7, c: cs[e.sub % cs.length] });
    e.sub++;
  }
  if (e.sub >= n && e.t > n * gap + 0.6) e.toRecover(0.5);
}

/** a chain of swings, each shown just before it lands */
function swings(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const at = swingsOf(e), R = SWING_R[e.type];
  if (e.sub >= at.length) {
    if (e.t > at[at.length - 1] + 0.35) e.toRecover(0.8);
    return;
  }
  const rem = at[e.sub] - e.t;
  if (rem > 0.12) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9);
  if (rem > 0.06 && d > 40) {
    const v = Math.min(260, (d - 36) * 7);
    e.x += Math.cos(toP) * v * dt;
    e.y += Math.sin(toP) * v * dt;
  }
  if (rem > 0) return;
  e.sub++;
  if (d < R + 4 && Math.abs(angDiff(e.atk, toP)) < SWING_W + 0.1) run.meleeStrike(e, e.dmg * (e.sub === at.length ? 1.15 : 0.85), run.player.x, run.player.y);
}

function bellStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, ph: number) {
  if (e.pattern === 0) {
    const n = TOLLS[ph];
    if (e.sub < n && e.t >= e.sub * TOLL_GAP) {
      e.sub++;
      run.wave(e.x, e.y, e.r + 4, 128 + ph * 14, 250, e.dmg * 0.65, 0xffd878);
      if (d < e.r + 14) run.meleeStrike(e, e.dmg * 0.8, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
    }
    if (e.state === 'strike' && e.sub >= n && e.t > n * TOLL_GAP + 0.2) e.toRecover(0.8);
  } else if (e.pattern === 1) swings(e, run, dt, d, toP);
  else if (e.pattern === 2) {
    // a tune: notes in two arms, turning one way and then the other
    const n = ph ? 34 : 24;
    while (e.sub < n && e.t >= e.sub * 0.08) {
      const i = e.sub++, turn = i < n / 2 ? i : n - i;
      for (const o of ph ? [0, TAU / 3, (TAU * 2) / 3] : [0, TAU / 2]) shot(run, e.x, e.y, e.atk + 0.5 + turn * 0.27 + o, 96, e.dmg * 0.42, 2.6, i % 2 ? 0xfff0b0 : 0xffb84a);
    }
    if (e.sub >= n && e.t > n * 0.08 + 0.3) e.toRecover(0.6);
  } else if (e.pattern === 3) {
    // the two hands of the clock, one slow and one quick
    if (!e.sub) {
      e.sub = 1;
      const len = ph ? 4.2 : 3.2, w = 0.85;
      run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + 1.3, n: ph ? 2 : 1, v: -0.55, w, d: len, dmg: e.dmg * 0.6, c: 0xffc860 });
      run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + 2.6, n: 1, v: 0.95, w, d: len, dmg: e.dmg * 0.6, c: 0xfff0c0 });
    }
    if (e.t > (ph ? 4.2 : 3.4)) e.toRecover(0.6);
  } else {
    // the echo comes back from the places it marked
    const n = e.marks.length / 2;
    if (e.sub < n && e.t >= e.sub * 0.34) {
      const i = e.sub++ * 2;
      run.wave(e.marks[i], e.marks[i + 1], 4, 104, 128, e.dmg * 0.6, 0xa8d8ff);
    }
    if (e.sub >= n && e.t > n * 0.34 + 0.5) e.toRecover(0.5), (e.marks = []);
  }
}

function treeStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, ph: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // baubles, thrown by the armful
    const n = ph ? 5 : 3, m = ph ? 7 : 5;
    if (e.sub < n && e.t >= e.sub * 0.3) {
      for (let i = 0; i < m; i++) shot(run, e.x, e.y - 8, toP + (i - (m - 1) / 2) * 0.2 + (e.sub & 1 ? 0.1 : 0), 126 - Math.abs(i - (m - 1) / 2) * 7, e.dmg * 0.5, 3.4, LIGHTS[(i + e.sub * 2) % 5]);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.3 + 0.3) e.toRecover(0.6);
  } else if (e.pattern === 1) {
    const n = ph ? 13 : 8;
    while (e.sub < n && e.t >= e.sub * 0.13) {
      const a = rand(0, TAU), R = e.sub % 3 ? rand(20, 88) : 0;
      run.lobShot(e.x, e.y - e.r * 1.8, p.x + p.vx * 0.5 + Math.cos(a) * R, p.y + p.vy * 0.5 + Math.sin(a) * R, e.dmg * 0.5, 1.05, 0xffe08a, 5);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.13 + 0.5) e.toRecover(0.6);
  } else if (e.pattern === 2) {
    // garlands swung round it
    if (!e.sub) {
      e.sub = 1;
      run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + TAU / 8, n: ph ? 4 : 3, v: ph ? 0.62 : 0.58, w: 0.9, d: ph ? 4 : 3, dmg: e.dmg * 0.6, c: 0x6af08a });
    }
    const n = ph ? 6 : 3;
    if (e.sub <= n && e.t >= 0.9 + (e.sub - 1) * 0.6) {
      for (let i = 0; i < 9; i++) shot(run, e.x, e.y, (i / 9) * TAU + e.sub * 0.35, 70, e.dmg * 0.4, 2.8, LIGHTS[i % 5]);
      e.sub++;
    }
    if (e.t > (ph ? 4.9 : 3.9)) e.toRecover(0.6);
  } else if (e.pattern === 3) {
    // rays of the star: one set, then the spaces in between
    const n = ph ? 4 : 2, arms = 4, gap = 0.66;
    if (e.sub < n && e.t >= e.sub * gap) {
      for (let i = 0; i < arms; i++) run.zone({ k: LINE, x: e.x, y: e.y, a: e.atk + ((i + (e.sub & 1) / 2) / arms) * (TAU / 2), n: 0, v: 8, w: 0.85, d: 0, dmg: e.dmg * 0.7, c: 0xffe08a });
      e.sub++;
    }
    if (e.sub >= n && e.t > n * gap + 0.45) e.toRecover(0.6);
  } else if (e.pattern === 4) swings(e, run, dt, d, toP);
  else pieces(e, run, 12, 0.17, [0xff4a4a, 0x5ae07a, 0xffd04a, 0x5ab8ff]);
}

// ---------------- warnings on the floor ----------------
export function yuleFloor(g: Gfx, e: Enemy, time: number) {
  const k = yuleWind(e), blink = Math.sin(time * 40) > 0;
  const landing = (R: number, f: number) => {
    g.disc(e.tx, e.ty, R, 0xff3040, 0.1 + f * 0.16, true);
    g.ring(e.tx, e.ty, Math.max(2, R * f), 1, 0xff7080, 0.95);
    g.ring(e.tx, e.ty, R, 1, blink ? 0xffa0ac : 0xc02a3c, 1);
  };
  const lane = (L: number, w: number) => {
    const ex = e.x + Math.cos(e.atk) * L, ey = e.y + Math.sin(e.atk) * L;
    g.glowLine(e.x, e.y, ex, ey, w, 0xff3040, 0.12 + 0.16 * k);
    g.line(e.x, e.y, ex, ey, blink && k > 0.6 ? 0xffd0d4 : 0xd03044, 0.45 + k * 0.5);
  };
  if (!e.boss) {
    const f = foeWind(e);
    if (e.type === 'box' && (e.state === 'windup' || e.state === 'air')) return landing(e.r + 11, e.state === 'air' ? clamp((e.t + f) / (HOP + f), 0, 1) : (e.t / (HOP + f)));
    if (!k) return;
    if (e.type === 'snow') lane(96, 5);
    else if (e.type === 'sled') lane(156, 8);
    else if (e.type === 'cookie') {
      const cx = e.x + Math.cos(e.atk) * 13, cy = e.y + Math.sin(e.atk) * 13;
      g.disc(cx, cy, COOKIE, 0xff3040, 0.12 + k * 0.15, true);
      g.ring(cx, cy, COOKIE * k, 1, 0xff6070, 0.9);
      g.ring(cx, cy, COOKIE, 1, blink ? 0xff8090 : 0xa02030, 1);
    } else if (e.type === 'bell') g.ring(e.x, e.y, e.r + 4 + (1 - k) * 22, 1, blink && k > 0.6 ? 0xffffff : 0xffc860, 0.75);
    else if (e.type === 'bulb') {
      const n = strung(e);
      for (let i = 0; i < n; i++) {
        const a = e.atk + (i / (n - 1) - 0.5) * 0.9;
        g.line(e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, e.x + Math.cos(a) * (26 + k * 34), e.y + Math.sin(a) * (26 + k * 34), LIGHTS[i % 5], 0.25 + k * 0.5);
      }
    }
    return;
  }
  if (e.type === 'bigbox' && e.pattern === 0 && e.state === 'strike' && e.sub % 1 > 0.2) {
    const step = HOP_T[e.phase ? 1 : 0];
    return landing(HOP_R - 5, clamp((e.t % step) / step, 0, 1));
  }
  if (swinging(e) && k > 0) return sector(g, e.x, e.y, SWING_R[e.type], e.atk, SWING_W, k, blink);
  if (e.type === 'bigbell' && e.pattern === 4 && (e.state === 'windup' || e.state === 'strike'))
    for (let i = 0; i < e.marks.length; i += 2) {
      const f = e.state === 'windup' ? k * 0.6 : clamp(0.6 + (e.t - (i / 2) * 0.34) + 0.4, 0, 1);
      if (e.state === 'strike' && e.sub > i / 2) continue;
      g.disc(e.marks[i], e.marks[i + 1], 11, 0x60b0ff, 0.1 + f * 0.16, true);
      g.ring(e.marks[i], e.marks[i + 1], 11 + (1 - f) * 16, 1, blink && f > 0.6 ? 0xffffff : 0x7ac0ff, 0.9);
    }
  if (e.state !== 'windup') return;
  const c = e.type === 'bigbox' ? 0xff6a5a : e.type === 'bigbell' ? 0xffc860 : 0x6af08a;
  g.ring(e.x, e.y, e.r + 8 + k * 24, 1, blink ? 0xffffff : c, 0.8);
  g.disc(e.x, e.y, e.r + 12, c, 0.06 + k * 0.12, true);
  if (e.type === 'xtree' && e.pattern === 0) for (const o of [-0.42, 0, 0.42]) g.line(e.x, e.y, e.x + Math.cos(e.atk + o) * 90, e.y + Math.sin(e.atk + o) * 90, blink && k > 0.6 ? 0xffffff : c, 0.2 + k * 0.45);
}

// ---------------- seen and heard ----------------
export interface Seen { key: string; last: number; sub: number; broke: number }
const seen = new WeakMap<Enemy, Seen>();
const WAKE: Record<Boss, [string, string, string]> = {
  bigbox: ['선물이 열립니다', '안에 든 것이 한꺼번에 쏟아집니다', '#ffb0a0'],
  bigbell: ['열두 번째 종', '자정이 지나도 종은 멈추지 않습니다', '#ffe0a0'],
  xtree: ['모든 불이 켜집니다', '거목의 별이 깨어납니다', '#b0ffc0'],
};
const HUES: Record<Boss, number> = { bigbox: 0xff6a5a, bigbell: 0xffc860, xtree: 0x6af08a };

/** called every step for every foe of this world, on every screen */
export function yuleShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : foeShow(run, e, at)));
}
/** follow a foe's own clock: is this a new state, and has it just passed a moment in it */
export function watch(e: Enemy, tell: (q: Seen, fresh: boolean, at: (T: number) => boolean) => void) {
  let q = seen.get(e);
  const key = `${e.state}${e.boss ? e.pattern : ''}`;
  if (!q) seen.set(e, (q = { key, last: e.t, sub: 0, broke: -9 }));
  const fresh = key !== q.key || e.t < q.last - 0.12;
  if (fresh) {
    q.key = key;
    q.last = -1;
    if (e.state !== 'strike') q.sub = 0;
  }
  const last = q.last, at = (T: number) => last < T && e.t >= T;
  tell(q, fresh, at);
  q.last = e.t;
  if (e.state === 'strike') q.sub = Math.floor(e.sub);
}

function foeShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, c = e.spec.color, ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (e.state === 'strike') {
    if (e.type === 'snow') {
      if (at(0)) sfx.cue('foe_snow');
      if (Math.random() < 0.7) fx.spawn(PK.Dust, e.x - ca * e.r + rand(-3, 3), e.y + 3 + rand(-2, 2), -ca * 26 + rand(-10, 10), -sa * 26 + rand(-14, 4), rand(0.25, 0.5), 0xe8f4ff, { s: 2 });
    } else if (e.type === 'sled') {
      if (at(0)) {
        sfx.cue('foe_sled');
        fx.dust(e.x, e.y + 4, 6);
      }
      for (const o of [-4, 4]) fx.spawn(PK.Star, e.x - ca * e.r - sa * o, e.y - sa * e.r + ca * o, -ca * 40 + rand(-12, 12), -sa * 40 + rand(-12, 12), rand(0.2, 0.45), Math.random() < 0.5 ? 0xffe08a : 0xffffff, { s: 1 });
    } else if (e.type === 'cookie' && at(0)) {
      const cx = e.x + ca * 13, cy = e.y + sa * 13;
      fx.ring(cx, cy, 4, COOKIE + 3, 0.3, 0xffe0b0, 3, 0.7);
      fx.shards(cx, cy, 9, 0xc88040, 0xfff0e0, 1);
      fx.dust(cx, cy, 10);
      run.shake(3, true);
      sfx.cue('foe_cookie');
    } else if (e.type === 'cane' && at(0)) sfx.cue('foe_cane');
    else if (e.type === 'bell') {
      for (let i = 0; i < (e.elite ? 3 : 2); i++)
        if (at(i * TOLL)) {
          fx.light(e.x, e.y, 46, 0xffd070, 0.7, 0.2);
          sfx.cue('foe_bell', 1, 1 + i * 0.12);
        }
    } else if (e.type === 'bulb' && at(0)) {
      fx.light(e.x, e.y, 34, 0xffe0a0, 0.7, 0.2);
      sfx.cue('foe_bulb');
    }
  } else if (e.state === 'air') {
    if (at(0)) {
      fx.dust(e.x, e.y + 4, 5);
      sfx.cue('foe_hop');
    }
    if (at(HOP - 0.05)) {
      fx.ring(e.tx, e.ty, 3, e.r + 14, 0.25, 0xffe0a0, 2);
      fx.sparks(e.tx, e.ty, 0, Math.PI, 8, 120, 0xffd04a, 0xff5a5a, 0.3);
      fx.dust(e.tx, e.ty + 3, 6);
      sfx.cue('foe_box');
    }
  }
  void c;
}

/** what every boss with a stance shares: the stance breaking, and the moment it wakes; true while that scene runs */
export function kingly(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean, hue: number, lights: number[], wake: [string, string, string]) {
  const fx = run.fx;
  if (fresh && e.state === 'stun' && e.poise <= 0 && run.clock - q.broke > 1.5) {
    q.broke = run.clock;
    fx.pop(e.x, e.y - e.r - 14, '자세 붕괴!', '#ffe46a', 1.7, true);
    fx.ring(e.x, e.y, 6, 58, 0.4, 0xffe0a0, 3);
    fx.shards(e.x, e.y, 14, 0xffd070, hue, 1.5);
    run.shake(7, true);
    sfx.cue('guard_break');
  }
  if (e.scene() !== AWAKE) return false;
  if (at(0)) {
    run.flash(0.35);
    run.hitstop(0.14, true);
    run.shake(7, true);
    sfx.cue('fin_crack');
  }
  if (e.t < 0.95 && Math.random() < 0.7) {
    const a = rand(0, TAU), R = rand(50, 95);
    fx.spawn(PK.Star, e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, -Math.cos(a) * R * 2, -Math.sin(a) * R * 2, 0.42, lights[Math.floor(rand(0, lights.length))], { s: 2 });
  }
  if (at(0.95)) {
    run.flash(0.5, 0xfff0d8);
    run.shake(11, true);
    for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, 8 + i * 8, 110 + i * 40, 0.5 + i * 0.12, i === 1 ? hue : i ? 0xffd070 : 0xffffff, 4 - i);
    for (const c of lights) fx.sparks(e.x, e.y, 0, Math.PI, 9, 270, c, 0xffffff, 0.55);
    fx.shards(e.x, e.y, 18, hue, 0xffd070, 2);
    fx.light(e.x, e.y, 180, 0xffe0a0, 1.3, 0.7);
    sfx.cue(`wake_${e.type}` as Cue);
    run.hooks?.banner(...wake);
  }
  return true;
}

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = HUES[t], sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  if (kingly(run, e, q, fresh, at, hue, LIGHTS, WAKE[t])) return;
  if (e.state === 'windup') {
    if (at(0)) sfx.cue(`warn_${t}`, 0.9, 1 + e.pattern * 0.04);
    return;
  }
  if (e.state !== 'strike') return;
  if (swinging(e) && more) {
    const side = sub % 2 ? 1 : -1, R = SWING_R[t], end = sub === swingsOf(e).length;
    fx.crescent(e.x, e.y, R - 8, e.atk - SWING_W * side, e.atk + SWING_W * side, end ? 6 : 4, 0xffffff, 0.15);
    fx.crescent(e.x, e.y, R, e.atk - SWING_W * 0.9 * side, e.atk + SWING_W * 0.9 * side, 3, hue, 0.22);
    fx.light(e.x, e.y, 60, hue, 0.8, 0.14);
    run.shake(end ? 6 : 3, true);
    return sfx.cue(`cut_${t === 'bigbell' ? 'bigbell' : 'xtree'}`, 1, 0.94 + (sub % 3) * 0.07);
  }
  if (t === 'bigbox') {
    if (e.pattern === 0) {
      const ph = e.phase ? 1 : 0, step = HOP_T[ph];
      for (let i = 0; i < HOPS[ph]; i++) if (at(i * step + step - HOP_AIR)) fx.dust(e.x, e.y + 14, 10), sfx.cue('dash_bigbox');
      if (more) {
        fx.ring(e.x, e.y, 8, HOP_R + 14, 0.35, 0xffe0a0, 4, 0.7);
        fx.dust(e.x, e.y + 10, 24);
        fx.shards(e.x, e.y, 12, 0xd8283c, 0xffd36a, 1.4);
        fx.light(e.x, e.y, 90, 0xffa060, 1, 0.22);
        run.shake(9, true);
        sfx.cue('slam_bigbox');
      }
    } else if (more) {
      fx.light(e.x, e.y, 60, 0xffd070, 0.7, 0.14);
      if (e.pattern === 1) fx.sparks(e.x, e.y - e.r, -Math.PI / 2, 0.7, 4, 150, LIGHTS[sub % 5], 0xffffff, 0.3);
      if (e.pattern === 3) fx.ring(e.x, e.y, e.r, e.r + 20, 0.25, LIGHTS[sub % 5], 2);
      sfx.cue(e.pattern === 3 ? 'shot_bigbox' : e.pattern === 2 ? 'warn_bigbox' : 'shot_bigbox', 0.8, 1 + (sub % 4) * 0.05);
    }
  } else if (t === 'bigbell') {
    if (e.pattern === 0 && more) {
      fx.ring(e.x, e.y, 8, 54, 0.35, 0xfff0c0, 4);
      fx.light(e.x, e.y, 110, 0xffc860, 1, 0.35);
      run.shake(6, true);
      sfx.cue('slam_bigbell', 1, 1 - (sub - 1) * 0.02);
    } else if (e.pattern === 2 && more && sub % 3 === 0) sfx.cue('shot_bigbell', 0.9, NOTES[(sub / 3) % NOTES.length | 0]);
    else if (e.pattern === 4 && more) {
      const i = (sub - 1) * 2;
      if (e.marks[i] !== undefined) fx.flare(e.marks[i], e.marks[i + 1], 10, 0xd0ecff, 0.12);
      sfx.cue('foe_bell', 1, 0.8 + sub * 0.06);
    }
  } else if (more) {
    if (e.pattern === 0) {
      fx.ring(e.x, e.y, e.r, e.r + 18, 0.22, LIGHTS[sub % 5], 2);
      sfx.cue('shot_xtree', 1, 0.95 + sub * 0.04);
    } else if (e.pattern === 1) {
      fx.spawn(PK.Star, e.x, e.y - e.r * 1.8, rand(-30, 30), rand(-90, -50), 0.4, 0xffe08a, { s: 2 });
      sfx.cue('shot_xtree', 0.7, 1.2);
    } else if (e.pattern === 2 && sub > 1) sfx.cue('shot_xtree', 0.8, 0.85);
    else if (e.pattern === 3) {
      fx.light(e.x, e.y - e.r, 120, 0xffe08a, 1, 0.3);
      sfx.cue('slam_xtree', 0.9, 1 + sub * 0.04);
    }
  }
}
/** the tune of the big bell, as ratios */
const NOTES = [1.26, 1.26, 1.26, 1.26, 1.26, 1.26, 1.26, 1.498, 1, 1.122, 1.26];
void AWAKE_T;
