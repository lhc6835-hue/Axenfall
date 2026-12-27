// The pinball palace's own dangers: a ball to be batted back, a spring that flings you, rubber bands, balls that have to
// be led into each other, reels, cups and wheels of chance, walls that let only their own colour through, a skipping rope.
// Like the dangers in zones.ts they have no body, and every screen judges its own cube against them.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix } from '../engine/math';
import { sfx } from '../engine/audio';
import { rnd } from './floor/common';
import { PK } from './fx';
import type { Run } from './run';
import type { Zone } from './zones';

export const RALLY = 23, LAUNCH = 24, BAND = 25, CRASH = 26, SLOT = 27, CUPS = 28, WHEEL = 29, POLAR = 30, ROPE = 31, MARCH = 32, PADDLE = 33, POP = 34, SEESAW = 35;

const RED = 0xff4a5e, GREEN = 0x6affa8, GOLD = 0xffd24a, BLUE = 0x4ab8ff, INK = 0x0c0812, STEEL = 0xd4dcf0;
/** how far from its middle a game still concerns a cube (in co-op the others may be elsewhere) */
const NEAR = 175;
const FLIGHT = 0.3, POCKET = 17, BAND_R = 66, SNAP = 0.16;
/** how far in a band snaps: less when two go off together */
const bandDepth = (z: Zone) => (z.n > 0 ? 42 : 58);
export const PAD_X = 56, PAD_R = 18, CUP_X = 46, WHEEL_R = 88, SECTORS = 8;
const POLE_X = 44, POLE_R = 14, WALL_FROM = 118, STEP_T = 0.17, STEP_W = 0.5, STEP_R = 13;

/** seconds it stays after its warning is over */
export const tricksFor = (z: Zone) => z.d + (z.k === LAUNCH || z.k === SLOT || z.k === CUPS || z.k === WHEEL ? 0.4 : z.k === MARCH || z.k === POP || z.k === PADDLE ? 0.2 : 0.05);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const at = (z: Zone, n: number) => rnd(Math.round(z.x * 10), Math.round(z.y * 10), 1300 + n);
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;

// ---------------- the signs of the reels ----------------
const SIGNS = ['#######/######./...##../..##.../.##..../.##..../.##....', '...#.../..###../.#####./#######/.#####./..###../...#...', '..###../..###../###.###/#######/###.###/...#.../..###..'];
export const SIGN_HUE = [0xff5a6e, 0x5ae0ff, 0x7af08a];
/** 0 a seven, 1 a gem, 2 a clover */
export function drawSign(g: Gfx, x: number, y: number, i: number, s = 1, c = SIGN_HUE[i], a = 1) {
  const X = Math.round(x - 3.5 * s), Y = Math.round(y - 3.5 * s);
  SIGNS[i].split('/').forEach((row, v) => { for (let u = 0; u < 7; u++) if (row[u] === '#') g.rect(X + u * s, Y + v * s, s, s, c, a); });
}

// ---------------- where things stand ----------------
/** which sign lies on pad i, and what the three reels come to: two of one kind, one of another */
const padSign = (z: Zone, i: number) => (i + Math.floor(at(z, 1) * 3) + (at(z, 2) > 0.5 ? i : 0)) % 3;
const winner = (z: Zone) => Math.floor(at(z, 3) * 3);
export const reelSign = (z: Zone, i: number) => (i === Math.floor(at(z, 4) * 3) ? (winner(z) + 1 + Math.floor(at(z, 5) * 2)) % 3 : winner(z));
export const winPad = (z: Zone) => { const w = winner(z); return [0, 1, 2].find((i) => padSign(z, i) === w)!; };
/** the moment reel i stands still */
const reelStop = (z: Zone, i: number) => z.w * (0.24 + i * 0.13);

const CUP_SHOW = 0.75;
/** which cup hides the coin */
const coinCup = (z: Zone) => Math.floor(at(z, 1) * z.n);
/** cups are moved in pairs, z.v times; how long a pass takes */
const passT = (z: Zone) => (z.w - CUP_SHOW - 1.15) / z.v;
/** where each cup stands now */
export function cupsAt(z: Zone): [number, number][] {
  const n = z.n, slot = Array.from({ length: n }, (_, i) => i), t = (z.t - CUP_SHOW) / passT(z), out: [number, number][] = [], X = (s: number) => (s - (n - 1) / 2) * CUP_X;
  for (let k = 0; k < z.v; k++) {
    if (t < k) break;
    const a = Math.floor(at(z, 10 + k * 2) * n), b = (a + 1 + Math.floor(at(z, 11 + k * 2) * (n - 1))) % n, f = ease.inOutSine(clamp((t - k) / 0.86, 0, 1));
    const i = slot.indexOf(a), j = slot.indexOf(b);
    if (f < 1) {
      for (let q = 0; q < n; q++) out[q] = [X(slot[q]), 0];
      const h = Math.sin(f * Math.PI) * (16 + Math.abs(a - b) * 4);
      out[i] = [X(a) + (X(b) - X(a)) * f, -h];
      out[j] = [X(b) + (X(a) - X(b)) * f, h];
      return out.map(([x, y]) => [z.x + x, z.y + y]);
    }
    slot[i] = b;
    slot[j] = a;
  }
  return slot.map((s) => [z.x + X(s), z.y]);
}
export const coinAt = (z: Zone) => cupsAt(z)[coinCup(z)];

/** the wheel's ball: it runs round the rim, slower and slower, and lies still for the last while */
export const ballAngle = (z: Zone) => z.a + z.v * (1 - (1 - clamp(z.t / (z.w - 0.55), 0, 1)) ** 2.2);
const sectorOf = (a: number) => (((Math.floor((a / TAU) * SECTORS) % SECTORS) + SECTORS) % SECTORS);

/** walls of colour: which one wall j is, and how far it has come */
const wallHue = (z: Zone, j: number) => (j === 0 ? +(at(z, 1) > 0.5) : at(z, j * 3 + 2) > 0.3 ? 1 - prevHue(z, j - 1) : prevHue(z, j - 1));
const prevHue = (z: Zone, j: number): number => wallHue(z, j);
const wallAt = (z: Zone, j: number) => -WALL_FROM + ((z.t - z.w) - j * (z.d - (2 * WALL_FROM) / z.v) / Math.max(1, z.n - 1)) * z.v;
export const poleAt = (z: Zone, i: number): [number, number] => [z.x + (i ? POLE_X : -POLE_X), z.y];

