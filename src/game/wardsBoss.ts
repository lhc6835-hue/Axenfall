// The two great mutants of the quarantine ward.
//   집도의 세룸: it hangs in the middle of its own arms, eight of them, each ending in something sharp. The gown still fits.
//     Down the front it has opened itself and never quite closed the seam: it is held by clamps, and somebody is feeling
//     about from inside. Jars of what it took hang under its shoulders, and tubes lead from them back into it.
//   실험체 오메가: two that were grown in one tank. One half is flesh and bone, the other clear jelly with people adrift in it,
//     and where they meet there are teeth from top to bottom. One arm that is whatever is needed, one long sting.
// Flat colour, a dark line of its own hue round every part, no faces.
import { glide, poseKey, soft } from './supple';
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body } from './boss';
import { doing, type P2 } from './blows';
import { coat, rigOf, stars } from './figures';
import type { Enemy } from './enemies';
import { BONE as OS, CLOTH, Flesh, GEL, MEAT as RED, METAL, SCALE, SKIN, along, girth, mass } from './flesh';
import { limb, line, seam, sideOf, sunken, toned, type Tone } from './ruinsBoss';
import { CAGE, CLEAVE, CLV_A, CLV_R, DRAG_T, DRUM, GULP, HALVES, HAMMER, KNIFE, LANCE, LAN_L, RAKE, SHUT_T, SPIKES, STAB, STING, footAt, halfAt } from './surgery';
import { climbed } from './wards';

const Q = Math.PI / 2, INK = 0x180a24, BONE = 0xf4e6cc, STEEL = 0xc4d4e4, MEAT = 0xd84a68;


