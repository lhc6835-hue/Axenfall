// How the heart comes up, everything but the heart itself: the line on the monitor that wakes, the roots that run out from under
// the lid and carry every beat back to it, the clamps, what is dragged under, and the lid on its way into the picture.
// Read off the boss's own scene clock (kardia.ts), drawn on the floor under it by meltdown.ts.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import type { P2 } from './blows';
import { BURST, COVERS, GRIPS, HUSH, KNOCKS, LIFTS, OPENS, REMAINS, RISES } from './kardia';
import { hooks, type Hook } from './kardiaArt';
import { CRUST, CRUSTL, bigRod, lidDisc } from './reactorsBoss';
import { line, piece, type Tone } from './ruinsBoss';

export const HOLE = 50, FLAT = 0.62;
const same: Tone = (n) => n, dusk: Tone = (n) => mix(n, 0x2a0c28, 0.2);
/** the last beat before t, and how long ago */
const since = (t: number) => { let n = -1; for (const [i, T] of KNOCKS.entries()) if (t >= T) n = i; return { n, d: n < 0 ? 99 : t - KNOCKS[n] }; };

// ---------------- the monitor ----------------
/** one beat of the line, u seconds after it: a small swell, the spike, a slow wave after it */
function trace(u: number) {
  if (u < -0.1 || u > 0.46) return 0;
  if (u < 0) return -3 * Math.sin(((u + 0.1) / 0.1) * Math.PI);
  const P = [[0, 0], [0.025, 4], [0.055, -24], [0.095, 10], [0.13, 0]];
  for (let i = 1; i < P.length; i++) if (u < P[i][0]) return lerp(P[i - 1][1], P[i][1], (u - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return u > 0.2 ? -5 * Math.sin(((u - 0.2) / 0.26) * Math.PI) : 0;
}
export function monitor(g: Gfx, t: number, x0: number, y0: number) {
  // up on the wall while it is written; the second time it runs through where the heart hangs, behind it
  const L = -Math.round(g.ox), Y = t < BURST ? -Math.round(g.oy) + 52 : y0 - 20, W = g.w;
  const plot = (from: number, to: number, f: (x: number) => number, c: number, a: (x: number) => number) => {
    let py = Y + f(from);
    for (let x = Math.ceil(from) + 1; x <= to; x++) { const y = Y + f(x), k = a(x); if (k > 0.02) { const lo = Math.round(Math.min(py, y)), hi = Math.round(Math.max(py, y)); g.rect(L + x, lo - 1, 1, hi - lo + 3, mix(c, 0x0a0614, 0.62), k); g.rect(L + x, lo, 1, hi - lo + 1, c, k); } py = y; }
  };
  if (t < LIFTS) {
    // written from the left, once across, while there is still a lid to look at; it goes from green to red as it quickens
    const v = W / 5.3, head = (t - 0.15) * v, out = clamp((LIFTS - t) / 0.35, 0, 1), c = mix(0x7affc4, 0xff5a6a, ease.inOutSine(clamp((t - 1.6) / 2.6, 0, 1)));
    if (head <= 1) return;
    const amp = (T: number) => 0.55 + KNOCKS.indexOf(T) * 0.12;
    plot(Math.max(0, head - W), Math.min(W, head), (x) => { const T = x / v + 0.15; let s = 0; for (const K of KNOCKS) s += trace(T - K) * amp(K); return s + (T > GRIPS[0] ? (hash2(x | 0, 7) - 0.5) * 9 : 0); }, c, (x) => (0.3 + 0.7 * clamp(1 - (head - x) / (W * 0.8), 0, 1)) * out);
    let s = 0; for (const K of KNOCKS) s += trace(t - K) * amp(K);
    if (head < W) { const X = L + head, y = Y + s; g.disc(X, y, 2.6, 0xffffff, out); g.glow(X, y, 30, c, 0.8 * out); }
  } else if (t > HUSH && t < OPENS + 0.62) {
    // nothing at all, right across; then the one beat that runs out to both edges
    const f = clamp((t - HUSH) / 0.3, 0, 1), c = t < OPENS ? 0x7affc4 : 0xffd0d0, mid = x0 - L, far = Math.max(mid, W - mid) + 10, u = t - OPENS, out = clamp((OPENS + 0.62 - t) / 0.25, 0, 1);
    plot(Math.max(0, mid - far * f), Math.min(W, mid + far * f), (x) => (u < 0 ? 0 : trace(u * 1.25 - Math.abs(x - mid) / 460) * 1.7), c, () => (u < 0 ? 0.75 : 1) * out);
  }
}

// ---------------- roots ----------------
interface Root { p: P2[]; from: number; w: number }
let grown: { x: number; y: number; roots: Root[] } | null = null;
/** they feel their way out from under the lid, each forking twice; the same ones on every screen */
function rootsAt(x: number, y: number) {
  if (grown && grown.x === x && grown.y === y) return grown.roots;
  const roots: Root[] = [], go = (a: number, X: number, Y: number, from: number, n: number, w: number, id: number) => {
    const p: P2[] = [[X, Y]], main = a;
    for (let i = 1; i <= n; i++) { a += (hash2(id * 17 + i, 31) - 0.5) * 1.15 + (main - a) * 0.3; X += Math.cos(a) * 11; Y += Math.sin(a) * 11 * 0.76; p.push([X, Y]); if (from + i < 15 && (i === 5 + (id % 3) || i === 10) && id < 60) go(a + (hash2(id, i) > 0.5 ? 0.85 : -0.85), X, Y, from + i, Math.floor(n * 0.5), w * 0.62, id * 3 + i + 11); }
    roots.push({ p, from, w });
  };
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + (hash2(i, 3) - 0.5) * 0.4; go(a, x + Math.cos(a) * (HOLE - 4), y + 8 + Math.sin(a) * (HOLE - 4) * FLAT, 0, 17 + Math.floor(hash2(i, 5) * 6), 5.4, i); }
  grown = { x, y, roots };
  return roots;
}
export function roots(g: Gfx, x: number, y: number, t: number) {
  const { n, d } = since(t); if (n < 0) return;
  // a length further with each beat; and when it climbs they are pulled in, for they are what it climbs with
  const back = ease.inCubic(clamp((t - RISES) / (HUSH - RISES), 0, 1)), out = (3 + n * 4 + 4 * ease.outCubic(clamp(d / 0.35, 0, 1)) - 4) * (1 - back), wave = 25 * (1 - d / 0.62), late = t > BURST ? ((t * 26) % 26) : -9;
  // three passes, so that a root is one thing from end to end: its line, its body, the light in it
  for (const pass of [0, 1, 2]) for (const r of rootsAt(x, y)) for (let i = 1; i < r.p.length; i++) {
    const at = r.from + i, f = clamp(out - at + 1, 0, 1); if (f <= 0) break;
    const a = r.p[i - 1], b: P2 = [lerp(a[0], r.p[i][0], f), lerp(a[1], r.p[i][1], f)], w = Math.max(1, r.w * (1 - i / (r.p.length + 3)));
    // the beat runs in from the tips: each one feeds it
    const lit = Math.max(clamp(1 - Math.abs(at - wave) / 3, 0, 1), late > -9 ? clamp(1 - Math.abs(26 - late - at) / 3, 0, 1) * 0.7 : 0), W = w * (1 + lit * 0.5);
    if (!pass) { g.beam(a[0], a[1] + 0.6, b[0], b[1] + 0.6, W + 2.4, 0x2a0c28); if (W > 2) g.disc(b[0], b[1] + 0.6, W / 2 + 1.2, 0x2a0c28); }
    else if (pass === 1) { const c = mix(0x7c2148, 0xff5a70, lit); g.beam(a[0], a[1], b[0], b[1], W, c); if (W > 2) g.disc(b[0], b[1], W / 2, c); }
    else { if (W > 2.6) g.beam(a[0], a[1] - W * 0.2, b[0], b[1] - W * 0.2, 1, mix(0xa83a60, 0xffd0c8, lit)); if (lit > 0.5) g.glow(b[0], b[1], 14, 0xff4a62, 0.22 * lit); }
  }
}

// ---------------- the lid ----------------
/** where a hook takes the rim, and how big it is: never the same on both sides */
export const RIM = [2.05, -0.3], BIG = [1.6, 1.2];
const lidUp = (t: number) => { const f = clamp((t - LIFTS) / 0.24, 0, 1), sag = clamp((t - LIFTS - 0.3) / 0.12, 0, 1); return ease.outBack(f) * 24 - ease.inOutSine(sag) * 9; };
const CLAMPS = 9, WHEN = [1, 2, 2, 3, 3, 4, 4, 5, 5];
export const clampAt = (i: number, x: number, y: number): P2 => [x + Math.cos((i / CLAMPS) * TAU + 0.35) * (HOLE + 4), y + 8 + Math.sin((i / CLAMPS) * TAU + 0.35) * (HOLE + 4) * FLAT];
/** which of them go with the nth beat */
export const clampsOf = (n: number) => WHEN.flatMap((w, i) => (w === n ? [(i * 4) % CLAMPS] : []));
function brace(g: Gfx, i: number, x: number, y: number, jolt: number) {
  const [X, Y] = clampAt(i, x, y), a = (i / CLAMPS) * TAU + 0.35, B = new Xf(g, X, Y - jolt * 3, Math.atan2(Math.sin(a) * FLAT, Math.cos(a)));
  B.q(-10, -5, 17, 10, line(0x8e9ac4)); B.q(-9, -4, 15, 8, 0x7a86b4); B.q(-9, -4, 15, 2, 0xb4c0e4); B.q(-6, -1, 4, 3, 0xffc040); B.q(1, -1, 3, 3, line(0x7a86b4));
}
export function sealed(g: Gfx, x: number, y: number, t: number, bang: number, clock: number, down: () => void) {
  const k = clamp(t / BURST, 0, 1), up = lidUp(t), { n, d } = since(t), grip = clamp((t - GRIPS[0]) / 0.4, 0, 1), tremble = t > GRIPS[0] ? 1.2 : 0, h = Math.max(bang * 8 * (0.4 + k), up) + Math.sin(clock * 50) * tremble * 0.6, lit = mix(0xff4a5a, 0xffc090, bang * 0.5 + grip * 0.3), R = HOLE;
  g.ellipse(x, y + 8, R + 8, (R + 8) * FLAT, 0x0a0614, 0.7); g.ellipse(x, y + 8, R + 3, (R + 3) * FLAT, line(0x8e9ac4)); g.ellipse(x, y + 8, R + 1, (R + 1) * FLAT, 0x5a6694); g.ellipse(x, y + 9, R - 2, (R - 2) * FLAT, mix(0x3a0a22, lit, clamp(0.12 + bang + grip * 0.7, 0, 1)));
  // lifted, it is the shaft that shows, not a light
  if (up > 0.5) { g.ellipse(x, y + 9, R, R * FLAT, 0x140a24); down(); }
  g.glow(x, y + 12, 90, 0xff4a5a, 0.12 + 0.6 * bang * k + grip * 0.2);
  // light in blades out of the gap, all round, as long as it stands open
  if (h > 1.4) for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.1, c = Math.cos(a), s = Math.sin(a) * FLAT, L = h * (1.6 + hash2(i, 4) * 2.4), r = R - 2; g.tri(x + c * r - s * 7, y + 8 + s * r + c * 4, x + c * r + s * 7, y + 8 + s * r - c * 4, x + c * (r + L), y + 8 + s * (r + L) - 2, lit, 0.32, true); }
  lidDisc(g, x + (bang * Math.sin(clock * 70) + (up > 1 ? Math.sin(clock * 62) * 0.8 : 0)), y + 6 - h, R, 0.2, FLAT, same, k * 0.35 + bang * 0.4);
  for (let i = 0; i < CLAMPS; i++) if (!WHEN.some((w, j) => (j * 4) % CLAMPS === i && n >= w)) brace(g, i, x, y, bang * hash2(i, 9)); else void d;
  // hooks, one after another, up over the edge and down on the top of it
  const H: Hook[] = [];
  GRIPS.forEach((T, i) => { const f = clamp((t - T) / 0.13, 0, 1); if (f <= 0) return; const a = RIM[i], c = Math.cos(a), s = Math.sin(a) * FLAT, over = ease.outCubic(f), bite = clamp((f - 0.6) / 0.4, 0, 1), r = lerp(R + 4, R * 0.66, bite), lift = (1 - bite) * 26 * over; H.push({ b: [x + c * (R - 4), y + 13 + s * (R - 4)], m: [x + c * (R + 15 * over), y + 4 - h * 0.7 + s * (R + 15 * over)], t: [x + c * r, y + 3 - h + s * r - lift], z: Math.atan2(-s + 0.5 * bite, -c), s: BIG[i], w: over }); });
  if (!H.length) return;
  // they come from under the edge: what lies on this side of it stays in front of them
  const front = Array.from({ length: 34 }, (_, i) => { const u = -51 + i * 3; return g.keep(x + u, y + 9 + (R + 1) * FLAT * Math.sqrt(Math.max(0, 1 - ((u + 1.5) / (R + 1)) ** 2)), 3, 40); });
  hooks(g, H, clock); for (const k of front) g.lay(k);
}
/** thrown: it comes at whoever is watching, until there is nothing else to see */
export function thrown(g: Gfx, x: number, y: number, t: number) {
  const f = (t - BURST) / COVERS; if (f < 0 || f > 1.35) return;
  const L = -g.ox, T = -g.oy;
  if (f >= 1) return g.rect(Math.floor(L), Math.floor(T), g.w + 1, g.h + 1, 0x0a0614, clamp((1.35 - f) / 0.12, 0, 1));
  const u = f * f, r = HOLE * (1 + u * 7.5), X = lerp(x, L + g.w / 2, f), Y = lerp(y - 20, T + g.h / 2, ease.outCubic(f)) - Math.sin(f * Math.PI) * 26;
  lidDisc(g, X, Y, r, 0.2 + f * 1.1, lerp(FLAT, 1, ease.outCubic(f)), (n) => mix(n, 0x0a0614, u * 0.8), 0, 9 * (r / HOLE));
}

