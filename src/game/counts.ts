// What the last machine asks of a player: notes to be cut on the beat, a line that closes round you, a wall to break
// your own way through, arrows to be followed, a second cube that mirrors the first, a place that is saved and loaded,
// wheels that only turn while you move, a number to be cut down to nothing, and a screen to be pushed back open.
// Like the dangers in zones.ts they have no body, and every screen judges its own cube against them.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, mix } from '../engine/math';
import { sfx } from '../engine/audio';
import { digit } from './digits';
import { rnd } from './floor/common';
import type { Player } from './player';
import type { Run } from './run';
import type { Zone } from './zones';

export const NOTES = 36, CLAIM = 37, BRICKS = 38, ARROWS = 39, TWIN = 40, SAVE = 41, STILL = 42, COUNT = 43, SQUEEZE = 44;

const RED = 0xff3a5c, GREEN = 0x6affa8, CYAN = 0x4ae4ff, GOLD = 0xffd24a, INK = 0x07060e, PINK = 0xff4ad0;
/** how far from its middle a game still concerns a cube (in co-op the others may be elsewhere) */
const NEAR = 175;
const Q = Math.PI / 2;
export const countsFor = (z: Zone) => z.d + (z.k === CLAIM ? 0.6 : z.k === SAVE || z.k === STILL || z.k === SQUEEZE ? 0.4 : 0.1);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const at = (z: Zone, n: number) => rnd(Math.round(z.x * 10), Math.round(z.y * 10), 2300 + n);
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;

/** how long this cube's blade needs from one cut to the next: every game leaves it that much time */
export const pace = (run: Run) => run.player.sword.def.cooldown * Math.max(0.35, run.mods.swordCd) * 1.25 + 0.1;
/** the direction of a cut that has just begun to land, once for each; m[i] keeps count */
export function cut(p: Player, m: number[], i: number) {
  const s = p.sword;
  if (s.combo === m[i] || (s.state !== 'swing' && s.state !== 'hold')) return null;
  m[i] = s.combo;
  return s.aim;
}
/** a blow no blade can turn */
export function smite(run: Run, dmg: number, a: number) {
  if (run.player.inv > 0) return false;
  run.hurtPlayer(dmg, a);
  return true;
}
function good(run: Run, x: number, y: number, s: string, c = '#8affc0', n = 1.3) {
  run.fx.pop(x, y, s, c, n, true);
}

// ---------------- 1. notes ----------------
const RING = 17, REACH = 92, FALL = 0.95;
/** (one screen's own beat: never faster than its blade) */
const beatOf = (z: Zone) => z.mem?.[0] ?? z.v;
export const noteAt = (z: Zone, i: number) => i * beatOf(z);
const noteDir = (z: Zone, i: number) => {
  // never twice from the same side
  let d = Math.floor(at(z, 0) * 8);
  for (let j = 1; j <= i; j++) d += 1 + Math.floor(at(z, j) * 6);
  return ((d % 8) * TAU) / 8;
};
export const notesTime = (n: number, v: number) => (n - 1) * Math.max(v, 1.25) + 0.3;

// ---------------- 2. the line that claims ground ----------------
const G = 22;
/** the corners it runs through, in order: a block of ground with a bite out of one corner */
export function claimPath(z: Zone): [number, number][] {
  const w = 3, h = 2 + Math.floor(at(z, 1) * 1.99), bx = 1 + Math.floor(at(z, 2) * 2), by = 1 + Math.floor(at(z, 3) * 2), c = Math.floor(at(z, 4) * 4);
  const X = w * G, Y = (h + 0.5) * G, u = bx * G, v = by * G;
  const pts: [number, number][] = [[-X, -Y], [X - u, -Y], [X - u, -Y + v], [X, -Y + v], [X, Y], [-X, Y]];
  const fx = c & 1 ? -1 : 1, fy = c & 2 ? -1 : 1, s = Math.floor(at(z, 5) * 6), dir = at(z, 6) > 0.5 ? 1 : -1;
  return pts.map((_, i) => pts[(((s + i * dir) % 6) + 6) % 6]).map(([x, y]) => [z.x + x * fx, z.y + y * fy]);
}
export function claimed(pts: [number, number][], x: number, y: number) {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
}
/** the part of the line already drawn, f 0..1 */
export function drawn(pts: [number, number][], f: number): [number, number, number, number][] {
  const n = pts.length, len = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1]));
  let left = len.reduce((a, b) => a + b, 0) * f;
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n && left > 0; i++) {
    const k = Math.min(1, left / len[i]), [x, y] = pts[i], [u, v] = pts[(i + 1) % n];
    out.push([x, y, x + (u - x) * k, y + (v - y) * k]);
    left -= len[i];
  }
  return out;
}

// ---------------- 3. bricks ----------------
const BW = 24, BH = 11, COLS = 22;
export const wallAt = (z: Zone) => -(Math.abs(Math.cos(z.a)) > 0.5 ? 150 : 116) + Math.max(0, z.t - z.w) * z.v;
export const wallTime = (a: number, v: number) => ((Math.abs(Math.cos(a)) > 0.5 ? 150 : 116) + 100) / v;
/** middle of brick j of row r, along the way it comes and across it */
const brick = (z: Zone, r: number, j: number): [number, number] => [wallAt(z) - r * BH, (j - COLS / 2 + (r & 1 ? 0.75 : 0.25)) * BW];

