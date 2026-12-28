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
import { curve, line, piece, reach, sideOf, taken, toned, type Tone } from './ruinsBoss';
import { AIR, shedK, submerged } from './tunnels';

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
  for (const [u, h, c] of [[-40, 11, 0xff7a72], [-34, 7, 0xffa070], [-26, 9, 0xff7a72], [8, 8, 0x6ad0a0], [14, 13, 0x6ad0a0], [21, 7, 0xa8f0b0], [38, 9, 0xffa070]] as const) { const b = X.pt(u, -H + 1), w = Math.sin(time * 1.5 + u) * 2; curve(g, b, [b[0] + w + (u < 0 ? -2 : 2), b[1] - h], w * 0.4, 5, 3.6, q(c), 4, 0, 0, 1.3); g.disc(b[0] + w + (u < 0 ? -2 : 2), b[1] - h, 2.6, q(mix(c, 0xffffff, 0.4))); }
}

// ---------------- the hermit ----------------
/** a claw: hinge at 0, along +x. open 0..1; the great one is the one that snaps */
export function claw(g: Gfx, x: number, y: number, a: number, s: number, open: number, c: number, q: Tone, great: boolean, fy: number) {
  const X = new Xf(g, x, y, a, fy), S = (p: number[]) => p.map((n) => n * s), lift = open * 0.85;
  // the lower half: palm and the fixed finger
  piece(X, S([-9, -7, 2, -12, 14, -10, 18, -2, 34, 2, 41, 8, 30, 12, 12, 13, -6, 9]), q(c), 1.8);
  X.poly2(S([-6, -6, 3, -10.6, 13, -9, 16, -3, 0, -2]), q(mix(c, 0xffffff, 0.3))); X.poly2(S([-5, 8, 12, 12, 30, 11, 38, 8, 14, 7, -4, 4]), q(mix(c, INK, 0.3)));
  for (const u of [19, 25, 31]) X.tri(u * s, 1.6 * s, (u + 2.4) * s, -3 * s, (u + 5) * s, 3 * s, q(BONE));
  // the finger that moves
  const h = X.pt(12 * s, -8 * s), Y = new Xf(g, h[0], h[1], a - lift * fy, fy);
  piece(Y, S([-3, -4, 8, -9, 20, -7, 30, 2, 27, 5, 16, 1, 6, 4, -3, 4]), q(mix(c, 0xffffff, 0.08)), 1.8);
  Y.poly2(S([-1, -3.4, 8, -7.6, 19, -6, 25, -1, 12, -3.6]), q(mix(c, 0xffffff, 0.36)));
  for (const u of [9, 15]) Y.tri(u * s, 1.6 * s, (u + 2.4) * s, 6.4 * s, (u + 5) * s, 1.2 * s, q(BONE));
  if (great) { // knobs, and scars across the back of the hand
    for (const [u, v] of [[-2, 0], [6, 3], [5, -6], [13, 5]] as const) { X.disc(u * s, v * s, 2.2 * s, q(mix(c, INK, 0.36))); X.disc((u - 0.5) * s, (v - 0.6) * s, 1.4 * s, q(0xffd0a0)); }
  }
  X.disc(12 * s, -8 * s, 3.4 * s, line(q(c))); X.disc(12 * s, -8 * s, 2.2 * s, q(0xffd0a0));
}
/** one jointed leg, from the body out and down to a point */
export function leg(g: Gfx, a: P2, b: P2, up: number, w: number, c: number, q: Tone) {
  const d = b[0] >= a[0] ? 1 : -1, K: P2 = [lerp(a[0], b[0], 0.52) + d * up * 0.12, Math.min(a[1], b[1]) - up];
  curve(g, a, K, d * -2, w, w * 0.78, q(c), 5, 0, 0, 1.7); curve(g, K, b, d * 5, w * 0.78, 1.3, q(mix(c, INK, 0.12)), 7, 0, 0, 1.6);
  g.disc(K[0], K[1], w * 0.52, line(q(c))); g.disc(K[0], K[1], w * 0.36, q(0xffc08a));
}
const feet = { P: [[-52, 34], [-39, 45], [-22, 52], [22, 52], [39, 45], [52, 34]] as P2[] };
/** the feet that have lately come down on somebody, for as long as they stand there */
const stood: { x: number; y: number; t: number; i: number }[] = [];
export const karka: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), F = e.face, side = sideOf(e, Math.cos(F) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, off = shedK(e), march = live && e.pattern === 2 ? 1 : 0, C = hot ? 0xff5a4a : 0xe0605a;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.2 : k * 0.16 - march * 0.1 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1);
  const up = open ? -7 : march ? 24 + Math.sin(time * 9) * 1.5 : live && e.pattern === 1 ? 5 : Math.sin(time * 2) * 1.4, Y = y - 2 - up + m.sq * 22, tilt = m.tilt * 0.5, X = new Xf(g, x, Y, tilt);
  // the ends of its legs: six of them, taking turns; on the march two of them stand where they last came down
  if (live && A?.k === FOOT && T >= 0 && (!stood.length || stood[stood.length - 1].i !== A.n || time - stood[stood.length - 1].t > 0.7)) { stood.push({ x: A.x, y: A.y, t: time, i: A.n }); if (stood.length > 2) stood.shift(); }
  const drawLeg = (i: number) => {
    const [u, w] = feet.P[i], d = u < 0 ? -1 : 1, ph = m.walk * 1.7 + i * 2.1, st = v > 0.05 && !march ? 1 : 0, spread = open ? 1.16 : march ? 1.12 : 1 + k * 0.05;
    const f: P2 = [x + u * spread + Math.sin(ph) * 7 * v, y + w * 0.62 + 14 - Math.max(0, Math.cos(ph)) * 8 * st + Math.sin(time * 1.7 + i) * 0.6];
    if (march) f[1] -= Math.max(0, Math.sin(time * 10 + i * 2.6)) * 9;
    leg(g, X.pt(u * 0.42, 6), f, open ? 4 : 19 + up * 0.5 - Math.abs(Math.abs(u) - 39) * 0.2, 7.4, C, q);
    void d;
  };
  g.ellipse(x, y + 32, 46, 15, 0x0a0614, 0.4, true);
  // the soft hind part: seen only when the car is off
  if (off > 0 || live && e.pattern === 1 || open) {
    const w = open ? 0.4 : 1, b: P2 = [x - s * 34 * w, Y - 20], P = curve(g, X.pt(0, -4), b, s * -14, 26, 11, q(0xf0a0a8), 9, 0.8, time);
    for (let i = 2; i < 9; i += 2) g.beam(P[i][0] - 3, P[i][1] - 8, P[i][0] + 3, P[i][1] + 8, 1.6, q(0xc86a88));
    curve(g, b, [b[0] + s * 13, b[1] - 9 + Math.sin(time * 5) * 2], s * 7, 10, 4, q(0xf0a0a8), 6);
  }
  drawLeg(0); drawLeg(5); drawLeg(1); drawLeg(4);
  // the car on its back
  const seat = X.pt(-side * 4, -31 + (open ? 4 : 0)), arms = A?.k === HANDS ? (T < 0 ? K : 1) : k * 0.5, lean = tilt * 1.4 - side * 0.05 + (open ? side * 0.1 : 0) + Math.sin(time * 1.3) * 0.012;
  if (off <= 0) wagon(g, seat[0], seat[1], lean, q, time, arms, hot * 0.7 + arms * 0.3, A?.k === HANDS ? clamp(K * 2, 0, 1) : 0);
  else if (off < 1) wagon(g, seat[0], seat[1] - off * 210, lean + off * 0.5, q, time, 0.8, hot * 0.7);
  drawLeg(2); drawLeg(3);

  // its shield: a broad ridged plate, chipped where it has been hit
  piece(X, [-32, 2, -28, -11, -12, -18, 13, -18, 29, -10, 32, 3, 24, 15, 9, 21, -10, 21, -25, 14], q(C), 2);
  X.poly2([-28, -9, -12, -16, 13, -16, 27, -9, 20, -7, -20, -7], q(mix(C, 0xffffff, 0.32))); X.poly2([-24, 13, -10, 20, 9, 20, 23, 14, 28, 6, 14, 12, -14, 12, -29, 5], q(mix(C, INK, 0.3)));
  for (const d of [-1, 1]) { X.poly2([d * 32, 1, d * 41, -5, d * 28, -7], line(q(C))); X.poly2([d * 31, 0, d * 38, -4, d * 29, -5], q(BONE)); for (const [u, w] of [[24, 9], [17, -11]] as const) { X.disc(d * u, w, 2.6, q(mix(C, INK, 0.34))); X.disc(d * u - 0.5, w - 0.6, 1.6, q(0xffc08a)); } }
  const chips = Math.floor(hurt * 5); for (let i = 0; i < chips; i++) { const [u, w] = [[-19, -4], [20, 2], [-14, 11], [13, -13], [-25, 5]][i]; piece(X, [u - 5, w - 2, u, w - 4, u + 5, w, u + 1, w + 4, u - 4, w + 3], q(0x5a1a34), 0.8); X.g.line(...X.pt(u + 4, w), ...X.pt(u + 9, w + 3), q(0x5a1a34), 1); }
  // the one it was, sunk in up to the shoulders
  piece(X, [-12, -5, -8, -11, 8, -11, 12, -5, 12, 9, 7, 14, -7, 14, -12, 9], q(0x5a1a34), 1); g.glow(...X.pt(0, 2), 26, hot ? 0xffa050 : 0xff7a8a, 0.24 + k * 0.4 + pulse(time, 2) * 0.1);
  { const c = X.pt(0, 1 + Math.sin(time * 2.6)); for (const d of [-1, 1]) g.beam(...X.pt(d * 11, 7), ...X.pt(d * 6, 4), 3, q(mix(C, INK, 0.2))); taken(g, c[0], c[1], tilt + Math.sin(time * 2.1) * 0.05, 7.4, 0xbcd0e0, q); }
  // mouth-feet, always moving, under it
  for (let i = -2; i <= 2; i++) { const b = X.pt(i * 5, 16), w = Math.sin(time * 6 + i * 1.7) * 2; curve(g, b, [b[0] + i * 1.6 + w, b[1] + 11 - Math.abs(i) * 1.4], w * 0.6, 4, 1.4, q(0xffa884), 4, 0, 0, 1.2); }
  // two long feelers
  for (const d of [-1, 1]) { const b = X.pt(d * 13, -15), w = Math.sin(time * 1.9 + d) * 6; curve(g, b, [b[0] + d * 40 + w - m.vx * 0.12, b[1] - 20 + Math.cos(time * 1.5 + d) * 5 + (open ? 34 : 0)], d * -17, 2.8, 1, q(0xffb090), 9, 1.4, time + d, 1.1); }

  // the claws: a small one to feel with, and the one that snaps
  const S0 = X.pt(-s * 27, 3), S1 = X.pt(s * 28, 1);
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
  const arm = (a: P2, b: P2, d: number, w: number) => curve(g, a, b, d * 8, w, w * 0.82, q(C), 6, 0, 0, 1.8);
  arm(S0, lP, s, 8); claw(g, lP[0], lP[1], lA, 0.62, lO, C, q, false, Math.cos(lA) >= 0 ? 1 : -1);
  arm(S1, gP, -s, 12); claw(g, gP[0], gP[1], gA, 1.16, gO, mix(C, 0xff9a4a, 0.25), q, true, Math.cos(gA) >= 0 ? 1 : -1);
  // the foot that is on its way down, or has just come down: out from under it, over whoever is there
  if (march) for (const f of [...stood.filter((o) => time - o.t < 0.5 && time >= o.t).map((o) => [o.x, o.y, 0, o.i] as const), ...(A?.k === FOOT && T < 0 && A.v < 30 ? [[A.x, A.y, 1 - K, A.n] as const] : [])]) {
    const h = f[2] > 0 ? 44 * Math.min(1, f[2] * 2.2) : 0; leg(g, X.pt(f[3] & 1 ? 18 : -18, 8), [f[0], f[1] - h], 26 + h * 0.4, 9.5, C, q);
  }
  coat(g, e, x, y - 14, 76, hot ? 0xff8a4a : 0x7ad8e8, time, open);
  if (open) stars(g, x, y - 74, time);
};

