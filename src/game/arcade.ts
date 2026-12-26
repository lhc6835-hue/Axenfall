// World Arcade, stage 1: the block factory. What its foes and two bosses do, their warnings on the floor, and what each
// screen shows and plays for them, read off their own clocks so that co-op looks the same. arcadeArt.ts is how they look.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { sector } from './boss';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import type { Run } from './run';
import { kingly, watch, type Seen } from './yule';
import { poiseOf } from './kings';
import { DROP, LINE, SWEEP } from './zones';

type Foe = 'mino' | 'bar' | 'fall' | 'wall' | 'crate' | 'crane';
type Boss = 'press' | 'tetra';
const FOES: EType[] = ['mino', 'bar', 'fall', 'wall', 'crate', 'crane'];
export const ARCADE_BOSSES: EType[] = ['press', 'tetra'];
export const isArcade = (t: EType) => FOES.includes(t) || ARCADE_BOSSES.includes(t);

/** the seven pieces as squares round their middle, and the colour of each: I O T S Z J L */
export const PIECES: [number, number][][] = [
  [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]],
  [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
  [[-1, -0.5], [0, -0.5], [1, -0.5], [0, 0.5]],
  [[0, -0.5], [1, -0.5], [-1, 0.5], [0, 0.5]],
  [[-1, -0.5], [0, -0.5], [0, 0.5], [1, 0.5]],
  [[-1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
  [[1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
];
export const NEON = [0x3ad8f4, 0xffd23a, 0xc06aff, 0x56e678, 0xff5a72, 0x5a8cff, 0xff9a3a];

// ---------------- the lesser foes ----------------
const LUNGE = 0.26, SLIDE = 0.5, RISE = 0.34, HANG = 0.36, CRUSH = 0.12, VOLLEY = 0.36;
/** half the side of the square that a falling block, and a crate's slam, come down on */
export const FALL_H = 13, CRATE_H = 21;
/** how far each likes to stand off; 0 comes right up */
const KEEP: Record<Foe, number> = { mino: 0, bar: 96, fall: 0, wall: 128, crate: 0, crane: 142 };
const REST: Record<Foe, [number, number]> = { mino: [0.8, 1.5], bar: [1.3, 2], fall: [1.1, 1.8], wall: [1.8, 2.6], crate: [1, 1.7], crane: [2.3, 3.2] };
const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
const shot = (run: Run, x: number, y: number, a: number, v: number, dmg: number, r: number, c: number) => run.enemyShot(x, y, Math.cos(a) * v, Math.sin(a) * v, dmg, r, c);
/** the nearest of the four ways */
const square = (a: number) => (Math.round(a / (TAU / 4)) * TAU) / 4;
/** a piece shot as one: four squares flying side by side */
function pieceShot(run: Run, x: number, y: number, a: number, v: number, dmg: number, kind: number, turn: number) {
  const c = Math.cos(turn), s = Math.sin(turn), G = 7;
  for (const [u, w] of PIECES[kind]) shot(run, x + (u * c - w * s) * G, y + (u * s + w * c) * G, a, v, dmg, 3, NEON[kind]);
}
/** how a walking piece has turned: a quarter at every step */
export const stepOf = (e: Enemy) => e.bob * 0.95 + e.id * 1.7;

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, keep = KEEP[t], dx = p.x - e.x, dy = p.y - e.y;
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      // a crate that has lost squares is quicker on its feet
      const sp = e.spec.spd * (e.elite ? 0.92 : 1) * (t === 'crate' ? 1 + (1 - e.hp / e.max) * 0.7 : 1);
      let ready = d < e.spec.range + (keep ? 40 : 0);
      if (t === 'mino') {
        // it walks the grid: one way at a time, a square at a step
        const v = Math.max(0, Math.sin(stepOf(e) * 2)) * 3.1 * sp * dt, n = Math.floor((stepOf(e) * 2) / TAU);
        if (Math.abs(dx) > Math.abs(dy) * ((n + e.id) & 1 ? 0.6 : 1.6)) e.x += Math.sign(dx) * Math.min(v, Math.abs(dx));
        else e.y += Math.sign(dy) * Math.min(v, Math.abs(dy));
      } else if (t === 'bar') {
        // it looks for a line: the shorter way first, until it stands square to its prey
        const across = Math.abs(dx) < Math.abs(dy), off = across ? dx : dy, along = across ? dy : dx, v = sp * dt;
        const side = Math.sign(off) * Math.min(Math.abs(off), v * 1.5), fwd = Math.sign(along) * v * (Math.abs(along) > keep + 12 ? 1 : Math.abs(along) < keep - 26 ? -0.7 : 0);
        e.x += across ? side : fwd;
        e.y += across ? fwd : side;
        e.face = square(toP);
        ready = ready && Math.abs(off) < 9;
      } else {
        const mv = !keep ? 1 : d > keep + 14 ? 1 : d < keep - 16 ? -0.8 : 0, strafe = keep ? Math.sin(e.bob * 0.15 + e.id) * 0.65 : 0;
        e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
        e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      }
      if (e.cd > 0 || !ready) break;
      if (run.attackers() >= run.attackCap() || (t === 'wall' && run.hostileShots() >= run.shotCap() - 3)) {
        e.cd = rand(0.25, 0.6);
        break;
      }
      e.state = 'windup';
      e.t = 0;
      e.atk = t === 'bar' ? square(toP) : toP;
      e.chain = e.elite && (t === 'mino' || t === 'bar') ? 1 : 0;
      break;
    }
    case 'windup': {
      const wu = foeWind(e);
      if (t === 'bar') {
        // it stays on the line for a while, then the line is set
        if (e.t < wu * 0.6) {
          const across = Math.abs(Math.cos(e.atk)) < 0.5, off = across ? dx : dy, v = Math.sign(off) * Math.min(Math.abs(off), 52 * dt);
          if (across) e.x += v;
          else e.y += v;
        }
      } else if (e.t < wu * (t === 'mino' ? 0.62 : t === 'crate' ? 0.8 : 1)) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (t === 'crate' ? 3 : 7));
      if (e.t < wu) break;
      e.state = t === 'fall' ? 'air' : 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.tx = e.x;
      e.homeY = e.ty = e.y;
      break;
    }
    case 'air': {
      // up, over its prey, and straight down
      const lock = RISE + HANG - 0.24;
      if (e.t < lock) {
        const q = Math.min(1, dt * 9), far = Math.hypot(p.x - e.homeX, p.y - e.homeY), k = Math.min(1, 118 / (far || 1));
        e.tx += (e.homeX + (p.x - e.homeX) * k - e.tx) * q;
        e.ty += (e.homeY + (p.y - e.homeY) * k - e.ty) * q;
      }
      e.x += (e.tx - e.x) * Math.min(1, dt * 12);
      e.y += (e.ty - e.y) * Math.min(1, dt * 12);
      const T = RISE + HANG;
      e.z = e.t < RISE ? ease.outCubic(e.t / RISE) * 58 : e.t < T ? 58 : 58 * (1 - clamp((e.t - T) / CRUSH, 0, 1));
      if (e.t < T + CRUSH) break;
      e.z = 0;
      e.x = e.tx;
      e.y = e.ty;
      const n = e.elite ? 8 : 4;
      for (let i = 0; i < n; i++) shot(run, e.x, e.y, (i / n) * TAU, 92, e.dmg * 0.5, 3, NEON[1]);
      if (Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y)) < FALL_H + 3) run.meleeStrike(e, e.dmg, e.x, e.y);
      if (e.state === 'air') e.toRecover(0.6);
      break;
    }
    case 'strike': {
      if (t === 'mino' || t === 'bar') {
        const v = t === 'mino' ? 215 : 320, dur = t === 'mino' ? LUNGE : SLIDE;
        e.x += Math.cos(e.atk) * v * dt;
        e.y += Math.sin(e.atk) * v * dt;
        if (!e.struck && d < e.r + (t === 'bar' ? 11 : 9)) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r);
        }
        if (e.state !== 'strike' || e.t < dur) break;
        if (e.chain-- > 0) {
          e.state = 'windup';
          e.t = foeWind(e) * 0.35;
          e.atk = t === 'bar' ? square(toP) : toP;
        } else e.toRecover(0.55);
      } else if (t === 'crate') {
        if (!e.struck) {
          e.struck = true;
          const [cx, cy] = slamAt(e);
          if (Math.max(Math.abs(p.x - cx), Math.abs(p.y - cy)) < CRATE_H + 3) run.meleeStrike(e, e.dmg, cx, cy);
          if (e.elite) for (let i = 0; i < 8; i++) shot(run, cx, cy, (i / 8) * TAU, 84, e.dmg * 0.4, 3, NEON[6]);
        }
        if (e.state === 'strike' && e.t > 0.3) e.toRecover(0.6);
      } else if (t === 'wall') {
        const n = e.elite ? 2 : 1;
        if (e.sub < n && e.t >= e.sub * VOLLEY) {
          const kind = e.sub ? 1 : e.id % 7, x = e.x + Math.cos(e.atk) * 9, y = e.y + Math.sin(e.atk) * 9;
          pieceShot(run, x, y, e.atk, 112, e.dmg * 0.6, kind, square(e.atk) + TAU / 4);
          e.sub++;
        }
        if (e.sub >= n && e.t > n * VOLLEY) e.toRecover(0.5);
      } else {
        const n = e.elite ? 3 : 1;
        if (e.sub < n && e.t >= e.sub * 0.3) {
          const kind = (e.id + e.sub) % 7, a = rand(0, TAU), R = e.sub ? 34 : 0;
          run.zone({ k: DROP, x: p.x + p.vx * 0.35 + Math.cos(a) * R, y: p.y + p.vy * 0.35 + Math.sin(a) * R, a: ZSHAPE[kind] * 4 + Math.floor(rand(0, 4)), n: 0, v: 0, w: 0.95, d: 0, dmg: e.dmg, c: NEON[kind] });
          e.sub++;
        }
        if (e.sub >= n && e.t > n * 0.3 + 0.3) e.toRecover(0.6);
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
/** the same seven in the order zones.ts keeps them */
const ZSHAPE = [0, 1, 2, 3, 4, 5, 6];
const slamAt = (e: Enemy) => [e.x + Math.cos(e.atk) * 14, e.y + Math.sin(e.atk) * 14] as const;

// ---------------- the bosses ----------------
const WIND: Record<Boss, number[]> = { press: [0.5, 0.6, 0.6, 0.6, 0.6], tetra: [0.55, 0.55, 0.7, 0.45, 0.6, 0.65] };
// the press: its runs round a corner; the walls that close in
const TURNS = [3, 5], TURN_T = [0.98, 0.8], TURN_WAIT = [0.48, 0.38], TURN_GO = 0.36;
const SQUEEZE = 0.36;
// tetra: straight runs (I), leaps (O), cuts (S and Z), rows (J)
const RUNS = [3, 5], RUN_AIM = [0.52, 0.42], RUN_GO = 0.3;
const LEAPS = [2, 3], LEAP_T = [1.2, 1.0], LEAP_HIT = 0.82, LEAP_H = 32;
const CUTS = [[0.3, 0.72, 1.36, 1.72], [0.28, 0.62, 0.96, 1.56, 1.86, 2.4]], CUT_R = 54, CUT_W = 1.3, WARN = 0.27;
/** the piece tetra takes the form of for each attack */
export const formOf = (e: Enemy) => (e.pattern === 3 ? (e.phase ? 4 : 3) : [0, 1, 2, 3, 6, 5][e.pattern] ?? 1);
const cutting = (e: Enemy) => e.type === 'tetra' && e.state === 'strike' && e.pattern === 3;
const ph = (e: Enemy) => (e.phase ? 1 : 0);

/** how far the next blow is wound up, 0..1 */
export function arcadeWind(e: Enemy) {
  if (e.state === 'windup') return clamp(e.t / (e.boss ? WIND[e.type as Boss][e.pattern] ?? 0.6 : foeWind(e)), 0, 1);
  if (cutting(e)) {
    const rem = (CUTS[ph(e)][e.sub] ?? Infinity) - e.t;
    return rem < WARN ? 1 - rem / WARN : 0;
  }
  return 0;
}

/** seven rows with one left open near the player; `down`: columns */
function rows(e: Enemy, run: Run, down: boolean, c: number) {
  const p = run.player, G = 24, hole = [-1, 0, 1][Math.floor(rand(0, 3))];
  for (let i = -4; i <= 4; i++) {
    if (i === hole) continue;
    run.zone({ k: LINE, x: p.x + (down ? i * G : 0), y: p.y + (down ? 0 : i * G), a: down ? TAU / 4 : 0, n: 0, v: 11, w: 1.05, d: 0, dmg: e.dmg * 0.7, c });
  }
}
/** pieces falling round the player, the first one right where they are going */
function pieces(e: Enemy, run: Run, n: number, gap: number) {
  const p = run.player;
  while (e.sub < n && e.t >= e.sub * gap) {
    const a = rand(0, TAU), R = e.sub % 3 ? rand(30, 92) : 0, k = Math.floor(rand(0, 7));
    run.zone({ k: DROP, x: p.x + p.vx * 0.5 + Math.cos(a) * R, y: p.y + p.vy * 0.5 + Math.sin(a) * R * 0.8, a: k * 4 + Math.floor(rand(0, 4)), n: 0, v: 0, w: 0.9, d: 0, dmg: e.dmg * 0.7, c: NEON[k] });
    e.sub++;
  }
  if (e.sub >= n && e.t > n * gap + 0.6) e.toRecover(0.55);
}

export function arcadeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const near = 46, far = 72, mv = d > far ? 1 : d < near ? -0.5 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (q ? 1.35 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      e.startWindup(e.pickPattern(t === 'press' ? [0, 0, 1, 2, 3, 4] : [0, 0, 1, 2, 3, 3, 4, 5]), toP, run);
      e.marks = [];
      break;
    }
    case 'windup':
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      if (t === 'tetra' && e.pattern === 3 && d > 40) {
        e.x += Math.cos(toP) * 300 * dt;
        e.y += Math.sin(toP) * 300 * dt;
      }
      if (e.t < WIND[t][e.pattern]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = true;
      break;
    case 'strike':
      if (t === 'press') pressStrike(e, run, dt, d, toP, q);
      else tetraStrike(e, run, dt, d, toP, q);
      break;
    case 'recover':
      e.z = Math.max(0, e.z - dt * 260);
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = q ? rand(0.3, 0.6) : rand(0.55, 0.95);
      break;
    default:
      break;
  }
}