// ---------------- the surgeon's arms ----------------
/** 0 a knife, 1 a hook, 2 a needle, 3 a clamp: grown into the bone, not held by it */
export function graft(F: Flesh, x: number, y: number, a: number, kind: number, s: number, fy = 1) {
  const X = new Xf(null as unknown as Gfx, x, y, a, fy), P = (u: number, v: number): P2 => X.pt(u * s, v * s), S = (p: number[]) => p.map((n) => n * s), o = { m: METAL, k: 1.6, fy, bev: 1.8, over: 0.9 };
  F.blob(...P(-1, 0), 4.6 * s, 3.8 * s, a, 0x3ab8a8, { k: 3 });
  if (kind === 0) { F.slab(x, y, a, S([0, -2.4, 8, -5, 21, 1.8, 9, 3, 0, 2.4]), STEEL, o); F.paint([P(9, 2), P(19, 1.4)], [1 * s, 0.5], MEAT, 0.8); }
  else if (kind === 1) F.tube([P(0, 0), P(8, -2), P(15, 1), P(16, 7), P(12, 11)], [2.4 * s, 2 * s, 2 * s, 1.5 * s, 0.4], STEEL, o);
  else if (kind === 2) { F.tube([P(1, 0), P(10, 0)], [3.6 * s, 3.4 * s], 0xffb850, { m: GEL, k: 1.6, over: 0.9 }); F.tube([P(9, 0), P(26, 0)], [1.3 * s, 0.4], 0xe8f0ff, { m: METAL, k: 1 }); }
  else for (const d of [-1, 1]) F.tube([P(0, d), P(7, d * 4.4), P(14, d * 3.4), P(18, d * 0.6)], [2 * s, 1.7 * s, 1.4 * s, 0.4], STEEL, o);
}
export function tool(g: Gfx, x: number, y: number, a: number, kind: number, s: number, q: Tone, fy = 1) { mass(g, q, (F) => graft(F, x, y, a, kind, s, fy)); }
/** one arm: shoulder a, tip b, the elbow `up` over them. Bone, with the sinew that works it, and too long by half */
export function sinew(F: Flesh, a: P2, b: P2, up: number, w: number, kind: number, side = 0, over = 0) {
  const K: P2 = [lerp(a[0], b[0], 0.46) + side, Math.min(a[1], b[1]) * 0.6 + Math.max(a[1], b[1]) * 0.4 - up], r = Math.atan2(b[1] - K[1], b[0] - K[0]), L = kind === 2 ? 22 : 15, W: P2 = [b[0] - Math.cos(r) * L, b[1] - Math.sin(r) * L], o = { m: RED, k: 4, over, root: 6 }, PALE = 0xe0b8b4;
  F.tube(along(a, K, side * 0.5, 5), girth(5, w * 0.92, w * 0.42, w * 0.6), [0xc05a74, PALE], o); F.tube(along(K, W, side * -0.35, 6), girth(6, w * 0.62, w * 0.5, w * 0.3, w * 0.4), [PALE, 0xc87a88], o);
  F.vein([a, [(a[0] + K[0]) / 2 + side * 0.2, (a[1] + K[1]) / 2 + w * 0.3], K, [(K[0] + W[0]) / 2, (K[1] + W[1]) / 2], W], [1.2, 0.9, 1.3, 0.8, 0.8], 0xa02850, 0.8);
  F.tube([K, [K[0] + side * 0.5, K[1] - w * 1.3]], [w * 0.4, 0.4], BONE, { m: OS, k: 3 });
  graft(F, W[0], W[1], r, kind, 1, Math.cos(r) >= 0 ? 1 : -1); return W;
}
export function surgeon(g: Gfx, a: P2, b: P2, up: number, w: number, kind: number, q: Tone, side = 0) { let W: P2 = b; mass(g, q, (F) => { W = sinew(F, a, b, up, w, kind, side); }); return W; }
/** where each tip stands: it stays put until the body has gone on without it, and then steps */
interface Step { P: P2[]; F: P2[]; G: P2[]; t: number[]; at: number }
const steps = new WeakMap<Enemy, Step>();
const HOME: P2[] = [[-66, 2], [-50, 28], [-24, 41], [-70, -24], [70, -24], [24, 41], [50, 28], [66, 2]];
const TOOLS = [0, 1, 2, 3, 0, 2, 1, 0];
function stepped(e: Enemy, x: number, y: number, vx: number, vy: number, time: number) {
  let s = steps.get(e);
  if (!s || time < s.at || time - s.at > 0.5) { const P = HOME.map(([u, v]) => [x + u, y + v] as P2); steps.set(e, (s = { P, F: P.map((p) => [...p] as P2), G: P.map((p) => [...p] as P2), t: P.map(() => 1), at: time })); }
  const dt = time - s.at; s.at = time;
  for (let i = 0; i < 8; i++) {
    if (s.t[i] < 1) { s.t[i] = Math.min(1, s.t[i] + dt / 0.17); const f = ease.inOutSine(s.t[i]); s.P[i] = [lerp(s.F[i][0], s.G[i][0], f), lerp(s.F[i][1], s.G[i][1], f)]; continue; }
    const X = x + HOME[i][0] + clamp(vx, -120, 120) * 0.16, Y = y + HOME[i][1] + clamp(vy, -120, 120) * 0.12, d = Math.hypot(X - s.P[i][0], Y - s.P[i][1]);
    if (d > 20 && (d > 60 || (s.t[(i + 1) % 8] >= 0.5 && s.t[(i + 7) % 8] >= 0.5))) { s.F[i] = [...s.P[i]]; s.G[i] = [X, Y]; s.t[i] = 0; }
  }
  return s;
}
/** a bladder of what it took, hung from its shoulder: something still turns over in it */
function bladder(F: Flesh, x: number, y: number, a: number, c: number, stem: P2, time: number, n: number) {
  const b = Math.sin(time * 1.7 + n) * 1.2, P = (u: number, v: number): P2 => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
  F.tube([stem, P(0, -11), P(0, -7)], [3.6, 2.4, 3.4], 0xb04868, { m: RED, k: 4 }); F.blob(...P(0, 3), 7.4, 10.4, a, c, { m: GEL, k: 3, over: 0.8 }); F.vein([P(-1.6, 2 + b), P(1.4, 5 + b), P(-0.6, 8 + b)], [2.8, 2.6, 1], mix(c, INK, 0.66), 0.85);
  for (const d of [-1, 1]) F.vein([P(0, -7), P(d * 5, -1), P(d * 5.6, 6)], [1.4, 0.9, 0.5], 0xb04868, 0.8);
}
export const serum: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time);
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, cage = A?.k === CAGE ? A : null, up = climbed(e), GOWN = hot ? 0x3ad0a8 : 0x2fb8b0;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.2 : k * 0.12 }), S = stepped(e, x, y, m.vx, m.vy, time);
  const s = side >= 0 ? 1 : -1, key = poseKey(e, A, s), lift = glide(e, 'lift', key, time, [open ? 2 : cage ? 14 + up * 62 : 24 + Math.sin(time * 1.9) * 2 + k * 8])[0], Y = y - lift + m.sq * 18, tilt = m.tilt * 0.7 + soft(e, 'slump', open ? side * 0.22 : 0, time), X = new Xf(g, x, Y, tilt);
  g.ellipse(x, y + 24, 30 - up * 8, 11 - up * 3, 0x0a0614, 0.42, true);
  // arms that are busy with a blow are drawn with it (surgeryArt.ts); the rest carry the body
  const busy = !A || cage || A.k === KNIFE ? [] : A.k === DRUM ? [1, 2, 5, 6] : A.k === STAB ? [side > 0 ? 6 : 1] : A.k === RAKE ? [side > 0 ? 6 : 1, side > 0 ? 5 : 2] : [];
  const at = (u: number, v: number) => X.pt(u, v), shoulder = (i: number): P2 => X.pt(Math.sign(HOME[i][0]) * (15 + Math.abs(HOME[i][0]) * 0.07), -14 + HOME[i][1] * 0.2), arms = (F: Flesh, front: boolean) => {
    for (const i of [3, 4, 0, 7, 1, 6, 2, 5]) {
      if ((HOME[i][1] > 10) !== front || busy.includes(i)) continue;
      let b: P2 = [S.P[i][0], S.P[i][1] - Math.sin(S.t[i] * Math.PI) * 17], u = 34 + Math.abs(HOME[i][0]) * 0.1, a = shoulder(i);
      if (cage) {
        const n = [3, 2, 1, 4, 5, 0, 0, 5][i]; if (i === 5 || i === 4) { b = X.pt(HOME[i][0] * 0.7, -44 - up * 6 + Math.sin(time * 5 + i) * 3); u = 14; }
        else { const f = footAt(cage, n), land = T < 0 ? clamp((T + 0.16) / 0.16, 0, 1) : 1, shut = T < SHUT_T - 0.09 ? 0 : T < SHUT_T + 0.1 ? clamp((T - SHUT_T + 0.09) / 0.09, 0, 1) : 1 - clamp((T - SHUT_T - 0.1) / 0.2, 0, 1), rest = 1 - shut * 0.72; b = [cage.x + (f[0] - cage.x) * rest, cage.y + (f[1] - cage.y) * rest]; const from: P2 = [S.P[i][0], S.P[i][1] - 46 * ease.outCubic(clamp(K * 2, 0, 1))]; if (T < 0) b = [lerp(from[0], b[0], land * land * 0.999), lerp(from[1], b[1], land * land)]; u = 30 + up * 10; }
      } else if (open) { b = [x + HOME[i][0] * 1.12, y + HOME[i][1] * 0.8 + 16]; u = 4; }
      else if (e.scene()) { b = X.pt(HOME[i][0] * 1.05, -34 - Math.abs(HOME[i][1]) * 0.6 + Math.sin(time * 7 + i) * 4); u = 20; }
      else if (k > 0 && front) { b = [lerp(b[0], x + HOME[i][0] * 0.9, k), lerp(b[1], y - 30, k)]; b[0] += Math.sin(time * 40 + i) * k; }
      else if (A?.k === KNIFE && (i === 1 || i === 6)) { b = X.pt(HOME[i][0] * 0.9, -30 + Math.sin(time * 16 + i) * 5); }
      sinew(F, a, b, u, 7.4, TOOLS[i], HOME[i][0] < 0 ? -9 : 9, front ? 1 : 0);
    }
  };
  const G2 = mix(GOWN, 0x1a5a70, 0.3), wd = 4 + Math.sin(time * 2.4) * 0.9 + k * 2.6 + soft(e, 'split', open ? 4 : 0, time) + hot;
  mass(g, q, (F) => {
    arms(F, false);
    // what comes out under the gown: no legs, only what used to be inside
    for (let i = -3; i <= 3; i++) { const b = at(i * 4.4, 14), w = Math.sin(time * 2.2 + i * 1.4) * 3; F.tube(along(b, [b[0] + i * 3.4 + w - m.vx * 0.05, b[1] + 31 - Math.abs(i) * 4], w, 7, 0.8, time), girth(7, 5, 3, 0.5), [0xa83a5c, i & 1 ? 0xe07a88 : 0xc85a74], { m: RED, k: 5 }); }
    for (const d of [-1, 1]) bladder(F, ...at(d * 33, 3 + Math.sin(time * 1.4 + d) * 1.4), -m.tilt * 1.6 + Math.sin(time * 1.6 + d) * 0.12, d < 0 ? 0x6ae890 : 0xb468ff, at(d * 20, -20), time, d);
    // its long back, and over it the gown it was in, grown fast to the skin and gone to rags at the hem
    F.tube([at(0, -25), at(0, -10), at(0, 8)], [13, 14, 11], 0xc86a80, { m: RED, k: 9 }); for (const d of [-1, 1]) F.blob(...at(d * 16, -18), 10, 8, d * 0.4 + tilt, 0xc05a74, { m: RED, k: 10 });
    F.tube([at(-19, -20), at(0, -23), at(19, -20)], [5.4, 6, 5.4], mix(GOWN, 0xffffff, 0.12), { m: CLOTH, k: 5, over: 0.5 });
    for (const [u0, u1, v, c] of [[-16, -23, 24, G2], [16, 24, 21, G2], [-11, -14, 29, GOWN], [12, 14, 27, GOWN], [-5, -5, 23, mix(GOWN, 0xffffff, 0.08)], [5, 6, 25, mix(GOWN, 0xffffff, 0.08)]] as const) { const w = Math.sin(time * 1.9 + u1) * 1.6; F.tube([at(u0 * 0.9, -20), at(u0, -6), at((u0 + u1) / 2, 9), at(u1 + w, v)], [6.4, 7, 6.6, 1.6], [mix(c, 0xffffff, 0.1), c], { m: CLOTH, k: 4, over: 0.5, root: 8 }); }
    for (const [u, v, r] of [[-14, 6, 3.4], [-11, 13, 2.4], [13, 14, 3], [9, -15, 2]] as const) F.paint([at(u, v), at(u + 1, v + 5)], [r, r * 0.6], 0x8a1c44, 0.7);
    // the seam down the front: open as wide as it breathes, and hands in it
    F.gash([at(0, -16), at(0, -6), at(0, 6), at(0, 19)], [0.8, wd, wd * 0.86, 0.6], 0x34081f, 4, 0, 0xf08a98);
    limb(F, at(0, 4), Q + (side > 0 ? -0.7 : 0.7) + Math.sin(time * 2.7) * 0.3, 20 + k * 5 + (open ? 6 : 0), 0.7 * (side > 0 ? 1 : -1), 0.5 + 0.4 * Math.sin(time * 4), 0x8a2048, 0xf0c0b0, 4.4, 1); limb(F, at(-1, -5), (side > 0 ? Math.PI : 0) + 0.3 + Math.sin(time * 2.1 + 1) * 0.3, 17 + k * 4, -0.6 * (side > 0 ? 1 : -1), 0.4 + 0.4 * Math.sin(time * 3.4 + 2), 0x8a2048, 0xd8a8b0, 3.8, 1);
    // ribs hold the edges of it apart, bent like clamps
    for (const v of [-11, -2, 7, 14]) for (const d of [-1, 1]) { const w = wd * (1 - Math.abs(v) / 26); F.tube([at(d * (w + 7), v - 3), at(d * (w + 3), v - 3.6), at(d * (w - 2.4), v + 1)], [2.6, 2, 0.5], BONE, { m: OS, k: 2, over: 0.9, root: 1 }); }
    const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, v] = [[-16, -8], [16, 6], [-17, 14], [14, -15], [10, -1]][i]; F.gash([at(u - 5, v - 4), at(u, v), at(u + 5, v + 5)], [0.4, 2.2, 0.4], 0x7a1434, 2); }
    // up on its shoulders: what is left of the cube it was, wound in gauze that has grown in, on too long a neck
    { const n = at(side * 3, -34 + Math.sin(time * 2.1)), a = tilt + Math.sin(time * 1.3) * 0.06 + side * 0.12, C = (u: number, v: number): P2 => [n[0] + Math.cos(a) * u - Math.sin(a) * v, n[1] + Math.sin(a) * u + Math.cos(a) * v];
      F.tube([at(0, -20), at(side * -2, -28), n], [8, 5, 6], [0xc05a74, 0xd88a94], { m: RED, k: 7 }); F.slab(n[0], n[1], a, [-10, -9.4, 10, -9.4, 10, 9, -10, 9], 0xe8dcd0, { m: CLOTH, k: 4, rd: 1.6, bev: 4, dome: 0.4, over: 0.8 });
      for (const v of [-5, 0, 5]) F.vein([C(-10, v + 1.6), C(0, v + 0.6), C(10, v - 1.6)], [0.6, 0.6, 0.6], 0xa88a94, 0.7); F.paint([C(-8, 3), C(-5, 7)], [3.4, 2.4], 0xa82a4c, 0.75); F.paint([C(5, -8), C(8, -3)], [2, 2.6], 0xa82a4c, 0.55);
      F.tube([at(-9, -21), C(-8, 6), C(-6, 1)], [4, 2.6, 0.6], 0xc05a74, { m: RED, k: 4, over: 0.8, root: 5 }); F.tube([at(9, -21), C(9, 7), C(7, 3)], [4, 2.6, 0.6], 0xc05a74, { m: RED, k: 4, over: 0.8, root: 5 }); }
  }, { rim: 0x5af0d8 }, { e, key, t: time, x, y });
  g.glow(...at(0, 1), 22, hot ? 0xff6a7a : 0xff8aa0, 0.24 + pulse(time, 2.4) * 0.16 + k * 0.4); for (const d of [-1, 1]) g.glow(...at(d * 33, 6), 18, d < 0 ? 0x6ae890 : 0xb468ff, 0.3);
  mass(g, q, (F) => arms(F, true), { rim: 0x5af0d8 }, { e, id: 1, key, t: time, x, y });
  coat(g, e, x, y - 18 - up * 40, 76, hot ? 0xff7a8a : 0x5af0d8, time, open);
  if (open) stars(g, x, y - 66, time);
};

