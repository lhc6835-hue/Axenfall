// The two great mutants of the drowned station.
//   열차 소라게 카르카: a crab's many legs under a whole railway car. What it was is still there in the middle of its shell: a
//     plain cube, grown in. Everyone who was aboard is aboard still, and their arms hang from the windows.
//   심연의 곰치 네레그: a neck as thick as a tunnel, spotted, finned, lit from inside. Its mouth opens four ways, and there is
//     another in its throat. Those it has swallowed press against its skin.
// Flat colour, a dark line of its own hue round every part, no faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body } from './boss';
import { act, doing, type P2 } from './blows';
import { coat, rigOf, stars } from './figures';
import { BITE, BREACH, FOOT, HANDS, INNER_T, LENGTH_T, NET, POKE, RAIL, SNAP } from './floods';
import { curve, limb, line, piece, reach, sideOf, sunken, toned, type Tone } from './ruinsBoss';
import { BONE as OS, Flesh, MEAT, METAL, SCALE, SHELL, SKIN as HIDE, along, girth, mass } from './flesh';
import type { Enemy } from './enemies';
import { AIR, LEAPS, LEAP_W, shedK } from './tunnels';
import { glide, near, poseKey, soft, spring } from './supple';

const Q = Math.PI / 2, INK = 0x180a24, BONE = 0xf4e6cc;
const plain: Tone = (n) => n;

// ---------------- the car ----------------
export const CAR_L = 54, CAR_H = 21;
/** a railway car seen from the side, its middle at x, y. out: how far the arms in it reach, lit: something burns inside */
export function wagon(g: Gfx, x: number, y: number, a: number, q: Tone = plain, time = 0, out = 0, lit = 0, doors = 0) {
  const X = new Xf(g, x, y, a), L = CAR_L, H = CAR_H, ST = 0x8c9cb4, RT = 0xd8566a;
  // what hangs from the windows at the back
  piece(X, [-L, -H + 5, -L + 5, -H, L - 8, -H, L, -H + 7, L, H - 5, L - 4, H, -L + 3, H, -L, H - 4], q(ST), 2);
  X.q(-L + 5, -H + 1, L * 2 - 14, 4, q(0xc4d0de)); X.q(-L + 1, H - 9, L * 2 - 3, 8, q(0x5c6a84)); X.q(-L + 1, H - 12, L * 2 - 2, 3, q(RT)); X.q(-L + 1, H - 12, L * 2 - 2, 1, q(mix(RT, 0xffffff, 0.35))); X.q(-L + 1, -H + 7, L * 2 - 2, 2, q(RT));
  for (let i = -L + 9; i < L - 6; i += 5) X.q(i, H - 7, 1, 5, q(0x46526c));
  const glass = mix(0x16203a, 0xffb060, lit * 0.6);
  // three doors, and windows between them
  for (const u of [-34, 0, 34]) {
    const o = 6 * doors; X.q(u - 9, -H + 9, 18, 29, q(0x46526c)); X.q(u - 8, -H + 10, 16, 27, q(mix(0x120c1e, 0xff8a5a, doors * 0.45 + lit * 0.2)));
    for (const d of [-1, 1]) { X.q(u + (d < 0 ? -8 - o : o), -H + 10, 8, 27, q(0xa4b2c6)); X.q(u + (d < 0 ? -8 - o : o) + 1.6, -H + 12, 4.8, 12, q(glass)); X.q(u + (d < 0 ? -8 - o : o), -H + 10, 1, 27, q(0xd8e2ec)); }
  }
  for (const u of [-17, 17]) { X.q(u - 8, -H + 10, 16, 13, q(0x46526c)); X.q(u - 7, -H + 11, 14, 11, q(glass)); X.poly2([u - 7, -H + 19, u + 1, -H + 11, u + 4, -H + 11, u - 7, -H + 22], q(0x6a86a0), 0.5); X.q(u - 0.5, -H + 11, 1, 11, q(0x46526c)); }
  // dents, a tear, rust
  for (const [u, v, w, h] of [[-46, 6, 9, 3], [22, 2, 7, 2], [-12, 3, 6, 3], [44, -9, 6, 4]] as const) X.q(u, v, w, h, q(0xa86048), 0.65);
  piece(X, [L - 9, -H + 3, L - 3, -H + 9, L - 6, -2, L - 1, 3, L - 10, 4, L - 13, -7], q(0x120c1e), 1); X.g.line(...X.pt(L - 9, -H + 3), ...X.pt(L - 6, -2), q(0xe0e8f0), 1);
  // arms out of the broken windows
  for (const [u, d, c, i] of [[-17, 1, 0x8ab0a8, 0], [17, 1, 0xb890a8, 1], [-34, 1, 0xc0a47c, 2], [35, 1, 0x86a0c4, 3]] as const) { const b = Math.sin(time * 1.6 + i * 2) * 0.3; reach(g, X.pt(u + (i & 1 ? 3 : -2), -2 + (i & 1) * 2), a + Q + b * 0.6 + (i & 1 ? -0.3 : 0.3), 17 + out * 7, d * (0.5 + b), 0.35 + out * 0.6, c, q, 2.8); }
  // and what the water has planted on its roof
  mass(g, q, (F) => { for (const [u, h, c] of [[-40, 12, 0xe85a6a], [-27, 9, 0xe07a5a], [10, 13, 0x4ab088], [22, 8, 0x7ac088], [39, 10, 0xe07a5a]] as const) { const b = X.pt(u, -H + 2), w = Math.sin(time * 1.5 + u) * 1.6; F.blob(b[0], b[1] + 1, 8, 3.6, a, mix(c, INK, 0.2), { k: 5 }); for (const [d, l] of [[-6, 0.6], [-1, 1], [4, 0.76], [8, 0.4]] as const) F.tube([[b[0] + d * 0.7, b[1]], [b[0] + d + w * 0.4, b[1] - h * l * 0.6], [b[0] + d * 1.5 + w, b[1] - h * l]], [2.8, 1.9, 1.3], [c, mix(c, 0xffffff, 0.35)], { k: 3 }); } });
}

