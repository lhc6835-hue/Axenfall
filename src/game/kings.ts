// The three kings as they return in the last world. Each keeps the blows it was known by, but in longer chains, and
// brings one of its own ground: tiles, lines, beams. A single parry no longer stops them: their stance has to be broken.
// At half their strength they wake. This file is what they do, their warnings on the floor and what each screen shows
// and plays for them; kingsArt.ts is what they look like.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { sector } from './boss';
import type { Enemy } from './enemies';
import { PK } from './fx';
import type { Run } from './run';
import { DROP, LINE, SWEEP } from './zones';

export const AWAKE = 13, AWAKE_T = 1.7;
const BURST = 0.95;
/** how many parries a stance takes (a perfect one counts twice), before and after waking */
export const poiseOf = (phase: number) => (phase ? 4 : 3);
export const BROKEN_T = 2.6;
/** a king with its stance broken takes this much more */
export const OPENED = 1.5;

type King = 'overlord' | 'duelist' | 'crown';
export const kingName = (e: Enemy) => e.type as King;
const HUE: Record<King, number> = { overlord: 0xff5a6e, duelist: 0xb08aff, crown: 0x9ac8ff };
const HOT: Record<King, number> = { overlord: 0xffa040, duelist: 0xff6a9a, crown: 0xffb0d8 };
const WAKE: Record<King, [string, string]> = {
  overlord: ['홍염의 군주', '금빛 틀이 부서지고 불길이 드러납니다'],
  duelist: ['황혼의 끝', '그림자가 함께 칼을 듭니다'],
  crown: ['영원한 겨울', '여덟 갈래 별이 모두 켜집니다'],
};
export const hueOf = (e: Enemy) => (e.phase ? HOT : HUE)[kingName(e)];

const WIND: Record<King, number[]> = { overlord: [0.55, 0.6, 0.4, 0.5, 0.45], duelist: [0.4, 0.45, 0.3, 0.8, 0.5], crown: [0.5, 0.65, 0.35, 0.85, 0.6, 0.45] };
// the overlord's charges, its leaps, and the beat of its tiles
const DASH = 0.34, AIM = [0.52, 0.42], CHARGES = [3, 5];
const UP = 0.5, HANG = [0.28, 0.2], DOWN = 0.12, SLAM = 50, LEAPS = [2, 3], BETWEEN = 0.5;
const TILE = 30, TILE_SETS = [2, 4], TILE_BEAT = 1.0;
// the duelist's combo, its lines
const COMBO = [[0.2, 0.5, 0.8, 1.32, 1.6], [0.2, 0.48, 0.76, 1.24, 1.5, 1.76, 2.28, 2.56]];
export const PARRY_GUARD = 1.5;
const IAI = [4, 7], IAI_GAP = [0.42, 0.34], IAI_W = 0.8;
const RINGS = [2, 3], RING_BEAT = 0.85;
// the crown's mirror cuts
const CUTS = [5, 8], CUT_STEP = [0.6, 0.48];

export const comboTimes = (e: Enemy) => COMBO[e.phase ? 1 : 0];
export const cutStep = (e: Enemy) => CUT_STEP[e.phase ? 1 : 0];

/** how far the next blow is wound up, 0..1 */
export function kingWind(e: Enemy) {
  const ph = e.phase ? 1 : 0, t = kingName(e);
  if (e.state === 'windup') return clamp(e.t / WIND[t][e.pattern], 0, 1);
  if (t === 'overlord' && e.state === 'strike' && e.pattern === 1) return clamp((e.t - e.sub * (DASH + AIM[ph]) - DASH) / AIM[ph], 0, 1);
  return 0;
}

// ---------------- waking ----------------
export function kingScene(e: Enemy) {
  if (e.scene() === AWAKE) {
    if (e.t < AWAKE_T) return true;
    e.state = 'chase';
    e.t = e.sub = 0;
    e.pattern = 0;
    e.cd = 0.25;
    e.poise = poiseOf(1);
    return false;
  }
  if (e.phase || e.hp > e.least() + 0.01) return false;
  e.phase = 1;
  e.pattern = AWAKE;
  e.state = 'recover';
  e.sub = AWAKE_T;
  e.t = e.stun = e.z = e.kx = e.ky = 0;
  e.marks = [];
  return true;
}

