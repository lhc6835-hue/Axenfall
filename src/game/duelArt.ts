// The white swordsman, and the arms that go about his duelling ground without a hand to hold them. He is a cube like the
// player's, only larger and of one colour, with nothing on him but a sword and a pair of wings: every feather is a flat
// shape of its own, laid over the next in three rows.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { drawCube } from './art';
import { paint, solid, type Body, type Look } from './boss';
import { LEAD, view } from './blades';
import type { SkinDef } from './data';
import { APART, ARMS, BEATS, BREAKS, CUT, CUT_R, DOWN, DRAWS, FEINT, GONE, LAND, LAND_T, LUNGE_T, PAST, SHEATHED, TOUCH, UNFOLD, WARD, armWind, windOf } from './duel';
import type { Enemy } from './enemies';
import { DEEP, GILT, INK, PALE } from './heavensArt';
import { BIRTH, FALL, SHIFT } from './origin';

const SKIN = { id: '', name: '', rarity: 'common', price: 0, kind: 'flat', a: 0xf2f6ff, b: 0x9db4f0, desc: '' } as SkinDef;
const LINE = 0x4a5aa4, SHADE = 0xb4c6fa, WHITE = 0xffffff;
const Q = Math.PI / 2;

/** what this screen's staging tells the drawing: which side he goes past on, when he was last hit on the blade */
export const stage = { from: 1, clash: -9, near: 0 };

// ---------------- wings ----------------
/** one feather: root, direction, length, width */
export function quill(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k: number) {
  const u = Math.cos(a), v = Math.sin(a), bend = L * 0.09 * (u >= 0 ? 1 : -1), P = (f: number, o: number): [number, number] => { const b = bend * f * f; return [x + u * L * f - v * (o + b), y + v * L * f + u * (o + b)]; };
  const e = 1 / L;
  g.poly([...P(-e, 0), ...P(0.3, -w * 0.72 - 0.9), ...P(0.74, -w - 0.9), ...P(0.93, -w * 0.66 - 0.6), ...P(1 + e * 1.4, 0), ...P(0.93, w * 0.66 + 0.6), ...P(0.74, w + 0.9), ...P(0.3, w * 0.72 + 0.9)], LINE, k);
  g.poly([...P(0, 0), ...P(0.3, -w * 0.72), ...P(0.74, -w), ...P(0.93, -w * 0.62), ...P(1, 0)], c, k);
  g.poly([...P(0, 0), ...P(1, 0), ...P(0.93, w * 0.62), ...P(0.74, w), ...P(0.3, w * 0.72)], mix(c, SHADE, 0.55), k);
}
/** both wings. open: 0 folded like a cloak, 1 spread; lift: -1 hanging, 1 raised; gone: how many of the feathers have left */
export function wings(g: Gfx, x: number, y: number, size: number, open: number, lift: number, beat: number, k = 1, gone = 0, tint = WHITE) {
  if (k <= 0 || size <= 0) return;
  const n = 9;
  // before somebody just as white, they fall into shade
  if (stage.near > 0.01) tint = mix(tint, 0x44569e, stage.near);
  const own = 0.35 + stage.near * 0.65;
  for (const s of [-1, 1]) {
    const sx = x + s * 5 * size, sy = y - 3 * size;
    // shoulder, elbow, wrist
    const arm = lerp(1.9, -0.5 - lift * 0.5, open) + beat * 0.2, up = lerp(-1.1, -0.95 - lift * 0.35, open) + beat * 0.26;
    const eL = lerp(9, 26, open) * size, wL = lerp(13, 28, open) * size;
    const ex = sx + Math.cos(arm) * eL * s, ey = sy + Math.sin(arm) * eL * (open < 0.3 ? -0.6 : 1), wx = ex + Math.cos(up) * wL * s, wy = ey + Math.sin(up) * wL;
    const at = (f: number): [number, number] => (f < 0.5 ? [lerp(wx, ex, f * 2), lerp(wy, ey, f * 2)] : [lerp(ex, sx, f * 2 - 1), lerp(ey, sy, f * 2 - 1)]);
    const go = (a: number) => (s > 0 ? a : Math.PI - a);
    const left = (i: number, row: number) => gone <= 0 || ((i * 0.381 + row * 0.27 + (s > 0 ? 0.13 : 0)) % 1) > gone;
    const put = (i: number, row: number, px: number, py: number, a: number, L: number, w: number, c: number) => { if (left(i, row)) quill(g, px, py, go(a), L * size, w * size, mix(c, tint, own), k); };
    // the long ones fan out from the wrist
    for (let i = n - 1; i >= 0; i--) {
      const f = i / (n - 1), a = lerp(lerp(1.28, 1.62, f), -0.98 - lift * 0.42 + f * (2.1 + lift * 0.28), open) + beat * (0.34 - f * 0.2), [px, py] = at(f * 0.3);
      put(i, 0, px, py, a, lerp(lerp(50, 40, f), lerp(70, 50, f) * (1 - Math.abs(f - 0.3) * 0.12), open), 4.4, mix(0xdce6ff, WHITE, 1 - f));
    }
    // those along the arm hang from it
    for (let i = 5; i >= 0; i--) {
      const f = i / 5, a = lerp(1.6, lerp(1.02, 1.62, f) - lift * 0.2, open) + beat * 0.14, [px, py] = at(0.3 + f * 0.66);
      put(i, 1, px, py, a, lerp(34, lerp(46, 26, f), open), 4.6, 0xeaf0ff);
    }
    for (let i = 6; i >= 0; i--) {
      const f = i / 6, a = lerp(1.5, lerp(-0.5 - lift * 0.4, 1.5, Math.min(1, f * 1.35)), open) + beat * 0.2, [px, py] = at(f * 0.92);
      put(i, 2, px, py, a, lerp(20, lerp(30, 17, f), open), 3.6, WHITE);
    }
    // the bone in front, thick at the wrist
    const kk = k * clamp(1.6 - gone * 1.6, 0, 1);
    if (kk > 0) for (const [w, c] of [[4.4, LINE], [2.6, WHITE]] as const) { g.beam(sx, sy, ex, ey, w * size, c, kk); g.beam(ex, ey, wx, wy, (w + 0.6) * size, c, kk); g.disc(wx, wy, (w * 0.62 + 0.4) * size, c, kk); g.disc(ex, ey, w * 0.55 * size, c, kk); }
  }
}

