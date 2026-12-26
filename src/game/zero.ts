// World Arcade's last boss: the counter every machine in the hall ran on. Seven bars that make a number, nine when it
// is whole and nothing when it is done, set in a frame that breaks and then burns away. This file is what it does;
// counts.ts holds the games it plays, zeroArt.ts what it looks like, overtime.ts how it is staged.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp } from '../engine/math';
import {
  ARROWS, BRICKS, CLAIM, COUNT, NOTES, SAVE, SAVE_D, SQUEEZE, STILL, TWIN, notesTime, twinTime, wallTime,
} from './counts';
import type { Enemy } from './enemies';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';
import type { Zone } from './zones';

export { BIRTH, FALL, SHIFT };
/** scenes, in seconds: they are long 'recover' states, so co-op shows them to everyone without a word */
export const LONG: Record<number, number> = { [BIRTH]: 7, [SHIFT]: 2.6, [FALL]: 4.7 };
/** birth: the three marks become a coin, the coin goes in, bar after bar falls into place, the frame shuts, it counts up */
export const COIN = 1.25, DROP_IN = 1.75, BARS = [2.95, 2.75, 2.25, 2.0, 2.15, 2.6, 2.45], SHUT = 3.45, ROLL = 3.95, OPENS = 5.05;
export const POPS = 0.6;
/** fall: three, two, one, nothing; then the picture goes out */
export const LAST = [0.55, 1.2, 1.85, 2.5], CLOSE = 3.3, LINE_T = 3.7, DOT_T = 4.15;

export const VIOLET = 0x8a6aff, CYAN = 0x4ae4ff, PINK = 0xff4ad0, HOT = 0xff5a3a, GOLD = 0xffd060;
export const hueAt = (phase: number) => [CYAN, PINK, HOT][phase];
const RADIUS = [30, 28, 26];
export const sizeOf = (phase: number) => RADIUS[phase];

/** the number it shows */
export function numberOf(e: Enemy, time: number) {
  const sc = e.scene(), t = e.t;
  if (sc === BIRTH) return t < SHUT ? 8 : t < ROLL ? 0 : clamp(Math.floor(((t - ROLL) / (OPENS - ROLL)) * 10), 0, 9);
  if (sc === FALL) return t < LAST[0] ? 4 - Math.floor(time * 24) % 4 : t < LAST[1] ? 3 : t < LAST[2] ? 2 : t < LAST[3] ? 1 : 0;
  if (sc === SHIFT && t < POPS) return Math.floor(time * 26) % 10;
  if (e.state === 'strike' && e.pattern === 7 && e.homeX > 0) return e.homeX;
  if (e.state === 'strike' && e.pattern === 8) return clamp(9 - Math.floor(((e.t - SQ_W) / SQ_T) * 10), 0, 9);
  return clamp(Math.ceil((e.hp / e.max) * 10) - 1, 0, 9);
}

const WIND = 0.65;
export const windUp = (e: Enemy) => (e.state === 'windup' ? clamp(e.t / WIND, 0, 1) : 0);
const SQ_W = 0.9, SQ_T = 9;

/** the scenes come before everything else; true while one is playing */
export function zeroScene(e: Enemy, run: Run) {
  const sc = e.scene();
  if (sc) {
    if (e.t < LONG[sc]) return true;
    if (sc === FALL) {
      run.bossFell(e);
      return true;
    }
    e.state = 'chase';
    e.t = 0;
    e.pattern = 0;
    e.cd = sc === BIRTH ? 0.7 : 0.35;
    // each act opens with a game of its own
    e.chain = sc === BIRTH ? 0 : e.phase === 1 ? 5 : 9;
    return false;
  }
  if (e.hp > e.least() + 0.01) return false;
  if (e.phase < 2) {
    e.phase++;
    e.pattern = SHIFT;
  } else e.pattern = FALL;
  e.r = sizeOf(e.phase);
  e.state = 'recover';
  e.sub = LONG[e.pattern];
  e.t = e.stun = e.z = e.kx = e.ky = 0;
  e.marks = [];
  run.clearSky();
  return true;
}