// ---------------- 4. arrows ----------------
const DIRS = [0, Q, Math.PI, -Q];
const SLACK = 0.16;
const arrowDir = (z: Zone, i: number) => {
  let d = Math.floor(at(z, 50) * 4);
  for (let j = 1; j <= i; j++) d += 1 + Math.floor(at(z, 50 + j) * 3);
  return d % 4;
};
/** a red arrow means the other way */
const turned = (z: Zone, i: number) => z.a > 0 && i > 0 && at(z, 80 + i) < 0.42;
export const goal = (z: Zone, i: number) => DIRS[(arrowDir(z, i) + (turned(z, i) ? 2 : 0)) % 4];

// ---------------- 5. the second cube ----------------
const CW = 22, HALF = 5;
const TOP = -112;
/** the pair of gaps that lie opposite each other in row i, and the two that lead nowhere */
export const pair = (z: Zone, i: number) => {
  let c = 1 + Math.floor(at(z, 20) * 3);
  for (let j = 1; j <= i; j++) {
    const s = at(z, 20 + j) < 0.5 ? -1 : 1, by = 1 + Math.floor(at(z, 40 + j) * 2);
    c = c + s * by < 0 || c + s * by >= HALF ? c - s * by : c + s * by;
    c = clamp(c, 0, HALF - 1);
  }
  return c;
};
const open = (z: Zone, i: number, col: number) => {
  const c = pair(z, i), side = col >= 0 ? col : -1 - col;
  if (side === c) return true;
  // a gap on one side only
  return side === (c + 2 + Math.floor(at(z, 60 + i) * 2)) % HALF && at(z, 70 + i) < 0.5 === col >= 0;
};
export const rowY = (z: Zone, i: number) => z.y + TOP + (z.t - z.w - i * z.a) * z.v;
export const twinTime = (n: number, gap: number, v: number) => (n - 1) * gap + 205 / v;

// ---------------- 6. saved and loaded ----------------
const TILE = 38, BURN = 0.95;
export const SAVE_D = 1.85;
export function safeTiles(z: Zone): [number, number][] {
  const a = Math.floor(at(z, 1) * 8), N: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const F: [number, number][] = [[2, 0], [2, 1], [-2, 1], [-2, 0], [-2, -1], [2, -1], [0, 2], [0, -2]];
  return [N[a], N[(a + 3 + Math.floor(at(z, 2) * 3)) % 8], F[Math.floor(at(z, 3) * 8)]];
}
const tileOf = (z: Zone, x: number, y: number) => [Math.round((x - z.x) / TILE), Math.round((y - z.y) / TILE)];
export const isSafe = (z: Zone, x: number, y: number) => { const [u, v] = tileOf(z, x, y); return safeTiles(z).some(([a, b]) => a === u && b === v); };

// ---------------- 7. wheels that stand still ----------------
export const WHEELS = [34, 60, 86], EXIT = 108;
const BLOCK = 6;
export const turnOf = (z: Zone, j: number) => at(z, j) * TAU + (z.mem?.[0] ?? 0) * (j & 1 ? -1 : 1) * (46 / WHEELS[j]);
/** wheel j is closed but for its gaps: is there one at bearing a, for something r wide? */
export const gapAt = (z: Zone, j: number, a: number, r: number) => {
  const n = j ? 3 : 2, half = 19 / WHEELS[j];
  for (let i = 0; i < n; i++) if (Math.abs(angDiff(a, turnOf(z, j) + (i * TAU) / n)) < half - r / WHEELS[j]) return true;
  return false;
};

// ---------------- 9. the closing screen ----------------
const BOX = [124, 84];
const NORMAL = [Math.PI, 0, -Q, Q];
export const numberAt = (z: Zone) => clamp(9 - Math.floor((Math.max(0, z.t - z.w) / z.d) * 10), 0, 9);

/** which way a blade should face for the sake of this game, or null */
export function countFacing(z: Zone, run: Run, x: number, y: number): number | null {
  const t = z.t - z.w;
  if (z.k === NOTES) {
    for (let i = 0; i < z.n; i++) if (noteAt(z, i) > t - 0.1) return noteAt(z, i) - t < 0.6 ? noteDir(z, i) : null;
    return null;
  }
  if (z.k === BRICKS) {
    const u = (x - z.x) * Math.cos(z.a) + (y - z.y) * Math.sin(z.a) - wallAt(z);
    return u > -20 && u < 70 ? z.a + Math.PI : null;
  }
  if (z.k === COUNT && run.boss) return Math.atan2(run.boss.y - y, run.boss.x - x);
  if (z.k === SQUEEZE && z.mem) {
    let b = -1, d = Infinity;
    for (let i = 0; i < 4; i++) { const q = gapTo(z, i, x, y); if (q < d) { d = q; b = i; } }
    return NORMAL[b];
  }
  return null;
}
/** how far wall i is from here */
const gapTo = (z: Zone, i: number, x: number, y: number) => z.mem![i] - (i === 0 ? z.x - x : i === 1 ? x - z.x : i === 2 ? z.y - y : y - z.y);

