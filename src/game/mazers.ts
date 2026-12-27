// World Arcade, stage 2: the neon maze. What its foes and two bosses do, their warnings on the floor, and what each screen
// shows and plays for them, read off their own clocks so that co-op looks the same. mazersArt.ts is how they look, and
// riddles.ts holds the dangers they call up.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import type { Run } from './run';
import { kingly, watch, type Seen } from './yule';
import { poiseOf } from './kings';
import { COVER, ECHO, FENCE, KEYS, MAZE, MIRROR, QUARTER, RUNNER, RUN_OUT, RUN_V, SEARCH, SIGNAL, TRAIL } from './riddles';

type Foe = 'pip' | 'elbow' | 'racer' | 'lamp' | 'post' | 'vault';
type Boss = 'lock' | 'laby';
const FOES: EType[] = ['pip', 'elbow', 'racer', 'lamp', 'post', 'vault'];
export const MAZE_BOSSES: EType[] = ['lock', 'laby'];
export const isMazer = (t: EType) => FOES.includes(t) || MAZE_BOSSES.includes(t);

export const TINT: Record<Foe, number> = { pip: 0xffe24a, elbow: 0xff7a5c, racer: 0x6ae0ff, lamp: 0xffa84a, post: 0xc8a8ff, vault: 0xa6ff6a };
export const LIME = 0xd2ff52, ROSE = 0xff62c8;
const LIGHTS = [0xd2ff52, 0x5ad0ff, 0xff62c8, 0xffc84a];

const Q = TAU / 4;
/** the nearest of the four ways */
const square = (a: number) => Math.round(a / Q) * Q;
const pick = <T,>(xs: T[]) => xs[Math.floor(rand(0, xs.length))];