const POOL = [[0, 1, 2, 3], [4, 5, 6, 0, 1], [7, 4, 5, 6, 2, 3, 0, 1, 7, 8]];

export function zeroUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const q = e.phase, p = run.player;
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const mv = d > 96 ? 1 : d < 66 ? -0.7 : 0, side = Math.sin(e.bob * 0.14) * 0.6, sp = e.spec.spd * (1 + q * 0.2);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * side) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * side) * sp * dt;
      if (e.cd > 0) break;
      const k = e.chain ? e.chain - 1 : e.pickPattern(POOL[q]);
      e.chain = 0;
      e.startWindup(k, toP, run);
      e.marks = [];
      break;
    }
    case 'windup':
      e.face = toP;
      if (e.pattern === 7 && d > 62) {
        e.x += Math.cos(toP) * 260 * dt;
        e.y += Math.sin(toP) * 260 * dt;
      }
      if (e.t < WIND) break;
      e.state = 'strike';
      e.t = e.sub = e.homeX = 0;
      e.struck = true;
      break;
    case 'strike':
      play(e, run, dt, d, toP, q, p.x, p.y);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = [0.8, 0.55, 0.35][q];
      break;
    default:
      break;
  }
}

/** alone, it need not wait for a game that has ended early (a room cannot tell: every screen plays its own) */
const done = (e: Enemy, run: Run, k: number) => e.t > 0.5 && !run.coop && Array.isArray(run.zones) && !run.zones.some((z) => z.k === k);