/** the rope's passes come quicker and quicker: how many have gone by at time t, with the fraction of the next */
export function ropeTurns(z: Zone, t: number) {
  let T = z.v, s = 0;
  for (let i = 0; i < z.n; i++) {
    if (t < s + T) return i + (t - s) / T;
    s += T;
    T *= 0.92;
  }
  return z.n;
}
export const ropeTime = (n: number, v: number) => { let s = 0; for (let i = 0; i < n; i++) s += v * 0.92 ** i; return s; };
const ROPE_H = 74, ROPE_W = 78;
/** how far above or below the cube the rope is; it passes in the middle of each turn */
const ropeY = (u: number) => -Math.cos(u * Math.PI) * ROPE_H * 1;

/** the see-saw: how far out the weight sits on its own side; it hops to a new place every z.v seconds */
const HOP_T = 0.3, PLANK = 96, LEVEL = 15;
const seat = (z: Zone, i: number): number => (i <= 0 ? 46 : 24 + ((seat(z, i - 1) - 24 + 22 + at(z, 30 + i) * 22) % 58));
export function weightAt(z: Zone, t = z.t - z.w) {
  const s = Math.cos(z.a), i = Math.max(0, Math.floor(t / z.v)), f = clamp((t - i * z.v) / HOP_T, 0, 1);
  return s * (t < 0 ? 46 : seat(z, i) + (seat(z, i + 1) - seat(z, i)) * ease.inOutSine(f));
}
/** where the balance point is about to be */
const levelAt = (z: Zone) => { const t = z.t - z.w; return z.x - (t < 0 ? weightAt(z) : Math.cos(z.a) * seat(z, Math.floor(t / z.v) + 1)); };
export const HOPPING = (z: Pick<Zone, 'v'>, t: number) => (t < 0 ? 0 : Math.sin(clamp((t % z.v) / HOP_T, 0, 1) * Math.PI));

/** the corners of a band's three posts, and how deep side i cuts in at a place */
export const bandPost = (z: Zone, i: number): [number, number] => { const a = z.a + (i * TAU) / 3; return [z.x + Math.cos(a) * BAND_R, z.y + Math.sin(a) * BAND_R]; };
function bandIn(z: Zone, i: number, x: number, y: number) {
  const [ax, ay] = bandPost(z, i), [bx, by] = bandPost(z, (i + 1) % 3), l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, s = ((x - ax) * ux + (y - ay) * uy) / l;
  // (its inner side is the one the third post is on)
  const d = -(x - ax) * uy + (y - ay) * ux;
  return { d, s, deep: bandDepth(z) * 4 * s * (1 - s), nx: -uy, ny: ux };
}
/** which sides go off in volley q */
export const volley = (z: Zone, q: number) => { const i = Math.floor(at(z, 20 + q) * 3 + q) % 3; return z.n > 0 ? [i, (i + 1) % 3] : [i]; };
const fling = (run: Run, a: number, v: number) => { run.player.vx += Math.cos(a) * v; run.player.vy += Math.sin(a) * v; };

/** where a ball that must be met with the blade comes from, once it is close */
export function ballComing(z: Zone, x: number, y: number): number | null {
  if ((z.k !== RALLY && z.k !== CRASH) || !z.mem || z.t < z.w || (z.k === RALLY && z.mem[4])) return null;
  let best = 72, a: number | null = null;
  for (let i = 0; i < (z.k === RALLY ? 4 : z.mem.length); i += 4) {
    const dx = z.mem[i] - x, dy = z.mem[i + 1] - y, d = Math.hypot(dx, dy);
    if (d < best) { best = d; a = Math.atan2(dy, dx); }
  }
  return a;
}