// ---------------- the lesser foes ----------------
const HOP = 0.17, LEG1 = 56, LEG2 = 92, ELBOW_V = 300, LAP = 1.1, CUT = 0.34, BLAST = 50;
const REST: Record<Foe, [number, number]> = { pip: [0.8, 1.5], elbow: [1.2, 2], racer: [1.4, 2.2], lamp: [2.2, 3.2], post: [2.8, 4], vault: [1.2, 1.9] };
const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
/** the lanes: which way it is walking now; it thinks again at every corner */
function walk(e: Enemy, dx: number, dy: number, v: number, dt: number) {
  const n = Math.floor(e.bob * 0.32 + e.id * 0.37), wide = Math.abs(dx) > Math.abs(dy) * ((n + e.id) & 1 ? 0.5 : 2);
  if (wide) e.x += Math.sign(dx) * Math.min(v * dt, Math.abs(dx));
  else e.y += Math.sign(dy) * Math.min(v * dt, Math.abs(dy));
}
/** where a corner piece will turn and where it will stop */
const elbowWay = (e: Enemy, x: number, y: number): [number, number, number, number] => {
  const x1 = x + Math.cos(e.atk) * LEG1, y1 = y + Math.sin(e.atk) * LEG1;
  return [x1, y1, x1 + Math.cos(e.face) * LEG2, y1 + Math.sin(e.face) * LEG2];
};

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, dx = p.x - e.x, dy = p.y - e.y, sp = e.spec.spd * (e.elite ? 0.92 : 1), touch = (R: number) => {
    if (e.struck || d > e.r + R) return;
    e.struck = true;
    run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      let ready = d < e.spec.range;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (t === 'elbow') {
        // it wants its prey one leg ahead and round the corner
        const wide = ax > ay, along = wide ? dx : dy, v = sp * dt, off = Math.abs(along) - LEG1;
        const s = Math.sign(along) * clamp(off, -v, v);
        if (wide) e.x += s; else e.y += s;
        const across = wide ? dy : dx;
        if (Math.abs(across) > LEG2 - 14) { if (wide) e.y += Math.sign(across) * v; else e.x += Math.sign(across) * v; }
        ready = Math.abs(off) < 9 && Math.abs(across) < LEG2 - 8;
        e.face = square(toP);
        e.homeX = wide ? (dx > 0 ? 0 : Math.PI) : dy > 0 ? Q : -Q;
        e.homeY = wide ? (dy > 0 ? Q : -Q) : dx > 0 ? 0 : Math.PI;
      } else {
        const keep = t === 'lamp' ? 112 : t === 'post' ? 78 : 0, mv = !keep || d > keep + 14 ? 1 : d < keep - 18 ? -0.8 : 0;
        if (mv > 0) walk(e, dx, dy, sp, dt);
        else {
          const s = Math.sin(e.bob * 0.15 + e.id) * 0.6;
          e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
          e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
        }
        e.face = toP;
        if (keep) ready = d < keep + 45;
        if (t === 'lamp') ready = ready && ax > 26 && ay > 26 && Math.min(ax, ay) < RUN_OUT - 12;
      }
      if (e.cd > 0 || !ready) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.t = e.sub = 0;
      e.struck = false;
      if (t === 'racer') {
        // a lap round its prey first
        e.state = 'air';
        e.chain = Math.round((Math.atan2(-dy, -dx) - Q / 2) / Q);
        e.homeX = Math.random() < 0.5 ? 1 : -1;
        break;
      }
      e.state = 'windup';
      if (t === 'elbow') { e.atk = e.homeX; e.face = e.homeY; }
      else if (t === 'pip') { e.atk = square(toP); e.face = ax > ay ? (dy > 0 ? Q : -Q) : dx > 0 ? 0 : Math.PI; }
      else e.atk = t === 'lamp' ? (ax > ay ? (dx > 0 ? 0 : Math.PI) : dy > 0 ? Q : -Q) : toP;
      if (t === 'lamp') {
        const n = ax > ay ? Math.sign(dy) * Math.sign(dx) : -Math.sign(dx) * Math.sign(dy), far = Math.max(ax, ay);
        run.zone({ k: RUNNER, x: e.x, y: e.y, a: e.atk, n, v: far, w: foeWind(e), d: (far + RUN_OUT) / RUN_V, dmg: e.dmg, c: TINT.lamp });
        if (e.elite) run.zone({ k: RUNNER, x: e.x, y: e.y, a: ax > ay ? (dy > 0 ? Q : -Q) : dx > 0 ? 0 : Math.PI, n: -n, v: Math.min(ax, ay), w: foeWind(e) + 0.25, d: (far + RUN_OUT) / RUN_V, dmg: e.dmg, c: TINT.lamp });
      } else if (t === 'post') run.zone({ k: FENCE, x: e.x, y: e.y, a: toP, n: 1, v: Math.min(190, d * 2 + 10), w: foeWind(e), d: e.elite ? 2 : 1.3, dmg: e.dmg, c: TINT.post });
      else if (t === 'vault') {
        const n = dx * dy > 0 ? 0 : 1, w = foeWind(e);
        for (let i = 0; i < (e.elite ? 3 : 2); i++) run.zone({ k: QUARTER, x: e.x, y: e.y, a: 0, n: (n + i) % 2, v: BLAST, w: w + i * 0.5, d: 0.2, dmg: e.dmg, c: TINT.vault });
      }
      break;
    }
    case 'air': {
      // from corner to corner of a square that moves along with its prey
      if (Math.random() < 0.02) e.jolt = 1;
      const a = Q / 2 + e.chain * Q, tx = p.x + Math.sign(Math.cos(a)) * 50, ty = p.y + Math.sign(Math.sin(a)) * 50, gx = tx - e.x, gy = ty - e.y, v = 215 * dt;
      if (Math.abs(gx) > 5 && (Math.abs(gx) > Math.abs(gy) || Math.abs(gy) <= 5)) { e.x += clamp(gx, -v, v); e.atk = gx > 0 ? 0 : Math.PI; }
      else if (Math.abs(gy) > 5) { e.y += clamp(gy, -v, v); e.atk = gy > 0 ? Q : -Q; }
      else e.chain += e.homeX;
      e.face = e.atk;
      if (e.t < LAP) break;
      e.state = 'windup';
      e.t = 0;
      e.atk = toP;
      break;
    }
    case 'windup': {
      const wu = foeWind(e);
      if (t === 'racer') e.face = e.atk += e.t < wu * 0.65 ? angDiff(e.atk, toP) * Math.min(1, dt * 9) : 0;
      if (e.t < wu) break;
      e.state = 'strike';
      e.t = 0;
      e.struck = false;
      break;
    }
    case 'strike': {
      if (t === 'pip') {
        // two hops with a corner between them
        const a = e.t < HOP ? e.atk : e.face;
        e.x += Math.cos(a) * 235 * dt;
        e.y += Math.sin(a) * 235 * dt;
        touch(8);
        if (e.state === 'strike' && e.t > HOP * 2) e.toRecover(0.5);
      } else if (t === 'elbow') {
        const T1 = LEG1 / ELBOW_V, a = e.t < T1 ? e.atk : e.face;
        e.x += Math.cos(a) * ELBOW_V * dt;
        e.y += Math.sin(a) * ELBOW_V * dt;
        touch(9);
        if (e.state === 'strike' && e.t > (LEG1 + LEG2) / ELBOW_V) e.toRecover(0.6);
      } else if (t === 'racer') {
        e.x += Math.cos(e.atk) * 330 * dt;
        e.y += Math.sin(e.atk) * 330 * dt;
        touch(9);
        if (e.state === 'strike' && e.t > CUT) e.toRecover(0.7);
      } else if (e.t > (t === 'vault' ? 0.7 : 0.25)) e.toRecover(t === 'vault' ? 0.6 : 0.5);
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses: 0 as they come, 1 once they have woken ----------------
const WIND: Record<Boss, number[]> = { lock: [0.65, 0.65, 0.75, 0.6, 0.6], laby: [0.75, 0.6, 0.65, 0.85, 0.6] };
/** (come back in the last stage, it starts out awake) */
const ph = (e: Enemy) => (e.phase || e.risen ? 1 : 0);

/** the lock's doors: a round takes this long; into one, unseen for a while, out of its fellow */
const ROUND = [1.32, 1.1], ROUNDS = [3, 4], INTO = 0.34, HID = 0.72, BURST = 0.44, BURST_V = 370;
/** how much of it can be seen while it uses its doors, 0..1 */
export function doorsShow(e: Enemy) {
  if (e.type !== 'lock' || e.state !== 'strike' || e.pattern !== 2 || !e.sub) return 1;
  const f = e.t % ROUND[ph(e)];
  return f < INTO - 0.08 ? 1 : f < INTO ? (INTO - f) / 0.08 : f < HID - 0.06 ? 0 : Math.min(1, (f - HID + 0.06) / 0.08);
}
const DOOR_HUE = [0x5ad0ff, 0xffa03a];

/** how long it stands at a corner, the next lane already marked, before it runs */
const CORNER = [0.34, 0.28];
const TURN_V = [205, 230], LEGS = [6, 8];
/** the walking room: half its side, how long it shows its way, how long it walks, how fast */
export const ROOM = 43;
const TELL = [0.42, 0.34], WALK = [0.62, 0.6], ROOM_V = [80, 94], STEPS = [5, 7];

/** how far the next blow is wound up, 0..1 */
export function mazeWind(e: Enemy) {
  if (e.state === 'windup') return clamp(e.t / (e.boss ? WIND[e.type as Boss][e.pattern] ?? 0.6 : foeWind(e)), 0, 1);
  if (e.state === 'strike' && e.type === 'lock' && e.pattern === 4) return clamp(e.t / 1.4, 0, 1);
  return 0;
}

export function mazeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  // how long a riddle it has set still runs
  e.chain = Math.max(0, e.chain - dt);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const mv = d > 78 ? 1 : d < 48 ? -0.6 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (q ? 1.3 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      e.startWindup(e.pickPattern(t === 'lock' ? [0, 1, 2, 2, 3, 3, 4] : e.chain > 0 ? [3, 4, 4] : [0, 1, 2, 3, 3, 4]), toP, run);
      e.marks = [];
      if (t === 'lock' && e.pattern === 2) {
        // two pairs of doors at the corners of the picture, paired afresh each time
        const at = [[-84, -52], [84, -52], [-84, 52], [84, 52]].map(([x, y]) => [Math.round(run.player.x + x), Math.round(run.player.y + y)]), pair = pick([[0, 3, 1, 2], [0, 1, 2, 3], [0, 2, 1, 3]]);
        e.marks = pair.flatMap((i) => at[i]);
      }
      break;
    }
    case 'windup': {
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      if (t === 'laby' && e.pattern === 3 && e.t < 0.55) {
        // the room is measured out round its prey
        e.tx = run.player.x;
        e.ty = run.player.y;
      }
      if (t === 'lock' && e.pattern === 4 && Math.abs(d - 92) > 12) {
        const v = d > 92 ? 210 : -210;
        e.x += Math.cos(toP) * v * dt;
        e.y += Math.sin(toP) * v * dt;
      }
      if (e.t < WIND[t][e.pattern]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.guardCd = 0;
      e.struck = true;
      break;
    }
    case 'strike':
      if (t === 'lock') lockStrike(e, run, dt, d, toP, q);
      else labyStrike(e, run, dt, d, toP, q);
      break;
    case 'recover':
      e.z = Math.max(0, e.z - dt * 260);
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = q ? 0.5 : 0.8;
  }
}