/** a contact blow, once per run */
function ram(e: Enemy, run: Run, d: number, toP: number, k = 1) {
  if (e.struck || d > e.r + 8) return;
  e.struck = true;
  run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
}

function pressStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // along one side, then round the corner: marks hold the start, the corner is worked out from it
    const n = TURNS[q], T = TURN_T[q], i = Math.floor(e.t / T), f = e.t - i * T;
    if (i >= n) return e.toRecover(0.9);
    if (i >= e.sub) {
      e.sub = i + 1;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      const L = Math.min(1, 150 / (d || 1));
      e.tx = Math.round(e.x + (p.x + p.vx * 0.3 - e.x) * L);
      e.ty = Math.round(e.y + (p.y + p.vy * 0.3 - e.y) * L);
      e.marks = [i & 1 ? e.homeX : e.tx, i & 1 ? e.ty : e.homeY];
    }
    if (f < TURN_WAIT[q] || !e.marks.length) return;
    const g = clamp((f - TURN_WAIT[q]) / TURN_GO, 0, 1), [mx, my] = e.marks, a = Math.abs(mx - e.homeX) + Math.abs(my - e.homeY), b = Math.abs(e.tx - mx) + Math.abs(e.ty - my), s = g * (a + b);
    const h = s < a ? s / (a || 1) : 1, v = s < a ? 0 : (s - a) / (b || 1);
    e.x = e.homeX + (mx - e.homeX) * h + (e.tx - mx) * v;
    e.y = e.homeY + (my - e.homeY) * h + (e.ty - my) * v;
    e.atk = s < a ? Math.atan2(my - e.homeY, mx - e.homeX) : Math.atan2(e.ty - my, e.tx - mx);
    if (g < 1) ram(e, run, d, toP);
  } else if (e.pattern === 1) {
    const n = q ? 3 : 2, gap = 1.12;
    if (e.sub < n && e.t >= e.sub * gap) rows(e, run, !!(e.sub++ & 1), 0xffb03a);
    if (e.sub >= n && e.t > n * gap + 0.2) e.toRecover(0.7);
  } else if (e.pattern === 2) {
    // pieces off the line, one after another; woken, two at a time
    const n = q ? 7 : 5;
    if (e.sub < n && e.t >= e.sub * 0.34) {
      for (const o of q ? [-0.3, 0.3] : [0]) {
        const k = Math.floor(rand(0, 7));
        pieceShot(run, e.x + Math.cos(toP + o) * e.r, e.y + Math.sin(toP + o) * e.r, toP + o, 118, e.dmg * 0.42, k, (Math.floor(rand(0, 4)) * TAU) / 4);
      }
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.34 + 0.3) e.toRecover(0.6);
  } else if (e.pattern === 3) pieces(e, run, q ? 11 : 7, 0.22);
  else {
    // the walls close in from both sides, ring by ring, and at last on the middle itself
    const n = 4, G = 24, m = q ? 2 : 1;
    if (!e.sub) e.marks = [Math.round(p.x), Math.round(p.y)];
    if (e.sub < n * m && e.t >= e.sub * SQUEEZE + (e.sub >= n ? 0.5 : 0)) {
      const i = e.sub % n, down = (e.sub >= n) !== (Math.abs(Math.cos(e.atk)) > 0.7), off = (n - 1 - i) * G;
      if (e.sub === n) e.marks = [Math.round(p.x), Math.round(p.y)];
      for (const s of off ? [-1, 1] : [0]) run.zone({ k: LINE, x: e.marks[0] + (down ? s * off : 0), y: e.marks[1] + (down ? 0 : s * off), a: down ? TAU / 4 : 0, n: 0, v: 11, w: 0.9, d: 0, dmg: e.dmg * 0.7, c: 0xff7a3a });
      e.sub++;
    }
    if (e.sub >= n * m && e.t > n * m * SQUEEZE + (q ? 1.1 : 0.7)) e.toRecover(0.6), (e.marks = []);
  }
}

function tetraStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // I: straight through, again and again
    const n = RUNS[q], T = RUN_AIM[q] + RUN_GO, i = Math.floor(e.t / T), f = e.t - i * T;
    if (i >= n) return e.toRecover(0.9);
    if (i >= e.sub) {
      e.sub = i + 1;
      e.struck = false;
    }
    if (f < RUN_AIM[q]) {
      if (f < RUN_AIM[q] * 0.72) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 14);
      return;
    }
    e.x += Math.cos(e.atk) * 520 * dt;
    e.y += Math.sin(e.atk) * 520 * dt;
    ram(e, run, d, toP);
  } else if (e.pattern === 1) {
    // O: up, and down on a square
    const n = LEAPS[q], T = LEAP_T[q], hit = LEAP_HIT * T, i = Math.floor(e.t / T), f = e.t - i * T;
    if (i >= n) return (e.z = 0), e.toRecover(0.95);
    if (i >= e.sub) {
      e.sub = i + 0.5;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      e.tx = e.x;
      e.ty = e.y;
    }
    if (e.struck) return;
    const up = 0.34 * T;
    if (f < hit - 0.3) {
      const g = Math.min(1, dt * 10);
      e.tx += (p.x + p.vx * 0.18 - e.tx) * g;
      e.ty += (p.y + p.vy * 0.18 - e.ty) * g;
    }
    e.z = f < up ? ease.outCubic(f / up) * 88 : f < hit - 0.12 ? 88 : 88 * (1 - clamp((f - hit + 0.12) / 0.12, 0, 1));
    e.x += (e.tx - e.x) * Math.min(1, dt * 11);
    e.y += (e.ty - e.y) * Math.min(1, dt * 11);
    if (f < hit) return;
    e.struck = true;
    e.sub = i + 1;
    e.z = 0;
    e.x = e.tx;
    e.y = e.ty;
    run.wave(e.x, e.y, LEAP_H, 112, q ? 142 : 108, e.dmg * 0.5, NEON[1]);
    if (Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y)) < LEAP_H + 3) run.meleeStrike(e, e.dmg, e.x, e.y);
  } else if (e.pattern === 2) {
    // T: three arms of light turn about it, and pieces come in between
    if (!e.sub) {
      e.sub = 1;
      run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + TAU / 6, n: 3, v: q ? 0.66 : 0.56, w: 0.9, d: q ? 3.8 : 3, dmg: e.dmg * 0.6, c: NEON[2] });
    }
    const n = q ? 5 : 3;
    if (e.sub <= n && e.t >= 0.95 + (e.sub - 1) * 0.68) {
      for (let i = 0; i < 4; i++) pieceShot(run, e.x, e.y, (i / 4) * TAU + (e.sub & 1 ? TAU / 8 : 0), 84, e.dmg * 0.36, (e.sub + i) % 7, 0);
      e.sub++;
    }
    if (e.t > (q ? 4.7 : 3.9)) e.toRecover(0.6);
  } else if (e.pattern === 3) {
    // S and Z: cuts from side to side
    const at = CUTS[q];
    if (e.sub >= at.length) {
      if (e.t > at[at.length - 1] + 0.35) e.toRecover(0.85);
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
    if (d < CUT_R + 4 && Math.abs(angDiff(e.atk, toP)) < CUT_W + 0.1) run.meleeStrike(e, e.dmg * (e.sub === at.length ? 1.15 : 0.85), p.x, p.y);
  } else if (e.pattern === 4) pieces(e, run, q ? 13 : 9, 0.18);
  else {
    // J: full rows go, one stays open
    const n = q ? 4 : 2, gap = q ? 1.0 : 1.15;
    if (e.sub < n && e.t >= e.sub * gap) rows(e, run, !!(e.sub++ & 1), NEON[(e.sub * 2) % 7]);
    if (e.sub >= n && e.t > n * gap + 0.2) e.toRecover(0.75);
  }
}