// ---------------- a step ----------------
export function stepTrick(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  /** crossed that moment (counted from when it was set) in this step */
  const pass = (T: number) => z.t - dt < T && z.t >= T;
  /** the end of a game of chance: everything goes but one place */
  const settle = (x: number, y: number, safe: boolean) => {
    run.flash(0.3, 0xffd890);
    run.shake(7, true);
    sfx.cue('tk_burst');
    fx.ring(x, y, 8, 46, 0.4, GREEN, 3);
    for (let i = 0; i < 16; i++) fx.sparks(z.x + (Math.random() * 2 - 1) * 130, z.y + (Math.random() * 2 - 1) * 80, -Math.PI / 2, 0.8, 2, 130, z.c, 0xffffff, 0.35);
    if (!can || !near(z, p.x, p.y)) return;
    if (safe) {
      fx.pop(p.x, p.y - 16, '당첨', '#8affc0', 1.4, true);
      sfx.cue('tk_win');
    } else run.hazard(z.dmg, p.sword.aim);
  };
  switch (z.k) {
    case RALLY: {
      const e = run.boss, sx = e?.x ?? z.x, sy = e?.y ?? z.y, m = (z.mem ??= [sx, sy, 0, 0, 0, 0]);
      if (t < 0) { m[0] = sx; m[1] = sy; return; }
      if (on) {
        const a = Math.atan2(p.y - sy, p.x - sx);
        m[2] = Math.cos(a);
        m[3] = Math.sin(a);
        sfx.cue('tk_ball', 1, 0.9);
        fx.ring(sx, sy, 6, 34, 0.25, 0xffffff, 3);
      }
      if (t > z.d) return;
      const home = m[4] === 1, tx = home ? sx : p.x, ty = home ? sy : p.y, v = z.v * (1 + 0.16 * m[5]) * (home ? 1.7 : 1), h = Math.atan2(m[3], m[2]), a = h + clamp(angDiff(h, Math.atan2(ty - m[1], tx - m[0])), -1, 1) * Math.min(1, dt * (home ? 30 : 3.4));
      m[2] = Math.cos(a);
      m[3] = Math.sin(a);
      m[0] += m[2] * v * dt;
      m[1] += m[3] * v * dt;
      if (Math.random() < 0.8) fx.spawn(PK.Spark, m[0], m[1], 0, 0, 0.24, home ? GOLD : z.c, { s: 2 });
      if (!can) return;
      if (home) {
        if (Math.hypot(sx - m[0], sy - m[1]) > (e?.r ?? 12) + 5) return;
        m[4] = 0;
        fx.sparks(m[0], m[1], a + Math.PI, 0.9, 10, 190, GOLD, 0xffffff, 0.3);
        if (m[5] < z.n || !e) { sfx.cue('tk_ball', 1, 1 + m[5] * 0.14); fx.ring(sx, sy, 10, 40, 0.22, z.c, 3); return e ? undefined : over(z); }
        // the last one goes home
        run.hitstop(0.16, true);
        run.flash(0.5, 0xfff0c0);
        run.shake(10, true);
        for (let i = 0; i < 3; i++) fx.ring(m[0], m[1], 6, 50 + i * 34, 0.35 + i * 0.1, i ? GOLD : 0xffffff, 4 - i);
        fx.shards(m[0], m[1], 16, z.c, GOLD, 1.8);
        fx.pop(sx, sy - e.r - 16, '명중!', '#ffe46a', 1.8, true);
        sfx.cue('tk_home');
        run.damageEnemy(e, p.sword.dmg() * 7, Math.cos(a) * 160, Math.sin(a) * 160, true, 'parry');
        return over(z);
      }
      if (z.cd > 0 || Math.hypot(p.x - m[0], p.y - m[1]) > 13) return;
      z.cd = 0.5;
      // (it need only be met from roughly the right side: the time is what counts)
      const from = Math.atan2(m[1] - p.y, m[0] - p.x), got = run.hazard(z.dmg, Math.abs(angDiff(p.sword.aim, from)) < 1.3 ? p.sword.aim : from);
      if (got === 'dash') return;
      if (got === 'hit') return over(z);
      m[4] = 1;
      m[5]++;
      fx.pop(p.x, p.y - 18, `${m[5]}`, '#ffe46a', 1.3 + m[5] * 0.12, true);
      return;
    }
    case LAUNCH: {
      // its board is drawn round each cube, wherever that stands
      if (first) {
        const b = at(z, 1) * TAU, R = 34 + at(z, 2) * 14;
        z.mem = [p.x + Math.cos(b) * R + Math.cos(z.a) * z.v, p.y + Math.sin(b) * R * 0.8 + Math.sin(z.a) * z.v, 0, 0];
        sfx.cue('tk_wind');
      }
      const m = z.mem!;
      if (!can || t < 0) return;
      if (on) {
        sfx.cue('tk_spring');
        run.shake(5, true);
        fx.dust(p.x, p.y + 5, 8);
        m[2] = 1;
      }
      if (!m[2]) return;
      const f = Math.min(dt, FLIGHT - was) / FLIGHT;
      if (f > 0) {
        p.x += Math.cos(z.a) * z.v * f;
        p.y += Math.sin(z.a) * z.v * f;
        p.vx = p.vy = 0;
        fx.spawn(PK.Spark, p.x, p.y + 4, 0, 0, 0.3, 0xffffff, { s: 3 });
      }
      if (t < FLIGHT) return;
      m[2] = 0;
      m[3] = 1;
      sfx.cue('tk_land');
      fx.dust(p.x, p.y + 5, 6);
      if (Math.hypot(p.x - m[0], p.y - m[1]) < POCKET + 3) {
        fx.pop(p.x, p.y - 16, '착지', '#8affc0', 1.3, true);
        fx.ring(m[0], m[1], 8, 40, 0.3, GREEN, 3);
      } else {
        run.shake(5, true);
        fx.shards(p.x, p.y, 8, RED, 0xffffff, 1.2);
        run.hazard(z.dmg, p.sword.aim);
      }
      return;
    }
    case BAND: {
      const T = z.v, q = Math.floor(z.t / T), f = z.t - q * T, n = Math.round(z.d / T);
      if (first) z.mem = [0];
      if (q >= n || !can || !near(z, p.x, p.y)) return;
      // out through a band: it stings and throws the cube back in
      const inside = [0, 1, 2].every((i) => bandIn(z, i, p.x, p.y).d > 0);
      if (z.t > 0.45 && z.mem![0] && !inside && z.cd <= 0) {
        z.cd = 0.6;
        run.hazard(z.dmg * 0.5, Math.atan2(p.y - z.y, p.x - z.x));
        fling(run, Math.atan2(z.y - p.y, z.x - p.x), 210);
        sfx.cue('tk_band', 0.8, 1.3);
      }
      if (inside) z.mem![0] = 1;
      const hit = T - SNAP;
      if (f - dt >= hit || f < hit) return;
      sfx.cue('tk_band');
      run.shake(4, true);
      for (const i of volley(z, q)) {
        const b = bandIn(z, i, p.x, p.y), [ax, ay] = bandPost(z, i), [bx, by] = bandPost(z, (i + 1) % 3);
        fx.sparks((ax + bx) / 2 + b.nx * 20, (ay + by) / 2 + b.ny * 20, Math.atan2(b.ny, b.nx), 0.9, 9, 190, z.c, 0xffffff, 0.28);
        if (b.s < 0 || b.s > 1 || b.d < -4 || b.d > b.deep - 1) continue;
        const got = run.hazard(z.dmg, Math.atan2(-b.ny, -b.nx));
        if (got === 'hit') fling(run, Math.atan2(b.ny, b.nx), 160);
        break;
      }
      return;
    }
    case CRASH: {
      if (first) {
        z.mem = [];
        for (let i = 0; i < z.n; i++) { const a = z.a + (i * TAU) / z.n; z.mem.push(p.x + Math.cos(a) * 118, p.y + Math.sin(a) * 82, 0, 0); }
      }
      const m = z.mem!;
      if (t < 0 || t > z.d || !m.length) return;
      if (on) sfx.cue('tk_ball', 1, 0.7);
      for (let i = 0; i < m.length; i += 4) {
        const dx = p.x - m[i], dy = p.y - m[i + 1], d = Math.hypot(dx, dy) || 1, ac = 168;
        m[i + 2] += (dx / d) * ac * dt;
        m[i + 3] += (dy / d) * ac * dt;
        const v = Math.hypot(m[i + 2], m[i + 3]), top = z.v;
        if (v > top) { m[i + 2] *= top / v; m[i + 3] *= top / v; }
        m[i] += m[i + 2] * dt;
        m[i + 1] += m[i + 3] * dt;
        if (Math.random() < 0.4) fx.spawn(PK.Spark, m[i] - m[i + 2] * 0.05, m[i + 1] - m[i + 3] * 0.05, 0, 0, 0.25, z.c, { s: 2 });
        if (!can || z.cd > 0 || d > 15) continue;
        z.cd = 0.7;
        run.hazard(z.dmg, Math.atan2(-dy, -dx));
        m[i + 2] = (-dx / d) * 150;
        m[i + 3] = (-dy / d) * 150;
        sfx.cue('tk_ball', 0.9, 1.2);
      }
      for (let i = 0; i < m.length; i += 4) for (let j = i + 4; j < m.length; j += 4) {
        if (Math.hypot(m[i] - m[j], m[i + 1] - m[j + 1]) > 19) continue;
        const x = (m[i] + m[j]) / 2, y = (m[i + 1] + m[j + 1]) / 2;
        fx.ring(x, y, 5, 56, 0.35, 0xffffff, 4);
        fx.ring(x, y, 5, 38, 0.45, GOLD, 3);
        fx.shards(x, y, 16, STEEL, z.c, 1.8);
        fx.light(x, y, 90, 0xfff0c0, 1.2, 0.3);
        fx.pop(x, y - 14, '충돌!', '#ffe46a', 1.5, true);
        run.shake(6, true);
        run.hitstop(0.07, true);
        sfx.cue('tk_crash');
        m.splice(j, 4);
        m.splice(i, 4);
        if (!m.length) over(z);
        return;
      }
      return;
    }
    case SLOT: {
      if (first) { z.mem = [0]; sfx.cue('tk_reel'); }
      for (let i = 0; i < 3; i++) if (pass(reelStop(z, i))) sfx.cue('tk_stop', 1, 1 + i * 0.12);
      if (on) { const i = winPad(z), x = z.x + (i - 1) * PAD_X; settle(x, z.y, Math.hypot(p.x - x, p.y - z.y) < PAD_R + 4); }
      return;
    }
    case CUPS: {
      if (first) { z.mem = [0]; sfx.cue('tk_coin'); }
      for (let k = 0; k < z.v; k++) if (pass(CUP_SHOW + k * passT(z))) sfx.cue('tk_cup', 1, 1 + (k % 3) * 0.08);
      if (on) { const [x, y] = coinAt(z); settle(x, y, Math.hypot(p.x - x, p.y - y) < PAD_R + 4); }
      return;
    }
    case WHEEL: {
      const a = ballAngle(z);
      if (first) { z.mem = [sectorOf(a)]; sfx.cue('tk_wheel'); }
      const s = sectorOf(a);
      if (s !== z.mem![0]) { z.mem![0] = s; sfx.cue('tk_click', 0.8, 1 + (s & 1) * 0.1); }
      if (on) {
        const c = ((s + 0.5) * TAU) / SECTORS, dx = p.x - z.x, dy = p.y - z.y, R = Math.hypot(dx, dy);
        // (a cube is wide: half of it over the line still counts)
        const off = Math.abs(angDiff(c, Math.atan2(dy, dx))) * R - (Math.PI / SECTORS) * R;
        settle(z.x + Math.cos(c) * 60, z.y + Math.sin(c) * 60, R > 8 && R < WHEEL_R + 4 && off < 5);
      }
      return;
    }
    case POLAR: {
      const m = (z.mem ??= [p.x < z.x ? 0 : 1, 0]);
      if (first) sfx.cue('tk_swap');
      if (!can || !near(z, p.x, p.y)) return;
      if (t > z.d) return;
      for (const i of [0, 1]) {
        const [x, y] = poleAt(z, i);
        if (m[0] === i || Math.hypot(p.x - x, p.y - y) > POLE_R + 3) continue;
        m[0] = i;
        sfx.cue('tk_swap', 1, i ? 1.25 : 1);
        fx.ring(p.x, p.y, 5, 30, 0.25, i ? BLUE : GOLD, 3);
      }
      for (let j = 0; j < z.n; j++) {
        const y = z.y + wallAt(z, j), last = y - z.v * dt;
        if (last > p.y || y <= p.y || Math.abs(y - z.y) > WALL_FROM) continue;
        const c = wallHue(z, j);
        if (c === m[0]) { sfx.cue('tk_through', 0.9, c ? 1.2 : 1); fx.ring(p.x, p.y, 8, 26, 0.2, 0xffffff, 2); }
        else run.hazard(z.dmg, -Math.PI / 2);
      }
      return;
    }
    case ROPE: {
      const m = (z.mem ??= [p.x, p.y, 0]);
      // it keeps to its cube
      m[0] += (p.x - m[0]) * Math.min(1, dt * 9);
      m[1] += (p.y - m[1]) * Math.min(1, dt * 9);
      if (t < 0 || t > z.d) return;
      const u = ropeTurns(z, t), n = Math.floor(u + 0.5);
      if (n === m[2]) return;
      m[2] = n;
      sfx.cue('tk_rope', 1, 1 + n * 0.05);
      fx.dust(m[0] - 20, m[1] + 6, 2);
      fx.dust(m[0] + 20, m[1] + 6, 2);
      if (!can) return;
      const got = run.hazard(z.dmg, p.sword.aim);
      if (got !== 'hit') fx.pop(p.x, p.y - 18, `${n}`, '#ffe46a', 1.2, true);
      return;
    }
    case MARCH: {
      // coins turn over one after another, each a step nearer to its cube
      const m = (z.mem ??= []), w = z.t - z.w;
      if (w >= 0 && m.length / 2 < z.n && w >= (m.length / 2) * STEP_T) {
        const x = m.length ? m[m.length - 2] : z.x, y = m.length ? m[m.length - 1] : z.y, a = z.a + clamp(angDiff(z.a, Math.atan2(p.y - y, p.x - x)), -0.36, 0.36);
        z.a = a;
        m.push(x + Math.cos(a) * z.v, y + Math.sin(a) * z.v);
        sfx.cue('tk_coin', 0.6, 0.9 + m.length * 0.03);
      }
      for (let i = 0; i < m.length / 2; i++) {
        const T = i * STEP_T + STEP_W;
        if (w - dt >= T || w < T) continue;
        const x = m[i * 2], y = m[i * 2 + 1];
        sfx.cue('foe_coiner', 1, 0.92 + i * 0.05);
        fx.ring(x, y, 3, STEP_R + 5, 0.2, z.c, 3);
        fx.sparks(x, y, -Math.PI / 2, 1.2, 5, 120, z.c, 0xffffff, 0.25);
        // (a row of coins hurts once)
        if (can && !z.hit && Math.hypot(p.x - x, p.y - y) < STEP_R + 1) z.hit = run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x)) !== 'dash';
      }
      return;
    }
    case SEESAW: {
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('tk_cup', 1, 0.7);
      if (t < 0 || t > z.d) return;
      if (Math.floor(was / z.v) !== Math.floor(t / z.v)) sfx.cue('tk_cup', 1, 0.8 + 0.1 * (Math.floor(t / z.v) % 3));
      if (!can || !near(z, p.x, p.y)) return;
      // (it is given time to follow a hop)
      const off = Math.abs(p.x - levelAt(z)) > LEVEL || Math.abs(p.y - z.y) > 24;
      m[0] = clamp(m[0] + (off ? dt / 0.95 : -dt / 0.4), 0, 1);
      if (m[0] < 1) return;
      m[0] = 0;
      run.shake(6, true);
      sfx.cue('tk_burst', 0.8, 1.2);
      fx.dust(p.x, p.y + 5, 9);
      run.hazard(z.dmg, p.sword.aim);
      return;
    }
    case PADDLE: {
      if (!on) return;
      sfx.cue('foe_flip');
      const dx = p.x - z.x, dy = p.y - z.y, a = Math.atan2(dy, dx);
      if (!can || Math.hypot(dx, dy) > z.v + 5 || Math.abs(angDiff(z.a, a)) > 1.15) return;
      // little harm, but it sends the cube flying
      if (run.hazard(z.dmg, a + Math.PI) === 'hit') fling(run, z.a + z.n * 0.7, 330);
      return;
    }
    case POP: {
      if (!on) return;
      sfx.cue('foe_pop', 1, z.v > 40 ? 0.8 : 1);
      run.shake(2.5, true);
      fx.ring(z.x, z.y, 6, z.v + 6, 0.25, z.c, 4);
      const a = Math.atan2(p.y - z.y, p.x - z.x);
      if (can && Math.hypot(p.x - z.x, p.y - z.y) < z.v + 3 && run.hazard(z.dmg, a + Math.PI) === 'hit') fling(run, a, 210);
    }
  }
}