function blow(e: Enemy, run: Run, d: number, R: number, dmg: number) {
  if (e.guardCd > 0 || d > e.r + R) return;
  e.guardCd = 0.7;
  const a = Math.atan2(run.player.y - e.y, run.player.x - e.x);
  run.meleeStrike(e, dmg, e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
}

function lockStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player;
  switch (e.pattern) {
    case 0: {
      // go while it is green, stand while it is red: the rule holds for the lock as well
      const n = [3, 4][q];
      if (!e.sub || (e.sub <= n && e.t >= e.tx / 100)) {
        if (e.sub === n) return e.toRecover(0.5);
        const go = rand(0.85, 1.5), stop = q ? 0.95 : 0.8;
        e.sub++;
        e.t = 0;
        // (hundredths: these two travel to the other screens as whole numbers)
        e.tx = Math.round((go + stop) * 100);
        e.ty = Math.round(go * 100);
        run.zone({ k: SIGNAL, x: e.x, y: e.y, a: 0, n: 1, v: 0, w: go, d: stop, dmg: e.dmg * 0.8, c: LIME });
      }
      if (e.t < e.ty / 100 && d > 8) {
        const v = (q ? 68 : 60) * dt;
        e.x += Math.cos(toP) * v;
        e.y += Math.sin(toP) * v;
        blow(e, run, d, 7, e.dmg * 0.7);
      }
      return;
    }
    case 1: {
      const T = [4.4, 4.7][q];
      if (!e.sub) {
        e.sub = 1;
        run.zone({ k: KEYS, x: p.x, y: p.y, a: rand(0, TAU), n: 3 + q, v: [64, 66][q], w: 0.4, d: T, dmg: e.dmg, c: LIME });
      }
      // it keeps out of the way, and turns its rings
      if (d < 90) {
        e.x -= Math.cos(toP) * 60 * dt;
        e.y -= Math.sin(toP) * 60 * dt;
      }
      if (e.t > T + 0.4) e.toRecover(0.4);
      return;
    }
    case 2: {
      const R = ROUND[q], n = Math.floor(e.t / R), f = e.t - n * R;
      e.z = 6;
      if (n >= ROUNDS[q]) {
        e.marks = [];
        return e.toRecover(0.6);
      }
      if (n >= e.sub) {
        e.sub = n + 1;
        e.homeX = pick([0, 1, 2, 3].filter((i) => i !== e.homeY));
        e.homeY = e.homeX ^ 1;
        e.struck = false;
      }
      const door = f < INTO ? e.homeX : e.homeY;
      if (f < INTO) {
        const k = Math.min(1, dt * 14);
        e.x += (e.marks[door * 2] - e.x) * k;
        e.y += (e.marks[door * 2 + 1] - e.y) * k;
        e.atk = Math.atan2(e.marks[door * 2 + 1] - e.y, e.marks[door * 2] - e.x);
      } else if (f < HID) {
        e.x = e.tx = e.marks[door * 2];
        e.y = e.ty = e.marks[door * 2 + 1];
        if (f < HID - 0.26) e.atk = Math.atan2(p.y - e.y, p.x - e.x);
      } else if (f < HID + BURST) {
        e.x += Math.cos(e.atk) * BURST_V * dt;
        e.y += Math.sin(e.atk) * BURST_V * dt;
        if (!e.struck && d < e.r + 7) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
        }
      }
      return;
    }
    case 3: {
      // it runs the lanes, and a wall of light stays standing behind it
      e.z = 6;
      if (!e.sub || e.t >= e.homeX) {
        if (e.sub === LEGS[q]) return e.toRecover(0.7);
        const dx = p.x + p.vx * 0.25 - e.x, dy = p.y + p.vy * 0.25 - e.y, wide = e.sub ? Math.abs(Math.cos(e.atk)) < 0.5 : Math.abs(dx) > Math.abs(dy);
        const D = wide ? dx : dy, s = Math.sign(D) || 1, L = clamp(Math.abs(D) + rand(20, 46), 46, 130);
        e.sub++;
        e.t = 0;
        e.atk = wide ? (s > 0 ? 0 : Math.PI) : s > 0 ? Q : -Q;
        e.homeX = L / TURN_V[q] + CORNER[q] + 0.02;
        e.homeY = L;
        e.struck = false;
        run.zone({ k: TRAIL, x: e.x, y: e.y, a: e.atk, n: L, v: TURN_V[q], w: CORNER[q], d: 2.6, dmg: e.dmg * 0.45, c: LIME });
      }
      if (e.t < CORNER[q]) return;
      if (e.t - CORNER[q] < e.homeY / TURN_V[q]) {
        e.x += Math.cos(e.atk) * TURN_V[q] * dt;
        e.y += Math.sin(e.atk) * TURN_V[q] * dt;
      }
      if (!e.struck && d < e.r + 6) {
        e.struck = true;
        run.meleeStrike(e, e.dmg * 0.6, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
      }
      return;
    }
    default: {
      const T = [1.9, 1.75][q], n = 1 + q;
      if (e.sub < n && e.t >= e.sub * (T + 0.25)) {
        e.sub++;
        run.zone({ k: COVER, x: p.x, y: p.y, a: Math.atan2(e.y - p.y, e.x - p.x), n: 3 - (e.sub > 1 ? 1 : 0), v: Math.max(70, d), w: T, d: 0.05, dmg: e.dmg * 1.1, c: LIME });
      }
      if (e.t > n * (T + 0.25) + 0.15) e.toRecover(0.8);
    }
  }
}

function labyStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player;
  switch (e.pattern) {
    case 0: {
      const v = [33, 31][q], T = [4.2, 3.7][q], w = 0.6;
      if (!e.sub) {
        e.sub = 1;
        e.tx = p.x;
        e.ty = p.y;
        run.zone({ k: MAZE, x: p.x, y: p.y, a: 0, n: 5, v, w, d: T, dmg: e.dmg * 1.1, c: ROSE });
      }
      // it leaves its own maze first
      e.z = 6;
      const ox = e.x - e.tx, oy = e.y - e.ty, out = v * 2.5 + 26;
      if (Math.max(Math.abs(ox), Math.abs(oy)) < out) {
        if (Math.abs(ox) >= Math.abs(oy)) e.x += (Math.sign(ox) || 1) * 260 * dt;
        else e.y += Math.sign(oy) * 260 * dt;
      }
      if (e.t > w + T + 0.3) e.toRecover(0.5);
      return;
    }
    case 1: {
      if (!e.sub) {
        e.sub = 1;
        const T = [5.6, 6.6][q];
        run.zone({ k: ECHO, x: p.x, y: p.y, a: 0, n: 2 + q, v: [1.0, 0.85][q], w: 0, d: T, dmg: e.dmg * 0.65, c: ROSE });
        e.chain = T + 0.3;
      }
      if (e.t > 0.9) e.toRecover(0.3);
      return;
    }
    case 2: {
      if (!e.sub) {
        e.sub = 1;
        const T = [5.4, 6][q];
        run.zone({ k: SEARCH, x: p.x, y: p.y, a: rand(0, TAU), n: 3 + q, v: [70, 80][q], w: 0.6, d: T, dmg: e.dmg * 0.7, c: 0xffe080 });
        e.chain = T + 0.7;
      }
      if (e.t > 1.1) e.toRecover(0.5);
      return;
    }
    case 3: return room(e, run, dt, q);
    default: {
      const T = [1.3, 1.05][q], n = [3, 4][q];
      if (e.sub < n && e.t >= e.sub * T) {
        e.sub++;
        run.zone({ k: MIRROR, x: e.x, y: e.y, a: Math.atan2(p.y - e.y, p.x - e.x), n: 4 + q, v: d, w: [1.05, 0.95][q], d: 0.22, dmg: e.dmg * 0.9, c: [0x5ad0ff, ROSE][e.sub & 1] });
      }
      if (e.t > n * T + 0.4) e.toRecover(0.6);
      void toP;
    }
  }
}

