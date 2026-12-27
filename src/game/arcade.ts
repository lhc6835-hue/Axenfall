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
import { DROP } from './zones';
import { BELT, BOARD, BOMB, GATE, GATE_OUT, GATE_R, GHOST, HOOK, LAMP, PULL, STAIR, STAIR_STEP, boardKey, stairLen } from './machines';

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
  const c = Math.cos(turn), s = Math.sin(turn), gap = 7;
  for (const [u, w] of PIECES[kind]) shot(run, x + (u * c - w * s) * gap, y + (u * s + w * c) * gap, a, v, dmg, 3, NEON[kind]);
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
const G = 18;
const WIND: Record<Boss, number[]> = { press: [0.5, 0.6, 0.55, 0.6, 0.55], tetra: [0.5, 0.55, 0.6, 0.55, 0.5] };
// the press: the frame it bounces about in; how long the magnet pulls, and how far its jaws reach
const FRAME = [104, 78], BOUNCE_V = [225, 285], BOUNCE_T = [3.4, 4.6];
const PULL_W = 0.5, PULL_T = [2.6, 3.1], JAW = 50;
// tetra: the bar that falls over and over; the shades and the order they light up in
export const BAR = 84;
const FALLS = [6, 9], FALL_T = [0.66, 0.52], FALL_AT = 0.74;
const SHADES = [4, 6], LIT = 0.32, AFTER = 0.3, SHADE_GAP = [0.56, 0.46], AIMED = 0.38, THROUGH = 0.26;
const shadeAt = (q: number, i: number) => 0.15 + SHADES[q] * LIT + AFTER + i * SHADE_GAP[q];
const BOARDS = [2, 3], BOARD_W = [2.2, 1.8];
/** the piece tetra takes the form of for each attack */
export const formOf = (e: Enemy) => [0, 1, 2, e.phase ? 4 : 3, 6][e.pattern] ?? 1;
/** (come back in the last stage, it starts out awake) */
const ph = (e: Enemy) => (e.phase || e.risen ? 1 : 0);

/** how far the next blow is wound up, 0..1 */
export function arcadeWind(e: Enemy) {
  if (e.state === 'windup') return clamp(e.t / (e.boss ? WIND[e.type as Boss][e.pattern] ?? 0.6 : foeWind(e)), 0, 1);
  if (e.state !== 'strike' || !e.boss) return 0;
  // the jaws close when the magnet lets go; the last shade is tetra itself
  if (e.type === 'press' && e.pattern === 3) {
    const f = (e.t - PULL_W - PULL_T[ph(e)] + 0.7) / 0.7;
    return f > 0 && f < 1 ? f : 0;
  }
  if (e.type === 'tetra' && e.pattern === 1) {
    const f = e.t - shadeAt(ph(e), SHADES[ph(e)] - 1);
    return f > 0 && f < AIMED ? f / AIMED : 0;
  }
  return 0;
}

const pick = <T,>(xs: T[]) => xs[Math.floor(rand(0, xs.length))];
const shuffled = <T,>(xs: T[]) => xs.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map((v) => v[1]);