// ---------------- the hermit ----------------
/** a claw: hinge at 0, along +x. open 0..1; the great one is the one that snaps */
export function pincer(F: Flesh, x: number, y: number, a: number, s: number, open: number, c: number, great: boolean, fy: number) {
  const X = new Xf(null as unknown as Gfx, x, y, a, fy), P = (u: number, v: number): P2 => X.pt(u * s, v * s), lift = open * 0.85, o = { m: SHELL, k: 5 };
  F.blob(...P(5, 1), 15 * s, 12.4 * s, a, c, { ...o, k: 7 }); F.tube([P(6, 7), P(18, 9), P(30, 9.4), P(42, 4)], [7 * s, 6 * s, 4.4 * s, 0.6], [c, mix(c, BONE, 0.6)], o);
  for (const [u, v] of [[18, 4.4], [24, 5], [30, 5.4], [35, 5.6]] as const) F.tube([P(u, v + 2), P(u + 1.4, v - 5)], [2.2 * s, 0.4], BONE, { m: OS, k: 2 });
  // the finger that moves
  const h = P(8, -7), Y = new Xf(null as unknown as Gfx, h[0], h[1], a - lift * fy, fy), O = (u: number, v: number): P2 => Y.pt(u * s, v * s);
  F.tube([O(-3, 1), O(7, -4), O(18, -4), O(27, 0), O(34, 6)], [6 * s, 6.6 * s, 5.4 * s, 3.6 * s, 0.5], [mix(c, 0xffffff, 0.06), mix(c, BONE, 0.6)], { ...o, k: 4, over: 0.8, root: 5 });
  for (const [u, v] of [[12, 0], [18, 1], [24, 2.6]] as const) F.tube([O(u, v - 2), O(u + 1.6, v + 5)], [2 * s, 0.4], BONE, { m: OS, k: 2 });
  // knobs, and scars across the back of the hand
  if (great) for (const [u, v, r] of [[-3, -3, 3], [3, 4, 2.6], [5, -5, 2.4], [-5, 5, 2.2], [12, 6, 2]] as const) F.blob(...P(u, v), r * s, r * s, 0, mix(c, 0xffc08a, 0.4), { m: HIDE, k: 1.6, over: 0.7 });
  if (great) F.gash([P(-1, -9), P(3, -3), P(1, 4)], [0.4, 1.5 * s, 0.4], 0x7a1a38, 1.6);
}
export function claw(g: Gfx, x: number, y: number, a: number, s: number, open: number, c: number, q: Tone, great: boolean, fy: number) { mass(g, q, (F) => pincer(F, x, y, a, s, open, c, great, fy)); }
/** one jointed leg, from the body out and down to a point */
export function shank(F: Flesh, a: P2, b: P2, up: number, w: number, c: number, over = 0) {
  const d = b[0] >= a[0] ? 1 : -1, K: P2 = [lerp(a[0], b[0], 0.52) + d * up * 0.12, Math.min(a[1], b[1]) - up], T = along(K, b, d * 5, 7);
  F.tube(along(a, K, d * -2, 5), girth(5, w * 0.74, w * 0.46, w * 0.6), [mix(c, INK, 0.12), c], { m: SHELL, k: 5 * Math.min(1, w / 6), over, root: 6 }); F.tube(T, girth(7, w * 0.58, w * 0.46, w * 0.3, 0.4), [c, mix(c, BONE, 0.5)], { m: SHELL, k: 3 * Math.min(1, w / 6), over, root: 3 });
  if (w > 5) for (const i of [1, 3]) F.tube([T[i], [T[i][0] + d * w * 0.95, T[i][1] - 1]], [w * 0.24, 0.3], mix(c, BONE, 0.6), { m: OS, k: 1.6 });
}
export function leg(g: Gfx, a: P2, b: P2, up: number, w: number, c: number, q: Tone) { mass(g, q, (F) => shank(F, a, b, up, w, c)); }
const feet = { P: [[-52, 34], [-39, 45], [-22, 52], [22, 52], [39, 45], [52, 34]] as P2[] };
/** the feet that have lately come down on somebody, for as long as they stand there */
const stood: { x: number; y: number; t: number; i: number }[] = [];
export const karka: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), F = e.face, side = sideOf(e, Math.cos(F) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, off = shedK(e), march = live && e.pattern === 2 ? 1 : 0, C = hot ? 0xff5a4a : 0xe0605a;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.2 : k * 0.16 - march * 0.1 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1);
  const key = poseKey(e, A, s), up0 = open ? -7 : march ? 24 + Math.sin(time * 9) * 1.5 : live && e.pattern === 1 ? 5 : Math.sin(time * 2) * 1.4, up = glide(e, 'up', `${e.state}${e.pattern}${open}`, time, [up0])[0], Y = y - 2 - up + m.sq * 22, tilt = m.tilt * 0.5, X = new Xf(g, x, Y, tilt);
  // the ends of its legs: six of them, taking turns; on the march two of them stand where they last came down
  if (live && A?.k === FOOT && T >= 0 && (!stood.length || stood[stood.length - 1].i !== A.n || time - stood[stood.length - 1].t > 0.7)) { stood.push({ x: A.x, y: A.y, t: time, i: A.n }); if (stood.length > 2) stood.shift(); }
  const drawLeg = (F: Flesh, i: number, over: number) => {
    const [u, w] = feet.P[i], ph = m.walk * 1.7 + i * 2.1, st = v > 0.05 && !march ? 1 : 0, spread = open ? 1.22 : march ? 1.2 : 1.1 + k * 0.05;
    const f: P2 = [x + u * spread + Math.sin(ph) * 7 * v, y + w * 0.62 + 14 - Math.max(0, Math.cos(ph)) * 8 * st + Math.sin(time * 1.7 + i) * 0.6];
    if (march) f[1] -= Math.max(0, Math.sin(time * 10 + i * 2.6)) * 9;
    shank(F, X.pt(u * 0.42, 6), f, open ? 4 : 19 + up * 0.5 - Math.abs(Math.abs(u) - 39) * 0.2, 11, mix(C, INK, over ? 0 : 0.16), over);
  };
  const at = (u: number, w: number) => X.pt(u, w);
  g.ellipse(x, y + 32, 46, 15, 0x0a0614, 0.4, true);
  mass(g, q, (F) => {
    // the soft hind part: seen only when the car is off
    if (off > 0 || live && e.pattern === 1 || open) {
      const w = open ? 0.4 : 1, b: P2 = [x - s * 34 * w, Y - 20], P = along(at(0, -4), b, s * -14, 9, 0.8, time); F.tube(P, girth(9, 15, 12, 7), [0xc86a88, 0xf0a0a8], { k: 8 });
      F.tube(along(b, [b[0] + s * 15, b[1] - 10 + Math.sin(time * 5) * 2], s * 7, 6), girth(6, 7, 4, 1), 0xf0a0a8, { k: 5 }); for (let i = 2; i < 9; i += 2) F.vein([[P[i][0] - 3, P[i][1] - 11], [P[i][0] + 3, P[i][1] + 11]], [1, 1], 0xb85a78, 0.6);
    }
    for (const i of [0, 5, 1, 4]) drawLeg(F, i, 0);
    F.blob(...at(0, -2), 32, 18, tilt, mix(C, INK, 0.2), { m: SHELL, k: 8 });
  }, {}, { e, key, t: time, x, y });
  // the car on its back: it rocks after the body, being heavy
  const seat = X.pt(-side * 4, -31 + soft(e, 'seat', open ? 4 : 0, time)), arms = glide(e, 'reach', key, time, [(A?.k === HANDS ? (T < 0 ? K : 1) : k * 0.5) * 40])[0] / 40, lean = spring(e, 'lean', tilt * 1.6 - side * 0.05 + (open ? side * 0.1 : 0) - clamp(m.vx, -90, 90) * 0.0012, time, 9, 0.35) + Math.sin(time * 1.3) * 0.012;
  if (off <= 0) wagon(g, seat[0], seat[1], lean, q, time, arms, hot * 0.7 + arms * 0.3, A?.k === HANDS ? clamp(K * 2, 0, 1) : 0);
  else if (off < 1) wagon(g, seat[0], seat[1] - off * 210, lean + off * 0.5, q, time, 0.8, hot * 0.7);
  const W = new Xf(g, seat[0], seat[1], lean);
  mass(g, q, (F) => {
    if (off <= 0) { // it has grown up round the car: flesh along the sill, and roots of it over the side
      F.tube([W.pt(-50, 21), W.pt(-30, 24), W.pt(0, 25), W.pt(30, 24), W.pt(50, 21)], [3, 7, 10, 7, 3], mix(C, 0x8a3a5a, 0.35), { m: MEAT, k: 7 });
      for (const [u, L, b] of [[-46, 27, 5], [-26, 16, -4], [-7, 34, 5], [12, 15, 4], [27, 30, -6], [45, 19, -4]] as const) F.tube(along(W.pt(u, 22), W.pt(u + b, 22 - L), b, 6), girth(6, 6.4, 3.2, 2, 0.6), [mix(C, 0x8a3a5a, 0.35), mix(C, 0xffb0a0, 0.3)], { m: MEAT, k: 7 });
    }
    drawLeg(F, 2, 1); drawLeg(F, 3, 1);
    // its shield: a broad ridged back, chipped where it has been hit
    F.blob(...at(0, 1), 33, 18, tilt, C, { m: SHELL, k: 8 }); F.blob(...at(0, -8), 26, 11, tilt, mix(C, 0xffffff, 0.06), { m: SHELL, k: 8 });
    for (const d of [-1, 1]) { for (const [u, v, L, a] of [[29, -6, 17, -0.5], [31, 3, 15, 0], [23, -14, 13, -0.95]] as const) { const o = at(d * u, v), b = d > 0 ? a : Math.PI - a; F.tube([o, [o[0] + Math.cos(b) * L * 0.6, o[1] + Math.sin(b) * L * 0.6 + 1], [o[0] + Math.cos(b) * L, o[1] + Math.sin(b) * L]], [6, 3.4, 0.4], [C, BONE], { m: OS, k: 5 }); } for (const [u, v, r] of [[24, 9, 2.6], [17, -10, 2.4], [20, 1, 1.8]] as const) F.blob(...at(d * u, v), r, r, 0, mix(C, 0xffc08a, 0.5), { k: 1.6, over: 0.7 }); }
    const chips = Math.floor(hurt * 5); for (let i = 0; i < chips; i++) { const [u, w] = [[-21, -4], [22, 2], [-16, 11], [14, -13], [-27, 5]][i]; F.gash([at(u - 6, w - 3), at(u, w), at(u + 7, w + 3)], [0.6, 3, 0.5], 0x5a1a34, 2); }
    // the one it was, sunk in up to the shoulders
    F.gash([at(-3, 0), at(3, 0)], [12, 12], 0x4a1430, 3.4, 0, mix(C, 0xffb0a0, 0.4)); { const c = at(0, 1 + Math.sin(time * 2.6)); for (const d of [-1, 1]) F.vein([at(d * 13, 8), at(d * 8, 5), c], [3, 1.8, 1.4], mix(C, INK, 0.16), 1); sunken(F, c[0], c[1], tilt + Math.sin(time * 2.1) * 0.05, 7, mix(0xbcd0e0, C, 0.24), mix(C, INK, 0.1)); }
    // mouth-feet, always moving, under it
    for (let i = -3; i <= 3; i++) { const b = at(i * 4.6, 14), w = Math.sin(time * 6 + i * 1.7) * 2; F.tube([b, [b[0] + i * 1.4 + w * 0.3, b[1] + 7], [b[0] + i * 1.6 + w, b[1] + 14 - Math.abs(i) * 1.6]], [3.6, 2.6, 0.5], [C, 0xffa884], { k: 3, over: 0.7, root: 3 }); }
    // two long feelers
    for (const d of [-1, 1]) { const b = at(d * 12, -14), w = Math.sin(time * 1.9 + d) * 6; F.tube(along(b, [b[0] + d * 40 + w - m.vx * 0.12, b[1] - 20 + Math.cos(time * 1.5 + d) * 5 + (open ? 34 : 0)], d * -17, 9, 1.4, time + d), girth(9, 3, 1.4, 0.4), [C, 0xffb090], { k: 4, over: 0.8, root: 4 }); }
  });
  g.glow(...at(0, 2), 26, hot ? 0xffa050 : 0xff7a8a, 0.24 + k * 0.4 + pulse(time, 2) * 0.1);

  // the claws: a small one to feel with, and the one that snaps
  const S0 = X.pt(-side * 27, 3), S1 = X.pt(side * 28, 1);
  let gA = s > 0 ? -0.5 : Math.PI + 0.5, gP: P2 = [S1[0] + s * 17, S1[1] - 13 + Math.sin(time * 2) * 2], gO = 0.25 + pulse(time, 1.5) * 0.12, lA = s > 0 ? Math.PI + 0.4 : -0.4, lP: P2 = [S0[0] - s * 14, S0[1] - 8 + Math.cos(time * 2) * 2], lO = 0.35;
  if (open) { gA = s > 0 ? 0.5 : Math.PI - 0.5; gP = [S1[0] + s * 20, S1[1] + 20]; gO = 0.5; lP = [S0[0] - s * 14, S0[1] + 17]; lA = s > 0 ? Math.PI - 0.5 : 0.5; }
  else if (k > 0) { gP[1] -= k * 12; gO = 0.3 + k * 0.7; gP[0] -= s * k * 6; }
  if (A) {
    const c = Math.cos(A.a), z = Math.sin(A.a), kick = T >= 0 ? Math.exp(-T * 9) : 0;
    if (A.k === SNAP) { const w = T < 0 ? ease.outBack(clamp(K * 1.6, 0, 1)) : 1, r = 38 - (T < 0 ? K * 9 : 0) - kick * 13; gP = [lerp(gP[0], x + c * r, w), lerp(gP[1], Y + 6 + z * r * 0.8, w)]; gA = A.a; gO = T < 0 ? K : 0; if (T < 0 && K > 0.5) { gP[0] += Math.sin(time * 70) * 1.1; g.glow(gP[0] + c * 24, gP[1] + z * 24, 24 * K, 0xa0f4ff, 0.7 * K); } }
    else if (A.k === POKE) { const f = T < 0 ? -0.35 * K : Math.exp(-T * 5), r = 34 + f * 34; gP = [x + c * r - z * 9, Y + 6 + z * r + c * 9]; lP = [x + c * (r - 6) + z * 11, Y + 6 + z * (r - 6) - c * 11]; gA = lA = A.a; gO = T < 0 ? 0.7 : 0.05; lO = gO; }
    else if (A.k === RAIL) { const pull = T < 0 ? Math.sin(time * 44) * K * 1.6 : 0, u = 30 + (T < 0 ? 0 : Math.sin(clamp(T / 0.25, 0, 1) * Math.PI) * 10), h = T < 0 ? -4 : 14 * Math.exp(-T * 5); gP = [x + c * u - z * 5 + pull, y + 12 + z * u + c * 5 - h]; lP = [x + c * (u - 13) + z * 5, y + 12 + z * (u - 13) - c * 5 - h]; gA = lA = A.a; gO = lO = 0.12; }
    else if (A.k === FOOT) { gP[1] -= 14; lP[1] -= 12; gO = lO = 0.7; }
  }
  { const V = glide(e, 'claws', key, time, [gP[0] - x, gP[1] - y, lP[0] - x, lP[1] - y, near(e, 'gA', gA) * 40, gO * 40, near(e, 'lA', lA) * 40, lO * 40]); gP = [x + V[0], y + V[1]]; lP = [x + V[2], y + V[3]]; gA = V[4] / 40; gO = clamp(V[5] / 40, 0, 1.1); lA = V[6] / 40; lO = clamp(V[7] / 40, 0, 1.1); }
  mass(g, q, (F) => {
    const arm = (a: P2, b: P2, d: number, w: number) => F.tube(along(a, b, d * 8, 6), girth(6, w * 0.75, w * 0.5, w * 0.62), C, { m: SHELL, k: 6 });
    F.blob(...S0, 9, 8, 0, C, { m: SHELL, k: 5 }); arm(S0, lP, s, 9); pincer(F, lP[0], lP[1], lA, 0.66, lO, C, false, Math.cos(lA) >= 0 ? 1 : -1);
  });
  mass(g, q, (F) => {
    F.blob(...S1, 12, 11, 0, C, { m: SHELL, k: 6 }); F.tube(along(S1, gP, -s * 8, 6), girth(6, 10, 7, 9), [C, mix(C, 0xff9a4a, 0.25)], { m: SHELL, k: 7 }); pincer(F, gP[0], gP[1], gA, 1.2, gO, mix(C, 0xff9a4a, 0.25), true, Math.cos(gA) >= 0 ? 1 : -1);
  });
  // the foot that is on its way down, or has just come down: out from under it, over whoever is there
  if (march) for (const f of [...stood.filter((o) => time - o.t < 0.5 && time >= o.t).map((o) => [o.x, o.y, 0, o.i] as const), ...(A?.k === FOOT && T < 0 && A.v < 30 ? [[A.x, A.y, 1 - K, A.n] as const] : [])]) {
    const h = f[2] > 0 ? 44 * Math.min(1, f[2] * 2.2) : 0; leg(g, X.pt(f[3] & 1 ? 18 : -18, 8), [f[0], f[1] - h], 26 + h * 0.4, 13, C, q);
  }
  coat(g, e, x, y - 14, 76, hot ? 0xff8a4a : 0x7ad8e8, time, open);
  if (open) stars(g, x, y - 74, time);
};