// ---------------- a step ----------------
export function stepCount(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  const pass = (T: number) => was < T && t >= T;
  switch (z.k) {
    case NOTES: {
      const m = (z.mem ??= [Math.max(z.v, pace(run) + (run.player.sword.def.cooldown > 0.6 ? 0.3 : 0)), 0]);
      if (!can || !near(z, p.x, p.y)) return;
      for (let i = 0; i < z.n; i++) {
        if (!pass(noteAt(z, i))) continue;
        const a = noteDir(z, i), got = run.hazard(z.dmg, a), x = p.x + Math.cos(a) * RING, y = p.y + Math.sin(a) * RING;
        sfx.cue('ct_note', got === 'parry' ? 1 : 0.6, 1 + (i % 5) * 0.12);
        fx.ring(x, y, 3, 18, 0.25, got === 'hit' ? RED : i & 1 ? CYAN : PINK, 2);
        if (got === 'parry') { m[1]++; good(run, p.x, p.y - 20, `${m[1]} 콤보`, '#ffe46a', 1 + m[1] * 0.08); }
        else if (got === 'hit') m[1] = 0;
        // every note caught: it all goes back
        if (i === z.n - 1 && m[1] >= z.n && run.boss) {
          good(run, p.x, p.y - 32, '올 콤보!', '#8affc0', 1.7);
          sfx.cue('ct_win');
          const e = run.boss, b = Math.atan2(e.y - p.y, e.x - p.x);
          fx.ring(e.x, e.y, 8, 60, 0.4, GOLD, 3);
          run.damageEnemy(e, p.sword.dmg() * 5, Math.cos(b) * 120, Math.sin(b) * 120, true, 'parry');
        }
      }
      return;
    }
    case CLAIM: {
      const pts = claimPath(z), f = clamp(t / z.d, 0, 1);
      if (on) sfx.cue('ct_pen');
      if (t < 0) return;
      if (t < z.d) {
        const seg = drawn(pts, f), last = seg[seg.length - 1];
        if (last && Math.random() < 0.8) fx.sparks(last[2], last[3], Math.random() * TAU, 0.6, 1, 60, z.c, 0xffffff, 0.2);
        if (!can || z.cd > 0) return;
        for (const [x0, y0, x1, y1] of seg) {
          const l = Math.hypot(x1 - x0, y1 - y0) || 1, q = clamp(((p.x - x0) * (x1 - x0) + (p.y - y0) * (y1 - y0)) / (l * l), 0, 1);
          if (Math.hypot(x0 + (x1 - x0) * q - p.x, y0 + (y1 - y0) * q - p.y) > 4) continue;
          z.cd = 0.7;
          smite(run, z.dmg * 0.35, Math.atan2(z.y - p.y, z.x - p.x));
          return;
        }
        return;
      }
      if (!pass(z.d)) return;
      sfx.cue('ct_claim');
      run.shake(8, true);
      run.flash(0.25, z.c);
      for (let i = 0; i < 26; i++) {
        const x = z.x + (Math.random() * 2 - 1) * 72, y = z.y + (Math.random() * 2 - 1) * 80;
        if (claimed(pts, x, y)) fx.sparks(x, y, -Q, 0.5, 3, 170, z.c, 0xffffff, 0.35);
      }
      if (can && claimed(pts, p.x, p.y)) run.hazard(z.dmg, p.sword.aim);
      return;
    }
    case BRICKS: {
      const m = (z.mem ??= [...Array(z.n * COLS).fill(0), p.sword.combo]), K = z.n * COLS, c = Math.cos(z.a), s = Math.sin(z.a);
      if (on) sfx.cue('ct_wall');
      if (t < 0 || !can) return;
      const pu = (p.x - z.x) * c + (p.y - z.y) * s, pw = -(p.x - z.x) * s + (p.y - z.y) * c;
      const smash = (R: number, a: number | null) => {
        let n = 0;
        for (let r = 0; r < z.n; r++) for (let j = 0; j < COLS; j++) {
          if (m[r * COLS + j]) continue;
          const [u, w] = brick(z, r, j), du = u - pu, dw = w - pw;
          if (Math.hypot(Math.max(0, Math.abs(du) - BH / 2), Math.max(0, Math.abs(dw) - BW / 2)) > R) continue;
          if (a !== null && Math.abs(angDiff(a, Math.atan2(du * s + dw * c, du * c - dw * s))) > 0.8 && Math.hypot(du, dw) > 16) continue;
          m[r * COLS + j] = 1;
          n++;
          fx.shards(z.x + u * c - w * s, z.y + u * s + w * c, 4, ROW[r % 4], 0x1a1030, 1.1);
        }
        if (n) { sfx.cue('ct_brick', 0.9, 0.9 + Math.random() * 0.25); run.shake(3, true); }
        return n;
      };
      const a = cut(p, m, K);
      if (a !== null) smash(Math.max(36, p.sword.reach() + 8), a);
      if (z.cd > 0) return;
      for (let r = 0; r < z.n; r++) for (let j = 0; j < COLS; j++) {
        if (m[r * COLS + j]) continue;
        const [u, w] = brick(z, r, j);
        if (Math.abs(u - pu) > BH / 2 + 4 || Math.abs(w - pw) > BW / 2 + 3) continue;
        const got = run.hazard(z.dmg, z.a + Math.PI);
        if (got === 'dash') return;
        z.cd = 0.5;
        // whatever it cost, the way is open now
        smash(30, null);
        return;
      }
      return;
    }
    case ARROWS: {
      const m = (z.mem ??= Array(z.n + 1).fill(0));
      if (t < -SLACK || !can || !near(z, p.x, p.y)) return;
      for (let i = 0; i < z.n; i++) {
        const T = i * z.v;
        if (Math.abs(t - T) < SLACK && !m[i]) {
          const v = Math.hypot(p.vx, p.vy), a = goal(z, i);
          if (v > 26 && Math.abs(angDiff(Math.atan2(p.vy, p.vx), a)) < 0.95) {
            m[i] = 1;
            m[z.n]++;
            sfx.cue('ct_step', 0.9, 1 + i * 0.09);
            good(run, p.x, p.y - 22, ['굿', '굿', '그레이트', '그레이트', '퍼펙트'][Math.min(4, m[z.n] - 1)], '#8affc0', 1.1);
            fx.ring(p.x, p.y, 5, 24, 0.25, GREEN, 2);
          }
        }
        if (!m[i] && was < T + SLACK && t >= T + SLACK) {
          sfx.cue('ct_miss');
          run.shake(6, true);
          smite(run, z.dmg, goal(z, i) + Math.PI);
          fx.ring(p.x, p.y, 4, 34, 0.3, RED, 3);
        }
      }
      return;
    }
    case TWIN: {
      if (first) { z.mem = [p.skin.a, p.skin.b]; sfx.cue('ct_twin'); }
      if (t < 0 || !can || z.cd > 0 || !near(z, p.x, p.y)) return;
      const x = p.x - z.x;
      for (let i = 0; i < z.n; i++) {
        if (t < i * z.a) return;
        const y = rowY(z, i);
        if (Math.abs(p.y - y) > 8) continue;
        const hit = (u: number) => [u - 3.5, u + 3.5].some((q) => { const c = Math.floor(q / CW); return Math.abs(q) > HALF * CW || !open(z, i, c); });
        const me = hit(x), it = hit(-x);
        if (!me && !it) continue;
        const got = run.hazard(z.dmg, -Q);
        z.cd = got === 'dash' ? 0.05 : 0.55;
        if (got === 'dash') return;
        const hx = me ? p.x : z.x - x;
        fx.shards(hx, p.y, 10, CYAN, 0xffffff, 1.2);
        fx.ring(hx, p.y, 4, 30, 0.3, RED, 3);
        if (!me) fx.sparks(hx, p.y, Math.atan2(0, x), 0.1, 8, 260, CYAN, 0xffffff, 0.3);
        return;
      }
      return;
    }
    case SAVE: {
      const m = (z.mem ??= [NaN, NaN]);
      if (on) {
        sfx.cue('ct_save');
        if (near(z, p.x, p.y)) {
          m[0] = p.x;
          m[1] = p.y;
          fx.ring(p.x, p.y, 26, 4, 0.3, CYAN, 2);
          good(run, p.x, p.y - 20, '저장', '#8ae8ff', 1.3);
        }
      }
      const burst = (safe: boolean) => {
        run.shake(7, true);
        for (let v = -2; v <= 2; v++) for (let u = -3; u <= 3; u++) if (isSafe(z, z.x + u * TILE, z.y + v * TILE) === safe) fx.sparks(z.x + u * TILE, z.y + v * TILE, -Q, 0.6, safe ? 8 : 3, 180, safe ? GOLD : RED, 0xffffff, 0.35);
      };
      if (pass(BURN)) {
        burst(true);
        sfx.cue('ct_burn');
        if (can && isSafe(z, p.x, p.y)) run.hazard(z.dmg * 0.8, p.sword.aim);
      }
      if (!pass(SAVE_D - 0.1)) return;
      burst(false);
      run.flash(0.35, CYAN);
      sfx.cue('ct_load');
      if (!can || Number.isNaN(m[0])) return;
      fx.ring(p.x, p.y, 4, 22, 0.25, CYAN, 2);
      const x = m[0], y = m[1];
      p.x = x;
      p.y = y;
      p.vx = p.vy = 0;
      fx.ring(x, y, 30, 5, 0.25, CYAN, 3);
      // where it stood when it was saved is what counts, whatever it did since
      if (isSafe(z, x, y)) good(run, x, y - 20, '불러오기 성공', '#8affc0', 1.3);
      else smite(run, z.dmg, p.sword.aim);
      return;
    }
    case STILL: {
      const m = (z.mem ??= [0, p.x, p.y]);
      const v = Math.hypot(p.x - m[1], p.y - m[2]) / (dt || 1);
      m[1] = p.x;
      m[2] = p.y;
      if (on) sfx.cue('ct_freeze');
      if (t < 0 || t > z.d) return;
      if (v > 6) m[0] += Math.min(1.5, v / 92) * dt;
      const d = Math.hypot(p.x - z.x, p.y - z.y), a = Math.atan2(p.y - z.y, p.x - z.x);
      if (can && z.cd <= 0) for (let j = 0; j < 3; j++) {
        if (Math.abs(d - WHEELS[j]) > BLOCK + 2 || gapAt(z, j, a, 3)) continue;
        if (run.hazard(z.dmg * 0.7, d < WHEELS[j] ? a : a + Math.PI) === 'dash') break;
        z.cd = 0.8;
        fx.shards(p.x, p.y, 6, z.c, 0xffffff, 1);
        break;
      }
      if (!pass(z.d - 0.02)) return;
      const inside = d < EXIT - 2;
      sfx.cue('ct_claim', 1, 0.8);
      run.shake(9, true);
      fx.ring(z.x, z.y, EXIT, 6, 0.3, RED, 4);
      run.flash(0.25, z.c);
      if (!can || d > NEAR) return;
      if (inside) smite(run, z.dmg * 1.1, a);
      else good(run, p.x, p.y - 20, '탈출', '#8affc0', 1.4);
      return;
    }
    case COUNT: {
      const e = run.boss;
      const m = (z.mem ??= [clamp(Math.floor((z.d - 0.6) / (pace(run) + 0.25)), 2, z.n), p.sword.combo, 0]);
      if (!e || !can || t < 0) return;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      // (the body shows this screen's own number)
      e.homeX = m[0];
      const a = cut(p, m, 1);
      if (a !== null && m[0] > 0 && d < p.sword.reach() + e.r + 10 && Math.abs(angDiff(a, Math.atan2(e.y - p.y, e.x - p.x))) < 1.2) {
        m[0]--;
        run.hitstop(0.05, true);
        run.shake(4, true);
        fx.ring(e.x, e.y, e.r, e.r + 26, 0.25, CYAN, 3);
        sfx.cue('ct_down', 1, 0.8 + (z.n - m[0]) * 0.12);
        good(run, e.x, e.y - e.r - 12, String(m[0]), '#ffffff', 1.8);
        if (!m[0]) {
          run.hitstop(0.18, true);
          run.flash(0.5, 0xd0f8ff);
          run.shake(11, true);
          for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, 8, 60 + i * 34, 0.35 + i * 0.1, i ? CYAN : 0xffffff, 4 - i);
          fx.shards(e.x, e.y, 18, CYAN, 0xffffff, 1.8);
          sfx.cue('ct_win');
          run.damageEnemy(e, p.sword.dmg() * 7, 0, 0, true, 'parry', 2.2);
          return over(z);
        }
      }
      if (!pass(z.d)) return;
      run.flash(0.5, RED);
      run.shake(12, true);
      sfx.cue('ct_zero');
      for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, 10, 120 + i * 60, 0.4 + i * 0.12, i ? RED : 0xffffff, 5 - i);
      if (d < 260) smite(run, z.dmg, Math.atan2(e.y - p.y, e.x - p.x));
      return;
    }
    case SQUEEZE: {
      const m = (z.mem ??= [BOX[0], BOX[0], BOX[1], BOX[1], p.sword.combo, 0, 0, 0, 0]);
      if (on) sfx.cue('ct_squeeze');
      if (t < 0 || t > z.d) return;
      const n = numberAt(z);
      if (n !== numberAt({ ...z, t: z.t - dt })) sfx.cue('ct_tick', 0.9, 1 + (9 - n) * 0.05);
      const push = z.v * 3.7 * pace(run) + 16, mine = can && near(z, p.x, p.y);
      for (let i = 0; i < 4; i++) { m[i] = Math.max(6, m[i] - z.v * dt * (i > 1 ? 0.85 : 1)); m[5 + i] = Math.max(0, m[5 + i] - dt * 4); }
      const shove = (i: number, by: number) => {
        m[i] = Math.min(BOX[i >> 1], m[i] + by);
        m[5 + i] = 1;
        const x = i < 2 ? z.x + (i ? m[1] : -m[0]) : p.x, y = i < 2 ? p.y : z.y + (i & 1 ? m[3] : -m[2]);
        fx.sparks(x, y, NORMAL[i] + Math.PI, 0.9, 10, 170, CYAN, 0xffffff, 0.3);
        run.shake(4, true);
      };
      if (mine) {
        const a = cut(p, m, 4);
        if (a !== null) {
          const i = [0, 1, 2, 3].sort((q, r) => Math.abs(angDiff(a, NORMAL[q])) - Math.abs(angDiff(a, NORMAL[r])))[0];
          shove(i, push);
          sfx.cue('ct_push', 0.9, 0.9 + Math.random() * 0.2);
        }
        for (let i = 0; i < 4; i++) {
          const q = gapTo(z, i, p.x, p.y);
          if (q > 7) continue;
          // the wall carries it along
          if (i < 2) p.x += (i ? -1 : 1) * (7 - q);
          else p.y += (i & 1 ? -1 : 1) * (7 - q);
          if (z.cd > 0) continue;
          if (run.hazard(z.dmg * 0.36, NORMAL[i]) === 'dash') continue;
          z.cd = 0.55;
          shove(i, 34);
        }
      }
      if (pass(z.d - 0.02)) {
        sfx.cue('ct_win');
        run.flash(0.4, 0xd0f8ff);
        for (let i = 0; i < 4; i++) shove(i, 200);
        if (mine) good(run, p.x, p.y - 22, '버텨 냈습니다!', '#8affc0', 1.5);
      }
    }
  }
}