export function arcadeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  // for the press this counts how long its belts still run
  e.chain = Math.max(0, e.chain - dt);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const near = 46, far = 72, mv = d > far ? 1 : d < near ? -0.5 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (q ? 1.35 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      e.startWindup(e.pickPattern(t === 'press' ? (e.chain > 0 ? [0, 0, 3, 4] : [0, 0, 1, 2, 2, 3, 4]) : [0, 0, 1, 1, 2, 3, 4]), toP, run);
      e.marks = [];
      break;
    }
    case 'windup': {
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      // the hook and the magnet want their prey near
      const close = t === 'tetra' ? (e.pattern === 4 ? 58 : 0) : e.pattern === 3 ? 84 : 0;
      if (close && d > close) {
        e.x += Math.cos(toP) * 240 * dt;
        e.y += Math.sin(toP) * 240 * dt;
      }
      if (e.t < WIND[t][e.pattern]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = true;
      break;
    }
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
    // a ball in a box: it flies slantwise and springs off the four sides of a frame drawn round its prey
    if (!e.sub) {
      e.sub = 1;
      e.struck = false;
      e.tx = Math.round(p.x);
      e.ty = Math.round(p.y);
      const c = Math.sign(Math.cos(toP)) || 1, s = Math.sign(Math.sin(toP)) || 1;
      e.atk = Math.atan2(s * 0.62, c);
    }
    if (e.t > BOUNCE_T[q]) return e.toRecover(1);
    // a little off the ground, so that it goes through its prey instead of leaning on it
    e.z = 6;
    e.x += Math.cos(e.atk) * BOUNCE_V[q] * dt;
    e.y += Math.sin(e.atk) * BOUNCE_V[q] * dt;
    const vx = Math.cos(e.atk), vy = Math.sin(e.atk), R = e.r * 0.8, bx = Math.abs(e.x - e.tx) > FRAME[0] - R && (e.x - e.tx) * vx > 0, by = Math.abs(e.y - e.ty) > FRAME[1] - R && (e.y - e.ty) * vy > 0;
    if (bx || by) {
      // off the side, leaning a little towards its prey
      const dx = p.x - e.x, dy = p.y - e.y, lean = (o: number, n: number) => clamp(Math.atan2(Math.abs(o), Math.abs(n) || 1), 0.32, 1) * (Math.sign(o) || 1);
      if (bx) {
        const a = lean(dy, dx);
        e.atk = Math.atan2(Math.sin(a), -Math.sign(vx) * Math.cos(a));
      } else {
        const a = lean(dx, dy);
        e.atk = Math.atan2(-Math.sign(vy) * Math.cos(a), Math.sin(a));
      }
      e.sub++;
      e.struck = false;
    }
    ram(e, run, d, toP, 0.85);
  } else if (e.pattern === 1) {
    // the floor itself starts to move, lane against lane, with crates on it
    if (!e.sub) {
      e.sub = 1;
      const len = q ? 6 : 4.4;
      run.zone({ k: BELT, x: Math.round(p.x), y: Math.round(p.y), a: Math.random() < 0.6 ? 0 : TAU / 4, n: 7, v: q ? 104 : 84, w: 0.95, d: len, dmg: e.dmg * 0.6, c: 0 });
      e.chain = len + 1;
    }
    if (e.t > (q ? 1.1 : 2.2)) e.toRecover(0.5);
  } else if (e.pattern === 2) {
    // walls of steel, each with one hole
    const n = q ? 5 : 3, gap = q ? 0.95 : 1.2;
    if (e.sub < n && e.t >= e.sub * gap) {
      const a = e.sub ? e.marks[0] + pick([1, 3]) : Math.floor(rand(0, 4)), v = q ? 185 : 155;
      e.marks = [a % 4];
      run.zone({ k: GATE, x: p.x, y: p.y, a: (a * TAU) / 4, n: pick([-62, -40, 40, 62]), v, w: 0.55, d: (GATE_R + GATE_OUT) / v, dmg: e.dmg * 0.75, c: 0 });
      e.sub++;
    }
    if (e.sub >= n && e.t > n * gap + 0.9) e.toRecover(0.6), (e.marks = []);
  } else if (e.pattern === 3) {
    // the magnet: it drags its prey in, and scrap with it, then the jaws shut
    const T = PULL_T[q];
    if (!e.sub) {
      e.sub = 1;
      e.struck = false;
      run.zone({ k: PULL, x: e.x, y: e.y, a: rand(0, TAU), n: q ? 22 : 14, v: q ? 66 : 58, w: PULL_W, d: T, dmg: e.dmg * 0.45, c: 0 });
    }
    if (!e.struck && e.t >= PULL_W + T) {
      e.struck = true;
      e.sub = 2;
      if (d < JAW + 4) run.meleeStrike(e, e.dmg * 1.15, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
    }
    if (e.state === 'strike' && e.struck && e.t > PULL_W + T + 0.3) e.toRecover(1.1);
  } else {
    // bombs laid out on a grid, going off one after another, each along its row and its column
    const n = q ? 11 : 7;
    if (!e.marks.length) {
      const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].filter((i) => i !== 7);
      for (const i of [7, ...shuffled(cells)].slice(0, n)) e.marks.push(Math.round(p.x + ((i % 5) - 2) * 46), Math.round(p.y + (Math.floor(i / 5) - 1) * 46));
    }
    while (e.sub < n && e.t >= e.sub * 0.08) {
      const i = e.sub++;
      run.zone({ k: BOMB, x: e.marks[i * 2], y: e.marks[i * 2 + 1], a: q && i & 1 ? TAU / 8 : 0, n: 0, v: q ? 74 : 62, w: 1.1 + i * 0.08, d: 0, dmg: e.dmg * 0.65, c: 0 });
    }
    if (e.sub >= n && e.t > n * 0.16 + 0.8) e.toRecover(0.7), (e.marks = []);
  }
}

function tetraStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // I: a long bar that falls over its own end, again and again, always towards its prey
    const n = FALLS[q], T = FALL_T[q], i = Math.floor(e.t / T), f = e.t - i * T;
    if (i >= n) return (e.z = 0), e.toRecover(0.95);
    if (i >= e.sub) {
      if (!i) e.tx = Math.round(e.x), (e.ty = Math.round(e.y));
      e.sub = i + 0.5;
      e.struck = false;
      e.marks = [Math.round(e.x), Math.round(e.y)];
      e.homeX = e.tx;
      e.homeY = e.ty;
      const gx = p.x + p.vx * 0.2 - e.homeX, gy = p.y + p.vy * 0.2 - e.homeY, slide = (o: number) => Math.round(clamp(o, -22, 22));
      e.atk = square(Math.atan2(gy, gx));
      // it shuffles sideways first, to have its prey under it
      if (Math.abs(gx) > Math.abs(gy)) e.homeY += slide(gy);
      else e.homeX += slide(gx);
      e.tx = Math.round(e.homeX + Math.cos(e.atk) * BAR);
      e.ty = Math.round(e.homeY + Math.sin(e.atk) * BAR);
    }
    if (e.struck) return;
    const g = clamp(f / (T * FALL_AT), 0, 1), h = g * g, cx = (e.homeX + e.tx) / 2, cy = (e.homeY + e.ty) / 2;
    e.x = e.marks[0] + (cx - e.marks[0]) * h;
    e.y = e.marks[1] + (cy - e.marks[1]) * h;
    e.z = Math.sin(g * Math.PI) * 30;
    if (g < 1) return;
    e.struck = true;
    e.sub = i + 1;
    e.z = 0;
    const c = Math.cos(e.atk), s = Math.sin(e.atk), rx = p.x - e.homeX, ry = p.y - e.homeY, u = rx * c + ry * s;
    if (u > -8 && u < BAR + 8 && Math.abs(ry * c - rx * s) < 14) run.meleeStrike(e, e.dmg * 0.85, p.x, p.y);
  } else if (e.pattern === 1) {
    // O: shades of itself light up one by one, then charge in that same order. The last one is no shade
    const n = SHADES[q];
    if (!e.marks.length) {
      const off = rand(0, TAU);
      for (const i of shuffled([0, 1, 2, 3, 4, 5].slice(0, n))) e.marks.push(Math.round(p.x + Math.cos(off + (i * TAU) / n) * 98), Math.round(p.y + Math.sin(off + (i * TAU) / n) * 78));
      for (let i = 0; i < n; i++) run.zone({ k: LAMP, x: e.marks[i * 2], y: e.marks[i * 2 + 1], a: 0, n: i, v: 0.15 + i * LIT, w: i === n - 1 ? 0.15 + n * LIT : shadeAt(q, i), d: i, dmg: 0, c: 0 });
    }
    const last = shadeAt(q, n - 1), g = e.t - last;
    if (g < 0) {
      const f = Math.min(1, dt * 12);
      e.x += (e.marks[n * 2 - 2] - e.x) * f;
      e.y += (e.marks[n * 2 - 1] - e.y) * f;
    }
    if (e.sub < n - 1 && e.t >= shadeAt(q, e.sub)) {
      const i = e.sub++, x = e.marks[i * 2], y = e.marks[i * 2 + 1];
      run.zone({ k: GHOST, x, y, a: Math.atan2(p.y + p.vy * 0.15 - y, p.x + p.vx * 0.15 - x), n: i, v: 250, w: AIMED, d: THROUGH, dmg: e.dmg * 0.7, c: 0 });
    }
    if (g < 0) return void (e.atk = toP);
    if (e.sub === n - 1) e.sub = n, (e.struck = false);
    if (g < AIMED) {
      if (g < AIMED * 0.7) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 16);
    } else if (g < AIMED + THROUGH) {
      e.z = 6;
      e.x += Math.cos(e.atk) * 900 * dt;
      e.y += Math.sin(e.atk) * 900 * dt;
      ram(e, run, d, toP);
    } else e.toRecover(0.95), (e.marks = []);
  } else if (e.pattern === 2) {
    // T: a board with three safe squares, which then turns. Stand where they will be
    const n = BOARDS[q], W = BOARD_W[q], gap = W + 0.3;
    // off the board, so that no square is hidden under it
    if (d < 118) {
      e.x -= Math.cos(toP) * 210 * dt;
      e.y -= Math.sin(toP) * 210 * dt;
    }
    if (e.sub < n && e.t >= e.sub * gap) {
      const near = pick<[number, number]>([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [0, 2]]), rest: [number, number][] = [];
      for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if ((x || y) && (x !== near[0] || y !== near[1])) rest.push([x, y]);
      run.zone({ k: BOARD, x: Math.round(p.x), y: Math.round(p.y), a: 0, n: boardKey([near, ...shuffled(rest).slice(0, 2)]), v: pick(q ? [1, -1, 2, -2] : [1, -1]), w: W, d: 0, dmg: e.dmg * 0.8, c: 0 });
      e.sub++;
    }
    if (e.sub >= n && e.t > n * gap + 0.1) e.toRecover(0.8);
  } else if (e.pattern === 3) {
    // S and Z: a stair runs out, steps aside and comes back
    const n = q ? 5 : 3, gap = q ? 0.62 : 0.85, m = 13;
    if (e.sub < n && e.t >= e.sub * gap) {
      const a = square(toP) + ((e.sub % 4) * TAU) / 4, lead = e.sub ? 0.4 : 0, x = p.x + p.vx * lead - Math.cos(a) * G * 6, y = p.y + p.vy * lead - Math.sin(a) * G * 6;
      run.zone({ k: STAIR, x, y, a, n: m, v: Math.random() < 0.5 ? -1 : 1, w: 0.62, d: stairLen(m) * STAIR_STEP, dmg: e.dmg * 0.65, c: 0 });
      e.sub++;
    }
    if (e.sub >= n && e.t > n * gap + 0.8) e.toRecover(0.75);
  } else {
    // L: it hooks its prey. Tear loose in time, or turn the blow that runs down the chain
    const w = 0.4, len = q ? 2 : 1.6;
    if (!e.sub) {
      e.sub = 1;
      run.zone({ k: HOOK, x: e.x, y: e.y, a: 0, n: 0, v: q ? 104 : 112, w, d: len, dmg: e.dmg * 0.9, c: 0 });
      if (q) run.zone({ k: HOOK, x: p.x * 2 - e.x, y: p.y * 2 - e.y, a: 0, n: 0, v: 104, w: w + 0.15, d: len + 0.15, dmg: e.dmg * 0.9, c: 0 });
    }
    if (e.t > w + len + 0.35) e.toRecover(0.7);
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
  const q = ph(e), live = e.state === 'strike';
  if (live && e.type === 'press' && e.pattern === 0 && e.sub) {
    // the frame, and the way to its next side
    const [X, Y] = [Math.round(e.tx), Math.round(e.ty)], [W, H] = FRAME, near = e.t > BOUNCE_T[q] - 0.4 ? 0.4 : 0.9;
    for (const s of [-1, 1]) {
      g.rect(X - W, Y + s * H, W * 2, 2, blink ? 0xffe0a0 : 0xffb03a, near);
      g.rect(X + s * W, Y - H, 2, H * 2, blink ? 0xffe0a0 : 0xffb03a, near);
    }
    const tx = ((ca > 0 ? W : -W) * 0.85 - (e.x - e.tx)) / (ca || 0.01), ty = ((sa > 0 ? H : -H) * 0.8 - (e.y - e.ty)) / (sa || 0.01), L = clamp(Math.min(tx, ty), 0, 230);
    lane(e.x, e.y, e.x + ca * L, e.y + sa * L, 13, 0.75);
    return;
  }
  if (live && e.type === 'press' && e.pattern === 3) return k > 0 ? plot(g, e.x, e.y, JAW, k, blink) : undefined;
  if (live && e.type === 'tetra') {
    if (e.pattern === 0 && e.sub) {
      // the ground it is about to fall on; then the bar's own print on it
      const f = (e.t % FALL_T[q]) / (FALL_T[q] * FALL_AT), n = 4, s = BAR / n;
      // (only the far end travels to co-op screens, and the heading is eased there)
      const way = square(e.atk), cw = Math.cos(way), sw = Math.sin(way);
      const bx = e.tx - cw * BAR, by = e.ty - sw * BAR;
      for (let i = 0; i < n; i++) {
        const x = Math.round(bx + cw * (i + 0.5) * s), y = Math.round(by + sw * (i + 0.5) * s);
        if (f < 1) plot(g, x, y, 10, clamp(f * 1.6 - i * 0.15, 0.05, 1), blink);
        else {
          g.rectBlend(x - 10, y - 10, 20, 20, NEON[0], 0.75);
          g.rect(x - 10, y - 10, 20, 1, 0xffffff);
          g.rect(x - 10, y - 10, 1, 20, 0xffffff);
        }
      }
      g.rect(Math.round(bx) - 2, Math.round(by) - 2, 5, 5, 0xffffff);
      return;
    }
    if (e.pattern === 1 && k > 0) return lane(e.x, e.y, e.x + ca * 240, e.y + sa * 240, 15, k);
    return;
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
      if (more) {
        // off a side of the frame
        if (sub > 1) {
          fx.sparks(e.x, e.y, e.atk, 1.3, 10, 190, 0xffc42e, 0xffffff, 0.3);
          fx.ring(e.x, e.y, 8, 34, 0.25, 0xffe0a0, 3);
          run.shake(4, true);
          sfx.cue('slam_press', 0.6, 1.2 + (sub % 3) * 0.08);
        } else sfx.cue('dash_press');
      }
      trail(0xffb03a, 2);
    } else if (e.pattern === 3) {
      if (at(PULL_W)) sfx.cue('dash_press', 1, 0.55);
      if (sub > 1 && more) land(JAW, 'slam_press', 0xffb03a);
    } else if (more) {
      fx.light(e.x, e.y, 60, hue, 0.7, 0.14);
      if (e.pattern === 4) sfx.cue('foe_crane', 0.8, 0.9 + (sub % 4) * 0.08);
      else sfx.cue('warn_press', 0.8, 1 + (sub % 4) * 0.06);
    }
    return;
  }
  if (e.pattern === 0) {
    for (let i = 0; i < FALLS[w]; i++) {
      if (at(i * FALL_T[w])) sfx.cue('foe_rise', 0.8, 0.8 + (i % 3) * 0.08);
      if (at((i + FALL_AT) * FALL_T[w])) {
        const c = Math.cos(e.atk), s = Math.sin(e.atk);
        for (let o = 0; o < 4; o++) fx.dust(e.tx - c * (o + 0.5) * 21, e.ty - s * (o + 0.5) * 21 + 5, 5);
        fx.shards(e.tx, e.ty, 8, NEON[0], 0xffffff, 1.3);
        fx.light(e.x, e.y, 80, NEON[0], 0.9, 0.18);
        run.shake(5, true);
        sfx.cue('slam_tetra', 0.8, 1.05 + (i % 2) * 0.1);
      }
    }
  } else if (e.pattern === 1) {
    const go = shadeAt(w, SHADES[w] - 1) + AIMED;
    if (at(go)) sfx.cue('dash_tetra', 1.1, 0.85), run.shake(4, true);
    if (e.t > go && e.t < go + THROUGH) trail(NEON[1], 4);
  } else if (more) {
    fx.light(e.x, e.y, 60, NEON[formOf(e)], 0.7, 0.14);
    sfx.cue('warn_tetra', 0.75, 1 + (sub % 5) * 0.07);
  }
}
