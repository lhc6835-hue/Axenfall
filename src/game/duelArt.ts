// The white swordsman, and the arms that go about his duelling ground without a hand to hold them. He is a cube like the
// player's, only larger and of one colour, with nothing on him but a sword and a pair of wings: every feather is a flat
// shape of its own, laid over the next in three rows.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { drawCube, hand } from './art';
import { paint, solid, type Body, type Look } from './boss';
import { THRUST, WIDE, view } from './blades';
import type { SkinDef } from './data';
import { ARMS, BEATS, CUT, CUT_R, FEINT, LAND, LUNGE_T, PAST, SPLITS, WARD, armWind } from './duel';
import type { Enemy } from './enemies';
import { DEEP, GILT, INK, PALE } from './heavensArt';
import { BIRTH, FALL } from './origin';
import { CUTS, holdOf, lunge, power, stage, type Hold } from './swordplay';
export { stage };

const SKIN = { id: '', name: '', rarity: 'common', price: 0, kind: 'flat', a: 0xf2f6ff, b: 0x9db4f0, desc: '' } as SkinDef;
const LINE = 0x4a5aa4, EDGE = 0x1c2454, SHADE = 0xb4c6fa, WHITE = 0xffffff;
const Q = Math.PI / 2;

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
export function wings(g: Gfx, x: number, y: number, size: number, open: number, lift: number, beat: number, k = 1, gone = 0, tint = WHITE, rot = 0) {
  const cr = Math.cos(rot), sr = Math.sin(rot), spin = (px: number, py: number): [number, number] => [x + (px - x) * cr - (py - y) * sr, y + (px - x) * sr + (py - y) * cr];
  if (k <= 0 || size <= 0) return;
  const n = 9;
  // before somebody just as white, they fall into shade
  if (stage.near > 0.01) tint = mix(tint, 0x3a4a90, stage.near);
  const own = 0.6 + stage.near * 0.4;
  for (const s of [-1, 1]) {
    const sx = x + s * 5 * size, sy = y - 3 * size;
    // shoulder, elbow, wrist
    const arm = lerp(1.9, -0.5 - lift * 0.5, open) + beat * 0.2, up = lerp(-1.1, -0.95 - lift * 0.35, open) + beat * 0.26;
    const eL = lerp(9, 26, open) * size, wL = lerp(13, 28, open) * size;
    const ex = sx + Math.cos(arm) * eL * s, ey = sy + Math.sin(arm) * eL * (open < 0.3 ? -0.6 : 1), wx = ex + Math.cos(up) * wL * s, wy = ey + Math.sin(up) * wL;
    const at = (f: number): [number, number] => (f < 0.5 ? [lerp(wx, ex, f * 2), lerp(wy, ey, f * 2)] : [lerp(ex, sx, f * 2 - 1), lerp(ey, sy, f * 2 - 1)]);
    const go = (a: number) => (s > 0 ? a : Math.PI - a);
    const left = (i: number, row: number) => gone <= 0 || ((i * 0.381 + row * 0.27 + (s > 0 ? 0.13 : 0)) % 1) > gone;
    const put = (i: number, row: number, px: number, py: number, a: number, L: number, w: number, c: number) => { if (left(i, row)) quill(g, ...spin(px, py), go(a) + rot, L * size, w * size, mix(c, tint, own), k); };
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
    if (kk > 0) for (const [w, c] of [[4.4, LINE], [2.6, tint]] as const) { const S = spin(sx, sy), E = spin(ex, ey), W = spin(wx, wy); g.beam(...S, ...E, w * size, c, kk); g.beam(...E, ...W, (w + 0.6) * size, c, kk); g.disc(...W, (w * 0.62 + 0.4) * size, c, kk); g.disc(...E, w * 0.55 * size, c, kk); }
  }
}

