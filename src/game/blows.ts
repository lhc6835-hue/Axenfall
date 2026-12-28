// What the blows of the great ones have in common, whoever deals them: how a boss strings them together and keeps after its
// prey (on the server), and how a screen judges its own cube against them. A blow is a zone (zones.ts) with a warning; the
// body that deals it looks up in `act` what it is reaching for just now. Red can be met with the blade, violet only dashed.
import { TAU, angDiff, clamp } from '../engine/math';
import type { Enemy } from './enemies';
import { PK } from './fx';
import { reward } from './graces';
import { smite as blow } from './counts';
import { spent } from './heavens';
import type { Run } from './run';
import type { Zone } from './zones';

export type P2 = [number, number];

// ---------------- the boss's side ----------------
/** a string of blows that fall at set times. `sub` counts those already dealt; `end` is when it has spent itself */
export function string(e: Enemy, q: number, at: number[], end: number, deal: (i: number) => void) {
  while (e.sub < at.length && e.t >= at[e.sub]) deal(e.sub++);
  if (e.t > end) spent(e, q);
}
/** it keeps after its prey between blows, as far as `keep` */
export function stalk(e: Enemy, run: Run, dt: number, v: number, keep: number) {
  const p = run.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  if (d <= keep) return;
  const u = v * (d > 150 ? 2 : 1) * dt;
  e.x += ((p.x - e.x) / d) * u; e.y += ((p.y - e.y) / d) * u;
}
/** right under where its prey is going */
export function hunt(e: Enemy, run: Run, dt: number, v: number, T: number) {
  const p = run.player, dx = p.x + p.vx * T - e.x, dy = p.y + p.vy * T - e.y, d = Math.hypot(dx, dy), u = Math.min(d, v * dt);
  if (d > 1) { e.x += (dx / d) * u; e.y += (dy / d) * u; }
}
/** where its prey will be in a moment, no further than L from it */
export function ahead(e: Enemy, run: Run, T: number, L: number) {
  const p = run.player, x = p.x + p.vx * T, y = p.y + p.vy * T, a = Math.atan2(y - e.y, x - e.x), d = clamp(Math.hypot(x - e.x, y - e.y), 26, L);
  return { a, d, x: Math.round(e.x + Math.cos(a) * d), y: Math.round(e.y + Math.sin(a) * d) };
}
/** it only walks when no blow is on its way: from `free` after one was announced until the next */
export const idle = (e: Enemy, at: number[], free: number) => e.sub > 0 && e.sub < at.length && e.t > at[e.sub - 1] + free;
/** a step in, to `keep` from where its prey will be, no further than `max`: where it will stand, and which way it will face.
 *  It is made while the blow is still being announced (`glide`, every frame) */
const STEP = 0.34;
export function close(e: Enemy, run: Run, T: number, keep: number, max: number) {
  const p = run.player, X = p.x + p.vx * T, Y = p.y + p.vy * T, a = Math.atan2(Y - e.y, X - e.x), u = clamp(Math.hypot(X - e.x, Y - e.y) - keep, -16, max);
  e.tx = Math.round(e.x + Math.cos(a) * u); e.ty = Math.round(e.y + Math.sin(a) * u); e.guardCd = STEP;
  return { x: e.tx, y: e.ty, a: Math.atan2(Y - e.ty, X - e.tx) };
}
export function glide(e: Enemy, dt: number) {
  if (e.guardCd <= 0) return;
  const f = Math.min(1, (dt / e.guardCd) * 1.7);
  e.x += (e.tx - e.x) * f; e.y += (e.ty - e.y) * f;
  if ((e.guardCd -= dt) <= 0) { e.x = e.tx; e.y = e.ty; }
}
/** a run to tx, ty: it sets off at T0 and takes D. T: the time now, on the same clock */
export function go(e: Enemy, T: number, T0: number, D: number, dt: number) {
  if (T < T0 || T > T0 + D + dt) return;
  const f = clamp(dt / Math.max(dt, T0 + D - T + dt), 0, 1);
  e.x += (e.tx - e.x) * f; e.y += (e.ty - e.y) * f;
}
export const flip = (i: number) => (i & 1 ? -1 : 1);