/** a long straight sword, held at (x, y) and pointing along a; cut: how much of the blade is left */
export function longsword(g: Gfx, x: number, y: number, a: number, s = 1, light = 0, left = 1, k = 1) {
  const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number): [number, number] => [x + (u * f - v * o) * s, y + (v * f + u * o) * s], L = 50 * left, tip = left < 1 ? 0 : 7;
  g.glowLine(...P(6, 0), ...P(L, 0), (8 + light * 6) * s, 0x86a4ff, (0.26 + light * 0.4) * (1 - stage.near * 0.7));
  g.poly([...P(3, -3.4), ...P(L - tip, -2.9), ...P(L + 2, 0), ...P(L - tip, 2.9), ...P(3, 3.4)], LINE, k);
  g.poly([...P(4, -2.1), ...P(L - tip, -1.8), ...P(L, 0), ...P(4, 0)], WHITE, k);
  g.poly([...P(4, 0), ...P(L, 0), ...P(L - tip, 1.8), ...P(4, 2.1)], mix(0xa8bcf8, WHITE, light), k);
  g.quad(x, y, a, -8 * s, -1.9 * s, 12 * s, 3.8 * s, LINE, k);
  g.quad(x, y, a, -7 * s, -0.9 * s, 10 * s, 1.8 * s, 0xc8d6ff, k);
  g.quad(x, y, a, 2 * s, -8 * s, 4 * s, 16 * s, LINE, k);
  g.quad(x, y, a, 3 * s, -7 * s, 2 * s, 14 * s, WHITE, k);
}