/** its walls open round the cube and the whole room walks off: keep to the middle of it. marks: 1 while it is catching up again */
function room(e: Enemy, run: Run, dt: number, q: number) {
  const p = run.player, tell = TELL[q], leg = tell + WALK[q];
  e.z = 6;
  if (!e.sub) {
    e.sub = 1;
    e.t = 0;
    e.x = e.tx;
    e.y = e.ty;
    e.marks = [0];
    e.atk = pick([0, 1, 2, 3]) * Q;
    e.struck = false;
    e.homeX = 0;
  }
  const dx = p.x - e.x, dy = p.y - e.y, far = Math.max(Math.abs(dx), Math.abs(dy));
  e.homeX = far > ROOM + 8 ? e.homeX + dt : 0;
  if (e.marks[0]) {
    // it is measured out anew where its prey stands now
    if (e.t < 0.4) { e.tx = p.x; e.ty = p.y; }
    if (e.t < 0.62) return;
    e.x = e.tx;
    e.y = e.ty;
    e.marks = [0];
    e.t = 0;
  } else if (e.t >= leg) {
    if (e.sub >= STEPS[q]) {
      e.marks = [];
      return e.toRecover(0.7);
    }
    e.sub++;
    e.t = 0;
    if (e.homeX > 0.35) { e.marks = [1]; return; }
    e.atk = square(e.atk + pick([Q, -Q, Q, -Q, 0]));
  }
  if (e.t > tell) {
    e.x += Math.cos(e.atk) * ROOM_V[q] * dt;
    e.y += Math.sin(e.atk) * ROOM_V[q] * dt;
  }
  // (a moment to look round first)
  if (e.guardCd > 0 || far > ROOM + 7 || far < ROOM - 7 || (e.sub === 1 && e.t < 0.15)) return;
  e.guardCd = 0.7;
  const wide = Math.abs(dx) > Math.abs(dy);
  run.meleeStrike(e, e.dmg * 0.75, wide ? e.x + Math.sign(dx) * ROOM : p.x, wide ? p.y : e.y + Math.sign(dy) * ROOM);
}