// ---------------- warnings on the floor ----------------
/** a square that something is about to come down on */
function plot(g: Gfx, x: number, y: number, H: number, f: number, blink: boolean) {
  const X = Math.round(x), Y = Math.round(y), h = Math.round(H * f), c = blink && f > 0.6 ? 0xffffff : 0xff5464;
  g.rectBlend(X - H, Y - H, H * 2, H * 2, 0x000000, 0.25);
  g.rectBlend(X - h, Y - h, h * 2, h * 2, 0xff3040, 0.16 + f * 0.2);
  g.rect(X - H, Y - H, H * 2, 1, c);
  g.rect(X - H, Y + H - 1, H * 2, 1, c);
  g.rect(X - H, Y - H, 1, H * 2, c);
  g.rect(X + H - 1, Y - H, 1, H * 2, c);
}
export function arcadeFloor(g: Gfx, e: Enemy, time: number) {
  const k = arcadeWind(e), blink = Math.sin(time * 40) > 0;
  const lane = (x0: number, y0: number, x1: number, y1: number, w: number, f: number) => {
    g.glowLine(x0, y0, x1, y1, w, 0xff3040, 0.12 + 0.16 * f);
    g.line(x0, y0, x1, y1, blink && f > 0.6 ? 0xffd0d4 : 0xd03044, 0.45 + f * 0.5);
  };
  const ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (!e.boss) {
    if (e.type === 'fall' && e.state === 'air') return plot(g, e.tx, e.ty, FALL_H, clamp(e.t / (RISE + HANG + CRUSH), 0.05, 1), blink);
    if (!k) return;
    if (e.type === 'mino') lane(e.x, e.y, e.x + ca * 58, e.y + sa * 58, 5, k);
    else if (e.type === 'bar') lane(e.x, e.y, e.x + ca * 172, e.y + sa * 172, 7, k);
    else if (e.type === 'crate') plot(g, ...slamAt(e), CRATE_H, k, blink);
    else if (e.type === 'wall') for (const o of [-10, 10]) g.line(e.x - sa * o + ca * 12, e.y + ca * o + sa * 12, e.x - sa * o + ca * (30 + k * 44), e.y + ca * o + sa * (30 + k * 44), blink && k > 0.6 ? 0xffffff : 0xc06aff, 0.25 + k * 0.5);
    else if (e.type === 'fall') plot(g, e.x, e.y, 9, k, blink);
    return;
  }
  const q = ph(e);
  if (e.state === 'strike' && e.type === 'press' && e.pattern === 0 && e.marks.length) {
    const f = e.t % TURN_T[q];
    if (f < TURN_WAIT[q] + TURN_GO * 0.8) {
      const u = clamp(f / TURN_WAIT[q], 0, 1);
      lane(e.homeX, e.homeY, e.marks[0], e.marks[1], 15, u);
      lane(e.marks[0], e.marks[1], e.tx, e.ty, 15, u);
      plot(g, e.tx, e.ty, Math.round(e.r), u, blink);
    }
    return;
  }
  if (e.state === 'strike' && e.type === 'tetra') {
    if (e.pattern === 0) {
      const f = e.t % (RUN_AIM[q] + RUN_GO);
      if (f < RUN_AIM[q]) lane(e.x, e.y, e.x + ca * 172, e.y + sa * 172, 13, f / RUN_AIM[q]);
      return;
    }
    if (e.pattern === 1 && !e.struck) return plot(g, e.tx, e.ty, LEAP_H, clamp((e.t % LEAP_T[q]) / (LEAP_HIT * LEAP_T[q]), 0.05, 1), blink);
    if (k > 0) return sector(g, e.x, e.y, CUT_R, e.atk, CUT_W, k, blink);
  }
  if (e.state !== 'windup') return;
  const c = e.type === 'press' ? 0xffb03a : NEON[formOf(e)], R = Math.round(e.r + 8 + k * 22), X = Math.round(e.x), Y = Math.round(e.y);
  for (const s of [-1, 1]) {
    g.rect(X - R, Y + s * R, R * 2, 1, blink ? 0xffffff : c, 0.8);
    g.rect(X + s * R, Y - R, 1, R * 2, blink ? 0xffffff : c, 0.8);
  }
}