// ---------------- how he holds himself ----------------
interface Hold { a: number; open: number; lift: number; dx: number; dy: number; tilt: number; light: number; left: number; far: number; crouch: number; body: number; gone: number; sword: number }
const swing = (T: number, side: number) => { const f = ease.outCubic(clamp(T / 0.13, 0, 1)); return side * lerp(-1.75, 1.45, f); };
function holdOf(e: Enemy, time: number): Hold {
  const f = Number.isFinite(e.face) ? e.face : Q, right = Math.cos(f) >= 0 ? 1 : -1, t = e.t, breath = Math.sin(time * 2.1);
  const big = e.type === 'seraph', h: Hold = { a: Q + right * 0.62 + breath * 0.03, open: big ? 0.72 + breath * 0.04 : 0, lift: 0, dx: 0, dy: 0, tilt: 0, light: 0, left: 1, far: 8.5, crouch: 0, body: 1, gone: 0, sword: 1 };
  const sc = e.scene();
  if (sc === LAND || sc === BIRTH) {
    const [t0, t1] = sc === LAND ? [0, LAND_T - 0.5] : DOWN, d = ease.outCubic(clamp((t - t0) / (t1 - t0), 0, 1));
    h.dy = -(1 - d) * 210;
    h.a = Q + right * 0.2;
    h.body = clamp((t - t0) / 0.3, 0, 1);
    h.open = 0;
    if (sc === LAND) { h.a = Q + right * lerp(0.2, 0.62, clamp((t - t1) / 0.4, 0, 1)); return h; }
    const u = ease.outBack(clamp((t - UNFOLD) / 0.5, 0, 1));
    h.open = u;
    h.lift = u * 0.7 - 0.3 * clamp((t - UNFOLD - 0.6) / 1, 0, 1);
    if (t > DRAWS) { const q = ease.inOutCubic(clamp((t - DRAWS) / 0.6, 0, 1)); h.a = lerp(Q + right * 0.2, f - right * 2.2, q); h.light = q; h.lift = 0.4 + q * 0.5; }
    if (t > CUT) { h.a = f + swing(t - CUT, right); h.light = clamp(1 - (t - CUT) / 0.8, 0.1, 1); h.lift = 0.9 - clamp((t - CUT) / 1.4, 0, 1) * 0.8; }
    return h;
  }
  if (sc === SHIFT) {
    const u = Math.sin(clamp(t / 2.4, 0, 1) * Math.PI);
    h.dy = -26 * u;
    h.lift = 0.9 * u;
    h.open = 0.72 + 0.35 * u;
    h.a = lerp(h.a, -Q, ease.inOutCubic(clamp(t / 0.7, 0, 1)));
    h.light = u;
    if (t > 1.9) h.a = -Q + swing(t - 1.9, right) * 0.8 + right * 1.2;
    return h;
  }
  if (sc === FALL) {
    const F = stage.from, to = F > 0 ? 0 : Math.PI, q = ease.inOutCubic(clamp((t - 0.2) / APART, 0, 1));
    // drawn back at his side, then past, then still
    h.a = lerp(Q + right * 0.62, to + Math.PI + F * 0.5, q);
    h.open = 0.72 - q * 0.42;
    h.lift = -0.6 * q;
    if (t > TOUCH) h.light = 1;
    if (t > PAST) {
      h.dx = F * 93 * ease.outExpo(clamp((t - PAST) / 0.2, 0, 1));
      h.a = to + F * 0.35;
      h.open = lerp(0.3, 0.95, ease.outCubic(clamp((t - PAST) / 0.3, 0, 1))) * (1 - 0.25 * clamp((t - SHEATHED) / 1, 0, 1));
      h.lift = 0.5 - 0.9 * clamp((t - PAST - 0.4) / 1.6, 0, 1);
      h.light = clamp(1 - (t - PAST) / 0.5, 0, 1);
    }
    if (t > SHEATHED) h.tilt = 0.24 * ease.inOutSine(clamp((t - SHEATHED) / 0.7, 0, 1)) * stage.from;
    if (t > BREAKS) { h.left = 0.42; h.gone = clamp((t - BREAKS) / 1.3, 0, 1); h.a = lerp(h.a, Q, ease.outCubic(clamp((t - BREAKS) / 0.8, 0, 1))); h.body = clamp(1 - (t - BREAKS - 0.9) / (GONE - BREAKS - 0.9), 0, 1); }
    return h;
  }
  const since = time - view.at;
  if (e.state === 'windup') {
    const k = windOf(e);
    h.light = k * 0.7;
    h.a = lerp(h.a, [f - view.side * -1.75, f - Math.PI + 0.3, f, -Q, f, -Q, f - 1.8, -Q][e.pattern] ?? h.a, ease.outCubic(k));
    h.open += k * 0.16;
    h.lift = [0.3, -0.4, 0.2, 0.9, 0.2, 1, 0.5, 1][e.pattern] * k;
  } else if (e.state === 'strike') {
    h.open += 0.12;
    if (e.pattern === 1) {
      // the sword stands out on the side it will cut
      h.a = e.atk + Q * e.ty * 0.92;
      h.lift = -0.5;
      h.open = big ? 0.42 : 0;
      h.tilt = 0.2 * right;
      h.light = 0.7;
      h.far = 10;
      h.crouch = 1;
      // gathered back on himself until he goes
      if (Math.hypot(e.x - e.homeX, e.y - e.homeY) < 1) { h.dx = -Math.cos(e.atk) * 6; h.dy = -Math.sin(e.atk) * 6; }
    } else if (e.pattern === 2 && time - view.lock < 0.1) { h.a = f - 0.62 * right + Math.sin(time * 60) * 0.03; h.light = 1; h.far = 11.5; h.lift = 0.6; h.tilt = 0.12 * right; }
    else if (e.pattern === 5) { h.a = Q; h.lift = 0.25; h.open = big ? 1 : 0; h.light = 0.8; }
    else if (e.pattern === 6) { h.a = (time - view.faceAt < 0.1 ? view.face : f) - 1.9; h.light = 0.8; h.lift = 0.5; }
    else if (e.pattern === 7) { h.a = -Q; h.light = 0.9; h.lift = 0.9; }
    else if (e.pattern === 3) { h.a = -Q - 0.5 * right; h.light = 0.7; h.lift = 0.7; }
    else {
      // the blade goes back as the blow draws near, further for a heavy one, and the body with it
      const left = view.next - time, q = left > 0 && left < LEAD ? ease.inOutSine(1 - left / LEAD) : 0, big = view.heavy ? 1.6 : 1;
      h.a = f + view.side * (1.15 + q * (view.heavy ? 1.6 : 0.75));
      h.crouch = q * 0.7;
      h.dx = -Math.cos(f) * 3 * q * big;
      h.dy = -Math.sin(f) * 3 * q * big - (view.heavy ? 6 * q : 0);
      h.tilt = view.side * 0.24 * q * big;
      h.light = 0.3 + q * 0.5;
      h.lift = 0.25 + q * 0.35;
    }
  } else if (e.state === 'recover') {
    // spent: the point rests on the ground and the wings hang
    const u = ease.outCubic(clamp(t / 0.4, 0, 1)) * clamp((e.sub - t) / 0.35, 0, 1);
    h.a = lerp(h.a, Q + right * 0.12, u);
    h.open = big ? lerp(0.72, 0.5, u) : 0;
    h.lift = -0.95 * u;
    h.tilt = 0.13 * u * right;
    h.dy = u * 1.5;
  }
  if (since >= 0 && since < SWING && e.pattern !== 1) {
    // body and blade go in together, and turn over whole behind a heavy blow
    const go = Math.sin(clamp(since / 0.28, 0, 1) * Math.PI) * (view.gold ? 12 : 8);
    h.dx = Math.cos(view.a) * go;
    h.dy = Math.sin(view.a) * go;
    h.tilt = view.gold ? 0 : view.side * 0.42 * Math.sin(clamp(since / 0.34, 0, 1) * Math.PI);
    h.light = 1 - clamp((since - 0.2) / 0.2, 0, 1) * 0.5;
    h.crouch = 0;
  } else if (time - stage.clash < 0.2) { h.a = f + 0.5 * right; h.dx = -Math.cos(f) * 2; h.dy = -Math.sin(f) * 2; }
  return h;
}