/** a long straight sword, held at (x, y) and pointing along a; cut: how much of the blade is left */
export function longsword(g: Gfx, x: number, y: number, a: number, s = 1, light = 0, left = 1, k = 1) {
  const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number): [number, number] => [x + (u * f - v * o) * s, y + (v * f + u * o) * s], L = 50 * left, tip = left < 1 ? 0 : 7;
  g.glowLine(...P(6, 0), ...P(L, 0), (8 + light * 6) * s, 0x86a4ff, (0.14 + light * 0.22) * (1 - stage.near * 0.7));
  g.poly([...P(3, -3.4), ...P(L - tip, -2.9), ...P(L + 2, 0), ...P(L - tip, 2.9), ...P(3, 3.4)], EDGE, k);
  g.poly([...P(4, -2.1), ...P(L - tip, -1.8), ...P(L, 0), ...P(4, 0)], WHITE, k);
  g.poly([...P(4, 0), ...P(L, 0), ...P(L - tip, 1.8), ...P(4, 2.1)], mix(0xa8bcf8, WHITE, light), k);
  g.quad(x, y, a, -15 * s, -2.1 * s, 18 * s, 4.2 * s, EDGE, k);
  g.quad(x, y, a, -14 * s, -1 * s, 17 * s, 2 * s, 0x8ea2ea, k);
  g.quad(x, y, a, -16.5 * s, -2.4 * s, 3.4 * s, 4.8 * s, EDGE, k);
  g.quad(x, y, a, -15.6 * s, -1.4 * s, 1.8 * s, 2.8 * s, WHITE, k);
  g.quad(x, y, a, 2 * s, -8 * s, 4 * s, 16 * s, EDGE, k);
  g.quad(x, y, a, 3 * s, -7 * s, 2 * s, 14 * s, WHITE, k);
}

// ---------------- how he moves ----------------
/**
 * He moves as the player's own cube does: leaning into a run, squashed by a stop and stretched by a dash, leaving
 * after-images behind; his hand and his blade are never put somewhere, they always travel there, the blade on a spring so
 * that it swings a little past and comes back. Kept per screen, from picture to picture.
 */