// ---------------- what is dragged under ----------------
const PREY = [[2.75, 142, 0], [0.42, 156, 2], [-0.35, 128, 1], [3.6, 134, 1], [1.95, 96, 0]] as const;
export function remains(g: Gfx, x: number, y: number, t: number, clock: number) {
  PREY.forEach(([a, R, kind], i) => {
    const T = REMAINS + i * 0.36, go = clamp((t - T) / 0.2, 0, 1), pull = t - T - 0.3; if (go <= 0 || pull > 1.35) return;
    // out at a stroke; then in by three tugs, each shorter
    const q = pull < 0 ? 0 : clamp(pull / 1.3, 0, 1), tug = (Math.floor(q * 3) + ease.outCubic((q * 3) % 1)) / 3, r = lerp(R, HOLE - 16, q >= 1 ? 1 : tug), c = Math.cos(a), s = Math.sin(a) * FLAT, X = x + c * r, Y = y + 8 + s * r, near = lerp(HOLE - 6, r, ease.outCubic(go)), tip: P2 = [x + c * near, y + 6 + s * near];
    if (pull > 0) for (let j = 0; j < 4; j++) { const o = r + 9 + j * 11; if (o < R) g.ellipse(x + c * o, y + 9 + s * o, 6 - j, 2.6 - j * 0.4, 0x5a1436, 0.55 - j * 0.12); }
    const B = new Xf(g, X, Y - 3 - Math.abs(Math.sin(q * 3 * Math.PI)) * 4, a * 1.7 + tug * 2.2);
    if (r > HOLE - 12) { if (kind === 0) { piece(B, [-13, -7, -3, -11, 10, -8, 14, 2, 4, 10, -10, 7], dusk(CRUST), 1.6); piece(B, [-8, -4, 2, -7, 7, -1, 0, 4], dusk(CRUSTL), 0.8); B.q(-6, 3, 9, 1.6, 0xd8642a); } else if (kind === 1) { B.q(-15, -5.4, 30, 10.8, line(0xe0a494)); B.q(-14, -4.4, 28, 8.8, dusk(0xe0a494)); B.q(-4, -4.4, 2, 8.8, dusk(0xb87468)); B.q(6, -3.2, 8, 6.4, dusk(0xf6e6d8)); } else bigRod(g, B.x, B.y, B.ang, 7, 62, dusk, 0.1); }
    hooks(g, [{ b: [x + c * (HOLE - 14), y + 12 + s * (HOLE - 14)], m: [x + c * (near + HOLE) * 0.5 - s * 16, y + 8 + s * (near + HOLE) * 0.5 + c * 9 * (i & 1 ? 1 : -1)], t: tip, z: Math.atan2(s, c) + 0.5, s: 0.62, w: 1 }], clock, 0.4);
  });
}