// ---------------- how he moves ----------------
/** a swing from start to rest, in seconds */
const SWING = 0.34;
/**
 * He moves as the player's own cube does: leaning into a run, squashed by a stop and stretched by a dash, leaving
 * after-images behind; his blade is never put somewhere, it always travels there. Kept per screen, from picture to picture.
 */
interface Feel {
  clock: number; x: number; y: number; vx: number; vy: number;
  dx: number; dy: number; tilt: number; crouch: number;
  /** the sprung squash along dir */
  sq: number; sqv: number; dir: number;
  a: number; far: number; light: number; open: number; lift: number; beat: number; flap: number; walk: number;
  /** the swing under way: when it began and from which angle */
  swing: number; from: number;
  ghosts: { x: number; y: number; a: number; t: number }[];
  trail: { x: number; y: number; a: number; t: number }[];
}
const feels = new WeakMap<Enemy, Feel>();
function feel(e: Enemy, h: Hold, x: number, y: number, time: number): Feel {
  let m = feels.get(e);
  if (!m || time < m.clock || time - m.clock > 0.4) {
    m = { clock: time, x, y, vx: 0, vy: 0, dx: h.dx, dy: h.dy, tilt: h.tilt, crouch: h.crouch, sq: 0, sqv: 0, dir: Q, a: h.a, far: h.far, light: h.light, open: h.open, lift: h.lift, beat: 0, flap: 2.3, walk: 0, swing: -9, from: 0, ghosts: [], trail: [] };
    feels.set(e, m);
    return m;
  }
  const dt = Math.min(0.05, time - m.clock), M = m;
  m.clock = time;
  if (dt <= 0) return m;
  const to = (k: 'dx' | 'dy' | 'tilt' | 'crouch' | 'far' | 'light' | 'open' | 'lift' | 'flap', v: number, rate: number) => { M[k] += (v - M[k]) * (1 - Math.exp(-dt * rate)); };
  // the body: a short way behind where he is, less so the faster he goes
  const X = m.x, Y = m.y, far = Math.hypot(x - X, y - Y), g = 1 - Math.exp(-dt * (20 + far * 3));
  m.x += (x - X) * g;
  m.y += (y - Y) * g;
  const vx = (m.x - X) / dt, vy = (m.y - Y) / dt, jolt = Math.hypot(vx - m.vx, vy - m.vy), v = Math.hypot(vx, vy);
  if (jolt > 60) { m.dir = Math.atan2(vy - m.vy, vx - m.vx); m.sqv += Math.min(3.2, jolt * 0.006); }
  m.vx += (vx - m.vx) * Math.min(1, dt * 24);
  m.vy += (vy - m.vy) * Math.min(1, dt * 24);
  m.walk += Math.min(v, 130) * dt * 0.12;
  m.sqv += (-m.sq * 420 - m.sqv * 24) * dt;
  m.sq = clamp(m.sq + m.sqv * dt, -0.34, 0.34);
  const swinging = view.at >= 0 && time - view.at < SWING && e.pattern !== 1, sc = e.scene();
  to('dx', h.dx, sc ? 90 : swinging ? 45 : 16);
  to('dy', h.dy, sc ? 90 : swinging ? 45 : 16);
  to('tilt', h.tilt + clamp(m.vx / 240, -1, 1) * 0.3, swinging ? 30 : 12);
  to('crouch', h.crouch, 14);
  to('far', h.far, 16);
  to('light', h.light, 14);
  to('open', h.open, sc ? 26 : 9);
  to('lift', h.lift - clamp(m.vy / 300, -0.4, 0.4), sc ? 20 : 8);
  // the wings beat faster the harder they are used, without ever missing a beat
  const air = e.z > 4 || (sc && h.dy < -6);
  to('flap', air ? 8 : 2.3 + Math.min(4.5, v / 60), 6);
  m.beat += m.flap * dt;
  // the blade
  if (swinging) {
    const T = time - view.at, S = view.side, end = view.a + S * 1.4;
    if (m.swing !== view.at) {
      m.swing = view.at;
      // it comes round the way it was drawn back, never the short way
      let from = m.a;
      while ((end - from) * S < 1.2) from -= S * TAU;
      while ((end - from) * S > 1.2 + TAU) from += S * TAU;
      m.from = from;
    }
    m.a = T < 0.13 ? lerp(m.from, end, ease.outCubic(T / 0.13)) : end + S * 0.3 * ease.outCubic((T - 0.13) / (SWING - 0.13));
  } else m.a += angDiff(m.a, h.a) * (1 - Math.exp(-dt * (sc === FALL && e.t > PAST - 0.1 && e.t < PAST + 0.4 ? 60 : 13)));
  for (const q of m.ghosts) q.t += dt;
  for (const q of m.trail) q.t += dt;
  m.ghosts = m.ghosts.filter((q) => q.t < 0.2);
  m.trail = m.trail.filter((q) => q.t < 0.13);
  if (v > 190) m.ghosts.push({ x: X, y: Y, a: m.tilt, t: 0 });
  return m;
}