// ---------------- the moray ----------------
const SKIN = [0xe09a3c, 0xe8703a], SPOT = 0x7a2c50, PALE = 0xffdf9a, FIN = 0xff5a86, GLOW = 0x6af4ff;
/** a length of it, laid through the points P. side: which way its belly lies; fin: how high the fin stands */
function coil(F: Flesh, P: P2[], w0: number, w1: number, side: number, time: number, hot: number, fin: number, charge: number) {
  const n = P.length - 1, W = (i: number) => lerp(w0, w1, i / n) * (1 + Math.sin(i * 1.3 - time * 4) * 0.025), N: P2[] = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-(b[1] - a[1]) / l) * side, ((b[0] - a[0]) / l) * side]; });
  const at = (i: number, v: number): P2 => [P[i][0] + N[i][0] * W(i) * v, P[i][1] + N[i][1] * W(i) * v], c = SKIN[hot], line = (v: number, a = 0) => P.slice(a).map((_, i) => at(i + a, v));
  // the fin first: a frill of skin, with rays in it
  if (fin > 0.05) { const h = (i: number) => (0.3 + 0.18 * Math.sin(i * 2.4 + time * 3)) * fin; F.tube(line(-0.44), P.map((_, i) => i < 2 ? 1 : Math.max(1, W(i) * h(i) * 0.72)), FIN, { k: 3 }); for (let i = 2; i <= n; i++) F.tube([at(i, -0.4), at(Math.min(n, i + 0), -0.5 - h(i) * 1.15)], [W(i) * 0.1 + 0.6, 0.4], mix(FIN, BONE, 0.4), { m: OS, k: 2 }); }
  F.tube(P, P.map((_, i) => W(i) / 2), c, { m: SCALE, k: 4, over: 1, root: 1 });
  F.paint(line(0.36), P.map((_, i) => W(i) * 0.2), PALE, 0.75); F.paint(line(-0.4), P.map((_, i) => W(i) * 0.1), SPOT, 0.4);
  { const d: P2 = [P[0][0] - P[1][0], P[0][1] - P[1][1]], l = Math.hypot(...d) || 1, w = w0; for (const [u, v, z] of [[0.2, -0.3, 0.17], [0.34, 0.02, 0.13], [0.1, 0.12, 0.12], [0.24, 0.3, 0.1]] as const) { const o = at(0, v); F.spot(o[0] + (d[0] / l) * w * u, o[1] + (d[1] / l) * w * u, w * z, SPOT, 0.6); } }
  // spots, and between them the lights it is charged with
  for (let i = 0; i < n; i++) {
    const w = W(i), v = i % 3 === 0 ? -0.18 : i % 3 === 1 ? 0.08 : -0.06, o = at(i, v), z = w * (0.12 + (i % 4) * 0.03); F.paint([o, [lerp(o[0], P[i + 1][0], 0.4), lerp(o[1], P[i + 1][1], 0.4)]], [z, z * 0.6], SPOT, 0.72); if (w > 12) F.spot(...at(i, v > 0 ? -0.26 : 0.18), z * 0.5, SPOT, 0.6);
    if (i % 2 === 0) { const b = at(i, 0.2), on = Math.max(0, Math.sin(time * (4 + charge * 9) - i * 0.8)) ** 2; F.spot(b[0], b[1], Math.max(0.9, w * 0.06), mix(GLOW, 0xffffff, on), 1); }
    if (w > 9) F.vein([at(i, 0.24), at(i, 0.48)], [0.6, 0.6], mix(PALE, 0xa05a50, 0.6), 0.6);
  }
  return (g: Gfx) => { for (let i = 0; i < n; i += 2) { const b = at(i, 0.2), on = Math.max(0, Math.sin(time * (4 + charge * 9) - i * 0.8)) ** 2; g.glow(b[0], b[1], 7 + W(i) * 0.3, GLOW, (0.12 + 0.3 * on) * (1 + charge)); } };
}
export function eel(g: Gfx, P: P2[], w0: number, w1: number, side: number, q: Tone, time: number, hot: number, fin = 1, charge = 0) { let light = (_: Gfx) => {}; mass(g, q, (F) => { light = coil(F, P, w0, w1, side, time, hot, fin, charge); }); light(g); }
export const bow = (a: P2, b: P2, c: P2, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]] as P2; });
/** its head: neck at 0, along +x, belly side down for fy = 1. gape 0 shut .. 1 all four ways open */
function jaws(F: Flesh, x: number, y: number, a: number, fy: number, gape: number, s: number, time: number, hot: number, charge: number) {
  const X = new Xf(null as unknown as Gfx, x, y, a, fy), c = SKIN[hot], RAW = 0xa8284e, hinge = (r: number) => { const o = X.pt(-3 * s, 0), Z = new Xf(null as unknown as Gfx, o[0], o[1], a + r * fy, fy); return (u: number, v: number): P2 => Z.pt(u * s, v * s); };
  const teeth = (Z: (u: number, v: number) => P2, us: number[], v: number, d: number, L: number) => { for (const u of us) F.tube([Z(u, v), Z(u + 0.8, v + d * L * 0.5), Z(u - 0.6, v + d * L)], [1.9 * s, 1.3 * s, 0.35], [mix(RAW, BONE, 0.5), BONE], { m: OS, k: 1.4 }); };
  // the two flaps at the sides: folded flat when it is shut
  if (gape > 0.12) { F.blob(...X.pt(2 * s, 0), 11 * s * (0.5 + gape * 0.5), 11 * s * (0.5 + gape * 0.5), 0, 0x4a0c2c, { k: 3 }); for (const d of [-1, 1]) { const Z = hinge(d * gape * 0.42); teeth(Z, [10, 16, 22], d * 4, d, 6); F.tube([Z(0, 0), Z(11, d * -2), Z(23, d * -1), Z(31, d * 1)], [5 * s, 5 * s, 3.4 * s, 0.6], [RAW, mix(RAW, 0xffa0a0, 0.3)], { m: MEAT, k: 3 }); } }
  const D = hinge(gape * 0.95), Uo = hinge(-gape * 0.72);
  // lower jaw
  teeth(D, [9, 14, 19, 24, 28], 3, -1, 8.4); F.tube([D(-11, 5), D(4, 7), D(19, 5.4), D(31, 3)], [7 * s, 6 * s, 4.4 * s, 1.6 * s], c, { m: SCALE, k: 4, over: 0.7, root: 5 }); F.paint([D(-8, 9), D(8, 10), D(27, 6)], [3 * s, 3 * s, 1.6 * s], PALE, 0.8);
  if (gape > 0.2) F.vein([D(0, 2), D(12, 2.6), D(24, 1.6)], [2 * s, 2.2 * s, 1 * s], 0xff7a94, 1);
  // upper jaw and skull, horns over it
  for (const [u, v, L, b] of [[-12, -9, 21, -2.6], [-3, -12, 17, -2.3], [-15, -2, 14, -2.9]] as const) { const o = Uo(u, v), r = a - gape * 0.72 * fy + b * fy; F.tube(along(o, [o[0] + Math.cos(r) * L * s, o[1] + Math.sin(r) * L * s], fy * 4, 5), girth(5, 4 * s, 2.4 * s, 0.4), [c, BONE], { m: OS, k: 5 }); }
  teeth(Uo, [8, 13, 18, 23, 28, 32], -1, 1, 9);
  F.tube([Uo(-13, -4), Uo(0, -7), Uo(13, -6), Uo(25, -4), Uo(34, -1.6)], [8.4 * s, 9.4 * s, 7 * s, 5 * s, 2.4 * s], c, { m: SCALE, k: 5, over: 0.8, root: 6 }); F.blob(...Uo(2, -12), 8 * s, 4 * s, a - gape * 0.72 * fy, mix(c, 0xffffff, 0.08), { m: SCALE, k: 5 });
  for (const [u, v, z] of [[-5, -8, 3.4], [7, -9, 2.6], [17, -6, 2.2], [3, -3, 2], [26, -4.4, 1.4]] as const) F.paint([Uo(u, v), Uo(u + 2, v + 0.6)], [z * s, z * 0.6 * s], SPOT, 0.72);
  // gills behind it
  for (let i = 0; i < 3; i++) F.gash([X.pt((-11 - i * 4.6) * s, (-6 + i) * s), X.pt((-13.6 - i * 4.6) * s, 0), X.pt((-12.6 - i * 4.6) * s, (6 - i) * s)], [0.4, 1.5 * s, 0.4], mix(RAW, GLOW, charge * 0.6), 1.6, charge);
}
/** whiskers over the snout, that spark */
function whiskers(g: Gfx, x: number, y: number, a: number, fy: number, gape: number, s: number, time: number, charge: number) {
  const o0 = new Xf(g, x, y, a, fy).pt(-3 * s, 0), Uo = new Xf(g, o0[0], o0[1], a - gape * 0.72 * fy, fy);
  for (const d of [0, 1]) { const o = Uo.pt((30 - d * 7) * s, (-5 - d * 2) * s), w = Math.sin(time * 3 + d * 2) * 5, r = a - (0.5 + d * 0.4) * fy, t: P2 = [o[0] + Math.cos(r) * 25 * s + w, o[1] + Math.sin(r) * 25 * s + w * 0.6]; curve(g, o, t, fy * 7, 2.4, 1, 0xffb070, 6, 0, 0, 1); g.rect(Math.round(t[0] - 1), Math.round(t[1] - 1), 3, 3, GLOW); g.glow(t[0], t[1], 13, GLOW, 0.4 + charge * 0.5 + 0.2 * Math.sin(time * 9 + d)); }
}
/** the hole it comes up through */
export function pool(g: Gfx, x: number, y: number, r: number, time: number, k = 1) {
  g.ellipse(x, y, r * k + 3, r * 0.46 * k + 2, 0x0a1626); g.ellipse(x, y, r * k, r * 0.46 * k, 0x145066); g.ellipse(x, y + 1, r * 0.8 * k, r * 0.32 * k, 0x0c2c44);
  for (let i = 0; i < 3; i++) { const f = (time * 0.5 + i / 3) % 1; g.ring(x, y, (r * 0.5 + f * r * 0.8) * k, 1.2, 0x9aeaf0, 0.7 * (1 - f), 0.46); }
}
/** a stretch of a line, from a to b of its whole length, in n steps */
function stretch(P: P2[], a: number, b: number, n: number): P2[] {
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = D[D.length - 1], o: P2[] = []; let j = 1;
  for (let i = 0; i <= n; i++) { const d = clamp(lerp(a, b, i / n), 0, 1) * L; while (j < P.length - 1 && D[j] < d) j++; const f = clamp((d - D[j - 1]) / (D[j] - D[j - 1] || 1), 0, 1); o.push([lerp(P[j - 1][0], P[j][0], f), lerp(P[j - 1][1], P[j][1], f)]); }
  return o;
}
/** a wave that runs down it, head to tail */
const swum = (P: P2[], time: number, amp: number, turns: number, speed: number): P2[] => P.map((p, i) => { const n = P.length - 1, a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = Math.sin(time * speed + (i / n) * turns) * amp * Math.sin((i / n) * Math.PI) ** 0.7; return [p[0] - ((b[1] - a[1]) / l) * w, p[1] + ((b[0] - a[0]) / l) * w]; });
/** where it is in its dive: down head first (1), below (2), or coming up again (3), and how far along */
function dived(e: Enemy, q: number): [number, number] {
  if (e.state !== 'strike' || e.pattern !== 1 || e.scene()) return [0, 0];
  const at = LEAPS.at[q], w = LEAP_W[q], down = at[0] + w - AIR - 0.9, land = at[at.length - 1] + w;
  if (e.t < down) return [1, clamp(e.t / down, 0, 1)];
  if (e.t < land + 0.9) return [2, 0];
  return e.t < land + 1.45 ? [3, clamp((e.t - land - 0.9) / 0.55, 0, 1)] : [0, 0];
}
/** the angle of its head, told so that it always turns over the top and never through its own neck */
const upright = (a: number) => { let r = Math.atan2(Math.sin(a), Math.cos(a)); if (r > Q) r -= TAU; return r; };
const splash = (g: Gfx, x: number, y: number, r: number, f: number) => { if (f <= 0 || f >= 1) return; for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.08 + (i / 8) * 0.84), d = r * (0.6 + 0.5 * ((i * 7) % 5) / 4) * ease.outCubic(f), h = Math.sin(f * Math.PI) * r * 0.5; g.rect(Math.round(x + Math.cos(a) * d * 1.3), Math.round(y + Math.sin(a) * d * 0.7 - h * 0.4 + f * f * r * 0.7), 2 + (i % 2), 3 - (i % 2), i & 1 ? 0xe8ffff : 0x8ae0e8, 1 - f * f); } g.ring(x, y, r * (0.5 + f), 1.6, 0xc8ffff, 0.8 * (1 - f), 0.46); };
export const moray: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), F = e.face, side = sideOf(e, Math.cos(F) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, [way, dip] = dived(e, hot);
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0 }), v = clamp(Math.hypot(m.vx, m.vy) / 90, 0, 1);
  const flood = (p: P2, r: number) => g.ellipse(p[0], p[1], r, r * 0.24, 0x145066);
  if (A?.k === BREACH && T > -AIR) {
    // over the top of everybody in one arch, then down, all of it; and head first into the water it has made there
    const O: P2 = [A.n, A.v], L: P2 = [A.x, A.y], c = L[0] >= O[0] ? 1 : -1, f = clamp((T + AIR) / AIR, 0, 1), fall = ease.inCubic(clamp((T - LENGTH_T + 0.2) / 0.2, 0, 1)), out = ease.inOutSine(clamp((T - LENGTH_T - 0.04) / 0.26, 0, 1)), H = lerp(150 - 34 * clamp(T / LENGTH_T, 0, 1), 4, fall), kick = T > 0 ? Math.sin(clamp(T / (LENGTH_T + 0.04), 0, 1) ** 1.5 * Math.PI) : 0;
    const jolt = T > LENGTH_T ? Math.exp(-(T - LENGTH_T) * 12) * 5 : 0, root: P2 = [O[0] + Math.sin(time * 9) * 5 * kick, O[1] - 58 * kick], full = swum(bow(root, L, [(O[0] + L[0]) / 2, Math.min(O[1], L[1]) - H], 18), time, T < 0 ? 5 : 3 + kick * 5 + jolt, 7, 11), P = stretch(full, out, Math.max(0.03, f), 16);
    pool(g, O[0], O[1] + 4, 32, time, 1 - out); if (T > 0) pool(g, L[0], L[1] + 3, 30, time, ease.outCubic(clamp(T / 0.25, 0, 1)));
    if (fall > 0.4) for (let i = 1; i < P.length; i++) g.beam(P[i - 1][0] + 2, P[i - 1][1] + 9, P[i][0] + 2, P[i][1] + 9, 26, 0x0a0614, 0.35);
    if (out < 0.96) { const h = P[P.length - 1], b = P[P.length - 3], a = Math.atan2(h[1] - b[1], h[0] - b[0]), under = clamp((T + 0.02) / 0.07, 0, 1), born = clamp((T + AIR) / 0.08, 0.35, 1); let light = (_: Gfx) => {}; mass(g, q, (B) => { light = coil(B, P, lerp(lerp(28, 13, clamp(T / 0.3, 0, 1)), 11, out), lerp(25, 14, out), c, time, hot, 1.2, 0.5); if (under < 1) jaws(B, h[0], h[1], a, c, 0.9 - under * 0.8, 1.1 * born * (1 - under * 0.7), time, hot, 0.5); }); light(g); }
    if (T > 0) { flood([L[0], L[1] + 8], 24); splash(g, L[0], L[1], 34, T / 0.5); } splash(g, O[0], O[1], 30, (T + AIR) / 0.5);
    if (out > 0.5) splash(g, L[0], L[1], 20, (out - 0.5) * 1.6);
    return;
  }
  // under water: a fin cutting through, and a bow wave
  if (way === 1) soft(e, 'finx', s * 62, time, 90);
  if (way === 2) {
    x += soft(e, 'finx', 0, time, 5);
    const d = soft(e, 'heading', Math.cos(A?.k === BREACH ? A.a : m.vx || m.vy ? Math.atan2(m.vy, m.vx) : F) >= 0 ? 1 : -1, time, 10), c = d >= 0 ? 1 : -1, up = soft(e, 'finup', 1, time, 9), fast = v; pool(g, x, y + 12, 30 + (A ? K * 12 : 0), time);
    if (fast > 0.2) for (let i = 3; i > 0; i--) { const X = x - m.vx * 0.055 * i, Y = y + 12 - m.vy * 0.055 * i; g.ellipse(X, Y, 25 - i * 4, 11 - i * 2, 0x145066, 0.8 - i * 0.2); g.ring(X, Y, 25 - i * 4, 1.3, 0x9aeaf0, 0.6 - i * 0.15, 0.46); }
    for (let i = 0; i < 6; i++) { const u = x - c * (i * 8 - 18) * Math.abs(d), w = Math.sin(time * 9 - i * 1.1), h = (18 - Math.abs(i - 1.4) * 3.6) * (0.86 + 0.14 * w) * up, b = y + 13 + w * 0.8; g.tri(u - c * 9, b, u + c * 6, b, u - c * (9 + w * 2), b - h, line(FIN)); g.tri(u - c * 7, b - 1, u + c * 4, b - 1, u - c * (8 + w * 2), b + 1.5 - h, FIN); }
    if (A) for (let i = 0; i < 5; i++) { const u = (time * 2 + i * 0.2) % 1; g.disc(x + Math.sin(i * 5) * 20, y + 12 - u * 12 * K, 2.4 * (1 - u), 0xc8ffff, 0.8 * K); }
    g.glow(x, y + 8, 40, GLOW, 0.4 + 0.2 * Math.sin(time * 14));
    return;
  }
  const charge = A?.k === NET ? 1 : k * 0.6 + hot * 0.2, comb = live && e.pattern === 4 && A?.k !== BITE;
  // the neck: up out of the water, back, and forward again to the head. It weighs from side to side, and never stands still
  const breathe = Math.sin(time * 1.8) * 2.4, weave = Math.sin(time * 1.15) * 7, rear = open ? -0.2 : 1 + k * 0.35;
  let H: P2 = [x + s * (15 - k * 16) + weave, y - 38 * rear - 8 + breathe + Math.cos(time * 2.3) * 2], a = (s > 0 ? 0.16 : -Math.PI - 0.16) + Math.sin(time * 1.15 + 0.9) * 0.1, gape = 0.12 + pulse(time, 1.4) * 0.08 + k * 0.5, mid: P2 = [x - s * (30 + k * 10) - weave * 0.6, y - 18 * rear], still = 0;
  if (open) { H = [x + s * 58 + Math.sin(time * 2.6) * 3, y + 22 + breathe * 0.6]; a = s > 0 ? 0.22 : -Math.PI - 0.22; gape = 0.5 + Math.sin(time * 6) * 0.1; mid = [x + s * 6, y - 26 + breathe * 3]; }
  else if (e.scene()) { H = [x + Math.sin(time * 3) * 4, y - 76]; a = -Q + s * 0.25; gape = 1; }
  else if (A?.k === BITE) {
    const c = Math.cos(A.a), z = Math.sin(A.a), back = ease.outCubic(clamp(K * 1.3, 0, 1)), go = T < 0 ? clamp((T + 0.08) / 0.08, 0, 1) : 1, home = ease.inOutSine(clamp((T - (A.n ? INNER_T + 0.24 : 0.14)) / 0.3, 0, 1)), hold = go * (1 - home); still = Math.max(back * (1 - home), hold);
    H = [lerp(lerp(H[0], x - c * 16, back * (1 - home)), x + c * 36, hold), lerp(lerp(H[1], y - 46, back * (1 - home)), y - 6 + z * 36, hold)]; a = lerp(upright(A.a), a, home); gape = T < 0 ? 0.3 + 0.7 * back * (1 - go) : T < 0.16 ? 0.05 : A.n && T < INNER_T + 0.24 ? clamp((T - 0.2) / 0.25, 0, 1) * 0.85 : 0.2; mid = [lerp(x - c * (34 + 14 * back * (1 - go)) - s * 8, mid[0], home), lerp(y - 40 * (1 - hold * 0.5), mid[1], home)];
    if (T < 0 && K > 0.6) H[0] += Math.sin(time * 60) * 1.2;
  } else if (A?.k === NET) { const throwing = T < 0 ? 0 : Math.exp(-T * 6); H = [x + s * (6 + throwing * 14) + weave * 0.5, y - 66 + throwing * 12 + Math.sin(time * 30) * (T < 0 ? 1.5 : 0.5)]; a = (s > 0 ? -Q + 0.55 : -Q - 0.55) + s * throwing * 0.5; gape = T < 0 ? 1 : 0.5; mid = [x - s * 34, y - 26]; }
  else if (comb) { H = [x + s * 26, y - 22 + breathe]; a = s > 0 ? 0.35 : -Math.PI - 0.35; gape = 0.3; mid = [x - s * 26 + Math.sin(time * 5) * 3, y - 66]; }
  // what is asked for, gone over to softly; the neck itself comes after the head like a rope
  const key = poseKey(e, A, s), was = glide(e, 'head', key, time, [H[0] - x, H[1] - y, gape * 60]), aim = glide(e, 'nod', key, time, [a * 60])[0] / 60; H = [was[0] + x, was[1] + y]; gape = clamp(was[2] / 60, 0.02, 1.1); a = aim;
  const loose = way ? 1 : 1 - still * 0.7, mx = spring(e, 'mx', mid[0], time, 10, 0.5), my = spring(e, 'my', mid[1], time, 10, 0.55); mid = [lerp(mid[0], mx, 0.85), lerp(mid[1], my, 0.85)];
  const fy = spring(e, 'flip', Math.cos(a) >= 0 ? 1 : -1, time, 22, 0.9), fin = fy >= 0 ? 1 : -1, foot = spring(e, 'foot', x + (H[0] >= x ? -1 : 1) * 12, time, 9, 0.9), tail: P2 = [foot, spring(e, 'footy', y + 26, time, 14, 1)], sunk = way === 1 ? ease.inOutSine(dip) : 0;
  pool(g, tail[0], tail[1], 38, time, way === 1 ? 1 - ease.inCubic(clamp((dip - 0.6) / 0.4, 0, 1)) : way === 3 ? ease.outBack(clamp(dip * 2.4, 0, 1)) : 1);
  // the rest of it, threading in and out of the water behind: each loop rises, runs back and goes under
  const turn = spring(e, 'loops', open ? s * 0.7 : s, time, 6, 0.9), run = ((time * 0.34 + m.walk * 0.05) % 1 + 1) % 1, shown = Math.abs(turn) * (way === 1 ? 1 - clamp(dip * 1.8, 0, 1) : way === 3 ? clamp(dip * 2 - 1, 0, 1) : 1);
  for (let i = 2; i >= 0; i--) {
    const p = (i + run) / 3, up = Math.sin(p * Math.PI) ** 0.75 * shown; if (up < 0.16) continue;
    const u = tail[0] - Math.sign(turn) * (30 + p * 98) - m.vx * 0.08 * p, w = lerp(27, 15, p), h = lerp(20, 10, p) * up, Y = tail[1] - 4 + p * 14, P = bow([u - w * 0.7, Y + 6], [u + w * 0.7, Y + 6], [u, Y + 6 - h * 2.3], 7);
    g.ellipse(u, Y + 7, w + 5, 6, 0x0c2c44); eel(g, P, w * 0.62 * Math.min(1, up + 0.3), w * 0.6 * Math.min(1, up + 0.3), 1, q, time + i, hot, 0.8, charge); g.ellipse(u, Y + 9, w + 3, 3.4, 0x145066); g.beam(u - w - 2, Y + 8, u + w + 2, Y + 8, 1.8, 0x9aeaf0, 0.6 * up);
  }
  // two curves: water to shoulder, shoulder to skull
  const M: P2 = [lerp(tail[0], H[0], 0.42) + (mid[0] - x) * 0.62, lerp(tail[1], H[1], 0.55) + (mid[1] - y) * 0.2], low = open || way ? 0 : clamp((H[1] - y + 14) / 26, 0, 1); M[1] = Math.min(M[1], y - 14 - 30 * low + (1 - low) * 99); let P = [...bow(tail, M, [tail[0] + (mid[0] - x) * 0.7, lerp(tail[1], M[1], 0.4)], 7), ...bow(M, [H[0] - Math.cos(a) * 9, H[1] - Math.sin(a) * 9], [mid[0], mid[1] - 12], 8).slice(1)];
  P[0] = [P[0][0], P[0][1] - 9]; P[1] = [P[1][0], Math.min(P[1][1], P[0][1] - 1)];
  P = swum(P, time, (3.4 + v * 2.5) * loose, 5.4, comb ? 9 : 3.4 + v * 3);
  let S = 1.16, w0 = 34, w1 = 25, E: P2 | null = null, bare = true;
  if (way === 1) {
    // head over, and down into the water in front of it; the whole neck runs after through the same hole
    E = [x + s * 62, y + 24]; const over = bow(P[P.length - 1], [E[0], E[1] + 6], [P[P.length - 1][0] + s * 42, P[P.length - 1][1] - 40], 10), all = [...P, ...over.slice(1)], len = (L: P2[]) => L.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0), 0), share = len(P) / len(all), head = lerp(share, 1, ease.inOutSine(clamp(dip / 0.55, 0, 1))), from = ease.inOutSine(clamp((dip - 0.34) / 0.66, 0, 1)) * 0.97;
    P = stretch(all, from, head, 15); const h = P[15], b = P[13]; if (dip > 0.04) { const t = upright(Math.atan2(h[1] - b[1], h[0] - b[0])), f = clamp(dip * 5, 0, 1); a = Math.abs(t - a) > 4 ? t : lerp(a, t, f); H = [lerp(H[0], h[0], f), lerp(H[1], h[1], f)]; }
    const gone = clamp((dip - 0.45) / 0.09, 0, 1); S *= 1 - gone * 0.7; bare = gone < 1; w0 = lerp(34, 12, sunk); w1 = lerp(25, 16, sunk); gape = lerp(gape, 0.1, clamp(dip * 4, 0, 1));
    pool(g, E[0], E[1], 32, time, ease.outBack(clamp(dip * 3 - 0.4, 0, 1)));
  } else if (way === 3) {
    // up again, nose first
    const f = ease.outCubic(dip), all = P; P = stretch(all, 0, Math.max(0.06, f), 15); const h = P[15], b = P[13], t = upright(Math.atan2(h[1] - b[1], h[0] - b[0])), z = clamp((f - 0.72) / 0.28, 0, 1); a = Math.abs(t - a) > 4 ? a : lerp(t, a, z); H = [lerp(h[0], H[0], z), lerp(h[1], H[1], z)]; gape = Math.max(gape, 0.8 * (1 - z));
  }
  let light = (_: Gfx) => {};
  mass(g, q, (B) => {
    light = coil(B, P, w0, w1, (open ? s > 0 : H[0] >= tail[0]) ? 1 : -1, time, hot, comb ? 1.7 + 0.2 * Math.sin(time * 26) : 0.9 + charge * 0.4, charge);
    // those it has swallowed push at the skin from inside; one has got an arm out
    if (sunk < 0.5) for (const [i, z, c, n] of [[4, 7, 0xc8a0c0, 0], [8, 6, 0x90b4c0, 1]] as const) { const o = P[i], w = Math.sin(time * 4 + n * 2) * 0.12; if (n === 0) limb(B, [o[0], o[1]], (H[0] >= x ? 0.5 : Math.PI - 0.5) + Math.sin(time * 2.2) * 0.35, 27, 0.8, 0.6 + Math.sin(time * 5) * 0.3, SKIN[hot], c, 4.6, 1); B.slab(o[0], o[1], 0.4 + w, [-z, -z, z, -z, z, z, -z, z], mix(SKIN[hot], c, 0.12), { m: SCALE, k: 9, rd: 3.4, bev: 4.4, dome: 0.7, over: 0.5 }); }
    // wounds, more of them the weaker it is
    const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const o = P[3 + i * 2] ?? P[3], b = P[4 + i * 2] ?? P[4], r = Math.atan2(b[1] - o[1], b[0] - o[0]) + 0.9, n: P2 = [Math.cos(r) * 9, Math.sin(r) * 9]; B.gash([[o[0] - n[0], o[1] - n[1]], o, [o[0] + n[0], o[1] + n[1]]], [0.4, 2.4, 0.4], 0x6a1234, 2.4); }
    if (bare) jaws(B, H[0], H[1], a, fy, gape, S, time, hot, charge);
  }, { rim: 0x5a8ac0 });
  light(g);
  if (!(way === 1 && dip > 0.8)) { g.beam(tail[0] - 22, tail[1] + 5, tail[0] + 22, tail[1] + 5, 3, 0xb8f4f4, 0.75 * (1 - low)); g.ellipse(tail[0], tail[1] + 9, 27, 6, 0x145066, 1 - low); }
  if (E) { flood([E[0], E[1] + 8], 24 * clamp(dip * 3 - 0.4, 0, 1)); splash(g, E[0], E[1], 32, (dip - 0.45) / 0.5); }
  if (way === 3) splash(g, tail[0], tail[1], 34, dip * 1.4);
  if (A?.k === BITE && A.n && T > INNER_T - 0.1) {
    // out of its throat: the other jaw, on a rope of muscle
    const c = Math.cos(A.a), z = Math.sin(A.a), f = T < INNER_T ? clamp((T - INNER_T + 0.07) / 0.07, 0, 1) : 1 - ease.inOutSine(clamp((T - INNER_T - 0.1) / 0.26, 0, 1)), E: P2 = [H[0] + (x + c * (A.n - 14) - H[0]) * f, H[1] + (y + z * (A.n - 14) - H[1]) * f];
    if (f > 0.05) mass(g, q, (B) => {
      const R = along([H[0] + c * 8, H[1] + z * 8], E, Math.sin(time * 26) * 5 * (1 - f), 12), o = T < INNER_T ? 0.8 : 0.1; B.tube(R, girth(12, 5, 5, 6), 0xc83a62, { m: MEAT, k: 3 });
      for (const d of [-1, 1]) { const J = new Xf(g, E[0], E[1], A.a + d * o * fin, fin); for (const u of [6, 11, 16]) B.tube([J.pt(u, d * 2), J.pt(u - 1, d * -5)], [2, 0.4], BONE, { m: OS, k: 1.4 }); B.tube([J.pt(-3, 0), J.pt(8, d * 6), J.pt(21, d * 1)], [5.4, 4.4, 0.8], [0xc83a62, 0xff8a94], { m: MEAT, k: 4 }); }
    });
  }
  if (bare) whiskers(g, H[0], H[1], a, fy, gape, S, time, charge);
  if (A?.k === NET && T < 0) { const o: P2 = [H[0] + Math.cos(a) * 26, H[1] + Math.sin(a) * 26]; g.glow(o[0], o[1], 34 * K + 10, GLOW, 0.9); }
  if (!way) coat(g, e, x, y - 14, 74, hot ? 0xffa050 : GLOW, time, open);
  if (open) stars(g, x, y - 66, time);
  void act; void METAL;
};