// ---------------- what they do ----------------
export function kingUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = kingName(e), ph = e.phase ? 1 : 0, p = run.player;
  // on its feet again after a broken stance
  if (e.poise <= 0) e.poise = poiseOf(ph);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const near = t === 'overlord' ? 30 : t === 'duelist' ? 38 : 50, far = t === 'overlord' ? 34 : t === 'duelist' ? 60 : 78;
      const mv = d > far ? 1 : d < near ? -0.6 : 0, strafe = Math.sin(e.bob * 0.18) * 0.7, sp = e.spec.spd * (ph ? 1.6 : 1.3);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      const k = e.pickPattern(t === 'overlord' ? [0, 1, 1, 2, 3, 4] : t === 'duelist' ? [0, 0, 1, 2, 3, 4] : ph ? [0, 1, 2, 2, 3, 4, 5] : [0, 1, 2, 2, 3, 4]);
      e.startWindup(k, toP, run);
      e.marks = [];
      if (t !== 'overlord' && k === 3) ringMarks(e, run, ph);
      break;
    }
    case 'windup': {
      const wu = WIND[t][e.pattern];
      e.face = toP;
      const track = t === 'overlord' && e.pattern === 1 ? (e.t < wu * 0.75 ? 7 : 0) : 8;
      if (e.pattern !== 3) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * track);
      if (t === 'duelist' && e.pattern === 0 && d > 32) {
        // closes the distance in a blink
        e.x += Math.cos(toP) * 330 * dt;
        e.y += Math.sin(toP) * 330 * dt;
      }
      if (e.t < wu) break;
      e.state = t === 'overlord' && e.pattern === 2 ? 'air' : 'strike';
      e.t = 0;
      e.sub = 0;
      e.struck = false;
      if (t === 'crown' && e.pattern === 2) beside(e, run);
      break;
    }
    case 'strike':
      if (t === 'overlord') overlordStrike(e, run, dt, d, toP, ph);
      else if (t === 'duelist') duelistStrike(e, run, dt, d, toP, ph);
      else crownStrike(e, run, dt, d, toP, ph);
      break;
    case 'air': {
      const hang = HANG[ph];
      if (e.t < UP) {
        e.z = ease.outCubic(e.t / UP) * 84;
        e.x += (p.x + p.vx * 0.12 - e.x) * Math.min(1, dt * 7);
        e.y += (p.y + p.vy * 0.12 - e.y) * Math.min(1, dt * 7);
        e.tx = e.x;
        e.ty = e.y;
      } else if (e.t < UP + hang) e.z = 84;
      else if (e.t < UP + hang + DOWN) e.z = 84 * (1 - ease.inQuad((e.t - UP - hang) / DOWN));
      else {
        e.z = 0;
        e.state = 'strike';
        e.t = 0;
        e.sub++;
        for (let i = 0; i <= ph; i++) run.wave(e.x, e.y, e.r - i * 36, 130, 170, e.dmg * 0.5, 0xffb070);
        // the ground answers in a cross
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4 + (e.sub % 2 ? 0 : TAU / 8), R = ph ? 74 : 62;
          run.zone({ k: DROP, x: e.x + Math.cos(a) * R, y: e.y + Math.sin(a) * R, a: 8 + i, n: 0, v: 0, w: 0.7, d: 0, dmg: e.dmg * 0.5, c: 0xe04a62 });
        }
        if (Math.hypot(p.x - e.x, p.y - e.y) < SLAM) run.meleeStrike(e, e.dmg, e.x, e.y);
      }
      break;
    }
    case 'recover':
      if (e.t >= e.sub) {
        e.state = 'chase';
        e.t = 0;
        e.cd = ph ? rand(0.15, 0.4) : rand(0.45, 0.85);
      }
      break;
    default:
      break;
  }
}

/** a ring of blades drawn up round the player */
function ringMarks(e: Enemy, run: Run, ph: number) {
  const p = run.player, n = (e.type === 'duelist' ? 9 : 11) + ph * 2, off = rand(0, TAU);
  e.tx = p.x + p.vx * 0.2;
  e.ty = p.y + p.vy * 0.2;
  e.marks = [];
  for (let i = 0; i < n; i++) e.marks.push(e.tx + Math.cos(off + (i * TAU) / n) * 80, e.ty + Math.sin(off + (i * TAU) / n) * 80);
}
/** the ring closes; another is drawn up at once until there have been enough */
function ringStrike(e: Enemy, run: Run, ph: number, c: number) {
  if (e.sub < RINGS[ph] && e.t >= e.sub * RING_BEAT) {
    for (let i = 0; i < e.marks.length; i += 2) {
      const mx = e.marks[i], my = e.marks[i + 1], a = Math.atan2(e.ty - my, e.tx - mx);
      run.enemyShot(mx, my, Math.cos(a) * 165, Math.sin(a) * 165, e.dmg * 0.45, 3, c, 'blade', true);
    }
    e.sub++;
    if (e.sub < RINGS[ph]) ringMarks(e, run, ph);
    else e.marks = [];
  }
  if (e.sub >= RINGS[ph] && e.t > RINGS[ph] * RING_BEAT) e.toRecover(0.45);
}
/** the crown's next place, beside the player */
function beside(e: Enemy, run: Run) {
  const a = rand(0, TAU);
  e.marks = [run.player.x + Math.cos(a) * 32, run.player.y + Math.sin(a) * 32];
}

function overlordStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, ph: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // rings that slip through one another's gaps, then a volley straight at you
    const n = ph ? 6 : 4;
    if (e.sub < n && e.t >= e.sub * 0.32) {
      const m = 14, fast = e.sub % 2;
      for (let i = 0; i < m; i++) {
        const a = ((i + (fast ? 0.5 : 0)) / m) * TAU + e.atk;
        run.enemyShot(e.x, e.y, Math.cos(a) * (fast ? 104 : 80), Math.sin(a) * (fast ? 104 : 80), e.dmg * 0.4, 3, ph ? 0xffa050 : e.spec.color, undefined, true);
      }
      if (ph || fast)
        for (let i = -1; i <= 1; i++) run.enemyShot(e.x, e.y, Math.cos(toP + i * 0.16) * 170, Math.sin(toP + i * 0.16) * 170, e.dmg * 0.45, 3.5, 0xffd078, undefined, true);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.32 + 0.2) e.toRecover(0.5);
  } else if (e.pattern === 1) {
    // charge after charge, each aimed anew
    const turn = DASH + AIM[ph], k = e.t - e.sub * turn;
    if (k < DASH) {
      e.x += Math.cos(e.atk) * 440 * dt;
      e.y += Math.sin(e.atk) * 440 * dt;
      if (!e.struck && d < e.r + 9) {
        e.struck = true;
        run.meleeStrike(e, e.dmg, e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r);
      }
    } else if (e.sub >= CHARGES[ph] - 1) e.toRecover(0.7);
    else if (k < turn) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (k < turn - 0.18 ? 9 : 0));
    else {
      e.sub++;
      e.struck = false;
      if (ph) run.wave(e.x, e.y, e.r, 120, 90, e.dmg * 0.45, 0xffb070);
    }
  } else if (e.pattern === 2) {
    // it lands, and is gone again
    if (e.sub < LEAPS[ph]) {
      if (e.t > BETWEEN) {
        e.state = 'air';
        e.t = 0;
      }
    } else if (e.t > 0.4) e.toRecover(0.75);
  } else if (e.pattern === 3) {
    // arms of fire that turn, and turn back
    const n = ph ? 4 : 3, step = 0.11, all = ph ? 26 : 22;
    if (e.sub < all && e.t >= e.sub * step) {
      const half = all / 2, turn = e.sub < half ? e.sub : all - e.sub;
      for (let i = 0; i < n; i++) {
        const a = e.atk + turn * 0.17 + (i * TAU) / n + (e.sub < half ? 0 : TAU / (n * 2));
        run.enemyShot(e.x, e.y, Math.cos(a) * 98, Math.sin(a) * 98, e.dmg * 0.4, 3, 0xff8aa0, undefined, true);
      }
      e.sub++;
    }
    if (e.sub >= all && e.t > all * step + 0.15) e.toRecover(0.5);
  } else {
    // its own nine tiles, laid over the ground: every other square falls, then the rest
    const sets = TILE_SETS[ph];
    if (e.sub < sets && e.t >= e.sub * TILE_BEAT) {
      const cx = Math.round((p.x - e.tx) / TILE), cy = Math.round((p.y - e.ty) / TILE);
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (((cx + i + cy + j + e.sub) & 1) === 0)
            run.zone({ k: DROP, x: e.tx + (cx + i) * TILE, y: e.ty + (cy + j) * TILE, a: 4, n: 0, v: 0, w: 0.92, d: 0, dmg: e.dmg * 0.6, c: e.sub % 2 ? 0xf0b848 : 0xe04a62 });
      e.sub++;
    }
    if (e.sub >= sets && e.t > sets * TILE_BEAT + 0.1) e.toRecover(0.5);
  }
}

function duelistStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, ph: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // a rhythm to learn: it holds its breath in the middle
    const ts = COMBO[ph];
    if (e.sub < ts.length && e.t < ts[e.sub] - 0.09) {
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 12);
      if (d > 30) {
        e.x += Math.cos(toP) * 165 * dt;
        e.y += Math.sin(toP) * 165 * dt;
      }
    }
    if (e.sub < ts.length && e.t >= ts[e.sub]) {
      e.x += Math.cos(e.atk) * 6;
      e.y += Math.sin(e.atk) * 6;
      e.sub++;
      if (d < 46 && Math.abs(angDiff(e.atk, toP)) < 1.4) run.meleeStrike(e, e.dmg * 0.75, p.x, p.y);
      // the last cut flies on
      if (e.sub === ts.length || (ph && e.sub === 3))
        for (let i = -1; i <= 1; i++) run.enemyShot(e.x, e.y, Math.cos(e.atk + i * 0.4) * 170, Math.sin(e.atk + i * 0.4) * 170, e.dmg * 0.5, 5, 0xe8d8ff, 'crescent', true);
    }
    if (e.sub >= ts.length && e.t > ts[ts.length - 1] + 0.3) e.toRecover(0.6);
  } else if (e.pattern === 1) {
    const n = ph ? 8 : 6;
    e.atk = toP;
    if (e.sub < n && e.t >= e.sub * 0.21) {
      const o = [0, 0.3, -0.3, 0.12][e.sub % 4];
      for (const q of ph ? [o, -o + 0.55] : [o]) run.enemyShot(e.x, e.y, Math.cos(toP + q) * 168, Math.sin(toP + q) * 168, e.dmg * 0.5, 5, 0xe0ccff, 'crescent', true);
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.21 + 0.3) e.toRecover(0.5);
  } else if (e.pattern === 2) {
    e.face = toP;
    e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 6);
    if (e.t >= PARRY_GUARD && !e.struck) {
      // the guard answers: a long cut, and a ring of them behind it
      e.struck = true;
      e.sub = 1;
      const leap = Math.min(34, Math.max(0, d - 20));
      e.x += Math.cos(toP) * leap;
      e.y += Math.sin(toP) * leap;
      if (d < 62) run.meleeStrike(e, e.dmg, p.x, p.y);
      const n = ph ? 14 : 10;
      for (let i = 0; i < n; i++) {
        const a = toP + (i / n) * TAU;
        run.enemyShot(e.x, e.y, Math.cos(a) * 125, Math.sin(a) * 125, e.dmg * 0.45, 5, 0xe0ccff, 'crescent', true);
      }
    }
    if (e.struck && e.t > PARRY_GUARD + 0.25) e.toRecover(0.6);
  } else if (e.pattern === 3) ringStrike(e, run, ph, 0xe8dcff);
  else {
    // drawn in one breath: lines across the whole field, and it stands at the end of each as it is cut
    const n = IAI[ph], gap = IAI_GAP[ph];
    if (e.marks.length / 3 < n && e.t >= (e.marks.length / 3) * gap) {
      const i = e.marks.length / 3, lead = i % 2 ? 0.45 : 0.05, x = p.x + p.vx * lead, y = p.y + p.vy * lead, a = i ? e.marks[i * 3 - 1] / 100 + rand(0.7, 2.2) : toP;
      run.zone({ k: LINE, x, y, a, n: 0, v: 7, w: IAI_W, d: 0, dmg: e.dmg * 0.65, c: ph ? 0xff8ab4 : 0xc8a8ff });
      e.marks.push(Math.round(x), Math.round(y), Math.round(a * 100));
    }
    if (e.sub < n && e.t >= e.sub * gap + IAI_W) {
      const [x, y, a] = [e.marks[e.sub * 3], e.marks[e.sub * 3 + 1], e.marks[e.sub * 3 + 2] / 100];
      e.x = x + Math.cos(a) * 84;
      e.y = y + Math.sin(a) * 84;
      e.atk = a;
      e.sub++;
    }
    if (e.sub >= n && e.t > (n - 1) * gap + IAI_W + 0.25) {
      e.marks = [];
      e.toRecover(0.75);
    }
  }
}

function crownStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, ph: number) {
  const p = run.player;
  if (e.pattern === 0) {
    // two flights of saws: the second comes through the gaps of the first
    if (e.sub < 2 && e.t >= e.sub * 0.65) {
      const n = (ph ? 7 : 5) - e.sub, w = 0.42;
      for (let i = 0; i < n; i++) run.sawShot(e, toP + (i - (n - 1) / 2) * w);
      e.sub++;
    }
    if (e.t > 1.7) e.toRecover(0.4);
  } else if (e.pattern === 1) {
    const n = ph ? 6 : 4;
    if (e.sub < n && e.t >= e.sub * 0.45) {
      run.wave(e.x, e.y, e.r, 128, 190, e.dmg * 0.5, ph ? 0xffc8e4 : 0xc8e0ff);
      const m = ph ? 16 : 12;
      for (let i = 0; i < m; i++) {
        const a = ((i + (e.sub % 2) * 0.5) / m) * TAU;
        run.enemyShot(e.x, e.y, Math.cos(a) * 82, Math.sin(a) * 82, e.dmg * 0.4, 2.5, 0xe0e8ff, undefined, true);
      }
      e.sub++;
    }
    if (e.sub >= n && e.t > n * 0.45 + 0.2) e.toRecover(0.6);
  } else if (e.pattern === 2) {
    const step = CUT_STEP[ph], k = e.t - e.sub * step;
    if (e.marks.length && k >= step * 0.36) {
      e.x = e.marks[0];
      e.y = e.marks[1];
      e.marks = [];
      e.atk = Math.atan2(p.y - e.y, p.x - e.x);
    }
    if (!e.marks.length && k < step * 0.36 + 0.18) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
    if (!e.struck && !e.marks.length && k >= step * 0.36 + 0.22) {
      e.struck = true;
      if (d < 46 && Math.abs(angDiff(e.atk, toP)) < 1.4) run.meleeStrike(e, e.dmg * 0.75, p.x, p.y);
      if (ph) for (const o of [-0.35, 0.35]) run.enemyShot(e.x, e.y, Math.cos(e.atk + o) * 150, Math.sin(e.atk + o) * 150, e.dmg * 0.4, 5, 0xffd0e8, 'crescent', true);
    }
    if (k >= step) {
      e.sub++;
      e.struck = false;
      if (e.sub >= CUTS[ph]) e.toRecover(0.7);
      else beside(e, run);
    }
  } else if (e.pattern === 3) {
    const was = e.sub;
    ringStrike(e, run, ph, 0xf0f4ff);
    if (e.sub > was) run.lobShot(e.x, e.y - e.r, e.tx, e.ty, e.dmg * 0.5, 0.8, 0xc8e0ff, 8);
  } else if (e.pattern === 4) {
    // spokes of frozen light turn about it, and rings roll out between them
    const turns = ph ? 2 : 1, len = 2.4, one = len + 0.95;
    if (e.sub < turns && e.t >= e.sub * one) {
      run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + TAU / 10, n: 5, v: (e.sub % 2 ? -1 : 1) * (ph ? 0.72 : 0.6), w: 0.85, d: len, dmg: e.dmg * 0.5, c: ph ? 0xffa8d8 : 0x9ad0ff });
      e.sub++;
    }
    if (Math.floor(e.t / 1.15) !== Math.floor((e.t - dt) / 1.15) && e.t < turns * one - 0.4) run.wave(e.x, e.y, e.r, 118, 170, e.dmg * 0.45, 0xe0f0ff);
    if (e.t > turns * one) e.toRecover(0.6);
  } else {
    // the star itself, written on the ground, turned a little each time
    if (e.sub < 4 && e.t >= e.sub * 0.78) {
      for (let i = 0; i < 4; i++)
        run.zone({ k: LINE, x: p.x + p.vx * 0.2, y: p.y + p.vy * 0.2, a: (i * TAU) / 8 + e.sub * (TAU / 16), n: 0, v: 6, w: 0.82, d: 0, dmg: e.dmg * 0.55, c: e.sub % 2 ? 0xffa8d8 : 0xbfe4ff });
      e.sub++;
    }
    if (e.sub >= 4 && e.t > 4 * 0.78 + 0.2) e.toRecover(0.6);
  }
}