// ---------------- pictures ----------------
const box = (g: Gfx, x: number, y: number, h: number, c: number, a = 1, w = 1) => {
  const X = Math.round(x), Y = Math.round(y), H = Math.round(h);
  g.rect(X - H, Y - H, H * 2 + 1, w, c, a);
  g.rect(X - H, Y + H - w + 1, H * 2 + 1, w, c, a);
  g.rect(X - H, Y - H, w, H * 2 + 1, c, a);
  g.rect(X + H - w + 1, Y - H, w, H * 2 + 1, c, a);
};
const dashed = (g: Gfx, x0: number, y0: number, x1: number, y1: number, c: number, a: number, run: number) => {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1);
  for (let s = -(((-run % 10) + 10) % 10); s < L; s += 10) {
    const a0 = Math.max(0, s), a1 = Math.min(L, s + 6);
    if (a1 > a0) g.line(x0 + ux * a0, y0 + uy * a0, x0 + ux * a1, y0 + uy * a1, c, a);
  }
};
/** a steel ball, flat: a dark rim, two tones, one bright corner */
export function steel(g: Gfx, x: number, y: number, r: number, c: number) {
  g.disc(x, y, r + 1.6, INK);
  g.disc(x, y, r, mix(c, 0x1a1830, 0.45));
  g.disc(x - r * 0.12, y - r * 0.14, r * 0.8, c);
  g.rect(Math.round(x - r * 0.5), Math.round(y - r * 0.55), Math.max(2, Math.round(r * 0.34)), Math.max(1, Math.round(r * 0.26)), 0xffffff);
}
/** a coin lying on the floor, or turned so that only part of its width shows */
export function coin(g: Gfx, x: number, y: number, r: number, wide = 1, c = GOLD) {
  g.ellipse(x, y, r * wide + 1.5, r + 1.5, INK);
  g.ellipse(x, y, r * wide, r, mix(c, 0x6a3000, 0.4));
  if (r * wide > 2) g.ellipse(x, y, Math.max(1, r * wide - 1.5), r - 1.5, c);
  if (wide > 0.6 && r > 4) g.quad(x, y, TAU / 8, -r * 0.26, -r * 0.26, r * 0.52, r * 0.52, mix(c, 0x6a3000, 0.55));
}
/** the whole table turns red but for one place; it grows as the end comes near */
function doom(g: Gfx, k: number, blink: boolean) {
  if (k <= 0) return;
  g.rectBlend(-g.ox, -g.oy, g.w, g.h, RED, 0.05 + 0.13 * k + (k > 0.6 && blink ? 0.05 : 0));
}