// ---------------- what a body is reaching for ----------------
/** noted down when the ground is drawn, before the bodies are */
export const act: { t: number; z: Zone | null; px: number; py: number } = { t: -9, z: null, px: 0, py: 0 };
/** whose turn it is: the newest one, unless the arm is still busy with the one before */
export function noted(z: Zone, clock: number, px: number, py: number, busy = 0.1) {
  if (act.t !== clock || !act.z || act.z.t > act.z.w + busy) act.z = z;
  act.t = clock; act.px = px; act.py = py;
}
export const doing = (e: Enemy, time: number) => (act.z && Math.abs(time - act.t) < 0.05 && (e.state === 'strike' || e.state === 'recover') && act.z.t < act.z.w + act.z.d ? act.z : null);

// ---------------- the screen's side ----------------
/** everything a step needs, for one zone and one moment */
export function judge(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt;
  const J = {
    p, fx, t, was, can: !p.dead && !run.over, on: was < 0 && t >= 0, first: !z.mem,
    pass: (T: number) => was < T && t >= T,
    /** only a dash gets through this */
    smite: (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; },
    /** this can be met with the blade: turning it hurts the one it came from */
    strike(dmg: number, a: number, worth = 1.7) {
      const best = run.perfects, how = run.hazard(dmg, a);
      if (how === 'parry') { run.shake(3, true); reward(run, run.perfects > best ? worth * 1.6 : worth); }
      return how;
    },
    toward: (x: number, y: number) => Math.atan2(y - p.y, x - p.x),
    /** the cube, seen along a from x, y: how far along, how far beside */
    seen(x: number, y: number, a: number): P2 { const c = Math.cos(a), s = Math.sin(a), dx = p.x - x, dy = p.y - y; return [dx * c + dy * s, dy * c - dx * s]; },
    lane(x: number, y: number, a: number, u0: number, u1: number, w: number) { const [u, v] = J.seen(x, y, a); return u > u0 && u < u1 && Math.abs(v) < w + 3; },
    round: (x: number, y: number, r: number) => Math.hypot(p.x - x, (p.y - y) * 1.1) < r + 3,
    fan(x: number, y: number, a: number, r: number, half: number) { const d = Math.hypot(p.x - x, p.y - y); return d < r + 4 && (d < 18 || Math.abs(angDiff(a, Math.atan2(p.y - y, p.x - x))) < half + 5 / Math.max(20, d)); },
    /** has a turning blade gone over the cube in this step, from angle b to a? */
    crossed(x: number, y: number, a: number, b: number, r0: number, r1: number) { const d = Math.hypot(p.x - x, p.y - y), g = Math.sign(a - b), o = angDiff(b, Math.atan2(p.y - y, p.x - x)) * g, w = 5 / Math.max(20, d); return a !== b && d > r0 - 3 && d < r1 + 3 && o > -w && o < Math.abs(a - b) + w; },
    burst(x: number, y: number, c: number, n = 8) {
      for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Chunk, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
      fx.light(x, y, 44, c, 0.8, 0.2);
    },
    /** the ground thrown up where something heavy came down */
    clods(x: number, y: number, n: number, f = 1, cs: [number, number] = [0x8a6a44, 0x5a9a3c], a = -1) {
      fx.dust(x, y + 3, n);
      for (let i = 0; i < n; i++) { const b = a < 0 ? Math.random() * TAU : a + (Math.random() - 0.5) * 1.1, v = (30 + Math.random() * 80) * f; fx.spawn(PK.Chunk, x + Math.cos(b) * 8, y + Math.sin(b) * 6, Math.cos(b) * v, Math.sin(b) * v - 50 * f, 0.45 + Math.random() * 0.3, cs[i & 1], { s: 2 + (i % 3) }); }
    },
  };
  return J;
}
/** the angle a turning blade has reached: slow to start, then all at once. from a0, n round, in d */
export const turned = (a0: number, n: number, t: number, d: number) => { const f = clamp(t / d, 0, 1); return a0 + n * (f * f * (1.6 - 0.6 * f)); };