// ---------------- warnings on the floor ----------------
export function kingFloor(g: Gfx, e: Enemy, time: number) {
  const t = kingName(e), ph = e.phase ? 1 : 0, k = kingWind(e), blink = Math.sin(time * 40) > 0, hue = hueOf(e);
  const blade = (f: number) => {
    g.ring(e.tx, e.ty, 10 + (1 - f) * 20, 1, blink ? 0xffffff : hue, 0.9);
    for (let i = 0; i < e.marks.length; i += 2) {
      const mx = e.marks[i], my = e.marks[i + 1];
      g.line(mx, my, mx + (e.tx - mx) * f, my + (e.ty - my) * f, hue, 0.35 + f * 0.45);
    }
  };
  if (e.scene() === AWAKE) {
    const f = clamp(e.t / BURST, 0, 1), a = clamp((AWAKE_T - e.t) / 0.5, 0, 1);
    g.glow(e.x, e.y, 70, hue, (0.15 + f * 0.3) * a);
    for (let i = 0; i < 3; i++) g.ring(e.x, e.y, 26 + (((time * 1.2 + i / 3) % 1) * (e.t < BURST ? -1 : 1) + (e.t < BURST ? 1 : 0)) * 60, 1, hue, 0.6 * a);
    return;
  }
  if (t !== 'overlord' && e.pattern === 3 && e.marks.length && (e.state === 'windup' || e.state === 'strike')) return blade(e.state === 'windup' ? k : clamp((e.t - (e.sub - 1) * RING_BEAT) / RING_BEAT, 0, 1));
  if (t === 'overlord') {
    if (e.pattern === 1 && k > 0) {
      const c = Math.cos(e.atk), s = Math.sin(e.atk), L = 165, h = e.r * 0.9;
      const P = (u: number, v: number) => [e.x + u * c - v * s, e.y + u * s + v * c] as const;
      g.poly([...P(0, -h), ...P(L, -h), ...P(L, h), ...P(0, h)], 0xff3040, 0.1 + k * 0.16, true);
      for (const v of [-h, h]) g.line(...P(0, v), ...P(L, v), blink && k > 0.6 ? 0xffffff : 0xff5464, 0.9);
      for (let i = 0; i < 3; i++) {
        const u = ((i / 3 + time * 1.6) % 1) * L * k;
        g.line(...P(u, -h * 0.5), ...P(u + 9, 0), 0xff8a96, 0.8);
        g.line(...P(u, h * 0.5), ...P(u + 9, 0), 0xff8a96, 0.8);
      }
    } else if (e.state === 'air') {
      const f = clamp(e.t / (UP + HANG[ph]), 0, 1);
      g.disc(e.tx, e.ty, SLAM, 0xff3040, 0.1 + f * 0.16, true);
      g.ring(e.tx, e.ty, SLAM * f, 1, 0xff8a96, 0.9);
      g.ring(e.tx, e.ty, SLAM, 1, blink && f > 0.6 ? 0xffffff : 0xff5464, 1);
    } else if (k > 0) g.ring(e.x, e.y, e.r * 1.5 + 6 + (1 - k) * 18, 1, blink ? 0xffffff : hue, 0.7);
  } else if (t === 'duelist') {
    if (e.state === 'strike' && e.pattern === 0) {
      const ts = COMBO[ph], rem = (ts[e.sub] ?? -1) - e.t;
      if (rem > 0 && rem < 0.26) sector(g, e.x, e.y, 46, e.atk, 1.4, 1 - rem / 0.26, blink);
    } else if (e.state === 'strike' && e.pattern === 2 && !e.sub && e.t > PARRY_GUARD - 0.45) {
      g.ring(e.x, e.y, 62, 1, blink ? 0xffffff : hue, 0.9);
      g.disc(e.x, e.y, 62, 0xff3040, 0.12, true);
    } else if (e.state === 'windup' && e.pattern !== 2) g.ring(e.x, e.y, 24 + (1 - k) * 20, 1, blink ? 0xffffff : hue, 0.7);
  } else if (e.state === 'strike' && e.pattern === 2) {
    const step = CUT_STEP[ph], q = e.t - e.sub * step;
    if (e.marks.length >= 2) {
      const f = clamp(q / (step * 0.36), 0, 1);
      g.disc(e.marks[0], e.marks[1], 13, hue, 0.1 + f * 0.2, true);
      g.ring(e.marks[0], e.marks[1], 13 * (1 - f) + 3, 1, 0xffffff, 0.9);
      g.ring(e.marks[0], e.marks[1], 13, 1, hue, 1);
    } else {
      const f = (q - step * 0.36) / 0.22;
      if (f > 0 && f < 1) sector(g, e.x, e.y, 46, e.atk, 1.4, f, blink);
    }
  } else if (k > 0) {
    if (e.pattern === 0) {
      const n = ph ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const a = e.atk + (i - (n - 1) / 2) * 0.42;
        g.line(e.x, e.y, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100, blink && k > 0.6 ? 0xffffff : hue, 0.25 + k * 0.5);
      }
    } else {
      g.ring(e.x, e.y, e.r + 8 + k * 26, 1, blink ? 0xffffff : hue, 0.8);
      g.disc(e.x, e.y, e.r + 12, hue, 0.06 + k * 0.12, true);
    }
  }
}