// ---------------- the last experiment ----------------
const FLESH = [0x9a56c4, 0xb44ab4], JELLY = 0x48c884, HH = 33;
/** one half of it, its flat side at 0, outward along +x. d: -1 flesh, 1 jelly. gape: how far the teeth stand out */
function half(F: Flesh, x: number, y: number, a: number, d: number, fy: number, gape: number, time: number, hot: number, k: number) {
  const X = new Xf(null as unknown as Gfx, x, y, a, fy), P = (u: number, v: number): P2 => X.pt(u, v), c = d < 0 ? FLESH[hot] : JELLY, w = Math.sin(time * 2.2 + d) * 1.2;
  if (d < 0) {
    // bone that came through at the shoulder, then the bulk of it: lump on lump, and what is raw between
    for (const [u, v, r, L] of [[12, -29, -1.25, 20], [20, -25, -0.9, 27], [29, -15, -0.5, 23], [33, -3, -0.1, 17], [30, 10, 0.3, 11]] as const) { const o = P(u - 5, v + 2), b = a + r * fy; F.tube(along(o, [o[0] + Math.cos(b) * L, o[1] + Math.sin(b) * L], -5 * fy, 5), girth(5, 6, 4, 0.4), [c, BONE], { m: OS, k: 6 }); }
    F.slab(x, y, a, [0, -HH + 2, 12, -HH + 1 + w, 25, -23, 33, -9, 34 + w, 8, 27, 22, 15, HH - 3, 0, HH - 2], c, { m: RED, k: 6, rd: 4, bev: 11, dome: 0.5, fy });
    for (const [u, v, rx, ry, e] of [[21, -18, 13, 9, -0.6], [27, 3, 10, 13, 0.1], [17, 20, 13, 9, 0.5], [12, -4, 9, 13, 0]] as const) F.blob(...P(u, v), rx + w * 0.4, ry, a + e * fy, mix(c, e > 0.2 ? INK : 0xff8ac0, 0.12), { m: RED, k: 8, over: 0.35 });
    F.gash([P(11, -22), P(17, -9), P(16, 4), P(24, 14)], [0.5, 2.6, 3.4, 0.5], mix(MEAT, 0xffa070, k * 0.6), 3.4, k); for (const [u, v] of [[15, -12], [17, -4], [16, 4]] as const) F.vein([P(u - 5, v - 1), P(u + 5, v + 1)], [0.9, 0.9], 0xc890e0, 0.9);
    for (const [u, v, r] of [[22, 18, 4], [15, 23, 3], [28, 12, 2.6], [30, -4, 2.4], [16, -22, 2.8]] as const) F.blob(...P(u, v), r, r, 0, 0xffa0c8, { k: 1.6, over: 0.8 });
    F.vein([P(4, -24), P(12, -20), P(19, -26)], [1.6, 1.2, 0.6], 0x6a2a9a, 0.7); F.vein([P(5, 0), P(14, 2), P(24, -3), P(31, 2)], [1.8, 1.4, 1, 0.5], 0x6a2a9a, 0.7);
  } else {
    F.slab(x, y, a, [0, -HH + 2, 14 + w, -HH + 3, 26, -20, 34 + w, -6, 32, 11, 25 - w, 24, 13, HH - 1, 0, HH - 2], c, { m: GEL, k: 6, rd: 4, bev: 9, dome: 0.4, fy }); F.blob(...P(26, 14), 11, 12, a, c, { m: GEL, k: 7 }); F.blob(...P(18, -22), 13, 9, a, c, { m: GEL, k: 7 });
    // people adrift in it, going under
    for (const [u, v, s, col, n] of [[14, -13, 5.8, 0xd8c0e8, 0], [23, 4, 6.4, 0xc0d8f0, 1], [11, 17, 5, 0xf0d0c0, 2]] as const) { const b = Math.sin(time * 1.3 + n * 2), p = P(u + b, v + Math.cos(time * 1.1 + n) * 1.6), C = mix(col, 0x1c7a58, 0.5), r = b * 0.5 + n; for (const h of [-1, 1]) F.vein([p, [p[0] + h * s * 1.3, p[1] + 1], [p[0] + h * s * 1.8, p[1] + Math.sin(time * 2 + n + h) * 4 + 3]], [1.4, 1.2, 1], C, 0.8); F.vein([[p[0] - Math.cos(r) * s * 0.4, p[1] - Math.sin(r) * s * 0.4], [p[0] + Math.cos(r) * s * 0.4, p[1] + Math.sin(r) * s * 0.4]], [s * 0.86, s * 0.86], C, 0.85); }
    for (let i = 0; i < 6; i++) { const f = (time * (0.3 + (i % 3) * 0.1) + i * 0.37) % 1; F.spot(...P(6 + ((i * 7) % 26), 26 - f * 52), 1.2 + (i % 3) * 0.7, 0xe8fff0, 0.8 * Math.sin(f * Math.PI)); }
    for (const [u, v, L] of [[30, 10, 13], [22, 24, 11], [33, -4, 8]] as const) { const o = P(u, v), f = 0.6 + 0.4 * Math.sin(time * 1.4 + u); F.tube([o, [o[0], o[1] + L * f]], [4, 2.2], c, { m: GEL, k: 4 }); }
  }
  // the inside: a red wall, and teeth along the whole of it
  F.tube(Array.from({ length: 9 }, (_, i) => P(Math.sin(i * 1.9 + d) * 1.7 - 0.6, -HH + 3 + (i / 8) * (HH * 2 - 6))), Array.from({ length: 9 }, (_, i) => 2.6 + Math.sin(i * 2.6 + d) * 1.1), [MEAT, 0xe86a80], { m: RED, k: 3, over: 0.7, root: 1 });
  const L = 6 + gape * 9; for (let i = 0; i < 8; i++) { const v = -HH + 5 + i * 7.9 + (d < 0 ? 0 : 4), n = L * (0.72 + 0.28 * Math.sin(i * 2.7 + d)); if (v > HH - 4) continue; F.tube([P(1.4, v), P(-n * 0.5, v + 0.8), P(-n, v - 0.8)], [3, 1.9, 0.4], [mix(MEAT, BONE, 0.6), BONE], { m: OS, k: 1.6, over: 0.8, root: 2 }); }
}
/** a foot of flesh that spreads where it is put down */
function stump(F: Flesh, a: P2, b: P2, c: number, m: number) { F.tube(along(a, b, (b[0] - a[0]) * 0.2, 5), girth(5, 9, 6, 6), c, { m, k: 7 }); F.blob(b[0], b[1], 9, 4.4, 0, mix(c, INK, 0.1), { m, k: 5 }); for (const d of [-1, 0, 1]) F.tube([[b[0] + d * 6, b[1] + 1], [b[0] + d * 9, b[1] + 5]], [2.2, 0.4], mix(c, BONE, 0.6), { m: OS, k: 2 }); }
/** the arm that is whatever it has to be: 0 a hand of hooks, 1 hammer, 2 blade, 3 lance. f: how far it has turned into it */
function morph(F: Flesh, a: P2, b: P2, r: number, kind: number, f: number, L: number, hot: number, time: number) {
  const c = FLESH[hot], fy = Math.cos(r) >= 0 ? 1 : -1, bend = (b[0] >= a[0] ? 1 : -1) * 9, B = along(a, b, bend, 9, 1.2, time), X = new Xf(null as unknown as Gfx, b[0], b[1], r, fy), P = (u: number, v: number): P2 => X.pt(u, v), o = { m: OS, k: 5 };
  F.tube(B, girth(9, 12, 8.4, 6.4, 8.4, 6.6), c, { m: RED, k: 8, over: 1, root: 9 }); F.vein(B.slice(1), girth(8, 1.8, 1.4), 0x6a2a9a, 0.7); F.gash([B[3], B[5], B[7]].map(([u, v]) => [u, v + 2] as P2), [0.5, 2, 0.5], MEAT, 2);
  if (kind === 1) { const s = 0.5 + f * 0.62, S = (u: number, v: number) => P(u * s, v * s); F.blob(...S(15, 0), 17 * s, 18 * s, r, BONE, { ...o, k: 7 }); F.blob(...S(24, -8), 11 * s, 11 * s, r, mix(BONE, 0xffffff, 0.2), o); F.blob(...S(24, 9), 11 * s, 10 * s, r, mix(BONE, c, 0.16), o); for (const v of [-14, -4, 6, 15]) F.tube([S(26, v), S(41 - Math.abs(v) * 0.3, v * 1.1)], [5 * s, 0.5], BONE, { ...o, k: 3 }); for (const [u, v] of [[4, -9], [10, 3], [6, 12]] as const) F.tube([P(-2, v * 0.2), S(u, v), S(u + 11, v * 0.8)], [4, 3 * s, 0.5], MEAT, { m: RED, k: 3, over: 0.8, root: 2 }); }
  else if (kind === 2) { const l = lerp(20, L, f); F.slab(b[0], b[1], r, [-4, -5, 6, -10, l * 0.55, -13, l, 5, l * 0.6, 3.4, l * 0.2, 7, -4, 6], BONE, { ...o, bev: 5, fy }); F.tube([P(-2, -3), P(l * 0.2, -7), P(l * 0.56, -9), P(l * 0.8, -4)], [5, 4, 2.6, 0.4], c, { m: RED, k: 3, over: 0.7, root: 4 }); for (let i = 1; i < 5; i++) F.tube([P(l * 0.13 * i, -8 - i * 0.7), P(l * 0.13 * i + 6, -18)], [3, 0.4], BONE, { ...o, k: 3 }); }
  else if (kind === 3) { const l = lerp(22, L, f); F.tube([P(-4, 0), P(l * 0.3, 0), P(l, 0)], [6.4, 6.2, 0.5], BONE, o); for (let i = 0; i < 4; i++) { const u = l * (0.06 + i * 0.13); F.vein([P(u, -6), P(u + 4, 0), P(u + 7, 6)], [1.6, 1.3, 1], MEAT, 0.9); } }
  else for (const d of [-1, 0, 1]) { const h = r + (d * 0.5 + Math.sin(time * 3 + d) * 0.12) * fy, p = P(1, d * 4), n: P2 = [Math.cos(h), Math.sin(h)]; F.tube([p, [p[0] + n[0] * 9 - n[1] * 2 * fy, p[1] + n[1] * 9 + n[0] * -2 * fy], [p[0] + n[0] * 23, p[1] + n[1] * 23]], [5, 3.4, 0.4], [c, BONE], { ...o, k: 3 }); }
}
export const omega: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, z = A ? Math.sin(A.a) : 0, key = poseKey(e, A, s);
  // it draws its limbs in before it comes apart, and puts them out again when it is one
  const whole = glide(e, 'whole', key, time, [A?.k === HALVES ? 0 : 60])[0] / 60;
  if (A?.k === HALVES && A.t > 0.13) {
    // apart: each half goes its own way, strings of flesh still between them, and then together
    const f = ease.inOutSine(clamp((A.t - 0.13) / (A.w * 0.385), 0, 1)), a = A.a, done = T > 0.12 ? ease.inOutSine(clamp((T - 0.12) / 0.26, 0, 1)) : 0, C: P2[] = [];
    for (const d of [-1, 1]) { const [hx, hy] = halfAt(A, d), n = 19, fx0 = x + d * 3, fy0 = y - 8; C.push([lerp(fx0, hx - Math.cos(a) * d * n, T < 0 ? f : 1), lerp(fy0, hy - Math.sin(a) * d * n - 6, T < 0 ? f : 1)]); }
    const r = a * (T < 0 ? f : 1 - done);
    for (const p of C) g.ellipse(p[0], p[1] + 34, 26, 9, 0x0a0614, 0.4, true);
    const D = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]); if (D > 12) for (let i = 0; i < 5; i++) { const v = (i - 2) * 11, w = Math.sin(time * 9 + i * 2) * 5, o = (n: number): P2 => [C[n][0] - Math.sin(r) * v, C[n][1] + Math.cos(r) * v]; mass(g, q, (F) => F.tube(along(o(0), o(1), w + (i - 2) * 3, 9, 1, time), girth(9, 4, 1.7 * clamp(1.4 - D / 260, 0.4, 1), 4), i & 1 ? MEAT : 0xe88aa0, { m: RED, k: 2 })); }
    for (const [i, d] of [[0, -1], [1, 1]] as const) { const shake = T > -0.45 && T < -0.2 ? Math.sin(time * 70) * 1.6 : 0; mass(g, q, (F) => half(F, C[i][0] + shake, C[i][1] + shake * 0.4, d < 0 ? r + Math.PI : r, d, d < 0 ? -1 : 1, T < 0 ? 1 : 0.1, time, hot, k)); }
    return;
  }
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.24 : k * 0.16 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), gulp = A?.k === GULP ? A : null, breathe = Math.sin(time * 2.1);
  const drag = A?.k === STING && T > DRAG_T - 0.16 && T < DRAG_T + 0.1, lean = drag ? Math.cos(A!.a) * 0.4 : 0;
  let gape = 0.12 + breathe * 0.05 + k * 0.4 + (open ? 0.6 : 0) + (e.scene() ? 0.7 : 0), bx = x, by = y - 9 - Math.abs(Math.sin(m.walk)) * 2.4 * v + m.sq * 16;
  if (!gulp) { const V = glide(e, 'gape', key, time, [gape * 40, bx - x, by - y]); gape = Math.max(0, V[0] / 40); bx = x + V[1]; by = y + V[2]; } else glide(e, 'gape', key, time, [40, 0, -9]);
  if (gulp) { gape = T < 0 ? ease.outBack(clamp(K * 1.7, 0, 1)) * 1.5 : 1.5 * Math.exp(-T * 40); const f = T < 0 ? -9 * K : 26 * Math.exp(-T * 5); bx += c * f; by += z * f; if (T < 0) bx += Math.sin(time * 50) * K; }
  if (A && A.k === SPIKES) { const f = T < 0 ? K : Math.exp(-T * 8); by += T < 0 ? 5 * K : -8 * f; bx += T < 0 ? Math.sin(time * 60) * K * 1.6 : 0; }
  const X = new Xf(g, bx, by, m.tilt * 0.6 + glide(e, 'lean', key, time, [lean * 40])[0] / 40 + soft(e, 'slump', open ? side * 0.12 : 0, time));
  g.ellipse(x, y + 27, 40, 13, 0x0a0614, 0.42, true);
  // the sting: up over its back, or gone into the ground
  const o = X.pt(-side * 12, 12), st = A?.k === STING ? A : null; let E: P2 = [bx - side * 40 + Math.sin(time * 1.7) * 5, by - 47 + Math.cos(time * 2.1) * 4], bend = -side * 26, r = side > 0 ? -0.2 : Math.PI + 0.2;
    if (open) { E = [bx - side * 56, y + 24]; bend = -side * 8; r = side > 0 ? Math.PI : 0; }
    else if (st) { const f = T < 0 ? ease.inCubic(clamp((T + 0.13) / 0.13, 0, 1)) : 1; const up: P2 = [bx + c * 10, by - 74 - 12 * K]; E = [lerp(lerp(E[0], up[0], Math.min(1, K * 2)), st.x, f), lerp(lerp(E[1], up[1], Math.min(1, K * 2)), st.y - 3, f)]; bend = (c >= 0 ? -1 : 1) * lerp(30, 26 * clamp((DRAG_T - T) / DRAG_T, 0, 1), f); r = lerp(r, 0, 0); r = T < -0.13 ? Math.atan2(st.y - E[1], st.x - E[0]) : st.a + (c >= 0 ? 0.6 : -0.6); if (T < -0.13) { E[0] += Math.sin(time * 60) * K * 1.4; g.glow(E[0], E[1], 22 * K + 8, 0xa0ffb0, 0.7 * K); } }
  // where its arm is, and what it is just now
  const S0 = X.pt(s * 27, -13); let H: P2 = [bx + side * 48 - m.vx * 0.04, by + 7 + Math.sin(time * 2) * 3], hr = side > 0 ? 0.5 : Math.PI - 0.5, kind = 0, f = 1, L = 40;
    if (open) { H = [bx + side * 46, y + 22]; hr = side > 0 ? 0.2 : Math.PI - 0.2; } else if (k > 0) { H = [H[0], H[1] - 26 * k]; hr -= side * k * 0.8; }
    if (A?.k === HAMMER) { kind = 1; f = clamp(K * 1.8, 0, 1); const go = T < 0 ? ease.inCubic(clamp((T + 0.12) / 0.12, 0, 1)) : 1, up: P2 = [bx - c * 12, by - 58 - 10 * f], b: P2 = [A.x - c * 16, A.y - 6]; H = T < 0 ? [lerp(lerp(H[0], up[0], f), b[0], go), lerp(lerp(H[1], up[1], f), b[1], go)] : b; hr = lerp(-Q - (c >= 0 ? 0.5 : -0.5), c >= 0 ? 0.7 : Math.PI * -1 - 0.7, go); }
    else if (A?.k === LANCE) { kind = 3; const go = T < 0 ? 0 : Math.exp(-Math.max(0, T - 0.06) * 9), b = T < 0 ? -16 * ease.outCubic(K) : 20 * go; H = [bx + c * (26 + b) - z * 8, by + 4 + z * (26 + b) + c * 8]; hr = A.a; f = T < 0 ? K * 0.12 : go; L = LAN_L - 40; }
    else if (A?.k === CLEAVE) { kind = 2; f = clamp(K * 1.6, 0, 1); const go = T < 0 ? ease.inCubic(clamp((T + 0.1) / 0.1, 0, 1)) : 1, w = A.n * (CLV_A + 0.35), h = A.a + lerp(-w, w, go) + (T < 0 ? -A.n * 0.3 * K : 0); H = [bx + Math.cos(h) * 34, by + 2 + Math.sin(h) * 30]; hr = h; L = CLV_R - 34; }
  if (whole < 0.99) { const w = clamp(whole, 0, 1); E = [lerp(o[0], E[0], w), lerp(o[1], E[1], w)]; bend *= w; H = [lerp(S0[0], H[0], w), lerp(S0[1], H[1], w)]; }
  const c0 = FLESH[hot], hole = gape * 11, at = (u: number, v: number) => X.pt(u, v);
  mass(g, q, (F) => {
    { const P = along(o, E, bend, 13, open ? 0 : 1, time), Z = new Xf(g, E[0], E[1], r, Math.cos(r) >= 0 ? 1 : -1); F.tube(P, girth(13, 11, 6.4, 4.4, 5), [mix(c0, INK, 0.14), c0], { m: SCALE, k: 8 }); for (let i = 2; i < 12; i += 2) { const p = P[i], n = P[i + 1], l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, d = -Math.sign(bend) || 1; F.tube([p, [p[0] - ((n[1] - p[1]) / l) * d * 13, p[1] + ((n[0] - p[0]) / l) * d * 13]], [3, 0.4], BONE, { m: OS, k: 3 }); }
      F.blob(E[0], E[1], 11, 9.4, r, JELLY, { m: GEL, k: 4 }); F.tube([Z.pt(6, 0), Z.pt(15, -1.6), Z.pt(27, 3)], [5, 3, 0.4], [mix(JELLY, BONE, 0.5), BONE], { m: OS, k: 3 }); }
    if (A?.k === SPIKES) { const f = T < 0 ? K * 0.4 : Math.exp(-T * 4); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2, L = 28 * f, n: P2 = [Math.cos(a), Math.sin(a)], p: P2 = [bx + n[0] * 30, by + n[1] * 28]; F.tube([p, [p[0] + n[0] * (L * 0.5 + 3), p[1] + n[1] * (L * 0.5 + 3)], [p[0] + n[0] * (L + 4), p[1] + n[1] * (L + 4)]], [5, 3, 0.4], [i & 1 ? c0 : JELLY, BONE], { m: OS, k: 3 }); } }
    // it stands on whatever it can put down
    for (const [u, w] of [[-26, 20], [-9, 27], [10, 27], [27, 20]] as const) { const ph = m.walk * 1.4 + u, f: P2 = [x + u * (open ? 1.2 : 1.06) + Math.sin(ph) * 6 * v, y + w + 4 - Math.max(0, Math.cos(ph)) * 6 * v]; stump(F, at(u * 0.7, 18), f, u < 0 ? c0 : mix(JELLY, INK, 0.2), u < 0 ? RED : GEL); }
    // what is between the two halves: throat, tongue, strings that will not let go
    if (gape > 0.1) { F.tube([at(0, -HH + 5), at(0, 0), at(0, HH - 5)], [hole + 2, hole + 4, hole + 2], 0x3a0a24, { k: 3 });
      if (gape > 0.45) { const n = gulp && T < 0 ? 28 : 14, a = gulp ? A!.a : Q, t: P2 = [bx + Math.cos(a) * n + Math.sin(time * 9) * 4, by + 8 + Math.sin(a) * n]; F.tube(along(at(0, 4), t, Math.sin(time * 7) * 6, 7, 1, time), girth(7, 5, 5.4, 2.4), 0xf0708c, { m: RED, k: 2 }); } }
    half(F, ...at(-hole, 0), X.ang + Math.PI - gape * 0.1, -1, -1, gape, time, hot, k); half(F, ...at(hole, 0), X.ang + gape * 0.1, 1, 1, gape, time, hot, k);
    if (gape > 0.1) for (let i = 0; i < 4; i++) { const h = -20 + i * 14, w = Math.sin(time * 5 + i) * 2; F.tube(along(at(-hole - 1, h), at(hole + 1, h + 4), w + 3, 5), girth(5, 2.6, 1, 2.6), i & 1 ? 0xf090a0 : MEAT, { m: RED, k: 2, over: 0.7, root: 1 }); }
    const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-24, -6], [20, -14], [-18, 14], [24, 14], [-28, 4]][i]; F.gash([at(u - 6, w - 5), at(u, w), at(u + 6, w + 6)], [0.4, 2.6, 0.4], 0x5a1040, 2.2); }
    F.blob(...S0, 12, 11, 0, c0, { m: RED, k: 14, over: 0.3 }); morph(F, S0, H, hr, kind, f, L, hot, time);
  }, { rim: 0x90ffc0 }, { e, key, t: time, x, y });
  if (gape > 0.1) g.glow(bx, by, 20 + gape * 26, hot ? 0xff6a8a : 0xd070ff, 0.16 + gape * 0.24);
  coat(g, e, x, y - 10, 74, hot ? 0xff7ac0 : 0xc07aff, time, open);
  if (open) stars(g, x, y - 58, time);

};