// ---------------- warnings on the floor (from what co-op sends: place, state, time, headings, pattern, sub, tx, ty, marks) ----------------
export function mazeFloor(g: Gfx, e: Enemy, time: number) {
  const k = mazeWind(e), blink = Math.sin(time * 34) > 0, ca = Math.cos(e.atk), sa = Math.sin(e.atk), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  const lane = (x0: number, y0: number, x1: number, y1: number, w: number, a: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / L) * w, ny = ((x1 - x0) / L) * w;
    g.poly([x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny], 0xff3040, a, true);
    for (const s of [-1, 1]) g.line(x0 + nx * s, y0 + ny * s, x1 + nx * s, y1 + ny * s, hot, 0.85);
  };
  if (!e.boss) {
    if (e.state !== 'windup') return;
    if (e.type === 'elbow' || e.type === 'pip') {
      const hop = 235 * HOP, [x1, y1, x2, y2] = e.type === 'elbow' ? elbowWay(e, e.x, e.y) : [e.x + ca * hop, e.y + sa * hop, e.x + ca * hop + Math.cos(e.face) * hop, e.y + sa * hop + Math.sin(e.face) * hop], w = e.type === 'elbow' ? 7 : 4;
      lane(e.x, e.y, x1, y1, w, 0.1 + k * 0.18);
      lane(x1, y1, x2, y2, w, 0.1 + k * 0.18);
      const c = Math.cos(e.face), s = Math.sin(e.face);
      for (const o of [-1, 1]) g.line(x2, y2, x2 - c * 7 - s * 7 * o, y2 - s * 7 + c * 7 * o, hot);
    } else if (e.type === 'racer') lane(e.x, e.y, e.x + ca * 112, e.y + sa * 112, 6, 0.1 + k * 0.18);
    return;
  }
  const q = ph(e), live = e.state === 'strike';
  if (e.type === 'lock' && e.pattern === 2 && e.marks.length === 8 && (live || e.state === 'windup')) {
    const f = live ? e.t % ROUND[q] : 0, open = ease.outCubic(live ? 1 : k);
    for (let i = 0; i < 4; i++) {
      const x = e.marks[i * 2], y = e.marks[i * 2 + 1], c = DOOR_HUE[i >> 1], H = 15 * open;
      // the door it is about to burst from: the fellow of the one it went into
      const here = live && f >= INTO && f < HID + 0.1 && Math.hypot(x - e.tx, y - e.ty) < 4, w = here && blink ? 0xffffff : c;
      g.glow(x, y, here ? 60 : 36, c, here ? 0.8 : 0.4);
      g.rect(Math.round(x - H) - 1, Math.round(y - H) - 1, Math.round(H * 2) + 3, Math.round(H * 2) + 3, 0x0a0a18);
      for (let n = 0; n < 3; n++) {
        const h = H - ((n * 5 + time * 14) % 15) * open;
        if (h > 1) for (const s of [-1, 1]) { g.rect(Math.round(x - h), Math.round(y + h * s), Math.round(h * 2) + 1, 1, c, 0.6); g.rect(Math.round(x + h * s), Math.round(y - h), 1, Math.round(h * 2) + 1, c, 0.6); }
      }
      for (const s of [-1, 1]) { g.rect(Math.round(x - H), Math.round(y + H * s) - (s > 0 ? 1 : 0), Math.round(H * 2) + 1, 2, w); g.rect(Math.round(x + H * s) - (s > 0 ? 1 : 0), Math.round(y - H), 2, Math.round(H * 2) + 1, w); }
      // one mark for the first pair, two for the second
      for (let n = 0; n <= i >> 1; n++) g.rect(Math.round(x) - 1 + (i >> 1 ? n * 6 - 3 : 0), Math.round(y) - 3, 3, 7, w);
    }
    if (live && f > INTO + 0.1 && f < HID) lane(e.x, e.y, e.x + ca * BURST_V * BURST, e.y + sa * BURST_V * BURST, 13, 0.12 + ((f - INTO) / (HID - INTO)) * 0.2);
    return;
  }
  if (e.type === 'laby' && e.pattern === 3 && (e.state === 'windup' || (live && e.marks[0]))) {
    const f = live ? clamp(e.t / 0.62, 0, 1) : k, H = ROOM + (1 - f) * 34, X = Math.round(e.tx), Y = Math.round(e.ty), c = f > 0.65 && blink ? 0xffffff : 0xff5464;
    for (const [h, a] of [[H, 1], [ROOM, 0.5]] as const) for (const s of [-1, 1]) { g.rect(Math.round(X - h), Math.round(Y + s * h) - 1, Math.round(h * 2), 2, c, a); g.rect(Math.round(X + s * h) - 1, Math.round(Y - h), 2, Math.round(h * 2), c, a); }
    return;
  }
  if (live && e.type === 'laby' && e.pattern === 3) {
    // which way the room will walk
    const X = e.x, Y = e.y, f = clamp(e.t / TELL[q], 0, 1);
    g.rectBlend(X - ROOM, Y - ROOM, ROOM * 2, ROOM * 2, ROSE, 0.06);
    if (e.t < TELL[q] + 0.25) for (let n = 0; n < 3; n++) {
      const u = ROOM - 12 + n * 9 + f * 4;
      for (const s of [-1, 1]) for (const o of [0, 1]) g.line(X + ca * (u + 5 + o) , Y + sa * (u + 5 + o), X + ca * (u - 2 + o) - sa * 8 * s, Y + sa * (u - 2 + o) + ca * 8 * s, blink ? 0xffffff : 0xffe060, 0.95);
    }
    return;
  }
  if (e.state !== 'windup') return;
  const c = e.type === 'lock' ? LIME : ROSE, R = Math.round(e.r + 8 + k * 22), X = Math.round(e.x), Y = Math.round(e.y);
  for (const s of [-1, 1]) for (const o of [-1, 1]) {
    // four corners drawing apart
    g.rect(X + s * R - (s > 0 ? 9 : 0), Y + o * R, 10, 1, blink ? 0xffffff : c, 0.9);
    g.rect(X + s * R, Y + o * R - (o > 0 ? 9 : 0), 1, 10, blink ? 0xffffff : c, 0.9);
  }
}