// ---------------- seen and heard ----------------
/** everything a king shows beyond its body, read off its own clock, so both players of a co-op game get it too */
export class KingShow {
  private key = '';
  private id = 0;
  private last = -1;
  private sub = 0;
  private cut = 0;
  /** when its stance last broke: a guess made here and the room's word must not both show it */
  private broke = -9;

  constructor(private run: Run, private say: (text: string, sub: string, life: number) => void) {}

  update(e: Enemy) {
    const run = this.run, fx = run.fx, t = kingName(e), ph = e.phase ? 1 : 0, hue = hueOf(e), sub = Math.round(e.sub);
    if (this.id !== e.id) {
      this.id = e.id;
      this.key = '';
    }
    const key = `${e.state}${e.pattern}${e.phase}`, fresh = key !== this.key, back = e.state === this.key.slice(0, e.state.length) && e.t < this.last - 0.25;
    if (fresh || back) {
      this.key = key;
      this.last = -1;
      this.cut = 0;
      if (e.state === 'windup' || e.state === 'recover' || e.state === 'chase') this.sub = 0;
      if (e.state === 'stun' && e.poise <= 0 && run.clock - this.broke > 1.5) {
        this.broke = run.clock;
        run.fx.pop(e.x, e.y - e.r - 14, '자세 붕괴!', '#ffe46a', 1.7, true);
        fx.ring(e.x, e.y, 6, 58, 0.4, 0xffe0a0, 3);
        fx.shards(e.x, e.y, 14, 0xf0c050, 0x7a4e18, 1.5);
        run.shake(7, true);
        sfx.cue('guard_break');
      }
    }
    const now = e.t, at = (T: number) => this.last < T && now >= T;
    if (fresh && now > 0.6) this.last = now - 0.05;

    if (e.scene() === AWAKE) {
      if (at(0)) {
        run.flash(0.4);
        run.hitstop(0.14, true);
        run.shake(7, true);
        sfx.cue('fin_crack');
      }
      if (now < BURST && Math.random() < 0.6) {
        const a = rand(0, TAU), R = rand(50, 90);
        fx.spawn(PK.Star, e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, -Math.cos(a) * R * 2, -Math.sin(a) * R * 2, 0.42, hue, { s: 2 });
      }
      if (at(BURST)) {
        run.flash(0.55, 0xffe8d0);
        run.shake(11, true);
        for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, 8 + i * 8, 100 + i * 40, 0.5 + i * 0.12, i ? hue : 0xffffff, 4 - i);
        fx.sparks(e.x, e.y, 0, Math.PI, 34, 260, hue, 0xffffff, 0.5);
        fx.shards(e.x, e.y, 18, 0xf0c050, 0x7a4e18, 2);
        fx.light(e.x, e.y, 170, hue, 1.3, 0.6);
        sfx.cue('fin_burst');
        sfx.cue(`warn_${t}`, 1.1, 0.8);
        this.say(...WAKE[t], 2.2);
      }
    } else if (e.state === 'windup') {
      if (at(0)) sfx.cue(`warn_${t}`, 0.85, 1 + e.pattern * 0.05);
    } else if (e.state === 'air') {
      if (at(0)) {
        fx.dust(e.x, e.y, 14);
        sfx.cue('dash_warden', 0.9, 0.85);
      }
    } else if (e.state === 'strike') this.strike(e, t, ph, hue, sub, at);
    if (e.state === 'strike' || e.state === 'air') this.sub = sub;
    this.last = now;
  }

  private strike(e: Enemy, t: King, ph: number, hue: number, sub: number, at: (T: number) => boolean) {
    const run = this.run, fx = run.fx, more = sub > this.sub;
    const slash = (R: number, side: number, wide = 1.3) => {
      fx.crescent(e.x, e.y, R, e.atk - wide * side, e.atk + wide * side, 4, 0xffffff, 0.15);
      fx.crescent(e.x, e.y, R + 5, e.atk - wide * 0.9 * side, e.atk + wide * 0.9 * side, 2, hue, 0.2);
      fx.light(e.x, e.y, 50, hue, 0.7, 0.12);
    };
    if (t === 'overlord') {
      if (e.pattern === 0 && more) {
        fx.ring(e.x, e.y, e.r, e.r + 22, 0.25, hue, 3);
        fx.light(e.x, e.y, 70, hue, 0.8, 0.15);
        run.shake(2, true);
        sfx.cue('shot_overlord', 1, 0.95 + sub * 0.04);
      } else if (e.pattern === 1) {
        if (at(0) || more) {
          sfx.cue('dash_warden', 1, 1 + sub * 0.05);
          fx.light(e.x, e.y, 60, hue, 0.8, 0.2);
        }
        if (e.t % (DASH + AIM[ph]) < DASH) {
          fx.dust(e.x, e.y + 12, 1);
          fx.spawn(PK.Ember, e.x + rand(-14, 14), e.y + rand(-14, 14), rand(-12, 12), rand(-24, 4), 0.45, hue, { c2: 0xffe0a0 });
        }
      } else if (e.pattern === 2 && at(0)) {
        fx.ring(e.x, e.y, 8, 66, 0.4, 0xffd0a0, 4, 0.7);
        fx.dust(e.x, e.y, 26);
        fx.shards(e.x, e.y, 14, 0xf0b848, 0x5c0c20, 1.5);
        fx.light(e.x, e.y, 100, hue, 1, 0.25);
        run.shake(10, true);
        sfx.cue('slam_overlord');
      } else if (e.pattern === 3 && more && sub % 3 === 0) {
        fx.light(e.x, e.y, 50, hue, 0.5, 0.12);
        sfx.cue('shot_overlord', 0.75, 1.2);
      } else if (e.pattern === 4 && more) sfx.cue('warn_overlord', 0.7, 1.2);
    } else if (t === 'duelist') {
      if (e.pattern === 0 && more) {
        slash(sub === COMBO[ph].length ? 38 : 30, sub % 2 ? 1 : -1);
        fx.sparks(e.x + Math.cos(e.atk) * 26, e.y + Math.sin(e.atk) * 26, e.atk, 1, 6, 180, hue, 0xffffff, 0.2);
        run.shake(sub === COMBO[ph].length ? 5 : 2, true);
        sfx.cue('cut_duelist', 1, 0.92 + (sub % 3) * 0.08);
      } else if (e.pattern === 1 && more) {
        slash(20, sub % 2 ? 1 : -1);
        sfx.cue('cut_duelist', 0.9, 1.1 + (sub % 2) * 0.08);
      } else if (e.pattern === 2 && more) {
        slash(50, 1, 1.6);
        fx.ring(e.x, e.y, 10, 72, 0.35, hue, 3);
        run.shake(7, true);
        sfx.cue('cut_duelist', 1.2, 0.8);
      } else if (e.pattern === 3 && more) sfx.cue('shot_duelist');
      else if (e.pattern === 4 && more) {
        // a streak along the line it has just cut
        const c = Math.cos(e.atk), s = Math.sin(e.atk);
        fx.tracer(e.x - c * 168, e.y - s * 168, e.x, e.y, 0xffffff, 3, 0.16);
        fx.sparks(e.x, e.y, e.atk, 0.4, 8, 200, hue, 0xffffff, 0.25);
        sfx.cue('cut_duelist', 1.1, 1 + sub * 0.04);
      }
    } else {
      const step = CUT_STEP[ph];
      if (e.pattern === 0 && more) {
        fx.ring(e.x, e.y, e.r, e.r + 18, 0.22, hue, 2);
        sfx.cue('foe_saw', 1.3, 0.8);
      } else if (e.pattern === 1 && more) {
        fx.ring(e.x, e.y, 6, 48, 0.3, 0xe8f0ff, 3);
        fx.shards(e.x, e.y, 6, 0xd0ecff, 0x5a7ab0, 1);
        fx.light(e.x, e.y, 90, hue, 1, 0.22);
        run.shake(5, true);
        sfx.cue('slam_crown', 1, 1 + sub * 0.03);
      } else if (e.pattern === 2) {
        const k = e.t - sub * step;
        if (this.cut < sub + 0.5 && k >= step * 0.36) {
          this.cut = sub + 0.5;
          fx.flare(e.x, e.y, 9, 0xffffff, 0.08);
          fx.sparks(e.x, e.y, 0, Math.PI, 6, 110, hue, 0xffffff, 0.2);
          sfx.cue('blink_crown');
        }
        if (this.cut < sub + 1 && k >= step * 0.36 + 0.22) {
          this.cut = sub + 1;
          slash(34, sub % 2 ? 1 : -1);
          run.shake(3, true);
          sfx.cue('cut_crown', 1, 0.95 + (sub % 3) * 0.07);
        }
      } else if (e.pattern === 3 && more) sfx.cue('shot_crown');
      else if (e.pattern === 4 && more) sfx.cue('warn_crown', 0.8, 1.2);
      else if (e.pattern === 5 && more) sfx.cue('blink_crown', 1, 0.8);
    }
  }
}