interface Feel {
  clock: number; x: number; y: number; vx: number; vy: number;
  dx: number; dy: number; z: number; tilt: number; crouch: number; two: number; free: number;
  /** the sprung squash along dir */
  sq: number; sqv: number; dir: number;
  /** the blade, and the hand it is in */
  a: number; av: number; ha: number; hr: number; light: number;
  open: number; lift: number; rot: number; beat: number; flap: number; walk: number;
  /** the stroke under way: when it began, which cut, from where the blade and hand came, the blow it belongs to */
  s0: number; kind: number; side: number; aim: number; from: number; hfrom: number; far: number; blow: number;
  /** the last time his blade was struck aside, and what is left of the jolt */
  clash: number; jolt: number;
  ghosts: { x: number; y: number; a: number; t: number }[];
  trail: { x: number; y: number; a: number; t: number; w: number }[];
}
const feels = new WeakMap<Enemy, Feel>();
const REST = 0.34, TRAIL = 0.14;
function feel(e: Enemy, h: Hold, x: number, y: number, time: number): Feel {
  let m = feels.get(e);
  if (!m || time < m.clock || time - m.clock > 0.4) {
    m = {
      clock: time, x, y, vx: 0, vy: 0, dx: h.dx, dy: h.dy, z: h.z, tilt: h.tilt, crouch: h.crouch, two: h.two, free: h.free, sq: 0, sqv: 0, dir: Q,
      a: h.a, av: 0, ha: h.ha, hr: h.hr, light: h.light, open: h.open, lift: h.lift, rot: h.rot, beat: 0, flap: 2.3, walk: 0,
      s0: -9, kind: 0, side: 1, aim: 0, from: 0, hfrom: 0, far: 0, blow: view.at, clash: view.clash, jolt: 0, ghosts: [], trail: [],
    };
    feels.set(e, m);
    return m;
  }
  const dt = Math.min(0.05, time - m.clock), M = m;
  m.clock = time;
  if (dt <= 0) return m;
  const to = (k: 'dx' | 'dy' | 'z' | 'tilt' | 'crouch' | 'hr' | 'two' | 'free' | 'light' | 'open' | 'lift' | 'rot' | 'flap', v: number, rate: number) => { M[k] += (v - M[k]) * (1 - Math.exp(-dt * rate)); };
  const sc = e.scene();
  // the body: a short way behind where he is, less so the faster he goes
  const X = m.x, Y = m.y, off = Math.hypot(x - X, y - Y), g = 1 - Math.exp(-dt * (20 + off * 3));
  m.x += (x - X) * g;
  m.y += (y - Y) * g;
  const vx = (m.x - X) / dt, vy = (m.y - Y) / dt, bump = Math.hypot(vx - m.vx, vy - m.vy), v = Math.hypot(vx, vy);
  if (bump > 60) { m.dir = Math.atan2(vy - m.vy, vx - m.vx); m.sqv += Math.min(3.2, bump * 0.006); }
  m.vx += (vx - m.vx) * Math.min(1, dt * 24);
  m.vy += (vy - m.vy) * Math.min(1, dt * 24);
  view.speed = Math.hypot(m.vx, m.vy);
  if (view.speed > 20) view.way = Math.atan2(m.vy, m.vx);
  m.walk += Math.min(v, 130) * dt * 0.12;
  m.sqv += (-m.sq * 420 - m.sqv * 24) * dt;
  m.sq = clamp(m.sq + m.sqv * dt, -0.34, 0.34);

  // a stroke begins a little before it lands, if it was seen coming, and at once if it was not
  const face = Number.isFinite(e.face) ? e.face : Q, due = view.next - time, duel = e.state === 'strike' && !sc, meets = e.pattern === 0 || e.pattern === 3 || e.pattern === 4;
  const begin = (kind: number, aim: number, at: number, d: number) => {
    const K = CUTS[kind], S = view.side;
    M.s0 = at - K.pre; M.kind = kind; M.side = S; M.aim = aim; M.blow = at; M.far = lunge(d, kind);
    // it goes round the way it was drawn back, never the short way
    const end = aim + S * K.to, least = Math.abs(K.from - K.to) * (kind === THRUST ? 0 : 0.72);
    let from = M.a;
    while ((from - end) * S < least) from += S * TAU;
    while ((from - end) * S > least + TAU) from -= S * TAU;
    if (kind === THRUST) from = end + angDiff(end, M.a);
    M.from = from;
    const hend = aim + S * K.ht;
    let hf = M.ha;
    while ((hf - hend) * S < Math.abs(K.hf - K.ht) * 0.5) hf += S * TAU;
    while ((hf - hend) * S > Math.abs(K.hf - K.ht) * 0.5 + TAU) hf -= S * TAU;
    M.hfrom = kind === THRUST ? hend + angDiff(hend, M.ha) : hf;
    if (K.flip) view.side = -S;
  };
  if (duel && meets && due > 0 && due < CUTS[view.kind2].pre && Math.abs(m.blow - view.next) > 0.03) begin(view.kind2, e.pattern === 3 ? Q : face, view.next, e.pattern === 3 ? 0 : view.gap);
  else if (view.at > m.blow + 0.03 && time - view.at < 0.2) begin(view.kind, view.a, view.at, view.gap);
  const K = CUTS[m.kind], T = time - m.s0, stroke = T >= 0 && T < K.T + 0.1, after = T - K.T, S = m.side;
  // struck aside: the blade springs back the way it came, and he with it
  if (view.clash > m.clash) { m.clash = view.clash; m.jolt = time - view.flung < 0.1 ? 2.4 : 1; m.s0 = -9; m.av = S * 26; m.sqv += 2.4; m.dir = face; m.trail = []; }
  m.jolt *= Math.exp(-dt * 7);

  const ca = Math.cos(m.aim), sa = Math.sin(m.aim), swinging = T >= 0 && T < K.T + REST && time - m.clash > 0.3;
  if (!sc && stage.near > 0.05 && e.state !== 'recover') h.open *= 1 - stage.near * (0.62 - h.light * 0.34);
  const parry = 1 - clamp((time - view.block) / 0.24, 0, 1);
  if (parry > 0 && !swinging) {
    // the blade is thrown across the blow
    h.a = view.blockA + view.blockS * 1.3; h.ha = view.blockA - view.blockS * 0.25; h.hr = 12; h.two = 1; h.rate = 3;
    h.dx -= Math.cos(view.blockA) * 3 * parry; h.dy -= Math.sin(view.blockA) * 3 * parry; h.crouch += 0.5 * parry; h.lift += 0.3 * parry; h.light = 1;
  }
  let dx = h.dx, dy = h.dy, tilt = h.tilt, crouch = h.crouch, open = h.open, lift = h.lift, rot = h.rot, light = h.light, two = h.two, z = h.z;
  if (swinging) {
    // the weight leads: forward and down before the point arrives, held there a moment, then up again
    const go = m.far * (1 - ease.inOutSine(clamp((after - 0.12) / (REST - 0.12), 0, 1)));
    z = T < K.pre ? h.z : K.hop > 0 && K.hop < 8 ? K.hop * Math.sin(clamp((T - K.pre) / 0.2, 0, 1) * Math.PI) : 0;
    dx = ca * go; dy = sa * go;
    tilt = K.spin ? 0 : (m.kind === THRUST ? (ca >= 0 ? 0.3 : -0.3) : -S * 0.34) * (1 - clamp(after / REST, 0, 1));
    crouch = K.sink * 1.5 * (1 - clamp((after - 0.1) / 0.2, 0, 1));
    open = h.open * (m.kind === THRUST ? 0.5 : 0.85) + (m.kind === WIDE ? 0.2 : 0);
    lift = -0.75; rot = -S * 0.2; light = 1; two = K.two ? 1 : 0;
  }
  dx -= Math.cos(face) * 10 * m.jolt; dy -= Math.sin(face) * 10 * m.jolt; tilt -= (Math.cos(face) >= 0 ? 1 : -1) * 0.34 * m.jolt; crouch += 0.5 * m.jolt; lift += 0.5 * m.jolt;
  const quick = sc && !(sc === BIRTH && time > 0 && e.t > CUT) ? 60 : swinging ? 42 : 15 * h.rate;
  to('dx', dx, quick);
  to('dy', dy, quick);
  to('z', z, sc ? 90 : 48);
  to('tilt', tilt + clamp(m.vx / 240, -1, 1) * 0.3, swinging ? 34 : 13);
  to('crouch', crouch, swinging ? 34 : 17);
  to('light', light, 14);
  to('open', open, sc ? 26 : swinging ? 20 : 9);
  to('lift', lift - clamp(m.vy / 300, -0.4, 0.4), sc ? 20 : swinging ? 26 : 9);
  to('rot', rot + clamp(m.vx / 500, -0.3, 0.3), 12);
  to('two', two, 20);
  to('free', h.free, 10);
  // the wings beat faster the harder they are used, without ever missing a beat
  const air = e.z > 4 || h.z > 6;
  to('flap', air ? 8 : 2.3 + Math.min(4.5, v / 60), 6);
  m.beat += m.flap * dt;

  // hand and blade
  if (T >= 0 && stroke && time - m.clash > 0.1) {
    const u = clamp(T / K.T, 0, 1), end = m.aim + S * K.to, hend = m.aim + S * K.ht, q = power(u), hq = power(Math.min(1, u * 1.12 + 0.05)), b = m.a, on = clamp(after / 0.1, 0, 1);
    m.a = lerp(m.from, end, q) - S * (m.kind === THRUST ? 0 : 0.3) * ease.outCubic(on);
    m.ha = lerp(m.hfrom, hend, hq);
    m.hr = (1 - hq) * (1 - hq) * K.r[0] + 2 * hq * (1 - hq) * (K.r[1] * 2 - (K.r[0] + K.r[2]) / 2) + hq * hq * K.r[2];
    m.av = after > 0 ? -S * 2.5 : (m.a - b) / dt;
  } else {
    const W = sc ? 24 : 21, Z = 0.62, want = angDiff(m.a, h.a);
    m.av = clamp(m.av, -40, 40);
    // two small steps, so that a slow picture does not shake it loose
    for (let i = 0, d = want; i < 2; i++) { m.av += (d * W * W - 2 * Z * W * m.av) * (dt / 2); m.a += m.av * (dt / 2); d -= m.av * (dt / 2); }
    m.ha += angDiff(m.ha, h.ha) * (1 - Math.exp(-dt * 17 * h.rate));
    to('hr', h.hr, 16 * h.rate);
  }
  for (const q of m.ghosts) q.t += dt;
  for (const q of m.trail) q.t += dt;
  m.ghosts = m.ghosts.filter((q) => q.t < 0.2);
  m.trail = m.trail.filter((q) => q.t < TRAIL);
  if (v > 190 || (swinging && T < K.T && m.far > 24)) m.ghosts.push({ x: X + m.dx, y: Y + m.dy - m.z, a: m.tilt, t: 0 });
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

/** his cube is the player's, one pixel more; his hands are the player's too, only paler */
const SIZE = 12, HAND = 0xa9bbf4;
/** how long his sword is beside the drawing of it */
const SWORD = 0.66;
export const swordsman: Body = (g, e, { x, y, r, time }, look) => {
  const h = holdOf(e, time), m = feel(e, h, x, y, time), big = e.type === 'seraph', X = m.x + m.dx, Y = m.y + m.dy - m.z, u = clamp(r / e.spec.r, 0, 1);
  view.x = X; view.y = m.y + m.dy + e.z;
  if (h.body <= 0) return;
  // light around him, never under the marks
  g.glow(X, Y, big ? 70 : 44, 0xcfe0ff, (0.15 + m.light * 0.08) * h.body * (1 - stage.near));
  for (const q of m.ghosts) g.quad(q.x, q.y - 1, q.a, -6, -6, 12, 12, 0xcfe0ff, (1 - q.t / 0.2) * 0.45, 1, true);
  const beat = e.scene() === LAND ? 0 : Math.sin(m.beat) * (0.12 + clamp((m.flap - 2.3) / 5.7, 0, 1) * 0.42), shown = h.body < 1 && !h.gone ? h.body : 1;
  // the wings trail a little behind the body
  // a shade under the white of his body and blade, so that both stand out before them
  const wx = X - clamp(m.vx * 0.012, -4, 4), wy = Y - clamp(m.vy * 0.012, -4, 4), tint = look.stun ? 0x9aa6d0 : mix(0x9db1f4, WHITE, e.scene() ? 0.45 : 0.1);
  if (big && m.open > 0.06) wings(g, wx, wy, 0.74 * u, m.open, m.lift, beat, shown, h.gone, tint, m.rot + m.tilt * 0.35);
  else if (u > 0) folded(g, wx, wy, SIZE, m.open * 2 + Math.max(0, m.lift) * 0.4 + clamp(Math.hypot(m.vx, m.vy) / 500, 0, 0.5), shown, time);
  const L = 50 * SWORD, hx = X + Math.cos(m.ha) * m.hr, hy = Y + Math.sin(m.ha) * m.hr * 0.92, behind = Math.sin(m.ha) < -0.5, K = CUTS[m.kind], T = time - m.s0;
  if (T >= 0 && T < K.T + 0.05 && h.left === 1) m.trail.push({ x: hx, y: hy, a: m.a, t: 0, w: 1 });
  const weapon = () => {
    // what the edge has just been through, broad where it is new
    for (let i = 1; i < m.trail.length; i++) {
      const p = m.trail[i - 1], q = m.trail[i], n = Math.max(1, Math.ceil(Math.abs(q.a - p.a) / 0.2));
      for (let j = 0; j < n; j++) {
        const f0 = j / n, f1 = (j + 1) / n, k = 1 - q.t / TRAIL, i0 = L * (1 - 0.72 * k), P = (f: number, d: number): [number, number] => { const a = lerp(p.a, q.a, f); return [lerp(p.x, q.x, f) + Math.cos(a) * d, lerp(p.y, q.y, f) + Math.sin(a) * d]; };
        g.poly([...P(f0, i0), ...P(f0, L + 2), ...P(f1, L + 2), ...P(f1, i0)], k > 0.66 ? WHITE : 0xa9c4ff, k * 0.72, true);
      }
    }
    longsword(g, hx, hy, m.a, SWORD, m.light, h.left, h.body);
    if (h.body < 0.5) return;
    // one hand under the guard, the other at the pommel when the blow wants both
    const G = new Xf(g, hx, hy, m.a, 1);
    if (m.two > 0.5) hand(G, -7.4, 0, HAND);
    hand(G, -1.6, 0, HAND);
  };
  // the empty hand is held out against the weight of the blade
  const loose = () => {
    if (m.two > 0.5 || h.body < 0.5 || h.gone) return;
    const a = m.ha + m.side * m.free, d = 9 + clamp(Math.abs(m.av) * 0.12, 0, 3);
    hand(new Xf(g, X + Math.cos(a) * d, Y + Math.sin(a) * d * 0.9 + 1, m.tilt, 1), 0, 0, HAND);
  };
  if (behind) weapon(); else loose();
  // the same squash and stretch as the player's cube
  const run = Math.hypot(m.vx, m.vy), pull = clamp((run - 120) / 1400, 0, 0.3), dir = pull > 0.02 ? Math.atan2(m.vy, m.vx) : m.dir, q = clamp(m.sq - pull, -0.36, 0.36), cd = Math.abs(Math.cos(dir)), sd = Math.abs(Math.sin(dir));
  const step = run > 10 && run < 200 ? Math.abs(Math.sin(m.walk)) * 0.08 : 0, tired = e.state === 'recover' && !e.scene(), br = Math.sin(time * (tired ? 5 : 2.4)) * (tired ? 0.045 : 0.02), low = clamp(m.crouch, 0, 2) * 0.13;
  const sx = clamp(1 - q * cd + q * 0.6 * sd - br * 0.6 + step * 0.5 + low * 0.7, 0.6, 1.45), sy = clamp(1 - q * sd + q * 0.6 * cd + br - step - low, 0.6, 1.45);
  // he turns with his heavier cuts, a touch ahead of the blade
  const turn = K.spin && T >= 0 && T < K.T + 0.1 && time - m.clash > 0.3 ? -m.side * TAU * K.spin * power(Math.min(1, (T / K.T) * 1.08)) : 0;
  if (h.body > 0.5) drawCube(g, SKIN, X, Y - 1 + (1 - sy) * SIZE * 0.5, SIZE * (h.gone ? 0.6 + 0.4 * h.body : 1), m.tilt + turn, time, sx, sy, look.flash || h.body < 1 ? 1 : 0);
  else g.glow(X, Y, 18, WHITE, h.body * 1.4);
  if (behind) loose(); else weapon();
};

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