// ---------------- the moray ----------------
const SKIN = [0xe09a3c, 0xe8703a], SPOT = 0x7a2c50, PALE = 0xffdf9a, FIN = 0xff5a86, GLOW = 0x6af4ff;
/** a length of it, drawn through the points P. side: which way its belly lies; fin: how high the fin stands */
export function eel(g: Gfx, P: P2[], w0: number, w1: number, side: number, q: Tone, time: number, hot: number, fin = 1, charge = 0) {
  const n = P.length - 1, W = (i: number) => lerp(w0, w1, i / n) * (1 + Math.sin(i * 1.3 - time * 4) * 0.025), N: P2[] = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-(b[1] - a[1]) / l) * side, ((b[0] - a[0]) / l) * side]; });
  const at = (i: number, v: number): P2 => [P[i][0] + N[i][0] * W(i) * v, P[i][1] + N[i][1] * W(i) * v], c = SKIN[hot];
  // the fin first: rays with skin between them
  if (fin > 0.05) for (let i = 0; i < n; i++) {
    const h = (0.34 + 0.16 * Math.sin(i * 2.4 + time * 3)) * fin, t0 = at(i, -0.45), t1 = at(i + 1, -0.45), u0 = at(i, -0.5 - h), u1 = at(i + 1, -0.5 - h * 0.62);
    g.poly([...t0, ...u0, ...u1, ...t1], line(q(FIN))); g.poly([...at(i, -0.45), ...at(i, -0.47 - h * 0.86), ...at(i + 1, -0.47 - h * 0.5), ...at(i + 1, -0.45)], q(FIN)); g.beam(...t0, ...u0, 1.5, q(mix(FIN, 0xffffff, 0.45)));
  }
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], W(i) + 3.6, line(q(c)));
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], W(i), q(mix(c, INK, 0.2)));
  for (let i = 0; i < n; i++) g.beam(...at(i, -0.1), ...at(i + 1, -0.1), W(i) * 0.72, q(c));
  for (let i = 0; i < n; i++) g.beam(...at(i, 0.33), ...at(i + 1, 0.33), W(i) * 0.28, q(PALE));
  for (let i = 0; i < n; i++) g.beam(...at(i, -0.37), ...at(i + 1, -0.37), W(i) * 0.1, q(mix(c, 0xffffff, 0.45)));
  // spots, and between them the lights it is charged with
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), w = W(i), v = i % 3 === 0 ? -0.2 : i % 3 === 1 ? 0.06 : -0.06, o = at(i, v), z = w * (0.15 + (i % 4) * 0.025);
    const X = new Xf(g, o[0], o[1], a + 0.3 * (i % 2 ? 1 : -1)); X.poly2([-z, -z * 0.6, z * 0.4, -z, z * 1.1, z * 0.1, z * 0.2, z * 0.9, -z * 0.9, z * 0.5], q(SPOT));
    if (i % 2 === 0) { const b = at(i, 0.2), on = Math.max(0, Math.sin(time * (4 + charge * 9) - i * 0.8)) ** 2, r = Math.max(1, w * 0.06); g.rect(Math.round(b[0] - r), Math.round(b[1] - r), Math.round(r * 2), Math.round(r * 2), q(mix(GLOW, 0xffffff, on))); g.glow(b[0], b[1], 7 + w * 0.3, GLOW, (0.12 + 0.3 * on) * (1 + charge)); }
    // ribs of the skin on the belly
    if (w > 9) g.line(...at(i, 0.22), ...at(i, 0.46), q(mix(PALE, 0xa05a50, 0.5)), 1);
  }
}
export const bow = (a: P2, b: P2, c: P2, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]] as P2; });
/** its head: neck at 0, along +x, belly side down for fy = 1. gape 0 shut .. 1 all four ways open */
export function maw(g: Gfx, x: number, y: number, a: number, fy: number, gape: number, s: number, q: Tone, time: number, hot: number, charge = 0) {
  const X = new Xf(g, x, y, a, fy), S = (p: number[]) => p.map((n) => n * s), c = SKIN[hot], RAW = 0xa8284e;
  const teeth = (Z: Xf, us: number[], v: number, d: number, L: number) => { for (const u of us) { Z.tri((u - 1.8) * s, v * s, (u + 0.6) * s, (v + d * L) * s, (u + 2.6) * s, v * s, line(q(BONE))); Z.tri((u - 1) * s, v * s, (u + 0.5) * s, (v + d * (L - 1.2)) * s, (u + 1.8) * s, v * s, q(BONE)); } };
  const hinge = (r: number) => { const o = X.pt(-3 * s, 0); return new Xf(g, o[0], o[1], a + r * fy, fy); };
  // the two flaps at the sides: folded flat when it is shut
  if (gape > 0.12) {
    g.disc(...X.pt(2 * s, 0), 11 * s * (0.5 + gape * 0.5), line(q(RAW))); g.disc(...X.pt(2 * s, 0), 9.6 * s * (0.5 + gape * 0.5), q(0x3c0a26));
    for (const d of [-1, 1]) { const Z = hinge(d * gape * 0.42); piece(Z, S([0, d * -3, 11, d * -8, 25, d * -5, 30, 0, 24, d * 3, 8, d * 3]), q(mix(RAW, d < 0 ? 0xffffff : INK, 0.12)), 1.5); teeth(Z, [10, 16, 22], d * 3, d, 5); }
  }
  // lower jaw
  const D = hinge(gape * 0.95), Uo = hinge(-gape * 0.72);
  piece(D, S([-11, 0, 6, 1, 24, 0, 31, 3, 27, 8, 8, 12, -13, 11]), q(mix(c, INK, 0.1)), 1.8); D.poly2(S([-9, 7, 8, 10.6, 26, 7, 29, 4, 8, 6]), q(PALE)); D.poly2(S([-4, 1, 6, 1.6, 24, 1, 6, 4]), q(RAW)); teeth(D, [9, 15, 21, 27], 1, -1, 6.4);
  // upper jaw and skull
  piece(Uo, S([-16, -10, -5, -16, 12, -13, 27, -7, 34, -2, 31, 1, 6, 1, -14, 3]), q(c), 1.8);
  Uo.poly2(S([-14, -9, -5, -14.4, 12, -11.6, 25, -6.4, 10, -8, -12, -6]), q(mix(c, 0xffffff, 0.4))); Uo.poly2(S([-2, 0.6, 30, 0.6, 24, -1.6, 0, -2]), q(RAW));
  for (const [u, v, z] of [[-4, -6, 3], [6, -8, 2.4], [15, -5, 2.2], [3, -3, 1.8]] as const) Uo.poly2(S([u - z, v - z * 0.6, u + z * 0.5, v - z, u + z, v + z * 0.4, u - z * 0.4, v + z * 0.8]), q(SPOT));
  teeth(Uo, [8, 14, 20, 26, 31], 0.6, 1, 7);
  // horns over the snout, whiskers that spark, gills behind
  for (const [u, L, b] of [[-10, 15, -2.5], [0, 11, -2.2]] as const) { const o = Uo.pt(u * s, -13 * s), r = a + (b) * fy; curve(g, o, [o[0] + Math.cos(r) * L * s, o[1] + Math.sin(r) * L * s], fy * 3, 5 * s, 1.2, q(BONE), 5, 0, 0, 1.4); }
  for (const d of [0, 1]) { const o = Uo.pt((28 - d * 7) * s, (-5 - d * 2) * s), w = Math.sin(time * 3 + d * 2) * 5, r = a - (0.5 + d * 0.4) * fy, t: P2 = [o[0] + Math.cos(r) * 25 * s + w, o[1] + Math.sin(r) * 25 * s + w * 0.6]; curve(g, o, t, fy * 7, 2.4, 1, q(0xffb070), 6, 0, 0, 1); g.rect(Math.round(t[0] - 1), Math.round(t[1] - 1), 3, 3, GLOW); g.glow(t[0], t[1], 13, GLOW, 0.4 + charge * 0.5 + 0.2 * Math.sin(time * 9 + d)); }
  for (let i = 0; i < 3; i++) { X.g.beam(...X.pt((-13 - i * 4) * s, (-5 + i) * s), ...X.pt((-15 - i * 4) * s, (6 - i) * s), 2.6 * s, line(q(c))); X.g.beam(...X.pt((-13 - i * 4) * s, (-4 + i) * s), ...X.pt((-15 - i * 4) * s, (5 - i) * s), 1.2 * s, q(mix(RAW, GLOW, charge * 0.6))); }
}
/** the hole it comes up through */
export function pool(g: Gfx, x: number, y: number, r: number, time: number, k = 1) {
  g.ellipse(x, y, r * k + 3, r * 0.46 * k + 2, 0x0a1626); g.ellipse(x, y, r * k, r * 0.46 * k, 0x145066); g.ellipse(x, y + 1, r * 0.8 * k, r * 0.32 * k, 0x0c2c44);
  for (let i = 0; i < 3; i++) { const f = (time * 0.5 + i / 3) % 1; g.ring(x, y, (r * 0.5 + f * r * 0.8) * k, 1.2, 0x9aeaf0, 0.7 * (1 - f), 0.46); }
}
export const moray: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), F = e.face, side = sideOf(e, Math.cos(F) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, sunk = submerged(e), base: P2 = [x, y + 26];
  rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0 });
  // under water: a fin cutting through, and a bow wave
  if (sunk >= 1) {
    const d = A?.k === BREACH ? A.a : F, c = Math.cos(d) >= 0 ? 1 : -1; pool(g, x, y + 12, 30, time);
    for (let i = 0; i < 5; i++) { const u = x - c * (i * 8 - 16), h = (17 - Math.abs(i - 1.4) * 4) * (0.9 + 0.1 * Math.sin(time * 9 + i)); g.tri(u - c * 9, y + 13, u + c * 6, y + 13, u - c * 8, y + 13 - h, line(FIN)); g.tri(u - c * 7, y + 12, u + c * 4, y + 12, u - c * 7, y + 14.5 - h, FIN); }
    g.glow(x, y + 8, 40, GLOW, 0.4 + 0.2 * Math.sin(time * 14));
    return;
  }
  const charge = A?.k === NET ? 1 : k * 0.6 + hot * 0.2, comb = live && e.pattern === 4 && A?.k !== BITE;
  if (A?.k === BREACH && T > -AIR) {
    // over the top of everybody in one arch, then down, all of it
    const O: P2 = [A.n, A.v], L: P2 = [A.x, A.y], c = L[0] >= O[0] ? 1 : -1, f = clamp((T + AIR) / AIR, 0, 1), fall = ease.inCubic(clamp((T - LENGTH_T + 0.16) / 0.16, 0, 1)), out = ease.inOutSine(clamp((T - LENGTH_T - 0.08) / 0.3, 0, 1)), H = lerp(150, 6, fall);
    const full = bow(O, L, [(O[0] + L[0]) / 2, Math.min(O[1], L[1]) - H], 18), n = Math.max(2, Math.round(18 * f)), P = full.slice(Math.round(out * 15), n + 1);
    pool(g, O[0], O[1] + 4, 32, time, 1 - out * 0.6);
    if (fall > 0.4) for (let i = 1; i < P.length; i++) g.beam(P[i - 1][0] + 2, P[i - 1][1] + 9, P[i][0] + 2, P[i][1] + 9, 26, 0x0a0614, 0.35);
    if (P.length > 2) { eel(g, P, 28, 25, c, q, time, hot, 1.2, 0.5); const h = P[P.length - 1], b = P[P.length - 2], a = Math.atan2(h[1] - b[1], h[0] - b[0]); if (out < 0.6) maw(g, h[0], h[1], a, c, T < 0 ? 0.9 : 0.15 + 0.1 * Math.sin(time * 14), 1.1, q, time, hot, 0.5); }
    return;
  }
  // the neck: up out of the water, back, and forward again to the head
  const breathe = Math.sin(time * 1.8) * 2, rear = open ? -0.2 : 1 + k * 0.35;
  let H: P2 = [x + s * (15 - k * 16) + side * 3, y - 38 * rear - 8 + breathe], a = s > 0 ? 0.16 : Math.PI - 0.16, gape = 0.12 + pulse(time, 1.4) * 0.08 + k * 0.5, mid: P2 = [x - s * (30 + k * 10), y - 18 * rear];
  if (open) { H = [x + s * 40, y + 20 + breathe]; a = s > 0 ? 0.3 : Math.PI - 0.3; gape = 0.5 + Math.sin(time * 6) * 0.1; mid = [x - s * 6, y - 44]; }
  else if (e.scene()) { H = [x, y - 76]; a = -Q + s * 0.25; gape = 1; }
  else if (A?.k === BITE) {
    const c = Math.cos(A.a), z = Math.sin(A.a), back = ease.outCubic(clamp(K * 1.3, 0, 1)), go = T < 0 ? clamp((T + 0.08) / 0.08, 0, 1) : 1, home = ease.inOutSine(clamp((T - (A.n ? INNER_T + 0.24 : 0.14)) / 0.2, 0, 1)), hold = go * (1 - home);
    H = [lerp(lerp(H[0], x - c * 16, back), x + c * 36, hold), lerp(lerp(H[1], y - 46, back), y - 6 + z * 36, hold)]; a = A.a; gape = T < 0 ? 0.3 + 0.7 * back * (1 - go) : T < 0.16 ? 0.05 : A.n && T < INNER_T + 0.24 ? clamp((T - 0.2) / 0.25, 0, 1) * 0.85 : 0.2; mid = [x - c * 34 - s * 8, y - 40 * (1 - hold * 0.5)];
    if (T < 0 && K > 0.6) H[0] += Math.sin(time * 60) * 1.2;
  } else if (A?.k === NET) { H = [x + s * 6, y - 66 + Math.sin(time * 30) * (T < 0 ? 1.5 : 0.6)]; a = -Q + s * 0.55; gape = T < 0 ? 1 : 0.5; mid = [x - s * 34, y - 26]; }
  else if (comb) { H = [x + s * 26, y - 22]; a = s > 0 ? 0.35 : Math.PI - 0.35; gape = 0.3; mid = [x - s * 26, y - 66]; }
  const fy = Math.cos(a) >= 0 ? 1 : -1, tail: P2 = [x + (H[0] >= x ? -1 : 1) * 12, base[1]];
  pool(g, tail[0], tail[1], 38, time);
  // loops of it lying farther off, going in and out of the water
  for (const [u, v, w, h] of [[-s * 58, 20, 27, 17], [-s * 92, 30, 20, 11]] as const) { const r = h + Math.sin(time * 1.6 + u) * 3 - (open ? 5 : 0), P = bow([x + u - w * 0.7, y + v + 6], [x + u + w * 0.7, y + v + 6], [x + u, y + v + 6 - r * 2.3], 7); g.ellipse(x + u, y + v + 7, w + 5, 6, 0x0c2c44); eel(g, P, w * 0.62, w * 0.6, 1, q, time + u, hot, 0.8, charge); g.beam(x + u - w, y + v + 8, x + u + w, y + v + 8, 2.4, 0x9aeaf0, 0.6); }
  // two curves: water to shoulder, shoulder to skull
  const M: P2 = [lerp(tail[0], H[0], 0.42) + (mid[0] - x) * 0.62, lerp(tail[1], H[1], 0.55) + (mid[1] - y) * 0.2], P = [...bow(tail, M, [tail[0] + (mid[0] - x) * 0.7, lerp(tail[1], M[1], 0.4)], 7), ...bow(M, [H[0] - Math.cos(a) * 9, H[1] - Math.sin(a) * 9], [mid[0], mid[1] - 12], 8).slice(1)];
  eel(g, P, 33, 25, H[0] >= tail[0] || open ? 1 : -1, q, time, hot, comb ? 1.7 + 0.2 * Math.sin(time * 26) : 0.9 + charge * 0.4, charge);
  g.beam(tail[0] - 22, tail[1] + 5, tail[0] + 22, tail[1] + 5, 3, 0xb8f4f4, 0.75); g.ellipse(tail[0], tail[1] + 9, 27, 6, 0x145066);
  // those it has swallowed push at the skin from inside; one has got an arm out
  for (const [i, z, c, n] of [[4, 6.4, 0xc8a0c0, 0], [8, 5.6, 0x90b4c0, 1]] as const) { const o = P[i], w = Math.sin(time * 4 + n * 2) * 0.12; if (n === 0) reach(g, [o[0], o[1]], (H[0] >= x ? 0.5 : Math.PI - 0.5) + Math.sin(time * 2.2) * 0.35, 21, 0.8, 0.6 + Math.sin(time * 5) * 0.3, c, q, 3); taken(g, o[0], o[1], 0.4 + w, z, c, q); const Z = new Xf(g, o[0], o[1], 0.4 + w); piece(Z, [-z - 3, z + 2, -z - 2, 0, -z * 0.2, z * 0.3, z * 0.6, -z * 0.1, z + 3, z * 0.4, z + 2, z + 3], q(mix(SKIN[hot], INK, 0.1)), 1.1); }
  // wounds, more of them the weaker it is
  const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const o = P[3 + i * 2] ?? P[3], b = P[4 + i * 2] ?? P[4], r = Math.atan2(b[1] - o[1], b[0] - o[0]) + 0.9, Z = new Xf(g, o[0], o[1], r); piece(Z, [-9, 0, -2, -2.6, 8, -0.6, 1, 2.4], q(0x6a1234), 0.8); }
  if (A?.k === BITE && A.n && T > INNER_T - 0.1) {
    // out of its throat: the other jaw, on a rope of muscle
    const c = Math.cos(A.a), z = Math.sin(A.a), f = T < INNER_T ? clamp((T - INNER_T + 0.07) / 0.07, 0, 1) : 1 - ease.inOutSine(clamp((T - INNER_T - 0.1) / 0.26, 0, 1)), E: P2 = [H[0] + (x + c * (A.n - 14) - H[0]) * f, H[1] + (y + z * (A.n - 14) - H[1]) * f];
    maw(g, H[0], H[1], a, fy, gape, 1.12, q, time, hot, charge);
    if (f > 0.05) { const R = curve(g, [H[0] + c * 6, H[1] + z * 6], E, Math.sin(time * 26) * 5 * (1 - f), 12, 9, q(0xc83a62), 12); for (let i = 1; i < 12; i += 2) g.beam(R[i][0] - z * 4, R[i][1] + c * 4, R[i][0] + z * 4, R[i][1] - c * 4, 1.4, q(0xffa0a8)); const Z = new Xf(g, E[0], E[1], A.a, fy), o = T < INNER_T ? 0.8 : 0.1; for (const d of [-1, 1]) { const J = new Xf(g, E[0], E[1], A.a + d * o * fy, fy); piece(J, [-5, d * 1, -3, d * 8, 8, d * 9, 20, d * 2, 14, d * 1], q(mix(0xc83a62, d < 0 ? 0xffffff : INK, 0.14)), 1.5); for (const u of [5, 10, 15]) J.tri(u - 1.6, d * 1.6, u + 0.6, d * -4, u + 2.4, d * 1.6, q(BONE)); } void Z; }
  } else maw(g, H[0], H[1], a, fy, gape, 1.12, q, time, hot, charge);
  if (A?.k === NET && T < 0) { const o: P2 = [H[0] + Math.cos(a) * 26, H[1] + Math.sin(a) * 26]; g.glow(o[0], o[1], 34 * K + 10, GLOW, 0.9); }
  coat(g, e, x, y - 14, 74, hot ? 0xffa050 : GLOW, time, open);
  if (open) stars(g, x, y - 66, time);
  void act; void TAU;
};