// ---------------- what they look like ----------------
const ROW = [0xff5a78, 0xffb040, 0x5ae08a, 0x4ab8ff];
/** a flat arrow of squares, pointing along one of the four ways */
function arrow(g: Gfx, x: number, y: number, dir: number, s: number, c: number, a = 1) {
  const A = ['..#....', '..##...', '######.', '#######', '######.', '..##...', '..#....'], u = [1, 0, -1, 0][dir], v = [0, 1, 0, -1][dir], w = Math.round(s);
  A.forEach((row, j) => {
    for (let i = 0; i < 7; i++) if (row[i] === '#') {
      const p = i - 3, q = j - 3;
      g.rect(Math.round(x + (p * u - q * v) * w - w / 2), Math.round(y + (p * v + q * u) * w - w / 2), w, w, c, a);
    }
  });
}
/** a small square cube */
function cube(g: Gfx, x: number, y: number, a: number, b: number, k = 1) {
  const X = Math.round(x), Y = Math.round(y);
  g.rect(X - 6, Y - 6, 12, 12, INK, k);
  g.rect(X - 5, Y - 5, 10, 10, b, k);
  g.rect(X - 4, Y - 4, 7, 7, a, k);
}

export function drawCount(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  switch (z.k) {
    case NOTES: {
      if (!m || Math.hypot(px - z.x, py - z.y) > NEAR) return;
      const X = Math.round(px), Y = Math.round(py), f0 = k * clamp((z.d - t) / 0.3, 0, 1);
      if (!top) {
        g.disc(X, Y, REACH, INK, 0.16 * f0, true);
        for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; g.line(X + Math.cos(a) * RING, Y + Math.sin(a) * RING, X + Math.cos(a) * REACH, Y + Math.sin(a) * REACH, 0x8a7ae0, 0.22 * f0); }
        g.ring(X, Y, RING, 1.5, 0xffffff, 0.55 * f0);
        return;
      }
      for (let i = z.n - 1; i >= 0; i--) {
        const f = (noteAt(z, i) - t) / FALL;
        if (f > 1 || f < 0) continue;
        const a = noteDir(z, i), R = RING + f * (REACH - RING), x = X + Math.cos(a) * R, y = Y + Math.sin(a) * R, c = i & 1 ? CYAN : PINK, hot = f < 0.24;
        // the part of the ring it is going to touch
        g.arc(X, Y, RING, hot ? 3 : 2, a - 0.42, a + 0.42, hot && blink ? 0xffffff : c, 0.95);
        g.line(x, y, x + Math.cos(a) * 18, y + Math.sin(a) * 18, c, 0.5);
        g.quad(x, y, a + Q, -10, -4, 20, 8, INK);
        g.quad(x, y, a + Q, -9, -3, 18, 6, c);
        g.quad(x, y, a + Q, -7, -1, 14, 2, 0xffffff);
        g.glow(x, y, 18, c, 0.5);
      }
      return;
    }
    case CLAIM: {
      const pts = claimPath(z);
      if (t >= z.d) {
        // the ground it has won, tiled like a trophy
        if (top) return;
        const f = 1 - (t - z.d) / 0.6;
        for (let v = -80; v < 80; v += 8) for (let u = -72; u < 72; u += 8) if (claimed(pts, z.x + u + 4, z.y + v + 4)) g.rectBlend(Math.round(z.x + u), Math.round(z.y + v), 8, 8, ((u + v) >> 3) & 1 ? 0xffffff : z.c, f * (((u + v) >> 3) & 1 ? 0.5 : 0.85));
        return;
      }
      if (!top) {
        const f = clamp(t / z.d, 0, 1);
        for (let v = -80; v < 80; v += 8) for (let u = -72; u < 72; u += 8) if (claimed(pts, z.x + u + 4, z.y + v + 4)) g.rectBlend(Math.round(z.x + u), Math.round(z.y + v), 7, 7, RED, 0.07 + f * 0.2 + (f > 0.7 && blink ? 0.12 : 0));
        pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % 6]; const n = Math.round(Math.hypot(u - x, v - y) / 7); for (let q = 0; q < n; q++) g.rect(Math.round(x + ((u - x) * q) / n) - 1, Math.round(y + ((v - y) * q) / n) - 1, 2, 2, z.c, 0.7); });
        return;
      }
      if (t < 0) {
        g.glow(pts[0][0], pts[0][1], 16 * k, z.c, 0.8);
        g.quad(pts[0][0], pts[0][1], TAU / 8 + clock * 4, -4 * k, -4 * k, 8 * k, 8 * k, 0xffffff);
        return;
      }
      const seg = drawn(pts, t / z.d), e = seg[seg.length - 1];
      for (const [x0, y0, x1, y1] of seg) {
        const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
        g.rect(Math.round(x) - 2, Math.round(y) - 2, Math.round(w) + 4, Math.round(h) + 4, z.c);
        g.rect(Math.round(x) - 1, Math.round(y) - 1, Math.round(w) + 2, Math.round(h) + 2, 0xffffff);
        g.glowLine(x0, y0, x1, y1, 8, z.c, 0.4);
      }
      if (e) { g.quad(e[2], e[3], TAU / 8 + clock * 8, -6, -6, 12, 12, INK); g.quad(e[2], e[3], TAU / 8 + clock * 8, -4.5, -4.5, 9, 9, z.c); g.quad(e[2], e[3], TAU / 8 + clock * 8, -2, -2, 4, 4, 0xffffff); g.glow(e[2], e[3], 26, z.c, 0.9); }
      return;
    }
    case BRICKS: {
      const c = Math.cos(z.a), s = Math.sin(z.a);
      if (t < 0) {
        // where it is going to come from
        if (top) return;
        const u = wallAt(z);
        for (let i = 0; i < 5; i++) for (let j = -2; j <= 2; j++) {
          const q = u + 26 + ((i * 26 + clock * 60) % 130), w = j * 44, x = z.x + q * c - w * s, y = z.y + q * s + w * c, a = Math.sin((i + 1) / 5 * 3) * k * 0.8;
          for (const o of [-1, 1]) g.line(x, y, x - c * 6 - s * 6 * o, y - s * 6 + c * 6 * o, blink ? 0xffffff : RED, a);
        }
        return;
      }
      if (!top || !m) return;
      const gone = clamp((z.d - t) / 0.3, 0, 1), flat = Math.abs(s) > 0.5;
      for (let r = 0; r < z.n; r++) for (let j = 0; j < COLS; j++) {
        if (m[r * COLS + j]) continue;
        const [u, w] = brick(z, r, j), x = Math.round(z.x + u * c - w * s), y = Math.round(z.y + u * s + w * c), W = flat ? BW : BH, H = flat ? BH : BW, X = x - (W >> 1), Y = y - (H >> 1), h = ROW[r % 4];
        if (gone < 1) { g.rectBlend(X, Y, W, H, h, gone * 0.8); continue; }
        g.rect(X, Y, W, H, INK);
        g.rect(X + 1, Y + 1, W - 2, H - 2, mix(h, 0x000000, 0.35));
        g.rect(X + 1, Y + 1, W - 3, H - 3, h);
        g.rect(X + 2, Y + 2, W - 6, 1, mix(h, 0xffffff, 0.6));
      }
      const u = wallAt(z);
      g.glowLine(z.x + u * c + 130 * s, z.y + u * s - 130 * c, z.x + u * c - 130 * s, z.y + u * s + 130 * c, 16, 0xff5a78, 0.3);
      return;
    }
    case ARROWS: {
      if (!m || Math.hypot(px - z.x, py - z.y) > NEAR) return;
      let i = 0;
      while (i < z.n && t > i * z.v + SLACK) i++;
      if (i >= z.n) return;
      const X = Math.round(px), Y = Math.round(py), rest = i * z.v - t, f = clamp(rest / z.v, 0, 1), done = m[i] === 1, look = (n: number) => (turned(z, n) ? RED : done && n === i ? GREEN : i === n ? GOLD : 0xb8b0e0);
      if (!top) {
        // the floor points as well
        const d = arrowDir(z, i);
        arrow(g, X + [1, 0, -1, 0][d] * 44, Y + [0, 1, 0, -1][d] * 40, d, 4, look(i), (0.35 + (1 - f) * 0.45) * k);
        g.ring(X, Y, 12 + f * 30, 2, look(i), 0.9 * k);
        g.ring(X, Y, 12, 1.5, 0xffffff, 0.7 * k);
        return;
      }
      // the row overhead: what is asked now, and what comes next
      const n = Math.min(4, z.n - i), w = 25 + (n - 1) * 17, x0 = X - (w >> 1), y0 = Y - 50;
      g.rect(x0 - 2, y0 - 2, w + 4, 25, INK, 0.9 * k);
      g.rect(x0 - 1, y0 - 1, w + 2, 23, 0x3a2f78, k);
      g.rect(x0, y0, w, 21, 0x120e2a, k);
      if (i < z.n && k >= 0.4) {
        arrow(g, x0 + 12, y0 + 10, arrowDir(z, i), 2, look(i));
        for (let j = 1; j < n; j++) arrow(g, x0 + 15 + j * 17, y0 + 10, arrowDir(z, i + j), 1, look(i + j));
        g.rect(x0, y0 + 20, Math.round(w * (1 - f)), 1, look(i));
      }
      return;
    }
    case TWIN: {
      if (!m || t > z.d) return;
      const fade = clamp((z.d - t) / 0.3, 0, 1) * k;
      if (!top) {
        g.rectBlend(z.x - 240, z.y + TOP - 6, 480, 208, 0x101a40, 0.25 * fade);
        for (let v = TOP; v < 96; v += 8) g.rect(Math.round(z.x) - 1, Math.round(z.y + v + ((clock * 20) % 8)), 2, 4, CYAN, 0.75 * fade);
        g.glowLine(z.x, z.y + TOP, z.x, z.y + 96, 10, CYAN, 0.35 * fade);
        // the way both can go
        for (let i = 0; i < z.n; i++) {
          const y = rowY(z, i);
          if (t < i * z.a - 0.5 || y > z.y + 92) continue;
          const c = pair(z, i), yy = Math.max(y, z.y + TOP);
          for (const q of [c, -1 - c]) g.rectBlend(Math.round(z.x + q * CW), Math.round(yy + 6), CW, 18, GREEN, 0.22 * fade);
          break;
        }
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const y = Math.round(rowY(z, i));
        if (t < i * z.a || y > z.y + 95) continue;
        const f = clamp((t - i * z.a) / 0.2, 0, 1) * clamp((z.y + 95 - y) / 14, 0, 1);
        for (let q = -11; q < 11; q++) {
          if (q >= -HALF && q < HALF && open(z, i, q)) continue;
          const x = Math.round(z.x + q * CW);
          g.rect(x, y - 5, CW, 10, INK, f);
          g.rect(x + 1, y - 4, CW - 2, 8, z.c, f);
          g.rect(x + 1, y - 4, CW - 2, 1, 0xffffff, f);
          g.rect(x + 4, y - 1, CW - 8, 2, INK, f * 0.8);
        }
        g.glowLine(z.x - 110, y, z.x + 110, y, 9, z.c, 0.25 * f);
      }
      // the other one
      const x = z.x * 2 - px;
      if (Math.hypot(px - z.x, py - z.y) > NEAR) return;
      for (let q = Math.min(px, x) + 12; q < Math.max(px, x) - 9; q += 6) g.rect(Math.round(q), Math.round(py), 3, 1, CYAN, 0.5 * fade);
      g.glow(x, py, 20, CYAN, 0.6 * fade);
      cube(g, x, py, m[0], m[1], fade);
      g.ring(x, py, 11 + Math.sin(clock * 8), 1, CYAN, fade);
      return;
    }
    case SAVE: {
      const S = safeTiles(z), X = Math.round(z.x), Y = Math.round(z.y);
      if (!top) {
        const before = t < 0, burn = t >= 0 && t < BURN, load = SAVE_D - 0.1;
        for (let v = -3; v <= 3; v++) for (let u = -5; u <= 5; u++) {
          const safe = S.some(([a, b]) => a === u && b === v), x = X + u * TILE - 19, y = Y + v * TILE - 19;
          let c = RED, a = before ? 0.1 + k * 0.14 : t < load ? 0.05 + clamp((t - BURN) / 0.6, 0, 1) * 0.14 : 0.55 * clamp(1 - (t - load) / 0.45, 0, 1);
          if (safe) { c = before ? GREEN : burn ? GOLD : 0xffffff; a = before ? 0.3 + k * 0.16 : burn ? 0.2 + (t / BURN) * 0.4 : t < load ? 0.6 * clamp(1 - (t - BURN) / 0.3, 0, 1) : 0; }
          if (a <= 0.01) continue;
          g.rectBlend(x + 1, y + 1, TILE - 2, TILE - 2, c, a);
          if (safe && t < BURN) for (const [q, w, h, l] of [[0, 0, 9, 2], [0, 0, 2, 9], [TILE - 9, 0, 9, 2], [TILE - 2, 0, 2, 9], [0, TILE - 2, 9, 2], [0, TILE - 9, 2, 9], [TILE - 9, TILE - 2, 9, 2], [TILE - 2, TILE - 9, 2, 9]]) g.rect(x + q, y + w, h, l, blink && (before ? k > 0.7 : t > BURN * 0.5) ? 0xffffff : c);
        }
        return;
      }
      if (t < 0) {
        // the clock runs out over its own head
        if (Math.hypot(px - z.x, py - z.y) > NEAR) return;
        const x = Math.round(px), y = Math.round(py) - 24;
        g.rect(x - 8, y - 8, 16, 14, INK); g.rect(x - 7, y - 7, 14, 12, 0x3a6ae0); g.rect(x - 4, y - 7, 8, 4, 0xe8f0ff); g.rect(x + 1, y - 6, 2, 2, 0x2040a0); g.rect(x - 4, y, 8, 5, 0xe8f0ff);
        g.rect(x - 13, y + 8, 26, 4, INK); g.rect(x - 12, y + 9, Math.round(24 * k), 2, k > 0.7 && blink ? 0xffffff : CYAN);
        return;
      }
      if (!m || Number.isNaN(m[0]) || t > SAVE_D - 0.1) return;
      const f = t / (SAVE_D - 0.1), n = 8;
      cube(g, m[0], m[1], 0x9ae8ff, 0x3a8ac0, 0.55 + 0.25 * Math.sin(clock * 12));
      g.arc(m[0], m[1], 14, 2, -Q, -Q + TAU * (1 - f), CYAN, 1);
      for (let i = 0; i < n; i++) { const q = ((i / n - clock * 1.4) % 1 + 1) % 1; g.rect(Math.round(m[0] + (px - m[0]) * q) - 1, Math.round(m[1] + (py - m[1]) * q) - 1, 2, 2, CYAN, 0.8 * q * f); }
      return;
    }
    case STILL: {
      const f = clamp(t / z.d, 0, 1), fade = t < 0 ? k : clamp((z.d + 0.35 - t) / 0.35, 0, 1);
      if (!top) {
        g.disc(z.x, z.y, EXIT, RED, 0.06 + f * 0.12, true);
        g.ring(z.x, z.y, EXIT, 2, f > 0.7 && blink ? 0xffffff : RED, 0.9 * fade);
        g.arc(z.x, z.y, EXIT + 6, 3, -Q, -Q + TAU * (1 - f), f > 0.7 ? RED : CYAN, 0.9 * fade);
        return;
      }
      for (let j = 0; j < 3; j++) {
        const R = WHEELS[j], n = Math.floor((TAU * R) / 11), base = turnOf(z, j);
        for (let i = 0; i < n; i++) {
          const a = base + (i * TAU) / n;
          if (gapAt(z, j, a, 3)) continue;
          const x = z.x + Math.cos(a) * R, y = z.y + Math.sin(a) * R, c = [CYAN, z.c, GOLD][j];
          g.quad(x, y, a, -5, -5.5, 10, 11, INK, fade);
          g.quad(x, y, a, -4, -4.5, 8, 9, c, fade);
          g.quad(x, y, a, -2, -2, 4, 4, mix(c, 0x000000, 0.45), fade);
        }
        // which way it turns when it does
        g.ring(z.x, z.y, R + 8, 1, [CYAN, z.c, GOLD][j], 0.14 * fade);
      }
      return;
    }
    case COUNT: {
      if (top || t > z.d) return;
      const f = clamp(t / z.d, 0, 1), R = 250 * (1 - f) + 40;
      g.ring(px * 0.5 + z.x * 0.5, py * 0.5 + z.y * 0.5, R, 2 + f * 2, f > 0.65 && blink ? 0xffffff : RED, 0.35 + f * 0.6);
      return;
    }
    case SQUEEZE: {
      const w = m ?? [BOX[0], BOX[0], BOX[1], BOX[1], 0, 0, 0, 0, 0], a = t < 0 ? k : clamp((z.d + 0.35 - t) / 0.35, 0, 1), L = Math.round(z.x - w[0]), R = Math.round(z.x + w[1]), T = Math.round(z.y - w[2]), B = Math.round(z.y + w[3]);
      if (!top) {
        digit(g, z.x, z.y, numberAt(z), 46, 7, z.c, 0.2 * a, 0x8080c0, 0.05 * a);
        return;
      }
      const X0 = Math.round(z.x) - 280, Y0 = Math.round(z.y) - 190, W = 560, H = 380;
      // outside the picture there is only static
      const dark = (x: number, y: number, q: number, h: number) => { if (q > 0 && h > 0) g.rectBlend(x, y, q, h, 0x05040c, 0.9 * a); };
      dark(X0, Y0, L - X0, H); dark(R, Y0, X0 + W - R, H); dark(L, Y0, R - L, T - Y0); dark(L, B, R - L, Y0 + H - B);
      for (let i = 0; i < 90; i++) {
        const q = rnd(i, Math.floor(clock * 14), 5), r = rnd(i, Math.floor(clock * 14), 6), x = X0 + q * W, y = Y0 + r * H;
        if (x > L - 4 && x < R && y > T && y < B) continue;
        g.rectBlend(Math.round(x), Math.round(y), 4 + ((i * 7) % 14), 1, [0xffffff, CYAN, PINK][i % 3], 0.35 * a);
      }
      const side = (x: number, y: number, q: number, h: number, i: number) => {
        const c = mix(z.c, 0xffffff, Math.max(w[5 + i], gapTo({ ...z, mem: w }, i, px, py) < 30 && blink ? 0.7 : 0));
        g.rect(x - 1, y - 1, q + 2, h + 2, INK, a);
        g.rect(x, y, q, h, c, a);
      };
      side(L - 5, T - 5, 5, B - T + 10, 0); side(R, T - 5, 5, B - T + 10, 1); side(L, T - 5, R - L, 5, 2); side(L, B, R - L, 5, 3);
      g.glowLine(L, T, L, B, 14, z.c, 0.4 * a); g.glowLine(R, T, R, B, 14, z.c, 0.4 * a); g.glowLine(L, T, R, T, 14, z.c, 0.4 * a); g.glowLine(L, B, R, B, 14, z.c, 0.4 * a);
    }
  }
}