/** `top`: the parts that stand above the bodies; px, py: where this screen's cube is */
export function drawTrick(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem, gone = clamp(1 - t / 0.35, 0, 1);
  switch (z.k) {
    case RALLY: {
      if (!m || t > z.d) return;
      if (!top) {
        if (t < 0) dashed(g, m[0], m[1], px, py, RED, 0.4 + k * 0.5, clock * 50);
        return;
      }
      if (t < 0) return;
      const f = clamp((z.d - t) / 0.35, 0, 1);
      if (f < 0.08) return;
      steel(g, m[0], m[1], 8 * f, m[4] ? GOLD : STEEL);
      g.glow(m[0], m[1], 34, m[4] ? GOLD : z.c, 0.7 * f);
      // near enough to be struck: a square closes on it
      const d = Math.hypot(m[0] - px, m[1] - py);
      if (!m[4] && f === 1 && d < 70) box(g, m[0], m[1], 10 + d * 0.16, d < 34 && blink ? 0xffffff : GOLD, 0.9);
      return;
    }
    case LAUNCH: {
      if (!m) return;
      const c = Math.cos(z.a), s = Math.sin(z.a), f = m[3] || t > FLIGHT ? clamp(1 - (t - FLIGHT) / 0.3, 0, 1) : 1, gx = px + c * z.v, gy = py + s * z.v, ok = Math.hypot(gx - m[0], gy - m[1]) < POCKET, up = ease.outCubic(clamp(z.t / 0.3, 0, 1));
      if (!top) {
        // a bed of spikes with one safe pocket in it
        const R = 74 * up;
        for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) {
          const x = m[0] + i * 15 + (j & 1 ? 7 : 0), y = m[1] + j * 13, d = Math.hypot(x - m[0], y - m[1]);
          if (d > R || d < POCKET + 5) continue;
          g.quad(x, y, TAU / 8, -4, -4, 8, 8, INK, 0.8 * f);
          g.quad(x, y, TAU / 8, -3, -3, 6, 6, k > 0.7 && blink ? 0xffffff : RED, 0.9 * f);
          g.quad(x, y, TAU / 8, -1, -1, 2, 2, 0x5a1024, f);
        }
        g.disc(m[0], m[1], POCKET, 0x06201a, 0.85 * f, true);
        g.ring(m[0], m[1], POCKET, 2.5, ok || blink ? GREEN : mix(GREEN, 0xffffff, 0.4), f);
        g.glow(m[0], m[1], 40, GREEN, 0.5 * f);
        if (t >= 0) return;
        dashed(g, px, py, gx, gy, ok ? GREEN : GOLD, 0.8, clock * 60);
        // the plate under the cube, pressed down further and further
        for (let i = 0; i < 3; i++) box(g, px - c * (6 + i * 3 * k), py - s * (6 + i * 3 * k), 9 - i, GOLD, 0.7);
        return;
      }
      if (t >= 0) return;
      const q = ok ? GREEN : 0xffffff;
      box(g, gx, gy, 7, INK, 0.8, 3);
      box(g, gx, gy, 6, q, blink || ok ? 1 : 0.7);
      g.rect(Math.round(gx) - 2, Math.round(gy) - 2, 5, 5, q, 0.8);
      return;
    }
    case BAND: {
      const T = z.v, q = Math.floor(z.t / T), f = z.t - q * T, n = Math.round(z.d / T), up = ease.outCubic(clamp(z.t / 0.3, 0, 1)), out = clamp((z.d + z.w - z.t) / 0.25, 0, 1), snap = f > T - SNAP ? (f - T + SNAP) / SNAP : 0;
      if (top) {
        for (let i = 0; i < 3; i++) { const [x, y] = bandPost(z, i); g.disc(x, y, 8 * up * out, INK); g.disc(x, y, 6.5 * up * out, 0xf0e4d0); g.disc(x, y, 4 * up * out, z.c); }
        return;
      }
      const live = q < n ? volley(z, q) : [], u = clamp(f / (T - SNAP), 0, 1);
      for (let i = 0; i < 3; i++) {
        const [ax, ay] = bandPost(z, i), [bx, by] = bandPost(z, (i + 1) % 3), hot = live.includes(i), { nx, ny } = bandIn(z, i, z.x, z.y);
        const curve = (D: number) => Array.from({ length: 13 }, (_, j) => { const s = j / 12, h = D * 4 * s * (1 - s); return [ax + (bx - ax) * s + nx * h, ay + (by - ay) * s + ny * h]; });
        if (hot && !snap) {
          // where it will reach
          const c = curve(bandDepth(z));
          g.poly(c.flat(), RED, 0.1 + u * 0.2, true);
          for (let j = 0; j < 12; j++) g.line(c[j][0], c[j][1], c[j + 1][0], c[j + 1][1], u > 0.7 && blink ? 0xffffff : RED, 0.8);
        }
        // the band itself: drawn back while it loads, then through
        const D = hot ? (snap ? bandDepth(z) * Math.sin(snap * Math.PI) : -16 * u) : 0, c = curve(D);
        for (let j = 0; j < 12; j++) {
          g.beam(c[j][0], c[j][1], c[j + 1][0], c[j + 1][1], 5, INK, 0.9 * out);
          g.beam(c[j][0], c[j][1], c[j + 1][0], c[j + 1][1], 3, hot && blink ? 0xffffff : z.c, up * out);
        }
      }
      return;
    }
    case CRASH: {
      if (!m) return;
      const f = clamp((z.d - t) / 0.3, 0, 1);
      for (let i = 0; i < m.length; i += 4) {
        const x = m[i], y = m[i + 1];
        if (!top) {
          const v = Math.hypot(m[i + 2], m[i + 3]) || 1;
          // where it is bound for: it cannot turn at once
          if (t > 0) for (let q = 1; q < 5; q++) g.rect(Math.round(x + (m[i + 2] / v) * (10 + q * 8)) - 1, Math.round(y + (m[i + 3] / v) * (10 + q * 8)) - 1, 3, 3, RED, (0.9 - q * 0.17) * f);
          else g.ring(x, y, 10 + (1 - k) * 26, 2, blink ? 0xffffff : RED, 0.9);
          continue;
        }
        if (k > 0.3 && f > 0.08) steel(g, x, y, 10 * f * clamp((k - 0.3) / 0.5, 0, 1), (i / 4) & 1 ? 0xffb0c0 : STEEL);
      }
      return;
    }
    case SLOT: {
      const up = ease.outCubic(clamp(z.t / 0.3, 0, 1)), win = winPad(z), known = z.t > reelStop(z, 2), f = t < 0 ? 1 : gone;
      if (!top) {
        if (t < 0) doom(g, (k - 0.5) * 2, blink);
        for (let i = 0; i < 3; i++) {
          const x = z.x + (i - 1) * PAD_X, s = padSign(z, i), good = known && i === win, bad = t >= 0 && i !== win, R = PAD_R * up;
          g.disc(x, z.y, R + 3, INK, 0.9 * f);
          g.disc(x, z.y, R, mix(SIGN_HUE[s], INK, 0.7), 0.95 * f);
          g.ring(x, z.y, R, 2, good && k > 0.6 ? (blink ? 0xffffff : GREEN) : SIGN_HUE[s], f);
          if (!bad) drawSign(g, x, z.y, s, 3, SIGN_HUE[s], f);
          g.glow(x, z.y, 40, SIGN_HUE[s], 0.35 * f);
        }
        return;
      }
      // the reels hang above the pads
      const X = Math.round(z.x), Y = Math.round(z.y - 58 - (1 - up) * 30);
      if (t > 0.25) return;
      g.rect(X - 41, Y - 14, 82, 28, INK);
      g.rect(X - 40, Y - 13, 80, 26, GOLD);
      g.rect(X - 38, Y - 11, 76, 22, 0x6a1030);
      for (let i = 0; i < 3; i++) {
        const x = X + (i - 1) * 25, still = z.t > reelStop(z, i), roll = z.t * 11 + i * 0.7, s = still ? reelSign(z, i) : Math.floor(roll) % 3, dy = still ? 0 : Math.round(((roll % 1) - 0.5) * 8);
        g.rect(x - 10, Y - 9, 20, 18, still ? 0xfff4dc : 0xc8b8a0);
        drawSign(g, x, Y + dy, s, 2, mix(SIGN_HUE[s], 0x200010, 0.25));
        if (!still) { g.rect(x - 10, Y - 9, 20, 2, 0x8a6a50); g.rect(x - 10, Y + 7, 20, 2, 0x8a6a50); }
      }
      return;
    }
    case CUPS: {
      const cups = cupsAt(z), c = coinCup(z), up = ease.outCubic(clamp(z.t / 0.25, 0, 1)), lift = z.t < CUP_SHOW ? Math.sin(clamp((z.t - 0.1) / (CUP_SHOW - 0.1), 0, 1) * Math.PI) : 0, end = z.t > z.w - 1.15;
      if (!top) {
        if (t < 0 && end) doom(g, 1 + t / 1.15, blink);
        for (let i = 0; i < z.n; i++) {
          const [x, y] = cups[i];
          g.disc(x, y, 17 * up, INK, 0.55 * (t < 0 ? 1 : gone), true);
          if (t < 0 && end) g.ring(x, y, PAD_R + 2, 1.5, blink ? 0xffffff : GOLD, 0.8);
        }
        const [x, y] = cups[c];
        if (lift > 0.05 || (t >= 0 && gone > 0.08)) coin(g, x, y + 3, t < 0 ? 7 : 7 * Math.min(1, gone * 1.6));
        if (t >= 0) g.glow(x, y, 60, GREEN, 0.9 * gone);
        return;
      }
      cups.map((q, i) => [...q, i]).sort((a, b) => a[1] - b[1]).forEach(([x, y0, i]) => {
        const y = Math.round(y0 - (i === c ? lift * 20 : 0) - (t >= 0 && i === c ? 26 * (1 - gone) : 0)), X = Math.round(x), a = (t >= 0 ? gone : 1) * (Math.abs(x - px) < 20 && Math.abs(y0 - py) < 20 ? 0.45 : 1);
        // a cup from the front: wider below, two bands round it
        for (let r = -13; r <= 10; r++) {
          const w = Math.round((9 + (r + 13) * 0.24) * up), hue = r === -13 || r === 10 ? INK : r < -10 ? mix(z.c, 0xffffff, 0.5) : (r > -4 && r < -1) || r > 6 ? GOLD : z.c;
          g.rect(X - w - 1, y + r, w * 2 + 2, 1, INK, a);
          if (hue !== INK) { g.rect(X - w, y + r, w * 2, 1, hue, a); g.rect(X + w - 3, y + r, 3, 1, mix(hue, INK, 0.35), a); }
        }
      });
      return;
    }
    case WHEEL: {
      if (top) return;
      const a = ballAngle(z), s = sectorOf(a), up = ease.outCubic(clamp(z.t / 0.35, 0, 1)), R = WHEEL_R * up, f = t < 0 ? 1 : gone, still = z.t > z.w - 0.55;
      if (t < 0) doom(g, still ? 1 : (k - 0.6) * 1.4, blink);
      for (let i = 0; i < SECTORS; i++) {
        const a0 = (i * TAU) / SECTORS, on = i === s, pts = [z.x, z.y];
        for (let j = 0; j <= 4; j++) { const q = a0 + (j / 4) * (TAU / SECTORS); pts.push(z.x + Math.cos(q) * R, z.y + Math.sin(q) * R); }
        g.poly(pts, on ? (still && blink ? 0x9affc8 : GREEN) : i & 1 ? 0x7a1232 : 0x1c1430, (on ? 0.36 : 0.6) * f, true);
        g.line(z.x + Math.cos(a0) * 10, z.y + Math.sin(a0) * 10, z.x + Math.cos(a0) * R, z.y + Math.sin(a0) * R, GOLD, 0.6 * f);
      }
      g.ring(z.x, z.y, R + 5, 5, 0x5a3010, f);
      g.ring(z.x, z.y, R + 5, 1.5, GOLD, f);
      g.ring(z.x, z.y, R, 1.5, GOLD, f);
      g.quad(z.x, z.y, TAU / 8, -8, -8, 16, 16, INK, f);
      g.quad(z.x, z.y, TAU / 8, -6, -6, 12, 12, GOLD, f);
      g.quad(z.x, z.y, TAU / 8, -3, -3, 6, 6, 0x6a1030, f);
      if (f < 0.5) return;
      const x = z.x + Math.cos(a) * (R - 7), y = z.y + Math.sin(a) * (R - 7);
      if (!still) for (let i = 1; i < 6; i++) { const q = a - i * 0.07 * (1 - k); g.rect(Math.round(z.x + Math.cos(q) * (R - 7)) - 1, Math.round(z.y + Math.sin(q) * (R - 7)) - 1, 3, 3, 0xffffff, 0.5 - i * 0.08); }
      steel(g, x, y, 5, 0xffffff);
      g.glow(x, y, 26, 0xffffff, 0.6);
      return;
    }
    case POLAR: {
      if (!m) return;
      const HUE = [GOLD, BLUE], f = Math.min(k, clamp((z.d - t) / 0.25, 0, 1));
      if (!top) {
        for (const i of [0, 1]) {
          const [x, y] = poleAt(z, i), c = HUE[i], r = POLE_R * f;
          g.disc(x, y, r + 3, INK, 0.9);
          g.disc(x, y, r, mix(c, INK, 0.6));
          g.ring(x, y, r, 2.5, m[0] === i ? 0xffffff : c, f);
          // gold is a square, blue a square on its corner
          g.quad(x, y, i ? TAU / 8 : 0, -5 * f, -5 * f, 10 * f, 10 * f, c);
          g.glow(x, y, 42, c, 0.5 * f);
        }
        return;
      }
      for (let j = 0; j < z.n; j++) {
        const d = wallAt(z, j);
        if (t < 0 || Math.abs(d) > WALL_FROM) continue;
        const i = wallHue(z, j), c = HUE[i], y = Math.round(z.y + d), l = Math.round(-g.ox), a = Math.min(1, (WALL_FROM - Math.abs(d)) / 20), same = i === m[0];
        g.rect(l, y - 3, g.w, 7, INK, 0.5 * a);
        g.rect(l, y - 2, g.w, 5, c, (same ? 0.45 : 0.95) * a);
        g.rect(l, y, g.w, 1, 0xffffff, (same ? 0.5 : 1) * a);
        for (let x = Math.floor(l / 26) * 26 + 6; x < l + g.w; x += 26) { g.quad(x, y, i ? TAU / 8 : 0, -5, -5, 10, 10, INK, a); g.quad(x, y, i ? TAU / 8 : 0, -3.5, -3.5, 7, 7, c, a); }
        g.glowLine(l, y, l + g.w, y, 16, c, 0.4 * a);
      }
      const c = HUE[m[0]];
      if (m[0]) { for (const w of [11, 10]) { const q = [[0, -w], [w, 0], [0, w], [-w, 0]]; q.forEach(([x, y], i) => g.line(px + x * 1.25, py + y * 1.25, px + q[(i + 1) % 4][0] * 1.25, py + q[(i + 1) % 4][1] * 1.25, c, f)); } }
      else box(g, px, py, 10, c, f, 2);
      g.glow(px, py, 26, c, 0.5 * f);
      return;
    }
    case ROPE: {
      if (!m) return;
      const u = t < 0 ? 0 : ropeTurns(z, t), y = ropeY(u), f = Math.min(k, clamp((z.d - t) / 0.2, 0, 1)), X = m[0], Y = m[1], turn = Math.floor(u), q = u - turn, close = clamp(1 - Math.abs(q - 0.5) / 0.5, 0, 1);
      if (!top) {
        // a square closes on the cube: when it is shut, the rope is there
        if (q < 0.5 && turn < z.n) box(g, px, py, 9 + (0.5 - q) * 52, close > 0.55 && blink ? 0xffffff : RED, 0.5 + close * 0.5);
        for (const s of [-1, 1]) { g.rect(Math.round(X + s * ROPE_W) - 5, Math.round(Y) - 5, 11, 13, INK, 0.7 * f); }
        return;
      }
      for (const s of [-1, 1]) {
        const x = Math.round(X + s * ROPE_W), yy = Math.round(Y + y * 0.28);
        g.rect(x - 4, Math.round(Y) - 12, 9, 19, INK, f);
        g.rect(x - 3, Math.round(Y) - 11, 7, 17, 0x8a4a2a, f);
        g.rect(x - 5, yy - 5, 11, 10, INK, f);
        g.rect(x - 4, yy - 4, 9, 8, GOLD, f);
      }
      const c = close > 0.6 ? 0xffffff : z.c;
      let lx = X - ROPE_W, ly = Y + y * 0.28;
      for (let i = 1; i <= 16; i++) {
        const s = i / 16, w = Math.sin(s * Math.PI) ** 0.55, nx = X - ROPE_W + s * ROPE_W * 2, ny = Y + y * (0.28 + 0.72 * w);
        g.beam(lx, ly, nx, ny, 6, INK, f);
        g.beam(lx, ly, nx, ny, 4, i & 1 ? c : mix(z.c, 0xffffff, 0.55), f);
        lx = nx;
        ly = ny;
      }
      g.glowLine(X - ROPE_W * 0.7, Y + y, X + ROPE_W * 0.7, Y + y, 16, z.c, 0.5 * f);
      return;
    }
    case MARCH: {
      if (!m || top) return;
      for (let i = 0; i < m.length / 2; i++) {
        const w = t - i * STEP_T, f = clamp(w / STEP_W, 0, 1), x = m[i * 2], y = m[i * 2 + 1];
        if (w > STEP_W + 0.12) continue;
        g.disc(x, y, STEP_R, RED, 0.12 + f * 0.2, true);
        g.ring(x, y, STEP_R, 1.5, f > 0.7 && blink ? 0xffffff : RED, 0.9);
        coin(g, x, y - Math.sin(f * Math.PI) * 9, 6, Math.max(0.12, Math.abs(Math.cos(f * Math.PI * 3))), z.c);
      }
      return;
    }
    case SEESAW: {
      if (!m) return;
      const up = ease.outCubic(clamp(z.t / 0.35, 0, 1)), f = Math.min(up, clamp((z.d - t) / 0.25, 0, 1)), lx = levelAt(z), lean = clamp((px - z.x + weightAt(z)) * 0.0022, -0.1, 0.1) * (t < 0 ? 0 : 1), ok = Math.abs(px - lx) <= LEVEL && Math.abs(py - z.y) <= 24;
      if (!top) {
        const L = PLANK * f, c = Math.cos(lean), s = Math.sin(lean);
        g.tri(z.x, z.y, z.x - 15, z.y + 26, z.x + 15, z.y + 26, INK, f);
        g.tri(z.x, z.y + 3, z.x - 12, z.y + 24, z.x + 12, z.y + 24, z.c, f);
        g.quad(z.x, z.y + 8, lean, -L - 2, -7, L * 2 + 4, 14, INK);
        g.quad(z.x, z.y + 8, lean, -L, -5, L * 2, 10, 0x9a5a34);
        g.quad(z.x, z.y + 8, lean, -L, -5, L * 2, 2, 0xe0a068);
        for (let i = -5; i <= 5; i++) g.quad(z.x, z.y + 8, lean, i * 16 * f - 1, -3, 2, 6, i ? 0x6a3420 : GOLD);
        // where to stand
        const x = lx, y = z.y + 8 + ((lx - z.x) / (c || 1)) * s;
        g.rectBlend(x - LEVEL, y - 24, LEVEL * 2, 24, GREEN, (ok ? 0.34 : 0.2) * f);
        for (const o of [-1, 1]) g.rect(Math.round(x + o * LEVEL) - (o > 0 ? 1 : 0), Math.round(y - 24), 2, 24, ok || blink ? GREEN : 0xffffff, f);
        g.glow(x, y - 8, 34, GREEN, 0.5 * f);
        for (let i = 0; i < 3; i++) { const q = 5 - i * 2; g.rect(Math.round(x) - q, Math.round(y - 32 + i * 2 + Math.sin(clock * 9) * 2), q * 2 + 1, 2, GREEN, f); }
        return;
      }
      if (m[0] <= 0 || f < 0.5) return;
      g.rect(Math.round(px) - 13, Math.round(py) - 22, 27, 6, INK);
      g.rect(Math.round(px) - 12, Math.round(py) - 21, Math.round(25 * m[0]), 4, m[0] > 0.6 && blink ? 0xffffff : RED);
      return;
    }
    case PADDLE: {
      if (top || t > 0) return;
      const pts = [z.x, z.y];
      for (let i = 0; i <= 8; i++) { const a = z.a - 1.15 + (i / 8) * 2.3; pts.push(z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v); }
      g.poly(pts, RED, 0.1 + k * 0.2, true);
      for (let i = 2; i < pts.length - 2; i += 2) g.line(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], k > 0.7 && blink ? 0xffffff : RED, 0.85);
      // which way it will throw
      const a = z.a + z.n * 0.7, x = z.x + Math.cos(z.a) * z.v * 0.6, y = z.y + Math.sin(z.a) * z.v * 0.6;
      for (const s of [-1, 1]) g.line(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + s * 0.9) * 2, y + Math.sin(a + s * 0.9) * 2, 0xffe060, 0.9);
      return;
    }
    case POP: {
      if (top || t > 0) return;
      g.disc(z.x, z.y, z.v * (0.3 + 0.7 * k), RED, 0.1 + k * 0.1, true);
      g.disc(z.x, z.y, z.v, RED, 0.08 + k * 0.08, true);
      g.ring(z.x, z.y, z.v, 1.5, k > 0.7 && blink ? 0xffffff : RED, 0.9);
    }
  }
}