// ---------------- seen and heard ----------------
const WAKE: Record<Boss, [string, string, string]> = {
  press: ['과부하', '네 방향의 철판이 모두 달아오릅니다', '#ffc080'],
  tetra: ['레벨 업', '일곱 모양이 한꺼번에 빛납니다', '#8ff0ff'],
};
const HUES: Record<Boss, number> = { press: 0xff9a3a, tetra: 0x5ae0ff };

/** called every step for every foe of this world, on every screen */
export function arcadeShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : foeShow(run, e, q, at)));
}

function foeShow(run: Run, e: Enemy, q: Seen, at: (T: number) => boolean) {
  const fx = run.fx, ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (e.state === 'strike') {
    if (e.type === 'mino' || e.type === 'bar') {
      if (at(0)) {
        sfx.cue(`foe_${e.type}`);
        fx.dust(e.x, e.y + 4, 4);
      }
      // squares left standing along the way
      if (Math.random() < (e.type === 'bar' ? 0.8 : 0.45)) fx.spawn(PK.Spark, e.x - ca * e.r + rand(-3, 3), e.y - sa * e.r + rand(-3, 3), -ca * 20, -sa * 20, rand(0.18, 0.34), NEON[e.type === 'bar' ? 0 : e.id % 7], { s: 2 });
    } else if (e.type === 'crate' && at(0)) {
      const [x, y] = slamAt(e);
      fx.shards(x, y, 8, NEON[6], 0xffe0b0, 1);
      fx.dust(x, y + 4, 10);
      run.shake(3, true);
      sfx.cue('foe_crate');
    } else if (e.type === 'wall' && Math.floor(e.sub) > q.sub) {
      fx.light(e.x + ca * 8, e.y + sa * 8, 30, NEON[2], 0.7, 0.16);
      sfx.cue('foe_wall', 1, 1 + q.sub * 0.12);
    } else if (e.type === 'crane' && Math.floor(e.sub) > q.sub) sfx.cue('foe_crane', 1, 1 + q.sub * 0.1);
  } else if (e.state === 'air') {
    if (at(0)) {
      fx.dust(e.x, e.y + 4, 5);
      sfx.cue('foe_rise');
    }
    if (at(RISE + HANG + CRUSH - 0.03)) {
      fx.sparks(e.tx, e.ty, 0, Math.PI, 8, 130, NEON[1], 0xffffff, 0.28);
      fx.dust(e.tx, e.ty + 4, 8);
      run.shake(2.5, true);
      sfx.cue('foe_fall');
    }
  }
}

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = HUES[t], w = ph(e), sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  if (kingly(run, e, q, fresh, at, hue, NEON, WAKE[t])) return;
  if (e.state === 'windup') {
    if (at(0)) sfx.cue(`warn_${t}`, 0.9, 1 + e.pattern * 0.05);
    return;
  }
  if (e.state !== 'strike') return;
  const trail = (c: number, n: number) => {
    for (let i = 0; i < n; i++) fx.spawn(PK.Spark, e.x + rand(-e.r, e.r) * 0.8, e.y + rand(-e.r, e.r) * 0.8, rand(-14, 14), rand(-14, 14), rand(0.2, 0.42), c, { s: 3 });
  };
  const land = (H: number, cue: 'slam_press' | 'slam_tetra', c: number) => {
    fx.ring(e.x, e.y, 8, H + 16, 0.3, 0xffffff, 3, 0.7);
    fx.dust(e.x, e.y + 10, 20);
    fx.shards(e.x, e.y, 12, c, 0xffffff, 1.4);
    fx.light(e.x, e.y, 90, c, 1, 0.22);
    run.shake(8, true);
    sfx.cue(cue);
  };
  if (t === 'press') {
    if (e.pattern === 0) {
      const f = e.t % TURN_T[w], a = TURN_WAIT[w];
      for (let i = 0; i < TURNS[w]; i++) {
        if (at(i * TURN_T[w] + a)) sfx.cue('dash_press');
        if (at(i * TURN_T[w] + a + TURN_GO)) land(24, 'slam_press', 0xffb03a);
      }
      if (f > a && f < a + TURN_GO) trail(0xffb03a, 2);
    } else if (more) {
      fx.light(e.x, e.y, 60, hue, 0.7, 0.14);
      if (e.pattern === 2) fx.ring(e.x, e.y, e.r, e.r + 16, 0.2, NEON[sub % 7], 2);
      sfx.cue(e.pattern === 2 ? 'shot_press' : 'warn_press', 0.8, 1 + (sub % 4) * 0.06);
    }
    return;
  }
  if (e.pattern === 0) {
    const T = RUN_AIM[w] + RUN_GO;
    for (let i = 0; i < RUNS[w]; i++) if (at(i * T + RUN_AIM[w])) sfx.cue('dash_tetra', 1, 1 + i * 0.05), run.shake(3, true);
    if (e.t % T > RUN_AIM[w]) trail(NEON[0], 3);
  } else if (e.pattern === 1) {
    for (let i = 0; i < LEAPS[w]; i++) {
      if (at(i * LEAP_T[w])) sfx.cue('foe_rise', 1, 0.7), fx.dust(e.x, e.y + 10, 8);
      if (at((i + LEAP_HIT) * LEAP_T[w])) land(LEAP_H, 'slam_tetra', NEON[1]);
    }
  } else if (e.pattern === 3 && more) {
    const side = sub % 2 ? 1 : -1, end = sub === CUTS[w].length, c = NEON[formOf(e)];
    fx.crescent(e.x, e.y, CUT_R - 8, e.atk - CUT_W * side, e.atk + CUT_W * side, end ? 6 : 4, 0xffffff, 0.15);
    fx.crescent(e.x, e.y, CUT_R, e.atk - CUT_W * 0.9 * side, e.atk + CUT_W * 0.9 * side, 3, c, 0.22);
    fx.light(e.x, e.y, 60, c, 0.8, 0.14);
    run.shake(end ? 6 : 3, true);
    sfx.cue('cut_tetra', 1, 0.94 + (sub % 3) * 0.08);
  } else if (more) {
    fx.light(e.x, e.y, 60, NEON[formOf(e)], 0.7, 0.14);
    sfx.cue(e.pattern === 2 && sub > 1 ? 'shot_tetra' : 'warn_tetra', 0.75, 1 + (sub % 5) * 0.07);
  }
}