/** kept shut, they hang down his back like a cloak: long feathers side by side, shorter ones over them */
function folded(g: Gfx, x: number, y: number, s: number, flare: number, k: number, time: number) {
  for (const q of [-1, 1]) {
    const tx = x + q * (s * 0.5 + 1), ty = y - s * 0.34, sway = Math.sin(time * 1.9 + q) * 0.03, wide = 0.62 + flare * 0.7;
    const z = (s / 25) * 1.22, put = (n: number, L: number, Lw: number, w: number, dy: number, c: (i: number) => number) => {
      for (let i = 0; i < n; i++) { const f = i / (n - 1); quill(g, tx - q * f * s * 0.42, ty + dy + f * 3 * z, Q - q * (wide * (1 - f) + 0.02) + sway, (L - f * Lw) * z, w * z, c(i), k); }
    };
    put(5, 40, 8, 4.6, 0, (i) => (i & 1 ? 0xaebff0 : 0xd6e0ff));
    put(4, 25, 5, 4.4, 0, (i) => (i & 1 ? 0xdbe4ff : WHITE));
    put(3, 14, 2, 4, 0, () => WHITE);
  }
}

/** his cube is the player's, one pixel more */
const SIZE = 12;
export const swordsman: Body = (g, e, { x, y, r, time }, look) => {
  const h = holdOf(e, time), m = feel(e, h, x, y, time), f = Number.isFinite(e.face) ? e.face : Q, big = e.type === 'seraph', X = m.x + m.dx, Y = m.y + m.dy, u = clamp(r / e.spec.r, 0, 1);
  if (h.body <= 0) return;
  // light around him, never under the marks
  g.glow(X, Y, big ? 70 : 44, 0xcfe0ff, (0.26 + m.light * 0.16) * h.body * (1 - stage.near));
  for (const q of m.ghosts) g.quad(q.x, q.y - 1, q.a, -6, -6, 12, 12, 0xcfe0ff, (1 - q.t / 0.2) * 0.5, 1, true);
  const beat = e.scene() === LAND ? 0 : Math.sin(m.beat) * (0.12 + clamp((m.flap - 2.3) / 5.7, 0, 1) * 0.42), shown = h.body < 1 && !h.gone ? h.body : 1;
  // the wings trail a little behind the body
  const wx = X - clamp(m.vx * 0.012, -4, 4), wy = Y - clamp(m.vy * 0.012, -4, 4), tint = look.stun ? 0x9aa6d0 : WHITE;
  if (big && m.open > 0.06) wings(g, wx, wy, 0.74 * u, m.open, m.lift, beat, shown, h.gone, tint);
  else if (u > 0) folded(g, wx, wy, SIZE, m.open * 2 + Math.max(0, m.lift) * 0.4 + clamp(Math.hypot(m.vx, m.vy) / 500, 0, 0.5), shown, time);
  const ca = Math.cos(m.a), sa = Math.sin(m.a), hx = X + ca * m.far, hy = Y + sa * m.far, back = sa < -0.35, L = 50 * SWORD;
  if (m.swing > 0 && time - m.swing < 0.2 && m.trail[m.trail.length - 1]?.a !== m.a) m.trail.push({ x: hx, y: hy, a: m.a, t: 0 });
  const blade = () => {
    // what the edge has just been through
    for (let i = 1; i < m.trail.length; i++) {
      const p = m.trail[i - 1], q = m.trail[i], n = Math.max(1, Math.ceil(Math.abs(q.a - p.a) / 0.22));
      for (let j = 0; j < n; j++) {
        const a0 = lerp(p.a, q.a, j / n), a1 = lerp(p.a, q.a, (j + 1) / n), k = 1 - q.t / 0.13, i0 = L * (1 - 0.62 * k), P = (a: number, d: number): [number, number] => [q.x + Math.cos(a) * d, q.y + Math.sin(a) * d];
        g.poly([...P(a0, i0), ...P(a0, L + 1), ...P(a1, L + 1), ...P(a1, i0)], j + i & 1 ? 0xe4edff : WHITE, k * 0.75, true);
      }
    }
    longsword(g, hx, hy, m.a, SWORD, m.light, h.left, h.body);
  };
  if (back) blade();
  // the same squash and stretch as the player's cube
  const run = Math.hypot(m.vx, m.vy), pull = clamp((run - 120) / 1400, 0, 0.3), dir = pull > 0.02 ? Math.atan2(m.vy, m.vx) : m.dir, q = clamp(m.sq + m.crouch * 0.12 - pull, -0.36, 0.36), cd = Math.abs(Math.cos(dir)), sd = Math.abs(Math.sin(dir));
  const step = run > 10 && run < 200 ? Math.abs(Math.sin(m.walk)) * 0.08 : 0, br = Math.sin(time * (e.state === 'recover' ? 5 : 2.4)) * (e.state === 'recover' ? 0.045 : 0.02), sx = clamp(1 - q * cd + q * 0.6 * sd - br * 0.6 + step * 0.5, 0.6, 1.45), sy = clamp(1 - q * sd + q * 0.6 * cd + br - step, 0.6, 1.45);
  const T = time - view.at, turn = view.gold && T >= 0 && T < 0.44 && e.pattern !== 1 ? view.side * TAU * ease.outCubic(T / 0.44) : 0;
  if (h.body > 0.5) drawCube(g, SKIN, X, Y - 1, SIZE * (h.gone ? 0.6 + 0.4 * h.body : 1), m.tilt + turn, time, sx, sy, look.flash || h.body < 1 ? 1 : 0);
  else g.glow(X, Y, 18, WHITE, h.body * 1.4);
  if (!back) blade();
  // the hand on it: one of the same white squares
  g.rect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4, LINE, h.body);
  g.rect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2, WHITE, h.body);
};
/** how long his sword is beside the drawing of it */
const SWORD = 0.66;