// ---------------- seen and heard ----------------
const WAKE: Record<Boss, [string, string, string]> = {
  lock: ['빗장이 풀립니다', '세 겹의 고리가 거꾸로 돕니다', '#e8ff9a'],
  laby: ['미로가 다시 짜입니다', '이제 지나온 길도 믿을 수 없습니다', '#ffb0e4'],
};
/** what each attack asks of you, said the first time it comes */
const ASK: Record<Boss, string[]> = {
  lock: ['빨간불에는 멈추세요', '열쇠를 모두 모으세요', '같은 색 문을 보세요', '빛 벽에 닿지 마세요', '기둥 뒤로 숨으세요'],
  laby: ['미로에서 나가세요', '지나온 길을 피하세요', '불빛을 피하세요', '방과 함께 움직이세요', '꺾이는 빛을 보세요'],
};
const told = new WeakMap<Enemy, Set<number>>();

/** called every step for every foe of this stage, on every screen */
export function mazeShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : foeShow(run, e, at)));
}

function foeShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = TINT[t], ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  const trail = (n: number) => { if (Math.random() < n) fx.spawn(PK.Spark, e.x + rand(-3, 3), e.y + rand(-3, 3), 0, 0, rand(0.16, 0.3), c, { s: 2 }); };
  if (e.state === 'air') {
    if (at(0)) sfx.cue('foe_racer');
    trail(0.9);
  } else if (e.state === 'strike') {
    if (t === 'pip' || t === 'elbow') {
      const T = t === 'pip' ? HOP : LEG1 / ELBOW_V;
      if (at(0) || at(T)) {
        sfx.cue(t === 'pip' ? 'foe_pip' : 'foe_elbow', 1, e.t < T ? 1 : 1.2);
        fx.dust(e.x, e.y + 4, 4);
      }
      trail(0.7);
    } else if (t === 'racer') {
      if (at(0)) { sfx.cue('foe_racer', 1, 1.25); fx.sparks(e.x, e.y, e.atk + Math.PI, 0.6, 6, 130, c, 0xffffff, 0.25); }
      trail(1);
    } else if (at(0)) fx.light(e.x + ca * 6, e.y + sa * 6, 40, c, 0.7, 0.18);
  }
}

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = t === 'lock' ? LIME : ROSE, w = ph(e), sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  if (kingly(run, e, q, fresh, at, hue, LIGHTS, WAKE[t])) return;
  if (e.state === 'windup') {
    if (!at(0)) return;
    sfx.cue(`warn_${t}`, 0.9, 1 + e.pattern * 0.05);
    let s = told.get(e);
    if (!s) told.set(e, (s = new Set()));
    if (!s.has(e.pattern)) {
      s.add(e.pattern);
      fx.pop(run.player.x, run.player.y - 30, ASK[t][e.pattern], '#ffffff', 1.25, true);
    }
    return;
  }
  if (e.state !== 'strike') return;
  const trail = (n: number) => { for (let i = 0; i < n; i++) fx.spawn(PK.Spark, e.x + rand(-e.r, e.r) * 0.8, e.y + rand(-e.r, e.r) * 0.8, rand(-14, 14), rand(-14, 14), rand(0.2, 0.42), hue, { s: 3 }); };
  if (t === 'lock' && e.pattern === 2) {
    const R = ROUND[w];
    for (let i = 0; i < ROUNDS[w]; i++) {
      if (at(i * R + 0.02)) sfx.cue('dash_lock', 0.8, 1.1);
      if (at(i * R + INTO)) sfx.cue('rd_door', 1, 0.9), fx.ring(e.x, e.y, 24, 4, 0.2, 0xffffff, 2);
      if (at(i * R + HID)) {
        sfx.cue('dash_lock', 1.1, 0.85);
        run.shake(4, true);
        fx.ring(e.x, e.y, 6, 40, 0.25, 0xffffff, 3);
        fx.sparks(e.x, e.y, e.atk, 0.7, 10, 210, hue, 0xffffff, 0.3);
      }
    }
    if (doorsShow(e) > 0.9) trail(2);
    return;
  }
  if (t === 'lock' && e.pattern === 3) {
    if (more) { sfx.cue('dash_lock', 0.8, 1 + (sub % 4) * 0.06); fx.sparks(e.x, e.y, 0, Math.PI, 6, 130, hue, 0xffffff, 0.25); }
    return trail(1);
  }
  if (t === 'laby' && e.pattern === 3) {
    if (more) {
      sfx.cue(sub === 1 ? 'slam_laby' : 'dash_laby', 0.8, 1 + (sub % 3) * 0.05);
      if (sub === 1) run.shake(5, true), fx.ring(e.x, e.y, 20, ROOM + 20, 0.25, 0xffffff, 3);
    }
    return;
  }
  if (more) {
    fx.light(e.x, e.y, 70, hue, 0.8, 0.16);
    sfx.cue(`shot_${t}`, 0.9, 1 + (sub % 4) * 0.06);
  }
}