function play(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number, px: number, py: number) {
  const x = Math.round(px), y = Math.round(py), C = hueAt(q);
  const set = (z: Partial<Zone> & { k: number }) => {
    e.sub++;
    e.tx = z.x ?? x;
    e.ty = z.y ?? y;
    run.zone({ x, y, a: 0, n: 0, v: 0, w: 0.5, d: 1, dmg: e.dmg, c: C, ...z });
  };
  const stand = (X: number, Y: number, v = 240) => {
    const dx = X - e.x, dy = Y - e.y, l = Math.hypot(dx, dy), s = Math.min(l, Math.min(v, l * 8) * dt);
    if (l < 0.5) return;
    e.x += (dx / l) * s;
    e.y += (dy / l) * s;
  };
  const hold = (R: number) => {
    if (Math.abs(d - R) < 8) return;
    const s = Math.sign(d - R) * 95 * dt;
    e.x += Math.cos(toP) * s;
    e.y += Math.sin(toP) * s;
  };
  switch (e.pattern) {
    case 0: {
      // notes run in on the cube from eight sides: cut each as it touches the ring
      const n = [5, 7, 9][q], v = [0.86, 0.74, 0.64][q], T = notesTime(n, v);
      if (!e.sub) set({ k: NOTES, n, v, w: 1.15, d: T, dmg: e.dmg * 0.5 });
      hold(104);
      if (e.t > 1.15 + (n - 1) * Math.min(1.25, v + 0.12) + 0.5 || done(e, run, NOTES)) e.toRecover(0.8);
      return;
    }
    case 1: {
      // a line runs round its prey, and what it has closed in is taken
      const n = [2, 3, 4][q], T = [2.5, 2.15, 1.9][q], gap = T + 0.55;
      if (e.sub < n && e.t >= e.sub * gap) set({ k: CLAIM, w: 0.4, d: T, dmg: e.dmg * 0.95, c: e.sub & 1 ? GOLD : C });
      stand(e.tx + (e.x < e.tx ? -108 : 108), e.ty - 30);
      if (e.t > n * gap + 0.4) e.toRecover(0.6);
      return;
    }
    case 2: {
      // a wall of bricks without a gap: make one
      const n = [2, 2, 3][q], v = [52, 56, 60][q], gap = [3.2, 3, 2.8][q];
      if (e.sub < n && e.t >= e.sub * gap) {
        const a = e.sub ? (e.face = (Math.round((e.face / TAU) * 4 + (Math.random() < 0.5 ? 1 : -1)) * TAU) / 4) : (e.face = (Math.round((toP / TAU) * 4) * TAU) / 4);
        set({ k: BRICKS, a, n: 3, v, w: 0.75, d: wallTime(a, v), dmg: e.dmg * 0.85 });
      }
      hold(112);
      if (e.t > (n - 1) * gap + 0.75 + 250 / v) e.toRecover(0.5);
      return;
    }
    case 3: {
      // step where the arrow says, on the beat
      const n = [5, 6, 8][q], v = [1.05, 0.95, 0.85][q];
      if (!e.sub) set({ k: ARROWS, a: q ? 1 : 0, n, v, w: 1.6, d: (n - 1) * v + 0.25, dmg: e.dmg * 0.6 });
      hold(98);
      if (e.t > 1.6 + (n - 1) * v + 0.4) e.toRecover(0.6);
      return;
    }
    case 4: {
      // a second cube, on the other side of the glass: both have to get through
      const n = [4, 4, 6][q], gap = [1.7, 1.6, 1.4][q], v = [58, 60, 66][q], T = twinTime(n, gap, v);
      if (!e.sub) set({ k: TWIN, x: x + (Math.random() < 0.5 ? 44 : -44), a: gap, n, v, w: 1.3, d: T, dmg: e.dmg * 0.75 });
      stand(e.tx, e.ty - 74);
      if (e.t > 1.3 + T) e.toRecover(0.6);
      return;
    }
    case 5: {
      // where you stand when it is saved is where you will be when it is loaded
      const n = [1, 2, 3][q], w = [1.9, 1.7, 1.5][q], gap = w + SAVE_D + 0.35;
      if (e.sub < n && e.t >= e.sub * gap) set({ k: SAVE, w, d: SAVE_D, dmg: e.dmg });
      stand(e.tx, e.ty - 92);
      if (e.t > n * gap) e.toRecover(0.6);
      return;
    }
    case 6: {
      // three wheels that turn only while you move
      const T = [7, 6.5, 5.5][q];
      if (!e.sub) set({ k: STILL, w: 0.9, d: T, dmg: e.dmg });
      stand(e.tx + (e.x < e.tx ? -150 : 150), e.ty - 20);
      if (e.t > 0.9 + T + 0.2) e.toRecover(0.6);
      return;
    }
    case 7: {
      // it stands there and counts: every cut takes one off
      const T = 5.2;
      if (!e.sub) set({ k: COUNT, x: Math.round(e.x), y: Math.round(e.y), n: 6, w: 0.35, d: T, dmg: e.dmg * 0.95 });
      if (d > 52) { e.x += Math.cos(toP) * 130 * dt; e.y += Math.sin(toP) * 130 * dt; }
      if (e.t > T + 0.7 || done(e, run, COUNT)) e.toRecover(0.9);
      return;
    }
    default: {
      // the last count: the picture closes in, and only the blade holds it open
      if (!e.sub) set({ k: SQUEEZE, v: 24, w: SQ_W, d: SQ_T, dmg: e.dmg });
      stand(e.tx, e.ty - 104 - Math.sin(e.t * 2) * 4);
      if (e.t > SQ_W + SQ_T + 0.4) e.toRecover(1.1);
    }
  }
}

/** lamps lighting up round it as it winds up */
export function zeroFloor(g: Gfx, e: Enemy, time: number) {
  const k = windUp(e);
  if (k <= 0) return;
  const c = hueAt(e.phase), n = 10, blink = Math.sin(time * 40) > 0;
  for (let i = 0; i < n; i++) {
    const a = -TAU / 4 + (i * TAU) / n, R = 64 - k * 8, on = i < Math.ceil(k * n);
    g.quad(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, a, -5, -2, 10, 4, on ? (blink && k > 0.7 ? 0xffffff : c) : 0x241c48);
  }
}