// ---------------- the lesser foes ----------------
export function drawArms(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, X = Math.round(x), Y = Math.round(y), live = e.state === 'strike', spent = e.state === 'recover', c0 = ARMS[e.type as keyof typeof ARMS];
  const a = e.state === 'chase' || spent ? e.face : e.atk;
  const body = (R: number, rot: number, at: (u: number, v: number) => number, light = 0, lc = 0xffffff) =>
    solid(g, X, Y, R * f + 2, rot, look, (u, v) => {
      const c = at(u / f, v / f);
      return c < 0 ? false : c === INK ? paint(look.outline) : paint(wink ? mix(c, 0xffffff, 0.45) : c, light + k * 0.25, lc);
    });
  const inked = (at: (u: number, v: number) => number) => (u: number, v: number) => { const c = at(u, v); return c >= 0 ? c : at(u - 1.3, v) >= 0 || at(u + 1.3, v) >= 0 || at(u, v - 1.3) >= 0 || at(u, v + 1.3) >= 0 ? INK : -1; };
  g.glow(x, y, 22 + k * 8, c0, 0.28 + k * 0.5);
  switch (e.type) {
    case 'foil': {
      // a thin blade in a gilt cup, a square of blue glass on its pommel
      const t = e.t, reach = live ? (t < 0.1 ? 3 : t < FEINT ? -3 : 5) : -k * 4, ca = Math.cos(a) * reach, sa = Math.sin(a) * reach;
      if (live && t > FEINT && t < FEINT + LUNGE_T) for (let i = 1; i < 4; i++) g.quad(x - Math.cos(a) * i * 9, y - Math.sin(a) * i * 9, a, -8, -1, 24, 2, i & 1 ? c0 : 0xffffff, 0.5 - i * 0.12, 1, true);
      body(24, a + (spent ? Math.sin(time * 5) * 0.16 : 0), inked((u0, v) => {
        const u = u0 - (ca * Math.cos(a) + sa * Math.sin(a)) * 0.5, av = Math.abs(v);
        if (u > -1 && u < 21 && av < 1.5 * (1 - u / 24) + 0.35) return v < 0 ? 0xffffff : 0x9cc4f4;
        const cup = Math.hypot(u + 5.5, v);
        if (u > -5.5 && cup < 6.8 && u < 0.6) return cup > 5.3 ? PALE : v < 0 ? GILT : 0xdc9a34;
        if (u > -12 && u <= -5.5 && av < 1.8) return ((u * 0.5) | 0) & 1 ? 0xeef4ff : 0x8a9cd8;
        const d = Math.abs(u + 13.6) + av;
        return d < 3.6 ? (d < 1.4 ? 0xffffff : u < -13.6 ? 0x4aa8f0 : 0x9ce4ff) : -1;
      }), 0.05, c0);
      break;
    }
    case 'sabre': {
      // a curved blade, broad toward its end, with a rose sash at the hilt; it turns with every cut
      const i = Math.min(2, e.sub), T = live ? BEATS[i] : 0, sd = i & 1 ? -1 : 1, since = live && i > 0 ? e.t - BEATS[Math.max(0, e.t >= BEATS[2] ? 2 : i - 1)] : 9;
      const w = live ? (since < 0.14 ? -sd * (1.5 - (since / 0.14) * 2.6) : sd * -1.5) : k > 0 ? -1.5 * ease.outCubic(k) : -0.5 + Math.sin(e.bob * 0.16) * 0.1;
      void T;
      body(24, a + w, inked((u, v) => {
        // the back of the blade lies on one circle, its edge on another
        const o = Math.hypot(u - 5, v + 25), q = Math.hypot(u - 4, v + 20.5);
        if (u > -3 && u < 20 - (v - 1) * 0.6 && o < 27.6 && q > 19.4) return o > 26.2 ? 0xffffff : q < 20.6 ? 0xffffff : u > 12 ? 0xdce6ff : 0xb0c2f4;
        if (u > -5 && u <= -2.4 && Math.abs(v - 1.4) < 6) return v < 1.4 ? PALE : GILT;
        if (u > -13 && u <= -5 && Math.abs(v - 1.8) < 1.9) return (Math.floor(u) & 3) < 2 ? 0xffc4d4 : 0xc04a70;
        return Math.hypot(u + 14, v - 2) < 2.7 ? GILT : -1;
      }), 0.04, c0);
      for (const o of [0, 1]) { const b = a + w + Math.PI + 0.35 + o * 0.4 + Math.sin(time * 6 + o) * 0.18, px = x + Math.cos(a + w) * -13 * f, py = y + Math.sin(a + w) * -13 * f; g.beam(px, py, px + Math.cos(b) * (9 - o * 2) * f, py + Math.sin(b) * (9 - o * 2) * f, 2.4 * f, o ? 0xc04a70 : 0xff9ab4); }
      break;
    }
    case 'crest': {
      // a kite shield quartered in blue and white, turned toward its foe while it is up
      const up = live && e.t < WARD, lit = up ? 0.5 + 0.5 * Math.sin(time * 16) : 0, sway = up ? 0 : Math.sin(e.bob * 0.15) * 0.08;
      if (up) {
        const R = 21 * f;
        g.arc(x, y, R, 3, a - 1.05, a + 1.05, c0, 0.55 + lit * 0.4);
        g.arc(x, y, R + 2, 1, a - 1.05, a + 1.05, 0xffffff, 0.9);
        for (let i = -2; i <= 2; i++) g.glow(x + Math.cos(a + i * 0.42) * R, y + Math.sin(a + i * 0.42) * R, 9, c0, 0.4);
        // how much longer it stays up
        g.arc(x, y, R - 4, 1, a - 1.05, a - 1.05 + 2.1 * (1 - e.t / WARD), 0xffffff, 0.9);
      }
      body(19, sway, inked((u, v) => {
        const au = Math.abs(u), w = v < -12 ? -1 : v < -1 ? 11.4 - (v < -9 ? (v + 9) * -0.7 : 0) : 11.4 * Math.sqrt(Math.max(0, 1 - ((v + 1) / 15.5) ** 1.7));
        if (au >= w || v > 14.4) return -1;
        if (au > w - 1.7 || v < -10.2) return u < 0 || v < -10.2 ? PALE : GILT;
        // a white sword stands in the middle of it
        if ((au < 1.4 && v > -8 && v < 9) || (Math.abs(v + 3.4) < 1.2 && au < 5)) return 0xffffff;
        return u < 0 === v < -2.4 ? (up ? mix(0x4a78f0, 0xffffff, lit * 0.35) : 0x3c62d8) : 0xdfe8ff;
      }), up ? 0.2 : 0.04, c0);
      if (live && e.t >= WARD) g.glow(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 20, 0xffffff, 0.7);
      break;
    }
    default: {
      // a banner on a gilt pole: two tails, a sword worked into the cloth
      const call = live ? clamp(1 - e.t / 0.5, 0, 1) : k, wv = time * 5 + e.id;
      body(22, Math.sin(e.bob * 0.12) * 0.05 + call * -0.1, inked((u, v) => {
        if (Math.abs(u + 8) < 1.2 && v > -15 && v < 15) return u < -8 ? PALE : GILT;
        const d = Math.abs(u + 8) * 1.3 + Math.abs(v + 17);
        if (d < 3.6) return u < -8 ? 0xffffff : GILT;
        const q = u + 6.6, wave = Math.sin(q * 0.36 - wv) * q * 0.09, vv = v + 4 - wave;
        if (q < 0 || q > 20 || Math.abs(vv) > 8.4) return -1;
        // cut in two at its end
        if (q > 14 + Math.abs(vv) * 0.72) return -1;
        if (Math.abs(vv) > 6.8 || q > 12.4 + Math.abs(vv) * 0.72) return GILT;
        const lit = Math.cos(q * 0.36 - wv) * 0.5 + 0.5;
        if ((Math.abs(vv) < 0.9 && q > 2.4 && q < 11.5) || (Math.abs(q - 4.6) < 0.9 && Math.abs(vv) < 3.4)) return DEEP;
        return mix(0xc4d2ff, 0xffffff, lit);
      }), 0.05 + call * 0.2, c0);
      if (call > 0) g.glow(x - 8 * f, y - 17 * f, 14 + call * 14, 0xffe49a, call);
    }
  }
}
export { armWind, CUT_R };
